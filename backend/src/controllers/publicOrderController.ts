import { Request, Response } from 'express';
import { randomUUID } from 'crypto';
import { Prisma } from '@prisma/client';
import { prisma } from '../db/prisma.js';
import {
  CreatePublicOrderSchema,
  OnlineFulfillmentType,
  OrderStatus,
  OrderType,
} from '@fizz-and-brew/shared';
import { DiscountService } from '../services/DiscountService.js';
import { normalizePhone } from './loyaltyController.js';
import { getOrCreateTaxConfig, calculateTaxForOrder, TaxableLineItem } from './taxController.js';
import { isOrderReady, bumpActiveOrdersVersion } from './orderController.js';

const PUBLIC_ORDER_ITEMS_SELECT = {
  items: {
    select: {
      id: true,
      productVariantId: true,
      quantity: true,
      unitPrice: true,
      subtotal: true,
      notes: true,
      productVariant: {
        select: {
          id: true,
          name: true,
          product: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      },
      modifiers: {
        select: {
          id: true,
          modifierId: true,
          extraPrice: true,
          modifier: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      },
    },
  },
} as const;

const PUBLIC_ORDER_SELECT = {
  id: true,
  invoiceNumber: true,
  orderType: true,
  status: true,
  fulfillmentType: true,
  dispatchedAt: true,
  paidAt: true,
  cancelReason: true,
  subtotal: true,
  discountAmount: true,
  taxAmount: true,
  deliveryFee: true,
  grandTotal: true,
  createdAt: true,
  ...PUBLIC_ORDER_ITEMS_SELECT,
} as const;

type PublicOrderSelected = Prisma.OrderGetPayload<{
  select: typeof PUBLIC_ORDER_SELECT;
}>;

function serializePublicOrderItems(items: PublicOrderSelected['items']) {
  return items.map((item) => ({
    id: item.id,
    productVariantId: item.productVariantId,
    productName: item.productVariant.product.name,
    variantName: item.productVariant.name,
    quantity: item.quantity,
    unitPrice: Number(item.unitPrice),
    subtotal: Number(item.subtotal),
    notes: item.notes,
    modifiers: item.modifiers.map((m) => ({
      id: m.id,
      modifierId: m.modifierId,
      name: m.modifier.name,
      extraPrice: Number(m.extraPrice),
    })),
  }));
}

function serializePublicOrderCreated(order: PublicOrderSelected) {
  return {
    orderNumber: order.invoiceNumber,
    status: order.status,
    fulfillmentType: order.fulfillmentType,
    subtotal: Number(order.subtotal),
    discountAmount: Number(order.discountAmount),
    taxAmount: Number(order.taxAmount),
    deliveryFee: Number(order.deliveryFee),
    grandTotal: Number(order.grandTotal),
    items: serializePublicOrderItems(order.items),
  };
}

function serializePublicOrderTracking(order: PublicOrderSelected) {
  return {
    orderNumber: order.invoiceNumber,
    status: order.status,
    fulfillmentType: order.fulfillmentType,
    isReady: isOrderReady(order.id),
    dispatchedAt: order.dispatchedAt,
    paidAt: order.paidAt,
    cancelReason: order.cancelReason,
    items: serializePublicOrderItems(order.items),
    subtotal: Number(order.subtotal),
    discountAmount: Number(order.discountAmount),
    taxAmount: Number(order.taxAmount),
    deliveryFee: Number(order.deliveryFee),
    grandTotal: Number(order.grandTotal),
    createdAt: order.createdAt,
  };
}

async function syncOrderInvoiceCounter(): Promise<void> {
  const maxRows = await prisma.$queryRaw<Array<{ maxSeq: number }>>`
    SELECT COALESCE(MAX(SUBSTRING("invoiceNumber" FROM 4)::int), 1000)::int AS "maxSeq"
    FROM "Order"
    WHERE "invoiceNumber" ~ '^FB-[0-9]+$'
  `;
  const maxSeq = Math.max(1000, Number(maxRows[0]?.maxSeq ?? 1000));
  await prisma.$executeRaw`
    INSERT INTO "SystemCounter" (id, value, "updatedAt")
    VALUES ('ORDER_INVOICE', ${maxSeq}, NOW())
    ON CONFLICT (id) DO UPDATE
    SET value = GREATEST("SystemCounter".value, ${maxSeq}), "updatedAt" = NOW()
  `;
}

async function getNextInvoiceNumber(tx: Prisma.TransactionClient): Promise<string> {
  const rows = await tx.$queryRaw<Array<{ value: number }>>`
    UPDATE "SystemCounter"
    SET value = value + 1, "updatedAt" = NOW()
    WHERE id = 'ORDER_INVOICE'
    RETURNING value
  `;
  if (rows.length > 0) {
    return `FB-${rows[0].value}`;
  }

  const maxRows = await tx.$queryRaw<Array<{ maxSeq: number }>>`
    SELECT COALESCE(MAX(SUBSTRING("invoiceNumber" FROM 4)::int), 1000)::int AS "maxSeq"
    FROM "Order"
    WHERE "invoiceNumber" ~ '^FB-[0-9]+$'
  `;
  const initNext = Math.max(1000, Number(maxRows[0]?.maxSeq ?? 1000)) + 1;
  const upserted = await tx.$queryRaw<Array<{ value: number }>>`
    INSERT INTO "SystemCounter" (id, value, "updatedAt")
    VALUES ('ORDER_INVOICE', ${initNext}, NOW())
    ON CONFLICT (id) DO UPDATE
    SET value = GREATEST("SystemCounter".value + 1, ${initNext}), "updatedAt" = NOW()
    RETURNING value
  `;
  return `FB-${upserted[0].value}`;
}

function isUniqueViolationOn(
  err: Prisma.PrismaClientKnownRequestError,
  field: string
): boolean {
  const target = err.meta?.target;
  if (Array.isArray(target)) return target.includes(field);
  if (typeof target === 'string') return target.includes(field);
  return false;
}

export async function createPublicOrder(req: Request, res: Response) {
  const parsed = CreatePublicOrderSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid order payload', details: parsed.error.issues });
  }

  const {
    fulfillmentType,
    customerName,
    customerPhone: rawPhone,
    idempotencyKey,
    items,
  } = parsed.data;

  const promoCode = parsed.data.promoCode?.trim() || undefined;
  const deliveryNotes = parsed.data.deliveryNotes?.trim() || undefined;
  const deliveryAddress =
    fulfillmentType === OnlineFulfillmentType.DELIVERY
      ? parsed.data.deliveryAddress?.trim() || undefined
      : undefined;
  const cleanPhone = normalizePhone(rawPhone);

  // Idempotency replay check
  const existingOrder = await prisma.order.findUnique({
    where: { idempotencyKey },
    select: PUBLIC_ORDER_SELECT,
  });
  if (existingOrder) {
    return res.status(200).json(serializePublicOrderCreated(existingOrder));
  }

  // Batch-fetch variants and modifiers
  const uniqueVariantIds = [...new Set(items.map((i) => i.productVariantId))];
  const uniqueModifierIds = [...new Set(items.flatMap((i) => i.modifierIds))];

  const [variants, modifiers] = await Promise.all([
    prisma.productVariant.findMany({
      where: { id: { in: uniqueVariantIds } },
      select: {
        id: true,
        name: true,
        price: true,
        websitePrice: true,
        isAvailable: true,
        isActive: true,
        product: {
          select: {
            id: true,
            name: true,
            isAvailable: true,
            isActive: true,
            showOnWebsite: true,
            category: { select: { isActive: true, isTaxable: true } },
          },
        },
      },
    }),
    uniqueModifierIds.length > 0
      ? prisma.modifier.findMany({
          where: { id: { in: uniqueModifierIds } },
          select: { id: true, extraPrice: true },
        })
      : Promise.resolve([]),
  ]);

  const variantMap = new Map(variants.map((v) => [v.id, v]));
  const modifierMap = new Map(modifiers.map((m) => [m.id, m]));

  let subtotal = 0;
  const taxableItems: TaxableLineItem[] = [];
  const orderItemsData: Array<{
    productVariantId: string;
    quantity: number;
    unitPrice: number;
    subtotal: number;
    notes?: string;
    addedViaBuddy: boolean;
    modifiers: { create: Array<{ modifierId: string; extraPrice: number }> };
  }> = [];

  for (const item of items) {
    const variant = variantMap.get(item.productVariantId);
    if (!variant) {
      return res.status(400).json({ error: `Variant not found: ${item.productVariantId}` });
    }

    if (
      !variant.isActive ||
      !variant.isAvailable ||
      !variant.product.isActive ||
      !variant.product.isAvailable ||
      !variant.product.showOnWebsite ||
      !variant.product.category.isActive
    ) {
      return res.status(409).json({
        error: 'ITEM_UNAVAILABLE',
        message: `${variant.product.name} (${variant.name}) is currently unavailable for online ordering`,
      });
    }

    let modifiersExtra = 0;
    const itemModifiers: Array<{ modifierId: string; extraPrice: number }> = [];
    for (const modId of item.modifierIds) {
      const mod = modifierMap.get(modId);
      if (!mod) {
        return res.status(400).json({ error: `Modifier not found: ${modId}` });
      }
      const extra = Number(mod.extraPrice);
      modifiersExtra += extra;
      itemModifiers.push({ modifierId: mod.id, extraPrice: extra });
    }

    const basePrice = Number(variant.websitePrice ?? variant.price);
    const unitPrice = Math.round((basePrice + modifiersExtra) * 100) / 100;
    const itemSubtotal = Math.round(unitPrice * item.quantity * 100) / 100;
    subtotal = Math.round((subtotal + itemSubtotal) * 100) / 100;
    taxableItems.push({
      lineTotal: itemSubtotal,
      isTaxable: variant.product.category.isTaxable,
    });

    orderItemsData.push({
      productVariantId: variant.id,
      quantity: item.quantity,
      unitPrice,
      subtotal: itemSubtotal,
      notes: item.notes,
      addedViaBuddy: Boolean(item.addedViaBuddy),
      modifiers: { create: itemModifiers },
    });
  }

  const runOrderTx = () =>
    prisma.$transaction(
      async (tx) => {
        const [openShiftCheck, websiteConfig] = await Promise.all([
          tx.shift.findFirst({
            where: { status: 'OPEN' },
            orderBy: { createdAt: 'desc' },
            select: { id: true },
          }),
          tx.websiteConfig.findUnique({
            where: { id: 'default' },
            select: { isPaused: true, flatDeliveryFee: true, couponsEnabled: true },
          }),
        ]);

        if (!openShiftCheck) {
          return { noShift: true as const };
        }

        if (websiteConfig?.isPaused) {
          return {
            errorStatus: 409 as const,
            errorCode: 'ONLINE_ORDERS_PAUSED' as const,
            errorMessage: 'Online ordering is temporarily paused.',
          };
        }

        const couponsEnabled = websiteConfig?.couponsEnabled ?? true;
        if (promoCode && !couponsEnabled) {
          return {
            errorStatus: 400 as const,
            errorMessage: 'Online promo codes are currently disabled',
          };
        }

        const deliveryFee =
          fulfillmentType === OnlineFulfillmentType.DELIVERY
            ? Number(websiteConfig?.flatDeliveryFee ?? 0)
            : 0;

        let discountAmount = 0;
        let appliedPromotionId: string | undefined = undefined;

        if (promoCode) {
          const promo = await tx.promotion.findFirst({
            where: {
              code: { equals: promoCode, mode: 'insensitive' },
              isActive: true,
            },
            select: {
              id: true,
              type: true,
              value: true,
              minOrderAmount: true,
              isActive: true,
            },
          });

          if (!promo) {
            return { errorStatus: 400 as const, errorMessage: 'Invalid or expired promo code' };
          }

          const minOrder = Number(promo.minOrderAmount);
          if (minOrder > 0 && subtotal < minOrder) {
            return {
              errorStatus: 400 as const,
              errorMessage: `Minimum order Rs. ${minOrder} required for this promo code`,
            };
          }

          const calc = DiscountService.calculateDiscount(subtotal, {
            type: promo.type,
            value: Number(promo.value),
            minOrderAmount: minOrder,
            isActive: promo.isActive,
          });
          discountAmount = calc.discountAmount;
          appliedPromotionId = promo.id;
        }

        const taxCfg = await getOrCreateTaxConfig(tx);
        const taxCalc = calculateTaxForOrder({
          items: taxableItems,
          discountAmount,
          paymentMethod: 'CASH',
          config: {
            isEnabled: taxCfg.isEnabled,
            cashRate: Number(taxCfg.cashRate),
            cardRate: Number(taxCfg.cardRate),
          },
        });
        const taxRate = taxCalc.taxRate;
        const taxAmount = taxCalc.taxAmount;
        const grandTotal = Math.round((taxCalc.grandTotal + deliveryFee) * 100) / 100;

        // Atomically locate open shift & increment token counter
        const shiftRows = await tx.$queryRaw<Array<{ id: string; tokenCounter: number }>>`
          UPDATE "Shift"
          SET "tokenCounter" = "tokenCounter" + 1
          WHERE id = (
            SELECT id FROM "Shift"
            WHERE status = 'OPEN'
            ORDER BY "createdAt" DESC
            LIMIT 1
          )
          RETURNING id, "tokenCounter"
        `;
        const activeShift = shiftRows[0];
        if (!activeShift) {
          return { noShift: true as const };
        }
        const dailyTokenNumber = Number(activeShift.tokenCounter);

        const invoiceNumber = await getNextInvoiceNumber(tx);

        // Atomic customer upsert by normalized phone (never overwrites existing saved name)
        let customerId: string | undefined = undefined;
        let resolvedCustomerName = customerName;
        if (cleanPhone) {
          const custRows = await tx.$queryRaw<Array<{ id: string; name: string | null }>>`
            INSERT INTO "Customer" (id, phone, name, "totalVisits", "loyaltyPoints", "rewardsRedeemed", "createdAt", "updatedAt")
            VALUES (${randomUUID()}, ${cleanPhone}, ${customerName || null}, 0, 0, 0, NOW(), NOW())
            ON CONFLICT (phone) DO UPDATE
            SET name = COALESCE("Customer".name, EXCLUDED.name),
                "updatedAt" = NOW()
            RETURNING id, name
          `;
          if (custRows[0]) {
            customerId = custRows[0].id;
            resolvedCustomerName = custRows[0].name || customerName;
          }
        }

        const order = await tx.order.create({
          data: {
            invoiceNumber,
            dailyTokenNumber,
            orderType: OrderType.ONLINE,
            fulfillmentType,
            customerId,
            customerName: resolvedCustomerName,
            customerPhone: cleanPhone,
            deliveryAddress,
            deliveryNotes,
            deliveryFee,
            shiftId: activeShift.id,
            createdByUserId: null,
            status: OrderStatus.DRAFT,
            subtotal,
            discountAmount,
            taxRate,
            taxAmount,
            grandTotal,
            promotionId: appliedPromotionId,
            idempotencyKey,
            items: { create: orderItemsData },
          },
          select: PUBLIC_ORDER_SELECT,
        });

        return { order };
      },
      { maxWait: 10000, timeout: 15000 }
    );

  let result;
  try {
    result = await runOrderTx();
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      const replayed = await prisma.order.findUnique({
        where: { idempotencyKey },
        select: PUBLIC_ORDER_SELECT,
      });
      if (replayed) {
        return res.status(200).json(serializePublicOrderCreated(replayed));
      }
      if (isUniqueViolationOn(err, 'invoiceNumber')) {
        await syncOrderInvoiceCounter();
        try {
          result = await runOrderTx();
        } catch (retryErr) {
          if (retryErr instanceof Prisma.PrismaClientKnownRequestError && retryErr.code === 'P2002') {
            const replayedOnRetry = await prisma.order.findUnique({
              where: { idempotencyKey },
              select: PUBLIC_ORDER_SELECT,
            });
            if (replayedOnRetry) {
              return res.status(200).json(serializePublicOrderCreated(replayedOnRetry));
            }
          }
          throw retryErr;
        }
      } else {
        throw err;
      }
    } else {
      throw err;
    }
  }

  if ('noShift' in result && result.noShift) {
    return res.status(409).json({
      error: 'CAFE_CLOSED',
      message: 'Cafe is currently closed for online orders.',
    });
  }

  if ('errorStatus' in result && result.errorStatus) {
    return res.status(result.errorStatus).json({
      error: 'errorCode' in result && result.errorCode ? result.errorCode : result.errorMessage,
      ...('errorCode' in result && result.errorCode ? { message: result.errorMessage } : {}),
    });
  }

  bumpActiveOrdersVersion();
  return res.status(201).json(serializePublicOrderCreated(result.order));
}

export async function getPublicOrderStatus(req: Request, res: Response) {
  const { orderNumber } = req.params;
  const trimmed = orderNumber?.trim();
  if (!trimmed) {
    return res.status(404).json({ error: 'Order not found' });
  }

  const order = await prisma.order.findUnique({
    where: { invoiceNumber: trimmed.toUpperCase() },
    select: PUBLIC_ORDER_SELECT,
  });

  if (!order || order.orderType !== OrderType.ONLINE) {
    return res.status(404).json({ error: 'Order not found' });
  }

  res.setHeader('Cache-Control', 'public, s-maxage=10, stale-while-revalidate=20');
  return res.json(serializePublicOrderTracking(order));
}
