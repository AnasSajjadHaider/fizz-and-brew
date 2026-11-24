import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { prisma } from '../db/prisma.js';
import { RecipeDeductionService } from '../services/RecipeDeductionService.js';
import { EscPosGenerator, PaperWidth } from '../services/EscPosGenerator.js';
import { CreateOrderSchema, CollectPaymentSchema, CancelOrderSchema, UserRole, PrintOrderData } from '@fizz-and-brew/shared';

export async function createOrder(req: Request, res: Response) {
  const parsed = CreateOrderSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid order payload', details: parsed.error.issues });
  }

  const { orderType, tableNumber, customerName, customerPhone, items } = parsed.data;
  const userId = req.user!.userId;

  // Find active cashier shift (Mandatory: orders cannot be created without an open register)
  const activeShift = await prisma.shift.findFirst({
    where: { status: 'OPEN' },
    orderBy: { createdAt: 'desc' },
  });

  if (!activeShift) {
    return res.status(403).json({
      error: 'NO_ACTIVE_SHIFT',
      message: 'Cannot create order: No register shift is currently open. Please open a cashier shift first.',
    });
  }

  // Calculate daily token number (resets to 1 each day)
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

  const todayOrdersCount = await prisma.order.count({
    where: { createdAt: { gte: todayStart } },
  });
  const dailyTokenNumber = todayOrdersCount + 1;

  // Compact sequential invoice number: FB-1001, FB-1002, ...
  const totalOrdersCount = await prisma.order.count();
  const seq = 1000 + totalOrdersCount + 1;
  let invoiceNumber = `FB-${seq}`;
  const existingInv = await prisma.order.findUnique({ where: { invoiceNumber }, select: { id: true } });
  if (existingInv) {
    invoiceNumber = `FB-${seq}-${String(Date.now()).slice(-3)}`;
  }

  // Handle optional customer registration/lookup
  let customerId = undefined;
  if (customerPhone) {
    let customer = await prisma.customer.findUnique({ where: { phone: customerPhone } });
    if (customer) {
      customerId = customer.id;
      await prisma.customer.update({
        where: { id: customer.id },
        data: {
          totalVisits: { increment: 1 },
          name: customerName || customer.name,
        },
      });
    } else {
      customer = await prisma.customer.create({
        data: {
          phone: customerPhone,
          name: customerName,
          totalVisits: 1,
        },
      });
      customerId = customer.id;
    }
  }

  // Calculate subtotal from database variant prices
  let subtotal = 0;
  const orderItemsData = [];

  for (const item of items) {
    const variant = await prisma.productVariant.findUnique({
      where: { id: item.productVariantId },
    });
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
        create: await Promise.all(
          item.modifierIds.map(async (modId) => {
            const mod = await prisma.modifier.findUnique({ where: { id: modId } });
            return {
              modifierId: modId,
              extraPrice: Number(mod?.extraPrice || 0),
            };
          })
        ),
      },
    });
  }

  const order = await prisma.order.create({
    data: {
      invoiceNumber,
      dailyTokenNumber,
      orderType,
      tableNumber,
      customerId,
      customerName,
      customerPhone,
      shiftId: activeShift?.id,
      createdByUserId: userId,
      status: 'DRAFT',
      subtotal,
      discountAmount: 0,
      grandTotal: subtotal,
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

  return res.status(201).json({ order });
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
    // A. Update inventory stock for each deducted ingredient (soft warning/negative allowed)
    for (const [ingredientId, qtyToDeduct] of deductions.entries()) {
      await tx.ingredient.update({
        where: { id: ingredientId },
        data: {
          currentStock: {
            decrement: qtyToDeduct,
          },
        },
      });
    }

    // B. Mark Order as PAID
    const paidOrder = await tx.order.update({
      where: { id },
      data: {
        status: 'PAID',
        cashierId: req.user!.userId,
        paymentMethod,
        amountPaidCash,
        amountPaidCard,
        amountPaidDigital,
        cashTendered,
        changeDue,
        paidAt: new Date(),
      },
    });

    return paidOrder;
  });

  return res.json({
    success: true,
    order: result,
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

  const order = await prisma.order.findUnique({ where: { id } });
  if (!order) {
    return res.status(404).json({ error: 'Order not found' });
  }

  // Update order status and log audit
  const updated = await prisma.$transaction(async (tx) => {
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
  });

  return res.json({ success: true, order: updated });
}

export async function getOrders(req: Request, res: Response) {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 25));
  const skip = (page - 1) * limit;
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
  const status = typeof req.query.status === 'string' ? req.query.status.toUpperCase() : 'ALL';
  const dateFilter = typeof req.query.date === 'string' ? req.query.date : 'all';

  const where: any = {};

  if (status !== 'ALL' && ['DRAFT', 'PUNCHED', 'PAID', 'CANCELLED'].includes(status)) {
    where.status = status;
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

  const [orders, total] = await Promise.all([
    prisma.order.findMany({
      where,
      orderBy: { createdAt: 'desc' },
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
        grandTotal: true,
        amountPaidCash: true,
        amountPaidCard: true,
        amountPaidDigital: true,
        cashTendered: true,
        changeDue: true,
        createdAt: true,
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
  ]);

  return res.json({
    orders,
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
      grandTotal: true,
      paymentMethod: true,
      amountPaidCash: true,
      amountPaidCard: true,
      amountPaidDigital: true,
      cashTendered: true,
      changeDue: true,
      createdAt: true,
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
    grandTotal: Number(order.grandTotal),
    paymentMethod: order.paymentMethod,
    amountPaidCash: order.amountPaidCash ? Number(order.amountPaidCash) : undefined,
    amountPaidCard: order.amountPaidCard ? Number(order.amountPaidCard) : undefined,
    amountPaidDigital: order.amountPaidDigital ? Number(order.amountPaidDigital) : undefined,
    cashTendered: order.cashTendered ? Number(order.cashTendered) : undefined,
    changeDue: order.changeDue ? Number(order.changeDue) : undefined,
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


