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

  const cardSales = ShiftAccountingService.roundCurrency(
    orders.reduce((sum: number, o: any) => sum + Number(o.amountPaidCard || 0), 0)
  );
  const digitalSales = ShiftAccountingService.roundCurrency(
    orders.reduce((sum: number, o: any) => sum + Number(o.amountPaidDigital || 0), 0)
  );
  const totalSales = ShiftAccountingService.roundCurrency(cashSales + cardSales + digitalSales);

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
    ordersCount: orders.length,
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

export async function getNextInvoicePreview(): Promise<string> {
  const [counter, fbOrders] = await Promise.all([
    prisma.systemCounter.findUnique({
      where: { id: 'ORDER_INVOICE' },
      select: { value: true },
    }),
    prisma.order.findMany({
      where: { invoiceNumber: { startsWith: 'FB-' } },
      select: { invoiceNumber: true },
    }),
  ]);
  const maxExisting = fbOrders.reduce((max, o) => {
    const n = Number(o.invoiceNumber.replace('FB-', ''));
    return Number.isFinite(n) && n > max ? n : max;
  }, 1000);
  const counterNext = counter ? counter.value + 1 : 1001;
  const nextSeq = Math.max(counterNext, maxExisting + 1);
  return `FB-${nextSeq}`;
}

export async function openShift(req: Request, res: Response) {
  const parsed = OpenShiftSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid shift float payload', details: parsed.error.issues });
  }

  const userId = req.user!.userId;
  const openingFloat = ShiftAccountingService.roundCurrency(parsed.data.openingFloat);

  const result = await prisma.$transaction(async (tx) => {
    const existing = await tx.shift.findFirst({
      where: { status: 'OPEN' },
      include: { user: { select: { name: true } } },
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

    return { conflict: false as const, shift };
  });

  if (result.conflict) {
    return res.status(400).json({ error: result.message, shiftId: result.shiftId });
  }

  const nextInvoiceNumber = await getNextInvoicePreview();
  const formatted = {
    ...formatActiveShift(result.shift),
    nextInvoiceNumber,
  };
  return res.status(201).json({ shift: formatted, activeShift: formatted });
}

export async function getActiveShift(req: Request, res: Response) {
  const userId = req.user!.userId;

  const shift = await prisma.shift.findFirst({
    where: {
      status: 'OPEN',
      ...(req.user!.role === 'SUPER_ADMIN' || req.user!.role === 'WAITER' ? {} : { userId }),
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

  const nextInvoiceNumber = await getNextInvoicePreview();

  const formatted = {
    ...formatActiveShift(shift),
    nextInvoiceNumber,
  };
  return res.json({ activeShift: formatted });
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

    if (!activeShift) {
      return { error: 'No active shift found to record cash movement', status: 400 as const };
    }

    const cashSales = ShiftAccountingService.extractTotalCashSales(
      activeShift.orders.map((o) => ({
        paymentMethod: o.paymentMethod || 'CASH',
        amountPaidCash: Number(o.amountPaidCash || 0),
        amountPaidCard: Number(o.amountPaidCard || 0),
        amountPaidDigital: Number(o.amountPaidDigital || 0),
      }))
    );
    const { cashIn, cashOut } = ShiftAccountingService.summarizeMovements(
      activeShift.movements.map((m) => ({ type: m.type, amount: Number(m.amount) }))
    );
    const currentExpectedCash = ShiftAccountingService.calculateExpectedCash({
      openingFloat: ShiftAccountingService.roundCurrency(Number(activeShift.openingFloat || 0)),
      cashSales,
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
        shiftId: activeShift.id,
        userId,
        type: parsed.data.type,
        amount,
        reason: parsed.data.reason,
      },
    });

    const updatedShift = {
      ...activeShift,
      movements: [...activeShift.movements, movement],
    };

    return {
      status: 201 as const,
      movement,
      activeShift: formatActiveShift(updatedShift),
    };
  });

  if ('error' in result) {
    return res.status(result.status).json({ error: result.error });
  }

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
    const shift = await tx.shift.findFirst({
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
      return { error: 'No active shift found to close', status: 400 as const };
    }

    const openingFloat = ShiftAccountingService.roundCurrency(Number(shift.openingFloat || 0));
    const cashSales = ShiftAccountingService.extractTotalCashSales(
      shift.orders.map((o) => ({
        paymentMethod: o.paymentMethod || 'CASH',
        amountPaidCash: Number(o.amountPaidCash),
        amountPaidCard: Number(o.amountPaidCard),
        amountPaidDigital: Number(o.amountPaidDigital),
      }))
    );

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
    return res.status(result.status).json({ error: result.error });
  }

  return res.json({ summary: result.summary });
}
