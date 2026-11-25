import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { Prisma } from '@prisma/client';
import { prisma } from '../db/prisma.js';
import { RecipeDeductionService } from '../services/RecipeDeductionService.js';
import { DiscountService } from '../services/DiscountService.js';
import { EscPosGenerator, PaperWidth } from '../services/EscPosGenerator.js';
import { normalizePhone, getOrCreateLoyaltyConfig } from './loyaltyController.js';
import { getOrCreateTaxConfig, calculateTaxForPayment } from './taxController.js';
import { CreateOrderSchema, CollectPaymentSchema, CancelOrderSchema, UserRole, PrintOrderData } from '@fizz-and-brew/shared';

async function getNextInvoiceNumber(tx: Prisma.TransactionClient): Promise<string> {
  const counterId = 'ORDER_INVOICE';
  let nextVal: number;

  try {
    const updated = await tx.systemCounter.update({
      where: { id: counterId },
      data: { value: { increment: 1 } },
      select: { value: true },
    });
    nextVal = updated.value;
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2025') {
      const totalOrders = await tx.order.count();
      const initialVal = 1000 + totalOrders + 1;
      try {
        const created = await tx.systemCounter.create({
          data: { id: counterId, value: initialVal },
          select: { value: true },
        });
        nextVal = created.value;
      } catch (createErr) {
        if (createErr instanceof Prisma.PrismaClientKnownRequestError && createErr.code === 'P2002') {
          const updated = await tx.systemCounter.update({
            where: { id: counterId },
            data: { value: { increment: 1 } },
            select: { value: true },
          });
          nextVal = updated.value;
        } else {
          throw createErr;
        }
      }
    } else {
      throw err;
    }
  }

  const collision = await tx.order.findUnique({
    where: { invoiceNumber: `FB-${nextVal}` },
    select: { id: true },
  });

  if (collision) {
    const fbOrders = await tx.order.findMany({
      where: { invoiceNumber: { startsWith: 'FB-' } },
      select: { invoiceNumber: true },
    });
    const maxNum = fbOrders.reduce((max, o) => {
      const n = Number(o.invoiceNumber.replace('FB-', ''));
      return Number.isFinite(n) && n > max ? n : max;
    }, nextVal);
    nextVal = maxNum + 1;
    await tx.systemCounter.upsert({
      where: { id: counterId },
      update: { value: nextVal },
      create: { id: counterId, value: nextVal },
    });
  }

  return `FB-${nextVal}`;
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
  } = parsed.data;
  const userId = req.user!.userId;

  // Batch-fetch variants and modifiers in parallel (eliminates N+1 DB round-trips)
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

  let subtotal = 0;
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

    const unitPrice = Number(variant.price);
    const itemSubtotal = unitPrice * item.quantity;
    subtotal += itemSubtotal;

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
    // Find active cashier shift (Mandatory: orders cannot be created without an open register)
    const activeShift = await tx.shift.findFirst({
      where: { status: 'OPEN' },
      orderBy: { createdAt: 'desc' },
    });

    if (!activeShift) {
      return { noShift: true as const };
    }

    // Shift-scoped atomic token counter: resets to 1 only when a new shift opens,
    // so cafes operating past midnight never reset mid-shift.
    const updatedShift = await tx.shift.update({
      where: { id: activeShift.id },
      data: { tokenCounter: { increment: 1 } },
      select: { tokenCounter: true },
    });
    const dailyTokenNumber = updatedShift.tokenCounter;

    // Atomic sequential invoice number (FB-1001, FB-1002, ...)
    const invoiceNumber = await getNextInvoiceNumber(tx);

    // Calculate discount (either active Promotion OR manual Flat/% discount)
    let discountAmount = 0;
    let grandTotal = subtotal;
    let appliedPromotionId: string | undefined = undefined;

    if (promotionId) {
      const promo = await tx.promotion.findUnique({ where: { id: promotionId } });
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
      grandTotal = calc.finalTotal;
    }

    // Handle optional customer registration/lookup (normalized phone as unique ID)
    let customerId: string | undefined = undefined;
    let resolvedCustomerName = customerName;
    const cleanPhone = customerPhone ? normalizePhone(customerPhone) : '';
    if (cleanPhone) {
      let customer = await tx.customer.findUnique({ where: { phone: cleanPhone } });
      if (customer) {
        customerId = customer.id;
        // Once a customer's name is saved, never overwrite it
        if (customerName && !customer.name) {
          await tx.customer.update({
            where: { id: customer.id },
            data: { name: customerName },
          });
        }
        resolvedCustomerName = customer.name || customerName;
      } else {
        customer = await tx.customer.create({
          data: {
            phone: cleanPhone,
            name: customerName || null,
            totalVisits: 0,
            loyaltyPoints: 0,
            rewardsRedeemed: 0,
          },
        });
        customerId = customer.id;
      }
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
        status: 'DRAFT',
        subtotal,
        discountAmount,
        grandTotal,
        promotionId: appliedPromotionId,
        items: {
          create: orderItemsData,
        },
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

    return { noShift: false as const, order };
  }, { maxWait: 10000, timeout: 15000 });

  if ('noShift' in result && result.noShift) {
    return res.status(403).json({
      error: 'NO_ACTIVE_SHIFT',
      message: 'Cannot create order: No register shift is currently open. Please open a cashier shift first.',
    });
  }

  if ('errorStatus' in result && result.errorStatus) {
    return res.status(result.errorStatus).json({ error: result.errorMessage });
  }

  return res.status(201).json({ order: result.order });
}

export async function punchOrder(req: Request, res: Response) {
  const { id } = req.params;
  const order = await prisma.order.findUnique({ where: { id } });

  if (!order) {
    return res.status(404).json({ error: 'Order not found' });
  }

  const updated = await prisma.order.update({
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

  return res.json({ order: updated, message: 'KOT printed' });
}

export async function collectPayment(req: Request, res: Response) {
  const { id } = req.params;
  const parsed = CollectPaymentSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid payment payload', details: parsed.error.issues });
  }

  const order = await prisma.order.findUnique({
    where: { id },
    include: {
      items: {
        include: {
          productVariant: {
            include: {
              recipes: {
                include: { items: true },
              },
            },
          },
          modifiers: {
            include: { modifier: true },
          },
        },
      },
    },
  });

  if (!order) {
    return res.status(404).json({ error: 'Order not found' });
  }

  if (order.status === 'PAID') {
    return res.status(400).json({ error: 'Order is already paid' });
  }

  const { paymentMethod, amountPaidCash, amountPaidCard, amountPaidDigital, cashTendered } = parsed.data;
  const changeDue = cashTendered && cashTendered > amountPaidCash ? cashTendered - amountPaidCash : 0;

  // 1. Calculate ingredient deductions across all items & modifiers
  const itemsForDeduction = order.items.map((item) => ({
    productVariantId: item.productVariantId,
    quantity: item.quantity,
    recipe: item.productVariant.recipes[0]
      ? {
          items: item.productVariant.recipes[0].items.map((r) => ({
            ingredientId: r.ingredientId,
            quantityRequired: Number(r.quantityRequired),
          })),
        }
      : null,
    modifiers: item.modifiers.map((m) => ({
      modifierId: m.modifierId,
      ingredientId: m.modifier.ingredientId,
      ingredientQuantity: m.modifier.ingredientQuantity ? Number(m.modifier.ingredientQuantity) : null,
    })),
  }));

  const deductions = RecipeDeductionService.calculateDeductions(itemsForDeduction);

  // 2. Atomic Database Transaction: Update Order + Deduct Inventory Stock
  const result = await prisma.$transaction(async (tx) => {
    // A. Update inventory stock for each deducted ingredient in parallel
    await Promise.all(
      Array.from(deductions.entries()).map(([ingredientId, qtyToDeduct]) =>
        tx.ingredient.update({
          where: { id: ingredientId },
          data: {
            currentStock: {
              decrement: qtyToDeduct,
            },
          },
        })
      )
    );

    // B. Calculate SRB Split Tax & Mark Order as PAID
    const taxCfg = await getOrCreateTaxConfig(tx);
    const netAmount = Math.max(0, Number(order.subtotal) - Number(order.discountAmount));
    const taxCalc = calculateTaxForPayment(
      netAmount,
      paymentMethod,
      {
        isEnabled: taxCfg.isEnabled,
        cashRate: Number(taxCfg.cashRate),
        cardRate: Number(taxCfg.cardRate),
      },
      amountPaidCard,
      amountPaidCash
    );

    const finalCash = paymentMethod === 'CASH' ? taxCalc.grandTotal : amountPaidCash;
    const finalCard = paymentMethod === 'CARD' ? taxCalc.grandTotal : amountPaidCard;
    const finalChangeDue =
      cashTendered && cashTendered > finalCash ? Math.round((cashTendered - finalCash) * 100) / 100 : 0;

    const paidOrder = await tx.order.update({
      where: { id },
      data: {
        status: 'PAID',
        cashierId: req.user!.userId,
        paymentMethod,
        taxRate: taxCalc.taxRate,
        taxAmount: taxCalc.taxAmount,
        grandTotal: taxCalc.grandTotal,
        amountPaidCash: finalCash,
        amountPaidCard: finalCard,
        amountPaidDigital,
        cashTendered,
        changeDue: finalChangeDue,
        paidAt: new Date(),
      },
    });

    // C. Award or reset Customer Loyalty points atomically on PAID order
    let loyaltySummary: {
      loyaltyPoints: number;
      targetOrders: number;
      completed: boolean;
    } | null = null;

    if (order.customerId) {
      const loyaltyCfg = await getOrCreateLoyaltyConfig(tx);
      const customer = await tx.customer.findUnique({
        where: { id: order.customerId },
        select: { id: true, loyaltyPoints: true },
      });
      if (customer) {
        if (loyaltyCfg.isEnabled) {
          const completesTarget = customer.loyaltyPoints + 1 >= loyaltyCfg.targetOrders;
          await tx.customer.update({
            where: { id: customer.id },
            data: completesTarget
              ? {
                  totalVisits: { increment: 1 },
                  loyaltyPoints: 0,
                  rewardsRedeemed: { increment: 1 },
                }
              : {
                  totalVisits: { increment: 1 },
                  loyaltyPoints: { increment: 1 },
                },
          });
          loyaltySummary = {
            loyaltyPoints: completesTarget ? loyaltyCfg.targetOrders : customer.loyaltyPoints + 1,
            targetOrders: loyaltyCfg.targetOrders,
            completed: completesTarget,
          };
        } else {
          await tx.customer.update({
            where: { id: customer.id },
            data: { totalVisits: { increment: 1 } },
          });
        }
      }
    }

    return { paidOrder, loyalty: loyaltySummary };
  }, { maxWait: 10000, timeout: 15000 });

  return res.json({
    success: true,
    order: result.paidOrder,
    loyalty: result.loyalty,
    deductions: Object.fromEntries(deductions),
  });
}

export async function cancelOrder(req: Request, res: Response) {
  const { id } = req.params;
  const parsed = CancelOrderSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Cancellation requires admin password and reason' });
  }

  const { reason, adminPassword } = parsed.data;

  // Verify Admin password
  const admins = await prisma.user.findMany({
    where: { role: UserRole.SUPER_ADMIN, isActive: true },
  });

  let authorizedAdmin = null;
  for (const admin of admins) {
    const isMatch = await bcrypt.compare(adminPassword, admin.passwordHash);
    if (isMatch) {
      authorizedAdmin = admin;
      break;
    }
  }

  if (!authorizedAdmin) {
    return res.status(403).json({ error: 'Invalid admin password: Cancellation denied' });
  }

  const order = await prisma.order.findUnique({
    where: { id },
    include: {
      items: {
        include: {
          productVariant: {
            include: {
              recipes: {
                include: { items: true },
              },
            },
          },
          modifiers: {
            include: { modifier: true },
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
                })),
              }
            : null,
          modifiers: item.modifiers.map((m) => ({
            modifierId: m.modifierId,
            ingredientId: m.modifier.ingredientId,
            ingredientQuantity: m.modifier.ingredientQuantity ? Number(m.modifier.ingredientQuantity) : null,
          })),
        }))
      )
    : new Map<string, number>();

  // Update order status, reverse stock & loyalty if PAID, and log audit
  const updated = await prisma.$transaction(async (tx) => {
    if (wasPaid) {
      await Promise.all(
        Array.from(restorations.entries()).map(([ingredientId, qtyToRestore]) =>
          tx.ingredient.update({
            where: { id: ingredientId },
            data: { currentStock: { increment: qtyToRestore } },
          })
        )
      );

      if (order.customerId) {
        const cust = await tx.customer.findUnique({
          where: { id: order.customerId },
          select: { totalVisits: true, loyaltyPoints: true },
        });
        if (cust) {
          await tx.customer.update({
            where: { id: order.customerId },
            data: {
              totalVisits: Math.max(0, cust.totalVisits - 1),
              loyaltyPoints: Math.max(0, cust.loyaltyPoints - 1),
            },
          });
        }
      }
    }

    const cancelled = await tx.order.update({
      where: { id },
      data: { status: 'CANCELLED' },
    });

    await tx.orderAuditLog.create({
      data: {
        orderId: id,
        action: 'ORDER_CANCELLED',
        performedByUserId: req.user!.userId,
        adminAuthorizedByUserId: authorizedAdmin.id,
        reason,
      },
    });

    return cancelled;
  }, { maxWait: 10000, timeout: 15000 });

  return res.json({ success: true, order: updated });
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
        createdAt: true,
        customer: { select: { loyaltyPoints: true } },
        cashier: { select: { name: true } },
        createdByUser: { select: { name: true } },
        items: {
          select: {
            id: true,
            quantity: true,
            unitPrice: true,
            subtotal: true,
            notes: true,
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
  const orders = await prisma.order.findMany({
    where: {
      status: { in: ['DRAFT', 'PUNCHED'] },
    },
    include: {
      items: {
        include: {
          productVariant: { include: { product: true } },
          modifiers: { include: { modifier: true } },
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
      invoiceNumber: true,
      dailyTokenNumber: true,
      orderType: true,
      tableNumber: true,
      customerName: true,
      customerPhone: true,
      subtotal: true,
      discountAmount: true,
      taxRate: true,
      taxAmount: true,
      grandTotal: true,
      paymentMethod: true,
      amountPaidCash: true,
      amountPaidCard: true,
      amountPaidDigital: true,
      cashTendered: true,
      changeDue: true,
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
  });

  if (!order) return null;

  const loyaltyCfg = order.customer ? await getOrCreateLoyaltyConfig() : null;

  return {
    invoiceNumber: order.invoiceNumber,
    dailyTokenNumber: order.dailyTokenNumber,
    orderType: order.orderType,
    tableNumber: order.tableNumber,
    cashierName: order.cashier?.name || undefined,
    waiterName: order.createdByUser?.name || undefined,
    customerName: order.customerName || undefined,
    customerPhone: order.customerPhone || undefined,
    items: order.items.map((i) => ({
      name: i.productVariant.product.name,
      variantName: i.productVariant.name,
      quantity: i.quantity,
      unitPrice: Number(i.unitPrice),
      subtotal: Number(i.subtotal),
      modifiers: i.modifiers.map((m) => m.modifier.name),
      notes: i.notes || undefined,
    })),
    subtotal: Number(order.subtotal),
    discountAmount: Number(order.discountAmount),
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


