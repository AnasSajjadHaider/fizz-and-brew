import { Request, Response } from 'express';
import { prisma } from '../db/prisma.js';
import { ShiftAccountingService } from '../services/ShiftAccountingService.js';
import { OpenShiftSchema, CashMovementSchema, CloseShiftSchema } from '@fizz-and-brew/shared';

/**
 * Standardizes the Active Shift payload across openShift, getActiveShift, and login.
 * Guarantees UTC ISO timestamps and computes stale shift telemetry.
 */
export function formatActiveShift(shift: any) {
  if (!shift) return null;

  const orders = shift.orders || [];
  const movements = shift.movements || [];

  const cashSales = ShiftAccountingService.extractTotalCashSales(
    orders.map((o: any) => ({
      paymentMethod: o.paymentMethod || 'CASH',
      amountPaidCash: Number(o.amountPaidCash || 0),
      amountPaidCard: Number(o.amountPaidCard || 0),
      amountPaidDigital: Number(o.amountPaidDigital || 0),
    }))
  );

  const cardSales = orders.reduce((sum: number, o: any) => sum + Number(o.amountPaidCard || 0), 0);
  const digitalSales = orders.reduce((sum: number, o: any) => sum + Number(o.amountPaidDigital || 0), 0);
  const totalSales = cashSales + cardSales + digitalSales;

  const cashIn = movements
    .filter((m: any) => m.type === 'CASH_IN')
    .reduce((sum: number, m: any) => sum + Number(m.amount || 0), 0);

  const cashOut = movements
    .filter((m: any) => m.type === 'CASH_OUT')
    .reduce((sum: number, m: any) => sum + Number(m.amount || 0), 0);

  const expectedCash = ShiftAccountingService.calculateExpectedCash({
    openingFloat: Number(shift.openingFloat || 0),
    cashSales,
    cashIn,
    cashOut,
  });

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
    ordersCount: orders.length,
    nextTokenNumber: (shift.tokenCounter ?? 0) + 1,
    cashIn,
    cashOut,
    expectedCash,
    movements,
    durationHours: Math.round(durationHours * 10) / 10,
    isStale,
    status: shift.status,
  };
}

export async function openShift(req: Request, res: Response) {
  const parsed = OpenShiftSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid shift float payload', details: parsed.error.issues });
  }

  const userId = req.user!.userId;

  // Check if user already has an active open shift
  const existing = await prisma.shift.findFirst({
    where: { userId, status: 'OPEN' },
    orderBy: { createdAt: 'desc' },
  });
  if (existing) {
    return res.status(400).json({ error: 'You already have an open shift', shiftId: existing.id });
  }

  const shift = await prisma.shift.create({
    data: {
      userId,
      openingFloat: parsed.data.openingFloat,
      notes: parsed.data.notes,
      status: 'OPEN',
      startTime: new Date(),
    },
    include: {
      user: { select: { id: true, name: true, username: true } },
      movements: true,
      orders: {
        where: { status: 'PAID' },
        select: {
          paymentMethod: true,
          amountPaidCash: true,
          amountPaidCard: true,
          amountPaidDigital: true,
        },
      },
    },
  });

  const formatted = formatActiveShift(shift);
  return res.status(201).json({ shift: formatted, activeShift: formatted });
}

export async function getActiveShift(req: Request, res: Response) {
  const userId = req.user!.userId;

  const shift = await prisma.shift.findFirst({
    where: {
      status: 'OPEN',
      ...(req.user!.role === 'SUPER_ADMIN' ? {} : { userId }),
    },
    include: {
      user: { select: { id: true, name: true, username: true } },
      movements: true,
      orders: {
        where: { status: 'PAID' },
        select: {
          paymentMethod: true,
          amountPaidCash: true,
          amountPaidCard: true,
          amountPaidDigital: true,
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  if (!shift) {
    return res.json({ activeShift: null });
  }

  const counter = await prisma.systemCounter.findUnique({
    where: { id: 'ORDER_INVOICE' },
    select: { value: true },
  });
  const nextSeq = counter ? counter.value + 1 : 1000 + (await prisma.order.count()) + 1;

  const formatted = {
    ...formatActiveShift(shift),
    nextInvoiceNumber: `FB-${nextSeq}`,
  };
  return res.json({ activeShift: formatted });
}

export async function recordCashMovement(req: Request, res: Response) {
  const parsed = CashMovementSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid cash movement payload', details: parsed.error.issues });
  }

  const userId = req.user!.userId;
  const activeShift = await prisma.shift.findFirst({
    where: {
      status: 'OPEN',
      ...(req.user!.role === 'SUPER_ADMIN' ? {} : { userId }),
    },
    orderBy: { createdAt: 'desc' },
  });

  if (!activeShift) {
    return res.status(400).json({ error: 'No active shift found to record cash movement' });
  }

  const movement = await prisma.cashMovement.create({
    data: {
      shiftId: activeShift.id,
      userId,
      type: parsed.data.type,
      amount: parsed.data.amount,
      reason: parsed.data.reason,
    },
  });

  return res.status(201).json({ movement });
}

export async function closeShift(req: Request, res: Response) {
  const parsed = CloseShiftSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid shift closing payload', details: parsed.error.issues });
  }

  const userId = req.user!.userId;
  const shift = await prisma.shift.findFirst({
    where: {
      status: 'OPEN',
      ...(req.user!.role === 'SUPER_ADMIN' ? {} : { userId }),
    },
    include: {
      movements: true,
      orders: {
        where: { status: 'PAID' },
        select: {
          paymentMethod: true,
          amountPaidCash: true,
          amountPaidCard: true,
          amountPaidDigital: true,
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  if (!shift) {
    return res.status(400).json({ error: 'No active shift found to close' });
  }

  const cashSales = ShiftAccountingService.extractTotalCashSales(
    shift.orders.map((o) => ({
      paymentMethod: o.paymentMethod || 'CASH',
      amountPaidCash: Number(o.amountPaidCash),
      amountPaidCard: Number(o.amountPaidCard),
      amountPaidDigital: Number(o.amountPaidDigital),
    }))
  );

  const cashIn = shift.movements
    .filter((m) => m.type === 'CASH_IN')
    .reduce((sum, m) => sum + Number(m.amount), 0);

  const cashOut = shift.movements
    .filter((m) => m.type === 'CASH_OUT')
    .reduce((sum, m) => sum + Number(m.amount), 0);

  const reconciliation = ShiftAccountingService.reconcileShift({
    openingFloat: Number(shift.openingFloat),
    cashSales,
    cashIn,
    cashOut,
    countedCash: parsed.data.countedCash,
  });

  const updatedShift = await prisma.shift.update({
    where: { id: shift.id },
    data: {
      endTime: new Date(),
      closingCountedCash: reconciliation.countedCash,
      closingExpectedCash: reconciliation.expectedCash,
      variance: reconciliation.variance,
      notes: parsed.data.notes,
      status: 'CLOSED',
    },
  });

  return res.json({
    summary: {
      shiftId: updatedShift.id,
      openingFloat: Number(updatedShift.openingFloat),
      cashSales,
      cashIn,
      cashOut,
      expectedCash: reconciliation.expectedCash,
      countedCash: reconciliation.countedCash,
      variance: reconciliation.variance,
      varianceStatus: reconciliation.status,
    },
  });
}
