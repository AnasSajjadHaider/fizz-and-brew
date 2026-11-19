import { Request, Response } from 'express';
import { prisma } from '../db/prisma.js';
import { ShiftAccountingService } from '../services/ShiftAccountingService.js';
import { OpenShiftSchema, CashMovementSchema, CloseShiftSchema } from '@fizz-and-brew/shared';

export async function openShift(req: Request, res: Response) {
  const parsed = OpenShiftSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid shift float payload', details: parsed.error.issues });
  }

  const userId = req.user!.userId;

  // Check if cashier already has an active shift
  const existing = await prisma.shift.findFirst({
    where: { userId, status: 'OPEN' },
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
    },
  });

  return res.status(201).json({ shift });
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

  // Calculate live expected cash
  const cashSales = ShiftAccountingService.extractTotalCashSales(
    shift.orders.map((o) => ({
      paymentMethod: o.paymentMethod || 'CASH',
      amountPaidCash: Number(o.amountPaidCash),
      amountPaidCard: Number(o.amountPaidCard),
      amountPaidDigital: Number(o.amountPaidDigital),
    }))
  );

  const cardSales = shift.orders.reduce((sum, o) => sum + Number(o.amountPaidCard), 0);
  const digitalSales = shift.orders.reduce((sum, o) => sum + Number(o.amountPaidDigital), 0);
  const totalSales = cashSales + cardSales + digitalSales;

  const cashIn = shift.movements
    .filter((m) => m.type === 'CASH_IN')
    .reduce((sum, m) => sum + Number(m.amount), 0);

  const cashOut = shift.movements
    .filter((m) => m.type === 'CASH_OUT')
    .reduce((sum, m) => sum + Number(m.amount), 0);

  const expectedCash = ShiftAccountingService.calculateExpectedCash({
    openingFloat: Number(shift.openingFloat),
    cashSales,
    cashIn,
    cashOut,
  });

  return res.json({
    activeShift: {
      id: shift.id,
      cashier: shift.user.name,
      cashierUsername: shift.user.username,
      startTime: shift.startTime,
      openingFloat: Number(shift.openingFloat),
      cashSales,
      cardSales,
      totalSales,
      ordersCount: shift.orders.length,
      cashIn,
      cashOut,
      expectedCash,
      movements: shift.movements,
    },
  });
}

export async function recordCashMovement(req: Request, res: Response) {
  const parsed = CashMovementSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid cash movement payload', details: parsed.error.issues });
  }

  const userId = req.user!.userId;
  const activeShift = await prisma.shift.findFirst({
    where: { userId, status: 'OPEN' },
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

