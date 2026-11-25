import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { UserRole } from '@fizz-and-brew/shared';
import { prisma } from '../db/prisma.js';

// In-memory telemetry cache for ultra-low latency (< 5ms response on refreshes)
let cachedAnalytics: { data: any; timestamp: number } | null = null;
const CACHE_TTL_MS = 8000; // 8 seconds TTL

export function invalidateAnalyticsCache() {
  cachedAnalytics = null;
}

export async function getShiftHistory(req: Request, res: Response) {
  const shifts = await prisma.shift.findMany({
    include: {
      user: {
        select: {
          id: true,
          name: true,
          username: true,
          role: true,
        },
      },
      movements: true,
      orders: {
        where: { status: 'PAID' },
        select: {
          grandTotal: true,
          amountPaidCash: true,
          amountPaidCard: true,
          amountPaidDigital: true,
        },
      },
    },
    orderBy: { createdAt: 'desc' },
    take: 50,
  });

  const formatted = shifts.map((s) => {
    const totalCashSales = s.orders.reduce((sum, o) => sum + Number(o.amountPaidCash), 0);
    const totalCardSales = s.orders.reduce((sum, o) => sum + Number(o.amountPaidCard), 0);
    const totalSales = s.orders.reduce((sum, o) => sum + Number(o.grandTotal), 0);

    const cashIn = s.movements
      .filter((m) => m.type === 'CASH_IN')
      .reduce((sum, m) => sum + Number(m.amount), 0);
    const cashOut = s.movements
      .filter((m) => m.type === 'CASH_OUT')
      .reduce((sum, m) => sum + Number(m.amount), 0);

    return {
      id: s.id,
      cashierName: s.user.name,
      cashierUsername: s.user.username,
      startTime: s.startTime,
      endTime: s.endTime,
      status: s.status,
      openingFloat: Number(s.openingFloat),
      cashSales: totalCashSales,
      cardSales: totalCardSales,
      totalSales,
      cashIn,
      cashOut,
      expectedCash: s.closingExpectedCash ? Number(s.closingExpectedCash) : null,
      countedCash: s.closingCountedCash ? Number(s.closingCountedCash) : null,
      variance: s.variance ? Number(s.variance) : null,
      notes: s.notes,
      movementsCount: s.movements.length,
      ordersCount: s.orders.length,
    };
  });

  return res.json({ shifts: formatted });
}

export async function getAnalyticsSummary(req: Request, res: Response) {
  // Return instantly from memory if cached within TTL
  if (cachedAnalytics && Date.now() - cachedAnalytics.timestamp < CACHE_TTL_MS) {
    return res.json(cachedAnalytics.data);
  }

  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  // Parallelize database queries to minimize latency over remote Neon DB
  const [todayOrders, ingredients, activeCashiersCount, activeShift] = await Promise.all([
    prisma.order.findMany({
      where: {
        status: 'PAID',
        createdAt: { gte: startOfDay },
      },
      select: {
        grandTotal: true,
        taxAmount: true,
        amountPaidCash: true,
        amountPaidCard: true,
      },
    }),
    prisma.ingredient.findMany({
      where: { isActive: true },
      select: {
        id: true,
        currentStock: true,
        lowStockThreshold: true,
      },
    }),
    prisma.shift.count({
      where: { status: 'OPEN' },
    }),
    prisma.shift.findFirst({
      where: { status: 'OPEN' },
      include: {
        user: { select: { id: true, name: true, username: true } },
        orders: {
          where: { status: 'PAID' },
          select: { grandTotal: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    }),
  ]);

  const totalRevenue = todayOrders.reduce((sum, o) => sum + Number(o.grandTotal), 0);
  const todayTaxCollected = todayOrders.reduce((sum, o) => sum + Number(o.taxAmount || 0), 0);
  const totalCash = todayOrders.reduce((sum, o) => sum + Number(o.amountPaidCash), 0);
  const totalCard = todayOrders.reduce((sum, o) => sum + Number(o.amountPaidCard), 0);

  let lowStockCount = 0;
  let negativeStockCount = 0;

  for (const ing of ingredients) {
    const cur = Number(ing.currentStock);
    const thr = Number(ing.lowStockThreshold);
    if (cur < 0) {
      negativeStockCount++;
      lowStockCount++;
    } else if (cur <= thr) {
      lowStockCount++;
    }
  }

  const formattedShift = activeShift
    ? {
        id: activeShift.id,
        cashierName: activeShift.user.name,
        cashierUsername: activeShift.user.username,
        startTime: activeShift.startTime,
        openingFloat: Number(activeShift.openingFloat),
        totalSales: activeShift.orders.reduce((sum, o) => sum + Number(o.grandTotal), 0),
        ordersCount: activeShift.orders.length,
      }
    : null;

  const summary = {
    totalRevenue,
    todayTaxCollected: Math.round(todayTaxCollected * 100) / 100,
    totalCash,
    totalCard,
    todayOrdersCount: todayOrders.length,
    lowStockCount,
    negativeStockCount,
    activeCashiersCount,
    totalIngredientsCount: ingredients.length,
    activeShift: formattedShift,
  };

  cachedAnalytics = { data: summary, timestamp: Date.now() };

  return res.json(summary);
}

export async function updateStaffUser(req: Request, res: Response) {
  const { id } = req.params;
  const { name, username, role, password } = req.body;

  if (!name || !username || !role) {
    return res.status(400).json({ error: 'Name, username, and role are required' });
  }

  // Prevent admin from demoting themselves from SUPER_ADMIN
  if (req.user!.userId === id && role !== UserRole.SUPER_ADMIN) {
    return res.status(400).json({ error: 'You cannot remove Super Admin role from your own account.' });
  }

  // Check if username is taken by another user
  const existing = await prisma.user.findFirst({
    where: {
      username: username.trim().toLowerCase(),
      NOT: { id },
    },
  });
  if (existing) {
    return res.status(400).json({ error: 'Username is already taken by another employee.' });
  }

  const updateData: any = {
    name: name.trim(),
    username: username.trim().toLowerCase(),
    role: role as UserRole,
  };

  if (password && password.trim()) {
    if (password.length < 4) {
      return res.status(400).json({ error: 'Password must be at least 4 characters long.' });
    }
    const salt = await bcrypt.genSalt(10);
    updateData.passwordHash = await bcrypt.hash(password, salt);
  }

  const updated = await prisma.user.update({
    where: { id },
    data: updateData,
    select: {
      id: true,
      name: true,
      username: true,
      role: true,
      isActive: true,
      createdAt: true,
    },
  });

  return res.json({ success: true, user: updated });
}

export async function toggleUserStatus(req: Request, res: Response) {
  const { id } = req.params;
  const { isActive } = req.body;

  // Review Focus 1: Prevent admin from deactivating their own account
  if (req.user!.userId === id && isActive === false) {
    return res.status(400).json({ error: 'You cannot deactivate your own account.' });
  }

  const updated = await prisma.user.update({
    where: { id },
    data: { isActive: Boolean(isActive) },
    select: {
      id: true,
      name: true,
      username: true,
      role: true,
      isActive: true,
    },
  });

  return res.json({ success: true, user: updated });
}

export async function adjustInventory(req: Request, res: Response) {
  const { ingredientId, quantityChange, type, reason } = req.body;

  if (!ingredientId || quantityChange === undefined || !type) {
    return res.status(400).json({ error: 'Missing required adjustment parameters' });
  }

  const numChange = Number(quantityChange);
  if (isNaN(numChange) || numChange === 0) {
    return res.status(400).json({ error: 'Quantity change must be a non-zero number' });
  }

  // Review Focus 3: Spoilage / Wastage requires mandatory reason
  if (type === 'WASTAGE_SPOILAGE' && (!reason || !reason.trim())) {
    return res.status(400).json({ error: 'A specific reason is required for wastage or spoilage logging.' });
  }

  // If type is WASTAGE_SPOILAGE and positive number passed, convert to negative deduction
  const delta = type === 'WASTAGE_SPOILAGE' ? -Math.abs(numChange) : numChange;

  const ingredient = await prisma.ingredient.findUnique({
    where: { id: ingredientId },
    include: { baseUnit: true },
  });

  if (!ingredient) {
    return res.status(404).json({ error: 'Ingredient not found' });
  }

  const updated = await prisma.ingredient.update({
    where: { id: ingredientId },
    data: {
      currentStock: {
        increment: delta,
      },
    },
    include: { baseUnit: true },
  });

  invalidateAnalyticsCache();

  return res.json({
    success: true,
    ingredient: {
      id: updated.id,
      name: updated.name,
      newStock: Number(updated.currentStock),
      unit: updated.baseUnit.symbol,
      type,
      reason,
    },
  });
}
