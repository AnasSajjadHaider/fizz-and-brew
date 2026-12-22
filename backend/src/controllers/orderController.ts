import { Request, Response } from 'express';
import { randomUUID } from 'crypto';
import bcrypt from 'bcryptjs';
import { Prisma } from '@prisma/client';
import { prisma } from '../db/prisma.js';
import { RecipeDeductionService } from '../services/RecipeDeductionService.js';
import { DiscountService } from '../services/DiscountService.js';
import { EscPosGenerator, PaperWidth } from '../services/EscPosGenerator.js';
import { normalizePhone, getOrCreateLoyaltyConfig } from './loyaltyController.js';
import { getOrCreateTaxConfig, calculateTaxForOrder, computeTaxableNetAmount, TaxableLineItem } from './taxController.js';
import { invalidateAnalyticsCache } from '../services/analyticsCache.js';
import { bumpActiveShiftVersion } from './shiftController.js';
import {
  CreateOrderSchema,
  AddOrderItemsSchema,
  EditOrderItemsSchema,
  CollectPaymentSchema,
  CancelOrderSchema,
  RejectOnlineOrderSchema,
  OnlineFulfillmentType,
  OrderType,
  OrderStatus,
  UserRole,
  PrintOrderData,
} from '@fizz-and-brew/shared';

// Ephemeral in-memory store for live "Ready to Serve" & "Collected" floor notifications (no DB bloat)
const readyOrderIds = new Set<string>();
const collectedOrderIds = new Set<string>();

export function isOrderReady(orderId: string): boolean {
  return readyOrderIds.has(orderId);
}
// In-memory version counter so Counter & Waiter polling hits 0 DB queries when nothing changed
let activeOrdersVersion = 1;
export const bumpActiveOrdersVersion = () => {
  activeOrdersVersion += 1;
};

const ORDER_ITEMS_RESPONSE_SELECT = {
  items: {
    select: {
      id: true,
      orderId: true,
      productVariantId: true,
      quantity: true,
      unitPrice: true,
      subtotal: true,
      notes: true,
      isEdited: true,
      productVariant: {
        select: {
          id: true,
          name: true,
          price: true,
          product: {
            select: {
              id: true,
              name: true,
              isKitchenItem: true,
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
              extraPrice: true,
            },
          },
        },
      },
    },
  },
} as const;

async function batchUpdateIngredientStocks(
  tx: Prisma.TransactionClient,
  deltas: Map<string, number>,
  sign: 1 | -1
): Promise<void> {
  if (deltas.size === 0) return;
  const payload = Array.from(deltas.entries()).map(([id, qty]) => ({
    id,
    delta: sign * qty,
  }));
  await tx.$executeRaw`
    UPDATE "Ingredient" i
    SET "currentStock" = i."currentStock" + v.delta,
        "updatedAt" = NOW()
    FROM jsonb_to_recordset(${JSON.stringify(payload)}::jsonb) AS v(id text, delta numeric)
    WHERE i.id = v.id
  `;
}

async function applyCustomerLoyaltyInTx(
  tx: Prisma.TransactionClient,
  customerId: string | null
): Promise<{ loyaltyPoints: number; targetOrders: number; completed: boolean } | null> {
  if (!customerId) return null;

  const loyaltyCfg = await getOrCreateLoyaltyConfig(tx);
  if (!loyaltyCfg.isEnabled) {
    await tx.$executeRaw`
      UPDATE "Customer"
      SET "totalVisits" = "totalVisits" + 1, "updatedAt" = NOW()
      WHERE id = ${customerId}
    `;
    return null;
  }

  const target = loyaltyCfg.targetOrders;
  const rows = await tx.$queryRaw<Array<{ nextPoints: number; completed: boolean }>>`
    UPDATE "Customer"
    SET
      "totalVisits" = "totalVisits" + 1,
      "loyaltyPoints" = CASE WHEN "loyaltyPoints" + 1 >= ${target} THEN 0 ELSE "loyaltyPoints" + 1 END,
      "rewardsRedeemed" = CASE WHEN "loyaltyPoints" + 1 >= ${target} THEN "rewardsRedeemed" + 1 ELSE "rewardsRedeemed" END,
      "updatedAt" = NOW()
    WHERE id = ${customerId}
    RETURNING
      CASE WHEN "loyaltyPoints" = 0 THEN ${target} ELSE "loyaltyPoints" END AS "nextPoints",
      ("loyaltyPoints" = 0) AS "completed"
  `;

  if (rows.length === 0) return null;
  return {
    loyaltyPoints: Number(rows[0].nextPoints),
    targetOrders: target,
    completed: Boolean(rows[0].completed),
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

async function verifyAdminPasswordValue(adminPassword: string): Promise<string | null> {
  if (!adminPassword) return null;
  const admins = await prisma.user.findMany({
    where: { role: UserRole.SUPER_ADMIN, isActive: true },
    select: { id: true, passwordHash: true },
  });
  for (const admin of admins) {
    if (await bcrypt.compare(adminPassword, admin.passwordHash)) {
      return admin.id;
    }
  }
  return null;
}

type PaymentInput = {
  paymentMethod: 'CASH' | 'CARD' | 'DIGITAL' | 'SPLIT';
  amountPaidCash: number;
  amountPaidCard: number;
  amountPaidDigital: number;
  cashTendered?: number;
};

async function validateAndComputeSettlement(
  tx: Prisma.TransactionClient,
  taxableItems: TaxableLineItem[],
  discountAmount: number,
  paymentData: PaymentInput,
  deliveryFee = 0
) {
  const taxCfg = await getOrCreateTaxConfig(tx);
  const { paymentMethod, amountPaidCash, amountPaidCard, cashTendered } = paymentData;
  const taxCalc = calculateTaxForOrder({
    items: taxableItems,
    discountAmount,
    paymentMethod,
    config: {
      isEnabled: taxCfg.isEnabled,
      cashRate: Number(taxCfg.cashRate),
      cardRate: Number(taxCfg.cardRate),
    },
    amountPaidCard,
    amountPaidCash,
  });
  const cleanDeliveryFee = Math.max(0, Math.round(Number(deliveryFee || 0) * 100) / 100);
  const finalGrandTotal = Math.round((taxCalc.grandTotal + cleanDeliveryFee) * 100) / 100;

  if (paymentMethod === 'CASH') {
    const tendered = cashTendered ?? (amountPaidCash > 0 ? amountPaidCash : undefined);
    if (tendered !== undefined && tendered + 0.01 < finalGrandTotal) {
      return {
        errorStatus: 400 as const,
        errorMessage: `Insufficient cash tendered. Required Rs. ${finalGrandTotal.toFixed(2)}`,
      };
    }
  } else if (paymentMethod === 'SPLIT') {
    const splitSum = Math.round((amountPaidCash + amountPaidCard) * 100) / 100;
    if (Math.abs(splitSum - finalGrandTotal) > 0.02) {
      return {
        errorStatus: 400 as const,
        errorMessage: `Split payment total (${splitSum.toFixed(2)}) must equal grand total (${finalGrandTotal.toFixed(2)})`,
      };
    }
  } else if (paymentMethod === 'CARD') {
    if (amountPaidCard > 0 && Math.abs(amountPaidCard - finalGrandTotal) > 0.02) {
      return {
        errorStatus: 400 as const,
        errorMessage: `Card payment amount (${amountPaidCard.toFixed(2)}) must equal grand total (${finalGrandTotal.toFixed(2)})`,
      };
    }
  }

  const finalCash = paymentMethod === 'CASH' ? finalGrandTotal : amountPaidCash;
  const finalCard = paymentMethod === 'CARD' ? finalGrandTotal : amountPaidCard;
  const finalChangeDue =
    cashTendered !== undefined && cashTendered > finalCash
      ? Math.round((cashTendered - finalCash) * 100) / 100
      : 0;

  return {
    errorStatus: null,
    taxCalc,
    finalGrandTotal,
    finalCash,
    finalCard,
    finalChangeDue,
  };
}

export async function createOrder(req: Request, res: Response) {
  const parsed = CreateOrderSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid order payload', details: parsed.error.issues });
  }

  const {
    orderType,
    tableNumber,
    customerName,
    customerPhone,
    promotionId,
    manualDiscountType,
    manualDiscountValue,
    items,
    payment,
  } = parsed.data;
  const userId = req.user!.userId;
  const hasManualDiscount = Boolean(manualDiscountType && manualDiscountValue && manualDiscountValue > 0);

  if (payment && req.user!.role !== UserRole.COUNTER && req.user!.role !== UserRole.SUPER_ADMIN) {
    return res.status(403).json({ error: 'Only cashiers or admins can collect payments' });
  }

  if ((promotionId || hasManualDiscount) && req.user!.role !== UserRole.COUNTER && req.user!.role !== UserRole.SUPER_ADMIN) {
    return res.status(403).json({ error: 'Only cashiers or admins can apply discounts or coupons' });
  }

  // Batch-fetch only required fields for variants (with recipes if paying atomically) and modifiers
  const uniqueVariantIds = [...new Set(items.map((i) => i.productVariantId))];
  const uniqueModifierIds = [...new Set(items.flatMap((i) => i.modifierIds))];

  const [variants, modifiers] = await Promise.all([
    prisma.productVariant.findMany({
      where: { id: { in: uniqueVariantIds } },
      select: {
        id: true,
        price: true,
        product: {
          select: {
            category: {
              select: { isTaxable: true },
            },
          },
        },
        ...(payment
          ? {
              recipes: {
                take: 1,
                select: {
                  items: {
                    select: {
                      ingredientId: true,
                      quantityRequired: true,
                      skipOnDineIn: true,
                    },
                  },
                },
              },
            }
          : {}),
      },
    }),
    uniqueModifierIds.length > 0
      ? prisma.modifier.findMany({
          where: { id: { in: uniqueModifierIds } },
          select: {
            id: true,
            extraPrice: true,
            ...(payment ? { ingredientId: true, ingredientQuantity: true } : {}),
          },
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
    modifiers: { create: Array<{ modifierId: string; extraPrice: number }> };
  }> = [];

  for (const item of items) {
    const variant = variantMap.get(item.productVariantId);
    if (!variant) {
      return res.status(400).json({ error: `Variant not found: ${item.productVariantId}` });
    }

    const modifiersExtra = item.modifierIds.reduce(
      (sum, modId) => sum + Number(modifierMap.get(modId)?.extraPrice || 0),
      0
    );
    const unitPrice = Number(variant.price) + modifiersExtra;
    const itemSubtotal = unitPrice * item.quantity;
    subtotal += itemSubtotal;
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
      modifiers: {
        create: item.modifierIds.map((modId) => ({
          modifierId: modId,
          extraPrice: Number(modifierMap.get(modId)?.extraPrice || 0),
        })),
      },
    });
  }

  const runOrderTx = () =>
    prisma.$transaction(async (tx) => {
      // Validate promotion / discount & payment BEFORE incrementing token or invoice counters
      let discountAmount = 0;
      let appliedDiscountType: 'PERCENTAGE' | 'FIXED_AMOUNT' | undefined = undefined;
      let appliedDiscountValue: number | undefined = undefined;
      let grandTotal = subtotal;
      let appliedPromotionId: string | undefined = undefined;

      if (promotionId) {
        const promo = await tx.promotion.findUnique({
          where: { id: promotionId },
          select: { id: true, type: true, value: true, minOrderAmount: true, isActive: true },
        });
        if (!promo || !promo.isActive) {
          return { errorStatus: 400 as const, errorMessage: 'Coupon is invalid or disabled' };
        }
        const minOrder = Number(promo.minOrderAmount);
        if (minOrder > 0 && subtotal < minOrder) {
          return { errorStatus: 400 as const, errorMessage: `Minimum order Rs. ${minOrder} required` };
        }
        const calc = DiscountService.calculateDiscount(subtotal, {
          type: promo.type,
          value: Number(promo.value),
          minOrderAmount: minOrder,
          isActive: promo.isActive,
        });
        discountAmount = calc.discountAmount;
        appliedDiscountType = promo.type;
        appliedDiscountValue = Number(promo.value);
        grandTotal = calc.finalTotal;
        appliedPromotionId = promo.id;
      } else if (manualDiscountType && manualDiscountValue && manualDiscountValue > 0) {
        const calc = DiscountService.calculateDiscount(subtotal, {
          type: manualDiscountType,
          value: manualDiscountValue,
          minOrderAmount: 0,
          isActive: true,
        });
        discountAmount = calc.discountAmount;
        appliedDiscountType = manualDiscountType;
        appliedDiscountValue = manualDiscountValue;
        grandTotal = calc.finalTotal;
      }

      const settlement = payment ? await validateAndComputeSettlement(tx, taxableItems, discountAmount, payment) : null;
      if (settlement && settlement.errorStatus) {
        return { errorStatus: settlement.errorStatus, errorMessage: settlement.errorMessage };
      }

      // Atomically locate open shift & increment token counter in 1 DB roundtrip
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

      // Atomic sequential invoice number (FB-1001, FB-1002, ...)
      const invoiceNumber = await getNextInvoiceNumber(tx);

      // Atomic customer upsert (1 query, never overwrites existing saved name)
      let customerId: string | undefined = undefined;
      let resolvedCustomerName = customerName;
      const cleanPhone = customerPhone ? normalizePhone(customerPhone) : '';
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

      if (payment && settlement && !settlement.errorStatus) {
        const itemsForDeduction = items.map((item) => {
          const variant = variantMap.get(item.productVariantId) as any;
          return {
            productVariantId: item.productVariantId,
            quantity: item.quantity,
            recipe: variant?.recipes?.[0]
              ? {
                  items: variant.recipes[0].items.map((r: any) => ({
                    ingredientId: r.ingredientId,
                    quantityRequired: Number(r.quantityRequired),
                    skipOnDineIn: Boolean(r.skipOnDineIn),
                  })),
                }
              : null,
            modifiers: item.modifierIds.map((modId) => {
              const mod = modifierMap.get(modId) as any;
              return {
                modifierId: modId,
                ingredientId: mod?.ingredientId ?? null,
                ingredientQuantity: mod?.ingredientQuantity ? Number(mod.ingredientQuantity) : null,
              };
            }),
          };
        });

        const deductions = RecipeDeductionService.calculateDeductions(itemsForDeduction, orderType);
        const { taxCalc, finalGrandTotal, finalCash, finalCard, finalChangeDue } = settlement;

        const now = new Date();
        const [, loyalty, order] = await Promise.all([
          batchUpdateIngredientStocks(tx, deductions, -1),
          applyCustomerLoyaltyInTx(tx, customerId ?? null),
          tx.order.create({
            data: {
              invoiceNumber,
              dailyTokenNumber,
              orderType,
              tableNumber,
              customerId,
              customerName: resolvedCustomerName,
              customerPhone: cleanPhone || undefined,
              shiftId: activeShift.id,
              createdByUserId: userId,
              cashierId: userId,
              status: 'PAID',
              kotPrintedAt: now,
              paidAt: now,
              subtotal,
              discountAmount,
              discountType: appliedDiscountType,
              discountValue: appliedDiscountValue,
              taxRate: taxCalc.taxRate,
              taxAmount: taxCalc.taxAmount,
              grandTotal: finalGrandTotal,
              promotionId: appliedPromotionId,
              paymentMethod: payment.paymentMethod,
              amountPaidCash: finalCash,
              amountPaidCard: finalCard,
              amountPaidDigital: payment.amountPaidDigital,
              cashTendered: payment.cashTendered,
              changeDue: finalChangeDue,
              items: { create: orderItemsData },
            },
            include: ORDER_ITEMS_RESPONSE_SELECT,
          }),
        ]);

        return {
          noShift: false as const,
          wasPaid: true as const,
          order,
          loyalty,
          deductions,
        };
      }

      const order = await tx.order.create({
        data: {
          invoiceNumber,
          dailyTokenNumber,
          orderType,
          tableNumber,
          customerId,
          customerName: resolvedCustomerName,
          customerPhone: cleanPhone || undefined,
          shiftId: activeShift.id,
          createdByUserId: userId,
          status: 'PUNCHED',
          kotPrintedAt: new Date(),
          subtotal,
          discountAmount,
          discountType: appliedDiscountType,
          discountValue: appliedDiscountValue,
          grandTotal,
          promotionId: appliedPromotionId,
          items: { create: orderItemsData },
        },
        include: ORDER_ITEMS_RESPONSE_SELECT,
      });

      return { noShift: false as const, wasPaid: false as const, order };
    }, { maxWait: 10000, timeout: 15000 });

  let result;
  try {
    result = await runOrderTx();
  } catch (err) {
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === 'P2002' &&
      Array.isArray(err.meta?.target) &&
      err.meta.target.includes('invoiceNumber')
    ) {
      await syncOrderInvoiceCounter();
      result = await runOrderTx();
    } else {
      throw err;
    }
  }

  if ('noShift' in result && result.noShift) {
    return res.status(403).json({
      error: 'NO_ACTIVE_SHIFT',
      message: 'Cannot create order: No register shift is currently open. Please open a cashier shift first.',
    });
  }

  if ('errorStatus' in result && result.errorStatus) {
    return res.status(result.errorStatus).json({ error: result.errorMessage });
  }

  bumpActiveOrdersVersion();
  bumpActiveShiftVersion();
  if (result.wasPaid) {
    invalidateAnalyticsCache();
  }

  return res.status(201).json({
    order: result.order,
    ...('loyalty' in result ? { loyalty: result.loyalty } : {}),
    ...('deductions' in result ? { deductions: Object.fromEntries(result.deductions!) } : {}),
  });
}

export async function punchOrder(req: Request, res: Response) {
  const { id } = req.params;

  const result = await prisma.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<Array<{ status: string }>>`
      SELECT status::text AS status FROM "Order" WHERE id = ${id} FOR UPDATE
    `;
    const currentStatus = locked[0]?.status;
    if (!currentStatus) {
      return { errorStatus: 404 as const, errorMessage: 'Order not found' };
    }
    if (currentStatus === 'PAID' || currentStatus === 'CANCELLED') {
      return {
        errorStatus: 400 as const,
        errorMessage: `Cannot punch an order that is already ${currentStatus}`,
      };
    }

    const updated = await tx.order.update({
      where: { id },
      data: {
        status: 'PUNCHED',
        kotPrintedAt: new Date(),
      },
      include: {
        items: {
          include: {
            productVariant: { include: { product: true } },
            modifiers: { include: { modifier: true } },
          },
        },
      },
    });

    return { errorStatus: null, updated };
  });

  if (result.errorStatus) {
    return res.status(result.errorStatus).json({ error: result.errorMessage });
  }

  bumpActiveOrdersVersion();
  return res.json({ order: result.updated, message: 'KOT printed' });
}

/**
 * Atomically deducts recipe/modifier inventory, calculates SRB split tax,
 * marks the order PAID, and updates customer loyalty inside an active Prisma tx.
 */
async function settleOrderInTx(
  tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0],
  params: {
    orderId: string;
    orderSubtotal: number;
    orderDiscountAmount: number;
    taxableItems: TaxableLineItem[];
    deliveryFee?: number;
    orderCustomerId: string | null;
    orderType: OrderType | string;
    itemsForDeduction: Parameters<typeof RecipeDeductionService.calculateDeductions>[0];
    cashierId: string;
    paymentData: {
      paymentMethod: 'CASH' | 'CARD' | 'DIGITAL' | 'SPLIT';
      amountPaidCash: number;
      amountPaidCard: number;
      amountPaidDigital: number;
      cashTendered?: number;
    };
  }
) {
  const {
    orderId,
    orderSubtotal,
    orderDiscountAmount,
    taxableItems,
    deliveryFee = 0,
    orderCustomerId,
    orderType,
    itemsForDeduction,
    cashierId,
    paymentData,
  } = params;
  const { paymentMethod, amountPaidCash, amountPaidCard, amountPaidDigital, cashTendered } =
    paymentData;

  const deductions = RecipeDeductionService.calculateDeductions(itemsForDeduction, orderType);

  // B. Verify active open shift & validate SRB Split Tax settlement
  const currentOpenShift = await tx.shift.findFirst({
    where: { status: 'OPEN' },
    orderBy: { createdAt: 'desc' },
    select: { id: true },
  });
  if (!currentOpenShift) {
    return {
      errorStatus: 400 as const,
      errorMessage: 'No open shift found. Please open a shift before collecting payment.',
    };
  }

  const settlement = await validateAndComputeSettlement(tx, taxableItems, orderDiscountAmount, paymentData, deliveryFee);
  if (settlement.errorStatus) {
    return {
      errorStatus: settlement.errorStatus,
      errorMessage: settlement.errorMessage,
    };
  }

  const { taxCalc, finalGrandTotal, finalCash, finalCard, finalChangeDue } = settlement;

  const [, paidOrder, loyaltySummary] = await Promise.all([
    batchUpdateIngredientStocks(tx, deductions, -1),
    tx.order.update({
      where: { id: orderId },
      data: {
        status: 'PAID',
        shiftId: currentOpenShift.id,
        cashierId,
        paymentMethod,
        taxRate: taxCalc.taxRate,
        taxAmount: taxCalc.taxAmount,
        grandTotal: finalGrandTotal,
        amountPaidCash: finalCash,
        amountPaidCard: finalCard,
        amountPaidDigital,
        cashTendered,
        changeDue: finalChangeDue,
        paidAt: new Date(),
      },
    }),
    applyCustomerLoyaltyInTx(tx, orderCustomerId),
  ]);

  return { errorStatus: null, paidOrder, loyalty: loyaltySummary, deductions };
}

export async function collectPayment(req: Request, res: Response) {
  const { id } = req.params;
  const parsed = CollectPaymentSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid payment payload', details: parsed.error.issues });
  }

  const result = await prisma.$transaction(
    async (tx) => {
      // Lock order row FIRST to guarantee fresh totals/items & single-settlement under concurrent requests
      const locked = await tx.$queryRaw<Array<{ status: string }>>`
        SELECT status::text AS status FROM "Order" WHERE id = ${id} FOR UPDATE
      `;
      const currentStatus = locked[0]?.status;
      if (!currentStatus) {
        return { errorStatus: 404 as const, errorMessage: 'Order not found' };
      }
      if (currentStatus === 'PAID') {
        return { errorStatus: 400 as const, errorMessage: 'Order is already paid' };
      }
      if (currentStatus === 'CANCELLED') {
        return { errorStatus: 400 as const, errorMessage: 'Cannot pay a cancelled order' };
      }

      const order = await tx.order.findUnique({
        where: { id },
        select: {
          id: true,
          status: true,
          orderType: true,
          subtotal: true,
          discountAmount: true,
          deliveryFee: true,
          customerId: true,
          items: {
            select: {
              productVariantId: true,
              quantity: true,
              subtotal: true,
              productVariant: {
                select: {
                  product: {
                    select: {
                      category: { select: { isTaxable: true } },
                    },
                  },
                  recipes: {
                    take: 1,
                    select: {
                      items: {
                        select: {
                          ingredientId: true,
                          quantityRequired: true,
                          skipOnDineIn: true,
                        },
                      },
                    },
                  },
                },
              },
              modifiers: {
                select: {
                  modifierId: true,
                  modifier: {
                    select: {
                      ingredientId: true,
                      ingredientQuantity: true,
                    },
                  },
                },
              },
            },
          },
        },
      });

      if (!order) {
        return { errorStatus: 404 as const, errorMessage: 'Order not found' };
      }

      const taxableItems: TaxableLineItem[] = order.items.map((item) => ({
        lineTotal: Number(item.subtotal),
        isTaxable: item.productVariant.product.category.isTaxable,
      }));

      const itemsForDeduction = order.items.map((item) => ({
        productVariantId: item.productVariantId,
        quantity: item.quantity,
        recipe: item.productVariant.recipes[0]
          ? {
              items: item.productVariant.recipes[0].items.map((r) => ({
                ingredientId: r.ingredientId,
                quantityRequired: Number(r.quantityRequired),
                skipOnDineIn: Boolean(r.skipOnDineIn),
              })),
            }
          : null,
        modifiers: item.modifiers.map((m) => ({
          modifierId: m.modifierId,
          ingredientId: m.modifier.ingredientId,
          ingredientQuantity: m.modifier.ingredientQuantity ? Number(m.modifier.ingredientQuantity) : null,
        })),
      }));

      const settled = await settleOrderInTx(tx, {
        orderId: id,
        orderSubtotal: Number(order.subtotal),
        orderDiscountAmount: Number(order.discountAmount),
        taxableItems,
        deliveryFee: Number(order.deliveryFee ?? 0),
        orderCustomerId: order.customerId,
        orderType: order.orderType,
        itemsForDeduction,
        cashierId: req.user!.userId,
        paymentData: parsed.data,
      });

      if (settled.errorStatus) {
        return { errorStatus: settled.errorStatus, errorMessage: settled.errorMessage };
      }

      return { errorStatus: null, settled };
    },
    { maxWait: 10000, timeout: 15000 }
  );

  if (result.errorStatus) {
    return res.status(result.errorStatus).json({ error: result.errorMessage });
  }

  readyOrderIds.delete(id);
  collectedOrderIds.delete(id);
  bumpActiveOrdersVersion();
  bumpActiveShiftVersion();
  invalidateAnalyticsCache();

  return res.json({
    success: true,
    order: result.settled.paidOrder,
    loyalty: result.settled.loyalty,
    deductions: Object.fromEntries(result.settled.deductions),
  });
}

export async function markOrderReady(req: Request, res: Response) {
  const { id } = req.params;
  const ready = req.body?.ready !== false;

  const order = await prisma.order.findUnique({
    where: { id },
    select: { id: true, status: true },
  });

  if (!order) {
    return res.status(404).json({ error: 'Order not found' });
  }
  if (order.status !== 'PUNCHED') {
    readyOrderIds.delete(id);
    collectedOrderIds.delete(id);
    return res.status(400).json({ error: 'Only punched orders can be marked ready' });
  }

  if (ready) {
    readyOrderIds.add(id);
    collectedOrderIds.delete(id);
  } else {
    readyOrderIds.delete(id);
  }
  bumpActiveOrdersVersion();

  return res.json({ success: true, orderId: id, isReady: readyOrderIds.has(id) });
}

export async function markOrderCollected(req: Request, res: Response) {
  const { id } = req.params;

  const order = await prisma.order.findUnique({
    where: { id },
    select: { id: true, status: true },
  });

  if (!order) {
    return res.status(404).json({ error: 'Order not found' });
  }
  if (order.status !== 'PUNCHED') {
    readyOrderIds.delete(id);
    collectedOrderIds.delete(id);
    return res.status(400).json({ error: 'Only punched orders can be marked collected' });
  }

  readyOrderIds.delete(id);
  collectedOrderIds.add(id);
  bumpActiveOrdersVersion();

  return res.json({ success: true, orderId: id, isReady: false, isCollected: true });
}

export async function dispatchOrder(req: Request, res: Response) {
  const { id } = req.params;

  const order = await prisma.order.findUnique({
    where: { id },
    select: {
      id: true,
      status: true,
      orderType: true,
      fulfillmentType: true,
      dispatchedAt: true,
    },
  });

  if (!order) {
    return res.status(404).json({ error: 'Order not found' });
  }
  if (
    order.orderType !== OrderType.ONLINE ||
    order.fulfillmentType !== OnlineFulfillmentType.DELIVERY
  ) {
    return res.status(400).json({ error: 'Only online delivery orders can be dispatched' });
  }
  if (order.status !== OrderStatus.PUNCHED) {
    return res.status(400).json({ error: 'Only punched orders can be marked out for delivery' });
  }

  const updated = await prisma.order.update({
    where: { id },
    data: { dispatchedAt: order.dispatchedAt ?? new Date() },
    select: {
      id: true,
      status: true,
      orderType: true,
      fulfillmentType: true,
      dispatchedAt: true,
    },
  });

  bumpActiveOrdersVersion();

  return res.json({ success: true, order: updated });
}

export async function addOrderItems(req: Request, res: Response) {
  const { id } = req.params;
  const parsed = AddOrderItemsSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid items payload', details: parsed.error.issues });
  }

  const { items } = parsed.data;
  const uniqueVariantIds = [...new Set(items.map((i) => i.productVariantId))];
  const uniqueModifierIds = [...new Set(items.flatMap((i) => i.modifierIds))];

  const [variants, modifiers] = await Promise.all([
    prisma.productVariant.findMany({ where: { id: { in: uniqueVariantIds } } }),
    uniqueModifierIds.length > 0
      ? prisma.modifier.findMany({ where: { id: { in: uniqueModifierIds } } })
      : Promise.resolve([]),
  ]);

  const variantMap = new Map(variants.map((v) => [v.id, v]));
  const modifierMap = new Map(modifiers.map((m) => [m.id, m]));

  let addedSubtotal = 0;
  const orderItemsData: Array<{
    productVariantId: string;
    quantity: number;
    unitPrice: number;
    subtotal: number;
    notes?: string;
    modifiers: { create: Array<{ modifierId: string; extraPrice: number }> };
  }> = [];

  for (const item of items) {
    const variant = variantMap.get(item.productVariantId);
    if (!variant) {
      return res.status(400).json({ error: `Variant not found: ${item.productVariantId}` });
    }
    const modifiersExtra = item.modifierIds.reduce(
      (sum, modId) => sum + Number(modifierMap.get(modId)?.extraPrice || 0),
      0
    );
    const unitPrice = Number(variant.price) + modifiersExtra;
    const itemSubtotal = unitPrice * item.quantity;
    addedSubtotal += itemSubtotal;

    orderItemsData.push({
      productVariantId: variant.id,
      quantity: item.quantity,
      unitPrice,
      subtotal: itemSubtotal,
      notes: item.notes,
      modifiers: {
        create: item.modifierIds.map((modId) => ({
          modifierId: modId,
          extraPrice: Number(modifierMap.get(modId)?.extraPrice || 0),
        })),
      },
    });
  }

  const result = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Order" WHERE id = ${id} FOR UPDATE`;
    const existing = await tx.order.findUnique({ where: { id } });
    if (!existing) {
      return { errorStatus: 404 as const, errorMessage: 'Order not found' };
    }
    if (existing.status !== 'PUNCHED') {
      return { errorStatus: 400 as const, errorMessage: 'Only unpaid PUNCHED orders can be updated' };
    }

    const newSubtotal = Math.round((Number(existing.subtotal) + addedSubtotal) * 100) / 100;
    let newDiscountAmount = Number(existing.discountAmount);
    if (existing.promotionId) {
      const promo = await tx.promotion.findUnique({
        where: { id: existing.promotionId },
        select: { type: true, value: true, minOrderAmount: true, isActive: true },
      });
      if (promo && promo.type === 'PERCENTAGE') {
        const calc = DiscountService.calculateDiscount(newSubtotal, {
          type: promo.type,
          value: Number(promo.value),
          minOrderAmount: Number(promo.minOrderAmount),
          isActive: promo.isActive,
        });
        newDiscountAmount = calc.discountAmount;
      }
    }
    const newGrandTotal = Math.max(
      0,
      Math.round((newSubtotal - newDiscountAmount + Number(existing.deliveryFee ?? 0)) * 100) / 100
    );

    const updatedOrder = await tx.order.update({
      where: { id },
      data: {
        subtotal: newSubtotal,
        discountAmount: newDiscountAmount,
        grandTotal: newGrandTotal,
        kotPrintedAt: new Date(),
        items: { create: orderItemsData },
      },
      include: {
        items: {
          include: {
            productVariant: { include: { product: true } },
            modifiers: { include: { modifier: true } },
          },
        },
      },
    });

    return { updatedOrder };
  }, { maxWait: 10000, timeout: 15000 });

  if ('errorStatus' in result && result.errorStatus) {
    return res.status(result.errorStatus).json({ error: result.errorMessage });
  }

  readyOrderIds.delete(id);
  collectedOrderIds.delete(id);
  bumpActiveOrdersVersion();

  return res.json({
    order: { ...result.updatedOrder, isReady: false, isCollected: false },
  });
}

/**
 * Edit, replace, or remove items on an unpaid PUNCHED order before payment.
 * Allowed for COUNTER, SUPER_ADMIN, and WAITER.
 */
export async function editOrderItems(req: Request, res: Response) {
  const { id } = req.params;
  const parsed = EditOrderItemsSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.errors[0]?.message || 'Invalid order items' });
  }

  const { items, reason } = parsed.data;
  const variantIds = [...new Set(items.map((i) => i.productVariantId))];
  const allModifierIds = [...new Set(items.flatMap((i) => i.modifierIds))];

  const [variants, modifiers] = await Promise.all([
    prisma.productVariant.findMany({
      where: { id: { in: variantIds }, isActive: true, product: { isAvailable: true } },
    }),
    allModifierIds.length > 0
      ? prisma.modifier.findMany({ where: { id: { in: allModifierIds } } })
      : Promise.resolve([]),
  ]);

  const variantMap = new Map(variants.map((v) => [v.id, v]));
  const modifierMap = new Map(modifiers.map((m) => [m.id, m]));

  for (const item of items) {
    if (!variantMap.has(item.productVariantId)) {
      return res.status(400).json({ error: `Product variant ${item.productVariantId} is unavailable` });
    }
    for (const modId of item.modifierIds) {
      if (!modifierMap.has(modId)) {
        return res.status(400).json({ error: `Modifier ${modId} not found` });
      }
    }
  }

  const result = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Order" WHERE id = ${id} FOR UPDATE`;
    const existing = await tx.order.findUnique({
      where: { id },
      include: {
        items: {
          include: { modifiers: true },
        },
      },
    });
    if (!existing) {
      return { errorStatus: 404 as const, errorMessage: 'Order not found' };
    }
    if (existing.status !== 'PUNCHED') {
      return { errorStatus: 400 as const, errorMessage: 'Only unpaid PUNCHED orders can be edited' };
    }

    const existingItemMap = new Map(existing.items.map((item) => [item.id, item]));
    let newSubtotal = 0;

    const orderItemsData = items.map((item) => {
      const variant = variantMap.get(item.productVariantId)!;
      const modifiersExtra = item.modifierIds.reduce(
        (sum, modId) => sum + Number(modifierMap.get(modId)?.extraPrice || 0),
        0
      );
      const unitPrice = Number(variant.price) + modifiersExtra;
      const itemSubtotal = Math.round(unitPrice * item.quantity * 100) / 100;
      newSubtotal += itemSubtotal;

      let itemIsEdited = true;
      const prevItem = item.id ? existingItemMap.get(item.id) : undefined;
      if (prevItem) {
        const prevModIds = prevItem.modifiers.map((m) => m.modifierId).sort().join(',');
        const nextModIds = [...item.modifierIds].sort().join(',');
        const isIdentical =
          prevItem.productVariantId === item.productVariantId &&
          prevItem.quantity === item.quantity &&
          (prevItem.notes || null) === (item.notes || null) &&
          prevModIds === nextModIds;
        if (isIdentical) {
          itemIsEdited = prevItem.isEdited;
        }
      }

      return {
        productVariantId: variant.id,
        quantity: item.quantity,
        unitPrice,
        subtotal: itemSubtotal,
        notes: item.notes,
        isEdited: itemIsEdited,
        modifiers: {
          create: item.modifierIds.map((modId) => ({
            modifierId: modId,
            extraPrice: Number(modifierMap.get(modId)?.extraPrice || 0),
          })),
        },
      };
    });

    newSubtotal = Math.round(newSubtotal * 100) / 100;
    let newDiscountAmount = Math.min(Number(existing.discountAmount), newSubtotal);

    if (existing.promotionId) {
      const promo = await tx.promotion.findUnique({
        where: { id: existing.promotionId },
        select: { type: true, value: true, minOrderAmount: true, isActive: true },
      });
      if (promo && promo.type === 'PERCENTAGE') {
        const calc = DiscountService.calculateDiscount(newSubtotal, {
          type: promo.type,
          value: Number(promo.value),
          minOrderAmount: Number(promo.minOrderAmount),
          isActive: promo.isActive,
        });
        newDiscountAmount = calc.discountAmount;
      }
    }

    const newGrandTotal = Math.max(
      0,
      Math.round((newSubtotal - newDiscountAmount + Number(existing.deliveryFee ?? 0)) * 100) / 100
    );

    await tx.orderItem.deleteMany({ where: { orderId: id } });

    const updatedOrder = await tx.order.update({
      where: { id },
      data: {
        subtotal: newSubtotal,
        discountAmount: newDiscountAmount,
        grandTotal: newGrandTotal,
        isEdited: true,
        kotPrintedAt: new Date(),
        items: { create: orderItemsData },
      },
      include: ORDER_ITEMS_RESPONSE_SELECT,
    });

    await tx.orderAuditLog.create({
      data: {
        orderId: id,
        action: 'ORDER_EDITED',
        performedByUserId: req.user!.userId,
        reason: reason || 'Order items edited before payment',
      },
    });

    return { updatedOrder };
  }, { maxWait: 10000, timeout: 15000 });

  if ('errorStatus' in result && result.errorStatus) {
    return res.status(result.errorStatus).json({ error: result.errorMessage });
  }

  readyOrderIds.delete(id);
  collectedOrderIds.delete(id);
  bumpActiveOrdersVersion();

  return res.json({
    order: { ...result.updatedOrder, isReady: false, isCollected: false },
  });
}

export async function cancelOrder(req: Request, res: Response) {
  const { id } = req.params;
  const cancelParsed = CancelOrderSchema.safeParse(req.body);
  const rejectParsed = !cancelParsed.success ? RejectOnlineOrderSchema.safeParse(req.body) : null;
  if (!cancelParsed.success && !rejectParsed?.success) {
    return res.status(400).json({ error: 'Cancellation requires admin password and reason' });
  }

  let authorizedAdminId: string | null = null;
  let reason: string;

  if (cancelParsed.success) {
    reason = cancelParsed.data.reason;
    authorizedAdminId = await verifyAdminPasswordValue(cancelParsed.data.adminPassword);
    if (!authorizedAdminId) {
      return res.status(403).json({ error: 'Invalid admin password: Cancellation denied' });
    }
  } else if (rejectParsed?.success) {
    reason = rejectParsed.data.reason;
  } else {
    return res.status(400).json({ error: 'Cancellation requires admin password and reason' });
  }

  const order = await prisma.order.findUnique({
    where: { id },
    select: {
      id: true,
      status: true,
      orderType: true,
      customerId: true,
      items: {
        select: {
          productVariantId: true,
          quantity: true,
          subtotal: true,
          productVariant: {
            select: {
              product: {
                select: {
                  category: { select: { isTaxable: true } },
                },
              },
              recipes: {
                take: 1,
                select: {
                  items: {
                    select: {
                      ingredientId: true,
                      quantityRequired: true,
                      skipOnDineIn: true,
                    },
                  },
                },
              },
            },
          },
          modifiers: {
            select: {
              modifierId: true,
              modifier: {
                select: {
                  ingredientId: true,
                  ingredientQuantity: true,
                },
              },
            },
          },
        },
      },
    },
  });
  if (!order) {
    return res.status(404).json({ error: 'Order not found' });
  }

  if (order.status === 'CANCELLED') {
    return res.status(400).json({ error: 'Order is already cancelled' });
  }

  if (!authorizedAdminId && !(order.orderType === OrderType.ONLINE && order.status === OrderStatus.DRAFT)) {
    return res.status(400).json({ error: 'Cancellation requires admin password and reason' });
  }

  const wasPaid = order.status === 'PAID';
  const restorations = wasPaid
    ? RecipeDeductionService.calculateDeductions(
        order.items.map((item) => ({
          productVariantId: item.productVariantId,
          quantity: item.quantity,
          recipe: item.productVariant.recipes[0]
            ? {
                items: item.productVariant.recipes[0].items.map((r) => ({
                  ingredientId: r.ingredientId,
                  quantityRequired: Number(r.quantityRequired),
                  skipOnDineIn: Boolean(r.skipOnDineIn),
                })),
              }
            : null,
          modifiers: item.modifiers.map((m) => ({
            modifierId: m.modifierId,
            ingredientId: m.modifier.ingredientId,
            ingredientQuantity: m.modifier.ingredientQuantity ? Number(m.modifier.ingredientQuantity) : null,
          })),
        })),
        order.orderType
      )
    : new Map<string, number>();

  // Update order status, reverse stock & loyalty if PAID, and log audit
  const txResult = await prisma.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<Array<{ status: string; orderType: string }>>`
      SELECT status::text AS status, "orderType"::text AS "orderType" FROM "Order" WHERE id = ${id} FOR UPDATE
    `;
    const currentStatus = locked[0]?.status;
    const currentOrderType = locked[0]?.orderType;
    if (!currentStatus) {
      return { errorStatus: 404 as const, errorMessage: 'Order not found' };
    }
    if (currentStatus === 'CANCELLED') {
      return { errorStatus: 400 as const, errorMessage: 'Order is already cancelled' };
    }
    if (!authorizedAdminId && !(currentOrderType === OrderType.ONLINE && currentStatus === OrderStatus.DRAFT)) {
      return { errorStatus: 400 as const, errorMessage: 'Cancellation requires admin password and reason' };
    }

    if (currentStatus === 'PAID') {
      await Promise.all([
        batchUpdateIngredientStocks(tx, restorations, 1),
        order.customerId
          ? tx.$executeRaw`
              UPDATE "Customer"
              SET
                "totalVisits" = GREATEST(0, "totalVisits" - 1),
                "loyaltyPoints" = GREATEST(0, "loyaltyPoints" - 1),
                "updatedAt" = NOW()
              WHERE id = ${order.customerId}
            `
          : Promise.resolve(),
      ]);
    }

    const [cancelled] = await Promise.all([
      tx.order.update({
        where: { id },
        data: { status: 'CANCELLED', cancelReason: reason },
      }),
      tx.orderAuditLog.create({
        data: {
          orderId: id,
          action: 'ORDER_CANCELLED',
          performedByUserId: req.user!.userId,
          adminAuthorizedByUserId: authorizedAdminId,
          reason,
        },
      }),
    ]);

    return { errorStatus: null, cancelled };
  }, { maxWait: 10000, timeout: 15000 });

  if (txResult.errorStatus) {
    return res.status(txResult.errorStatus).json({ error: txResult.errorMessage });
  }

  readyOrderIds.delete(id);
  collectedOrderIds.delete(id);
  bumpActiveOrdersVersion();
  bumpActiveShiftVersion();
  if (wasPaid) {
    invalidateAnalyticsCache();
  }

  return res.json({ success: true, order: txResult.cancelled });
}

export async function getOrders(req: Request, res: Response) {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 25));
  const skip = (page - 1) * limit;
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
  const status = typeof req.query.status === 'string' ? req.query.status.toUpperCase() : 'ALL';
  const dateFilter = typeof req.query.date === 'string' ? req.query.date : 'all';
  const orderType = typeof req.query.orderType === 'string' ? req.query.orderType.toUpperCase() : 'ALL';
  const paymentMethod = typeof req.query.paymentMethod === 'string' ? req.query.paymentMethod.toUpperCase() : 'ALL';
  const sortByRaw = typeof req.query.sortBy === 'string' ? req.query.sortBy : 'createdAt';
  const sortOrder = req.query.sortOrder === 'asc' ? 'asc' : 'desc';

  const allowedSortFields = ['createdAt', 'grandTotal', 'invoiceNumber', 'dailyTokenNumber', 'customerName', 'status'] as const;
  const sortBy = allowedSortFields.includes(sortByRaw as any) ? sortByRaw : 'createdAt';

  const where: any = {};

  if (status !== 'ALL' && ['DRAFT', 'PUNCHED', 'PAID', 'CANCELLED'].includes(status)) {
    where.status = status;
  }

  if (orderType !== 'ALL' && ['DINE_IN', 'TAKEAWAY', 'ONLINE'].includes(orderType)) {
    where.orderType = orderType;
  }

  if (paymentMethod !== 'ALL' && ['CASH', 'CARD', 'DIGITAL', 'SPLIT'].includes(paymentMethod)) {
    where.paymentMethod = paymentMethod;
  }

  if (dateFilter === 'today') {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    where.createdAt = { gte: todayStart };
  }

  if (search) {
    const numericToken = Number(search.replace('#', ''));
    const orConditions: any[] = [
      { invoiceNumber: { contains: search, mode: 'insensitive' } },
      { customerName: { contains: search, mode: 'insensitive' } },
      { customerPhone: { contains: search, mode: 'insensitive' } },
      { tableNumber: { contains: search, mode: 'insensitive' } },
    ];
    if (!Number.isNaN(numericToken) && Number.isInteger(numericToken) && numericToken > 0) {
      orConditions.push({ dailyTokenNumber: numericToken });
    }
    where.OR = orConditions;
  }

  const [orders, total, loyaltyCfg] = await Promise.all([
    prisma.order.findMany({
      where,
      orderBy: { [sortBy]: sortOrder },
      skip,
      take: limit,
      select: {
        id: true,
        invoiceNumber: true,
        dailyTokenNumber: true,
        orderType: true,
        tableNumber: true,
        status: true,
        paymentMethod: true,
        customerName: true,
        customerPhone: true,
        subtotal: true,
        discountAmount: true,
        taxRate: true,
        taxAmount: true,
        grandTotal: true,
        amountPaidCash: true,
        amountPaidCard: true,
        amountPaidDigital: true,
        cashTendered: true,
        changeDue: true,
        kotPrintedAt: true,
        isEdited: true,
        paidAt: true,
        createdAt: true,
        customer: { select: { loyaltyPoints: true } },
        cashier: { select: { name: true } },
        createdByUser: { select: { name: true } },
        auditLogs: {
          orderBy: { timestamp: 'desc' },
          select: {
            id: true,
            action: true,
            reason: true,
            timestamp: true,
            performedBy: { select: { name: true } },
            adminAuthorizedBy: { select: { name: true } },
          },
        },
        items: {
          select: {
            id: true,
            quantity: true,
            unitPrice: true,
            subtotal: true,
            notes: true,
            isEdited: true,
            productVariant: {
              select: {
                name: true,
                product: { select: { name: true } },
              },
            },
            modifiers: {
              select: {
                modifier: { select: { name: true } },
              },
            },
          },
        },
      },
    }),
    prisma.order.count({ where }),
    getOrCreateLoyaltyConfig(),
  ]);

  const loyaltyTarget = loyaltyCfg.isEnabled ? loyaltyCfg.targetOrders : null;

  return res.json({
    orders: orders.map((o) => ({
      ...o,
      loyaltyTarget,
    })),
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  });
}

export async function getActiveOrders(req: Request, res: Response) {
  const sinceVersion = Number(req.query.sinceVersion);
  if (Number.isFinite(sinceVersion) && sinceVersion === activeOrdersVersion) {
    return res.json({ unchanged: true, version: activeOrdersVersion });
  }

  const orders = await prisma.order.findMany({
    where: {
      OR: [
        { status: 'PUNCHED' },
        { status: 'DRAFT', orderType: 'ONLINE' },
      ],
    },
    select: {
      id: true,
      status: true,
      invoiceNumber: true,
      dailyTokenNumber: true,
      orderType: true,
      fulfillmentType: true,
      tableNumber: true,
      customerName: true,
      customerPhone: true,
      deliveryAddress: true,
      deliveryNotes: true,
      deliveryFee: true,
      dispatchedAt: true,
      cancelReason: true,
      subtotal: true,
      discountAmount: true,
      discountType: true,
      discountValue: true,
      promotion: { select: { type: true, value: true } },
      grandTotal: true,
      kotPrintedAt: true,
      isEdited: true,
      createdAt: true,
      ...ORDER_ITEMS_RESPONSE_SELECT,
    },
    orderBy: { createdAt: 'desc' },
  });

  // Prune stale ready/collected IDs that are no longer PUNCHED
  const activeIdSet = new Set(orders.filter((o) => o.status === 'PUNCHED').map((o) => o.id));
  for (const rid of readyOrderIds) {
    if (!activeIdSet.has(rid)) readyOrderIds.delete(rid);
  }
  for (const cid of collectedOrderIds) {
    if (!activeIdSet.has(cid)) collectedOrderIds.delete(cid);
  }

  return res.json({
    unchanged: false,
    version: activeOrdersVersion,
    orders: orders.map((o) => ({
      ...o,
      isReady: readyOrderIds.has(o.id),
      isCollected: collectedOrderIds.has(o.id),
    })),
  });
}

export async function getShiftOrders(req: Request, res: Response) {
  const activeShift = await prisma.shift.findFirst({
    where: {
      status: 'OPEN',
    },
    select: { id: true },
    orderBy: { createdAt: 'desc' },
  });

  if (!activeShift) {
    return res.json({ orders: [] });
  }

  const orders = await prisma.order.findMany({
    where: { shiftId: activeShift.id },
    select: {
      id: true,
      status: true,
      invoiceNumber: true,
      dailyTokenNumber: true,
      orderType: true,
      fulfillmentType: true,
      tableNumber: true,
      deliveryAddress: true,
      deliveryNotes: true,
      deliveryFee: true,
      dispatchedAt: true,
      cancelReason: true,
      paymentMethod: true,
      subtotal: true,
      discountAmount: true,
      discountType: true,
      discountValue: true,
      promotion: { select: { type: true, value: true } },
      taxRate: true,
      taxAmount: true,
      grandTotal: true,
      amountPaidCash: true,
      amountPaidCard: true,
      amountPaidDigital: true,
      cashTendered: true,
      changeDue: true,
      isEdited: true,
      createdAt: true,
      items: {
        select: {
          id: true,
          quantity: true,
          unitPrice: true,
          subtotal: true,
          isEdited: true,
          productVariant: {
            select: {
              name: true,
              product: {
                select: {
                  name: true,
                  category: { select: { isTaxable: true } },
                },
              },
            },
          },
          modifiers: {
            select: {
              modifier: { select: { name: true } },
            },
          },
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  return res.json({ orders });
}

export async function getOrderPrintPayload(orderId: string): Promise<PrintOrderData | null> {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: {
      id: true,
      status: true,
      invoiceNumber: true,
      dailyTokenNumber: true,
      orderType: true,
      tableNumber: true,
      customerName: true,
      customerPhone: true,
      subtotal: true,
      discountAmount: true,
      discountType: true,
      discountValue: true,
      promotion: { select: { type: true, value: true } },
      deliveryFee: true,
      taxRate: true,
      taxAmount: true,
      grandTotal: true,
      paymentMethod: true,
      amountPaidCash: true,
      amountPaidCard: true,
      amountPaidDigital: true,
      cashTendered: true,
      changeDue: true,
      isEdited: true,
      createdAt: true,
      customer: { select: { loyaltyPoints: true } },
      createdByUser: { select: { name: true } },
      cashier: { select: { name: true } },
      items: {
        select: {
          quantity: true,
          unitPrice: true,
          subtotal: true,
          notes: true,
          isEdited: true,
          productVariant: {
            select: {
              name: true,
              product: {
                select: {
                  name: true,
                  category: { select: { isTaxable: true } },
                },
              },
            },
          },
          modifiers: {
            select: {
              modifier: { select: { name: true } },
            },
          },
        },
      },
    },
  });

  if (!order) return null;

  const loyaltyCfg = order.customer ? await getOrCreateLoyaltyConfig() : null;
  const deliveryFee = Number(order.deliveryFee ?? 0);
  const isUnpaid = order.status !== 'PAID';
  let dualTaxFields: {
    isUnpaid?: boolean;
    cashTaxRate?: number;
    cashTaxAmount?: number;
    cashTotal?: number;
    cardTaxRate?: number;
    cardTaxAmount?: number;
    cardTotal?: number;
  } = {};

  const taxableItems: TaxableLineItem[] = order.items.map((i) => ({
    lineTotal: Number(i.subtotal),
    isTaxable: i.productVariant.product.category.isTaxable,
  }));
  const taxableSummary = computeTaxableNetAmount(taxableItems, Number(order.discountAmount));

  if (isUnpaid) {
    const taxCfg = await getOrCreateTaxConfig();
    const cfg = {
      isEnabled: taxCfg.isEnabled,
      cashRate: Number(taxCfg.cashRate),
      cardRate: Number(taxCfg.cardRate),
    };
    const cashCalc = calculateTaxForOrder({
      items: taxableItems,
      discountAmount: Number(order.discountAmount),
      paymentMethod: 'CASH',
      config: cfg,
    });
    const cardCalc = calculateTaxForOrder({
      items: taxableItems,
      discountAmount: Number(order.discountAmount),
      paymentMethod: 'CARD',
      config: cfg,
    });
    dualTaxFields = {
      isUnpaid: true,
      cashTaxRate: cashCalc.taxRate,
      cashTaxAmount: cashCalc.taxAmount,
      cashTotal: Math.round((cashCalc.grandTotal + deliveryFee) * 100) / 100,
      cardTaxRate: cardCalc.taxRate,
      cardTaxAmount: cardCalc.taxAmount,
      cardTotal: Math.round((cardCalc.grandTotal + deliveryFee) * 100) / 100,
    };
  }

  return {
    ...dualTaxFields,
    invoiceNumber: order.invoiceNumber,
    dailyTokenNumber: order.dailyTokenNumber,
    orderType: order.orderType,
    tableNumber: order.tableNumber,
    cashierName: order.cashier?.name || undefined,
    waiterName: order.createdByUser?.name || undefined,
    customerName: order.customerName || undefined,
    customerPhone: order.customerPhone || undefined,
    taxableSubtotal: taxableSummary.hasNonTaxableItems ? taxableSummary.taxableNetAmount : undefined,
    items: order.items.map((i) => ({
      name: i.productVariant.product.name,
      variantName: i.productVariant.name,
      quantity: i.quantity,
      unitPrice: Number(i.unitPrice),
      subtotal: Number(i.subtotal),
      isTaxable: i.productVariant.product.category.isTaxable,
      modifiers: i.modifiers.map((m) => m.modifier.name),
      notes: i.notes || undefined,
      isEdited: i.isEdited,
    })),
    isEdited: order.isEdited,
    subtotal: Number(order.subtotal),
    discountAmount: Number(order.discountAmount),
    discountType: order.discountType ?? order.promotion?.type ?? null,
    discountValue:
      order.discountValue != null
        ? Number(order.discountValue)
        : order.promotion?.value != null
        ? Number(order.promotion.value)
        : null,
    deliveryFee,
    taxRate: Number(order.taxRate || 0),
    taxAmount: Number(order.taxAmount || 0),
    grandTotal: Number(order.grandTotal),
    paymentMethod: order.paymentMethod,
    amountPaidCash: order.amountPaidCash ? Number(order.amountPaidCash) : undefined,
    amountPaidCard: order.amountPaidCard ? Number(order.amountPaidCard) : undefined,
    amountPaidDigital: order.amountPaidDigital ? Number(order.amountPaidDigital) : undefined,
    cashTendered: order.cashTendered ? Number(order.cashTendered) : undefined,
    changeDue: order.changeDue ? Number(order.changeDue) : undefined,
    loyaltyPoints: order.customer ? order.customer.loyaltyPoints : undefined,
    loyaltyTarget: loyaltyCfg && loyaltyCfg.isEnabled ? loyaltyCfg.targetOrders : undefined,
    createdAt: order.createdAt.toISOString(),
  };
}

export async function getOrderKOTPrint(req: Request, res: Response) {
  const { id } = req.params;
  const width = (req.query.width === '58' ? 58 : 80) as PaperWidth;
  const printData = await getOrderPrintPayload(id);
  if (!printData) {
    return res.status(404).json({ error: 'Order not found' });
  }

  const binaryBuffer = EscPosGenerator.generateKOT(printData, width);
  const text = EscPosGenerator.generateTextKOT(printData, width);

  return res.json({
    success: true,
    width,
    text,
    escposBase64: binaryBuffer.toString('base64'),
    printData,
  });
}

export async function getOrderReceiptPrint(req: Request, res: Response) {
  const { id } = req.params;
  const width = (req.query.width === '58' ? 58 : 80) as PaperWidth;
  const printData = await getOrderPrintPayload(id);
  if (!printData) {
    return res.status(404).json({ error: 'Order not found' });
  }

  const binaryBuffer = EscPosGenerator.generateCustomerReceipt(printData, width);
  const text = EscPosGenerator.generateTextReceipt(printData, width);

  return res.json({
    success: true,
    width,
    text,
    escposBase64: binaryBuffer.toString('base64'),
    printData,
  });
}


