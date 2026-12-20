import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../db/prisma.js';
import { ShiftAccountingService } from '../services/ShiftAccountingService.js';
import { OpenShiftSchema, CashMovementSchema, CloseShiftSchema } from '@fizz-and-brew/shared';
import { invalidateAnalyticsCache } from '../services/analyticsCache.js';

let activeShiftVersion = 1;
export function bumpActiveShiftVersion() {
  activeShiftVersion += 1;
}

export interface ShiftOrderTotals {
  cashSales: number;
  cardSales: number;
  digitalSales: number;
  ordersCount: number;
}

/**
 * Standardizes the Active Shift payload across openShift, getActiveShift, and login.
 * Guarantees UTC ISO timestamps and computes stale shift telemetry.
 */
export function formatActiveShift(shift: any, orderTotals?: ShiftOrderTotals) {
  if (!shift) return null;

  const orders = shift.orders || [];
  const movements = shift.movements || [];

  const cashSales = orderTotals
    ? ShiftAccountingService.roundCurrency(orderTotals.cashSales)
    : ShiftAccountingService.extractTotalCashSales(
        orders.map((o: any) => ({
          paymentMethod: o.paymentMethod || 'CASH',
          amountPaidCash: Number(o.amountPaidCash || 0),
          amountPaidCard: Number(o.amountPaidCard || 0),
          amountPaidDigital: Number(o.amountPaidDigital || 0),
        }))
      );

  const cardSales = orderTotals
    ? ShiftAccountingService.roundCurrency(orderTotals.cardSales)
    : ShiftAccountingService.roundCurrency(
        orders.reduce((sum: number, o: any) => sum + Number(o.amountPaidCard || 0), 0)
      );
  const digitalSales = orderTotals
    ? ShiftAccountingService.roundCurrency(orderTotals.digitalSales)
    : ShiftAccountingService.roundCurrency(
        orders.reduce((sum: number, o: any) => sum + Number(o.amountPaidDigital || 0), 0)
      );
  const totalSales = ShiftAccountingService.roundCurrency(cashSales + cardSales + digitalSales);
  const ordersCount = orderTotals ? orderTotals.ordersCount : orders.length;

  const { cashIn, cashOut } = ShiftAccountingService.summarizeMovements(movements);

  const expectedCash = ShiftAccountingService.calculateExpectedCash({
    openingFloat: ShiftAccountingService.roundCurrency(Number(shift.openingFloat || 0)),
    cashSales,
    cashIn,
    cashOut,
  });

  const sortedMovements = [...movements]
    .sort((a: any, b: any) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime())
    .map((m: any) => ({
      ...m,
      amount: ShiftAccountingService.roundCurrency(Number(m.amount || 0)),
    }));

  const startTimeDate = new Date(shift.startTime || shift.createdAt);
  const durationMs = Math.max(0, Date.now() - startTimeDate.getTime());
  const durationHours = durationMs / 3600000;
  // Flag shifts older than 16 hours as stale/overdue
  const isStale = durationHours >= 16;

  return {
    id: shift.id,
    userId: shift.userId,
    cashier: shift.user?.name || 'Counter Cashier',
    cashierName: shift.user?.name || 'Counter Cashier',
    cashierUsername: shift.user?.username || '',
    startTime: startTimeDate.toISOString(),
    openingFloat: Number(shift.openingFloat || 0),
    cashSales,
    cardSales,
    digitalSales,
    totalSales,
    ordersCount,
    nextTokenNumber: (shift.tokenCounter ?? 0) + 1,
    cashIn,
    cashOut,
    expectedCash,
    movements: sortedMovements,
    durationHours: Math.round(durationHours * 10) / 10,
    isStale,
    status: shift.status,
  };
}

export async function getShiftPaidOrderTotals(shiftId: string): Promise<ShiftOrderTotals> {
  const agg = await prisma.order.aggregate({
    where: { shiftId, status: 'PAID' },
    _sum: {
      amountPaidCash: true,
      amountPaidCard: true,
      amountPaidDigital: true,
    },
    _count: { _all: true },
  });
  return {
    cashSales: Number(agg._sum.amountPaidCash || 0),
    cardSales: Number(agg._sum.amountPaidCard || 0),
    digitalSales: Number(agg._sum.amountPaidDigital || 0),
    ordersCount: agg._count._all,
  };
}

export async function getNextInvoicePreview(): Promise<string> {
  const counter = await prisma.systemCounter.findUnique({
    where: { id: 'ORDER_INVOICE' },
    select: { value: true },
  });
  if (counter) {
    return `FB-${counter.value + 1}`;
  }

  const rows = await prisma.$queryRaw<Array<{ maxSeq: number }>>`
    SELECT COALESCE(MAX(SUBSTRING("invoiceNumber" FROM 4)::int), 1000)::int AS "maxSeq"
    FROM "Order"
    WHERE "invoiceNumber" ~ '^FB-[0-9]+$'
  `;
  const maxExisting = Number(rows[0]?.maxSeq ?? 1000);
  return `FB-${Math.max(1000, maxExisting) + 1}`;
}

export async function openShift(req: Request, res: Response) {
  const parsed = OpenShiftSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid shift float payload', details: parsed.error.issues });
  }

  const userId = req.user!.userId;
  const openingFloat = ShiftAccountingService.roundCurrency(parsed.data.openingFloat);

  const result = await prisma.$transaction(async (tx) => {
    // Serialize concurrent openShift requests to prevent two shifts opening at the exact same second
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(987654321)`;

    const existing = await tx.shift.findFirst({
      where: { status: 'OPEN' },
      select: { id: true, userId: true, user: { select: { name: true } } },
      orderBy: { createdAt: 'desc' },
    });
    if (existing) {
      const ownerName = existing.userId === userId ? 'You already have' : `${existing.user?.name || 'Another cashier'} already has`;
      return {
        conflict: true as const,
        shiftId: existing.id,
        message: `${ownerName} an open shift. Close it before opening a new one.`,
      };
    }

    const shift = await tx.shift.create({
      data: {
        userId,
        openingFloat,
        notes: parsed.data.notes,
        status: 'OPEN',
        startTime: new Date(),
      },
      include: {
        user: { select: { id: true, name: true, username: true } },
      },
    });

    return { conflict: false as const, shift };
  });

  if (result.conflict) {
    return res.status(400).json({ error: result.message, shiftId: result.shiftId });
  }

  bumpActiveShiftVersion();
  invalidateAnalyticsCache();

  const nextInvoiceNumber = await getNextInvoicePreview();
  const formatted = {
    ...formatActiveShift(
      { ...result.shift, movements: [] },
      { cashSales: 0, cardSales: 0, digitalSales: 0, ordersCount: 0 }
    ),
    nextInvoiceNumber,
  };
  return res.status(201).json({ shift: formatted, activeShift: formatted, version: activeShiftVersion });
}

export async function getActiveShift(req: Request, res: Response) {
  const sinceVersion = Number(req.query.sinceVersion);
  if (Number.isFinite(sinceVersion) && sinceVersion === activeShiftVersion) {
    return res.json({ unchanged: true, version: activeShiftVersion });
  }

  const userId = req.user!.userId;

  const shift = await prisma.shift.findFirst({
    where: {
      status: 'OPEN',
      ...(req.user!.role === 'SUPER_ADMIN' || req.user!.role === 'WAITER' ? {} : { userId }),
    },
    include: {
      user: { select: { id: true, name: true, username: true } },
      movements: { orderBy: { createdAt: 'desc' } },
    },
    orderBy: { createdAt: 'desc' },
  });

  if (!shift) {
    return res.json({ unchanged: false, version: activeShiftVersion, activeShift: null });
  }

  const [orderTotals, nextInvoiceNumber] = await Promise.all([
    getShiftPaidOrderTotals(shift.id),
    getNextInvoicePreview(),
  ]);

  const formatted = {
    ...formatActiveShift(shift, orderTotals),
    nextInvoiceNumber,
  };
  return res.json({ unchanged: false, version: activeShiftVersion, activeShift: formatted });
}

export async function recordCashMovement(req: Request, res: Response) {
  const parsed = CashMovementSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid cash movement payload', details: parsed.error.issues });
  }

  const userId = req.user!.userId;
  const amount = ShiftAccountingService.roundCurrency(parsed.data.amount);
  if (amount <= 0) {
    return res.status(400).json({ error: 'Amount must be greater than zero' });
  }

  const result = await prisma.$transaction(async (tx) => {
    const activeShift = await tx.shift.findFirst({
      where: {
        status: 'OPEN',
        ...(req.user!.role === 'SUPER_ADMIN' ? {} : { userId }),
      },
      select: { id: true },
      orderBy: { createdAt: 'desc' },
    });

    if (!activeShift) {
      return { error: 'No active shift found to record cash movement', status: 400 as const };
    }

    // Lock Shift row to prevent concurrent CASH_OUT overdraw
    await tx.$queryRaw`SELECT id FROM "Shift" WHERE id = ${activeShift.id} FOR UPDATE`;

    const lockedShift = await tx.shift.findUnique({
      where: { id: activeShift.id },
      include: {
        user: { select: { id: true, name: true, username: true } },
        movements: true,
      },
    });
    if (!lockedShift || lockedShift.status !== 'OPEN') {
      return { error: 'No active shift found to record cash movement', status: 400 as const };
    }

    const orderAgg = await tx.order.aggregate({
      where: { shiftId: lockedShift.id, status: 'PAID' },
      _sum: {
        amountPaidCash: true,
        amountPaidCard: true,
        amountPaidDigital: true,
      },
      _count: { _all: true },
    });

    const orderTotals: ShiftOrderTotals = {
      cashSales: Number(orderAgg._sum.amountPaidCash || 0),
      cardSales: Number(orderAgg._sum.amountPaidCard || 0),
      digitalSales: Number(orderAgg._sum.amountPaidDigital || 0),
      ordersCount: orderAgg._count._all,
    };

    const { cashIn, cashOut } = ShiftAccountingService.summarizeMovements(
      lockedShift.movements.map((m) => ({ type: m.type, amount: Number(m.amount) }))
    );
    const currentExpectedCash = ShiftAccountingService.calculateExpectedCash({
      openingFloat: ShiftAccountingService.roundCurrency(Number(lockedShift.openingFloat || 0)),
      cashSales: ShiftAccountingService.roundCurrency(orderTotals.cashSales),
      cashIn,
      cashOut,
    });

    if (parsed.data.type === 'CASH_OUT' && amount > currentExpectedCash) {
      return {
        error: `Insufficient cash in drawer (Available: Rs. ${currentExpectedCash.toLocaleString()})`,
        status: 400 as const,
      };
    }

    const movement = await tx.cashMovement.create({
      data: {
        shiftId: lockedShift.id,
        userId,
        type: parsed.data.type,
        amount,
        reason: parsed.data.reason,
      },
    });

    const updatedShift = {
      ...lockedShift,
      movements: [...lockedShift.movements, movement],
    };

    return {
      status: 201 as const,
      movement,
      activeShift: formatActiveShift(updatedShift, orderTotals),
    };
  });

  if ('error' in result) {
    return res.status(result.status).json({ error: result.error });
  }

  bumpActiveShiftVersion();

  const nextInvoiceNumber = await getNextInvoicePreview();
  return res.status(201).json({
    movement: result.movement,
    activeShift: result.activeShift ? { ...result.activeShift, nextInvoiceNumber } : null,
  });
}

export async function closeShift(req: Request, res: Response) {
  const parsed = CloseShiftSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid shift closing payload', details: parsed.error.issues });
  }

  const userId = req.user!.userId;
  const countedCashInput = ShiftAccountingService.roundCurrency(parsed.data.countedCash);

  const result = await prisma.$transaction(async (tx) => {
    const shiftCandidate = await tx.shift.findFirst({
      where: {
        status: 'OPEN',
        ...(req.user!.role === 'SUPER_ADMIN' ? {} : { userId }),
      },
      select: { id: true },
      orderBy: { createdAt: 'desc' },
    });

    if (!shiftCandidate) {
      return { error: 'No active shift found to close', status: 400 as const };
    }

    // Lock Shift row so concurrent payment / cash movement cannot drift closingExpectedCash
    await tx.$queryRaw`SELECT id FROM "Shift" WHERE id = ${shiftCandidate.id} FOR UPDATE`;

    const shift = await tx.shift.findUnique({
      where: { id: shiftCandidate.id },
      include: {
        movements: { select: { type: true, amount: true } },
      },
    });

    if (!shift || shift.status !== 'OPEN') {
      return { error: 'No active shift found to close', status: 400 as const };
    }

    const force = parsed.data.force === true;
    if (!force) {
      const pendingOnlineOrdersCount = await tx.order.count({
        where: {
          shiftId: shift.id,
          orderType: 'ONLINE',
          status: 'DRAFT',
        },
      });
      if (pendingOnlineOrdersCount > 0) {
        return {
          error: `Cannot close shift with ${pendingOnlineOrdersCount} pending online order(s). Accept or reject them first, or force close.`,
          status: 409 as const,
          pendingOnlineOrdersCount,
        };
      }
    }

    const orderAgg = await tx.order.aggregate({
      where: { shiftId: shift.id, status: 'PAID' },
      _sum: { amountPaidCash: true },
    });

    const openingFloat = ShiftAccountingService.roundCurrency(Number(shift.openingFloat || 0));
    const cashSales = ShiftAccountingService.roundCurrency(Number(orderAgg._sum.amountPaidCash || 0));

    const { cashIn, cashOut } = ShiftAccountingService.summarizeMovements(
      shift.movements.map((m) => ({ type: m.type, amount: Number(m.amount) }))
    );

    const reconciliation = ShiftAccountingService.reconcileShift({
      openingFloat,
      cashSales,
      cashIn,
      cashOut,
      countedCash: countedCashInput,
    });

    const closedAt = new Date();
    const updated = await tx.shift.updateMany({
      where: { id: shift.id, status: 'OPEN' },
      data: {
        endTime: closedAt,
        closingCountedCash: reconciliation.countedCash,
        closingExpectedCash: reconciliation.expectedCash,
        variance: reconciliation.variance,
        notes: parsed.data.notes,
        status: 'CLOSED',
      },
    });

    if (updated.count === 0) {
      return { error: 'Shift was already closed', status: 409 as const };
    }

    return {
      status: 200 as const,
      summary: {
        shiftId: shift.id,
        openingFloat,
        cashSales,
        cashIn,
        cashOut,
        expectedCash: reconciliation.expectedCash,
        countedCash: reconciliation.countedCash,
        variance: reconciliation.variance,
        varianceStatus: reconciliation.status,
      },
    };
  });

  if ('error' in result) {
    return res.status(result.status).json({
      error: result.error,
      ...(result.pendingOnlineOrdersCount !== undefined
        ? { pendingOnlineOrdersCount: result.pendingOnlineOrdersCount }
        : {}),
    });
  }

  bumpActiveShiftVersion();
  invalidateAnalyticsCache();

  return res.json({ summary: result.summary });
}

const DeleteShiftSchema = z.object({
  adminPassword: z.string().min(1, 'Admin password is required'),
});

export async function deleteShift(req: Request, res: Response) {
  const shiftId = req.params.id;
  if (!shiftId) {
    return res.status(400).json({ error: 'Shift ID is required' });
  }

  const parsed = DeleteShiftSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Admin password is required' });
  }

  const userId = req.user?.userId;
  if (!userId) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const adminUser = await prisma.user.findUnique({ where: { id: userId } });
  if (!adminUser || !adminUser.isActive || adminUser.role !== 'SUPER_ADMIN') {
    return res.status(403).json({ error: 'Forbidden: SUPER_ADMIN access required' });
  }

  const passwordValid = await bcrypt.compare(parsed.data.adminPassword, adminUser.passwordHash);
  if (!passwordValid) {
    return res.status(401).json({ error: 'Invalid Admin password' });
  }

  const result = await prisma.$transaction(async (tx) => {
    const shift = await tx.shift.findUnique({
      where: { id: shiftId },
      select: { id: true, status: true },
    });

    if (!shift) {
      return { error: 'Shift not found', status: 404 as const };
    }

    if (shift.status === 'OPEN') {
      return { error: 'Cannot delete an active OPEN shift. Close the shift first.', status: 409 as const };
    }

    // Preserve sales and vendor ledger history by unlinking optional shiftId references
    await tx.order.updateMany({ where: { shiftId }, data: { shiftId: null } });
    await tx.vendorPayment.updateMany({ where: { shiftId }, data: { shiftId: null } });
    await tx.vendorReturn.updateMany({ where: { shiftId }, data: { shiftId: null } });

    // Remove cash movements belonging strictly to this shift
    await tx.cashMovement.deleteMany({ where: { shiftId } });

    await tx.shift.delete({ where: { id: shiftId } });
    return { status: 200 as const };
  });

  if ('error' in result) {
    return res.status(result.status).json({ error: result.error });
  }

  bumpActiveShiftVersion();
  invalidateAnalyticsCache();

  return res.json({ success: true, message: 'Shift deleted successfully' });
}
