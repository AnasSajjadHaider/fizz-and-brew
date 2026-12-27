import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import {
  UserRole,
  CreateIngredientSchema,
  DeleteIngredientSchema,
  CreateSupplierSchema,
  AdjustInventorySchema,
  UpsertRecipeSchema,
} from '@fizz-and-brew/shared';
import { prisma } from '../db/prisma.js';
import { ShiftAccountingService } from '../services/ShiftAccountingService.js';
import { RecipeDeductionService } from '../services/RecipeDeductionService.js';
import { VendorNarrationService } from '../services/VendorNarrationService.js';
import {
  getCachedAnalytics,
  setCachedAnalytics,
  invalidateAnalyticsCache,
  menuCache,
} from '../services/analyticsCache.js';
import { invalidateUserAuthCache } from '../middleware/auth.js';
import {
  HttpError,
  handleControllerError,
  getNextVendorDocNumber,
  appendVendorLedgerEntry,
  assertAndRecordCashDrawerMovement,
  lockActiveSupplier,
  lockAndFetchActiveIngredients,
  batchAdjustIngredientStock,
  updateSupplierAccountingStats,
} from './vendorController.js';

export { invalidateAnalyticsCache };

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
      movements: {
        include: {
          user: { select: { name: true } },
        },
        orderBy: { createdAt: 'desc' },
      },
    },
    orderBy: { createdAt: 'desc' },
    take: 50,
  });

  const shiftIds = shifts.map((s) => s.id);
  const orderGroups =
    shiftIds.length > 0
      ? await prisma.order.groupBy({
        by: ['shiftId'],
        where: { shiftId: { in: shiftIds }, status: 'PAID' },
        _sum: {
          grandTotal: true,
          amountPaidCash: true,
          amountPaidCard: true,
          amountPaidDigital: true,
        },
        _count: { _all: true },
      })
      : [];

  const orderAggMap = new Map(orderGroups.map((g) => [g.shiftId, g]));

  const formatted = shifts.map((s) => {
    const agg = orderAggMap.get(s.id);
    const totalCashSales = ShiftAccountingService.roundCurrency(Number(agg?._sum.amountPaidCash || 0));
    const totalCardSales = ShiftAccountingService.roundCurrency(Number(agg?._sum.amountPaidCard || 0));
    const totalDigitalSales = ShiftAccountingService.roundCurrency(Number(agg?._sum.amountPaidDigital || 0));
    const totalSales = ShiftAccountingService.roundCurrency(Number(agg?._sum.grandTotal || 0));

    const { cashIn, cashOut } = ShiftAccountingService.summarizeMovements(
      s.movements.map((m) => ({ type: m.type, amount: Number(m.amount) }))
    );

    return {
      id: s.id,
      cashierName: s.user.name,
      cashierUsername: s.user.username,
      startTime: s.startTime,
      endTime: s.endTime,
      status: s.status,
      openingFloat: ShiftAccountingService.roundCurrency(Number(s.openingFloat)),
      cashSales: totalCashSales,
      cardSales: totalCardSales,
      digitalSales: totalDigitalSales,
      totalSales,
      cashIn,
      cashOut,
      expectedCash: s.closingExpectedCash !== null && s.closingExpectedCash !== undefined ? Number(s.closingExpectedCash) : null,
      countedCash: s.closingCountedCash !== null && s.closingCountedCash !== undefined ? Number(s.closingCountedCash) : null,
      variance: s.variance !== null && s.variance !== undefined ? Number(s.variance) : null,
      notes: s.notes,
      movementsCount: s.movements.length,
      movements: s.movements.map((m) => ({
        id: m.id,
        type: m.type,
        amount: ShiftAccountingService.roundCurrency(Number(m.amount)),
        reason: m.reason,
        userName: m.user?.name || 'Staff',
        createdAt: m.createdAt,
      })),
      ordersCount: agg?._count._all ?? 0,
    };
  });

  return res.json({ shifts: formatted });
}

const AnalyticsPeriodSchema = z.enum(['today', 'week', 'month', 'year', 'all']).default('today');
type AnalyticsPeriod = z.infer<typeof AnalyticsPeriodSchema>;

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function getPeriodStartDate(period: AnalyticsPeriod): Date | null {
  const now = new Date();
  if (period === 'all') return null;

  const start = new Date(now);
  start.setHours(0, 0, 0, 0);

  if (period === 'today') return start;

  if (period === 'week') {
    const day = start.getDay();
    const diffToMonday = day === 0 ? 6 : day - 1;
    start.setDate(start.getDate() - diffToMonday);
    return start;
  }

  if (period === 'month') {
    start.setDate(1);
    return start;
  }

  // 'year'
  start.setMonth(0, 1);
  return start;
}

function getTrendGranularity(period: AnalyticsPeriod): 'hour' | 'week' | 'month' | 'year' | 'day' {
  if (period === 'today') return 'hour';
  if (period === 'week') return 'week';
  if (period === 'month') return 'month';
  if (period === 'year') return 'year';
  return 'day';
}

function buildSalesTrendSeries(
  period: AnalyticsPeriod,
  rows: Array<{ bucketKey: string; revenue: string | number; ordersCount: number }>,
  startDate: Date | null
): Array<{ label: string; revenue: number; ordersCount: number }> {
  const map = new Map<string, { revenue: number; ordersCount: number }>();

  const pad2 = (n: number) => String(n).padStart(2, '0');
  const toDayKey = (d: Date) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  const toMonthKey = (d: Date) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`;
  const toHourKey = (d: Date) => `${toDayKey(d)}T${pad2(d.getHours())}`;

  for (const r of rows) {
    map.set(r.bucketKey, {
      revenue: round2(Number(r.revenue || 0)),
      ordersCount: Number(r.ordersCount || 0),
    });
  }

  const now = new Date();
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const series: Array<{ label: string; revenue: number; ordersCount: number }> = [];

  if (period === 'today' && startDate) {
    for (let h = 0; h < 24; h++) {
      const d = new Date(startDate);
      d.setHours(h, 0, 0, 0);
      const hit = map.get(toHourKey(d));
      series.push({
        label: `${pad2(h)}:00`,
        revenue: hit?.revenue ?? 0,
        ordersCount: hit?.ordersCount ?? 0,
      });
    }
    return series;
  }

  if (period === 'week') {
    // Show at least last 12 weeks (up to 52 weeks if older data exists)
    const currentWeekStart = getPeriodStartDate('week')!;
    const minDefaultStart = new Date(currentWeekStart);
    minDefaultStart.setDate(minDefaultStart.getDate() - 11 * 7);

    let firstWeekStart = minDefaultStart;
    if (rows.length > 0) {
      const [y, m, d] = rows[0].bucketKey.split('-').map(Number);
      const earliest = new Date(y, m - 1, d);
      if (earliest < firstWeekStart) {
        const cap = new Date(currentWeekStart);
        cap.setDate(cap.getDate() - 51 * 7);
        firstWeekStart = earliest > cap ? earliest : cap;
      }
    }

    const cursor = new Date(firstWeekStart);
    while (cursor <= currentWeekStart) {
      const key = toDayKey(cursor);
      const hit = map.get(key);
      series.push({
        label: `${cursor.getDate()} ${monthNames[cursor.getMonth()]}`,
        revenue: hit?.revenue ?? 0,
        ordersCount: hit?.ordersCount ?? 0,
      });
      cursor.setDate(cursor.getDate() + 7);
    }
    return series;
  }

  if (period === 'month') {
    // Show at least last 12 months (up to 36 months if older data exists)
    const currentMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const minDefaultStart = new Date(now.getFullYear(), now.getMonth() - 11, 1);

    let firstMonthStart = minDefaultStart;
    if (rows.length > 0) {
      const [y, m] = rows[0].bucketKey.split('-').map(Number);
      const earliest = new Date(y, m - 1, 1);
      if (earliest < firstMonthStart) {
        const cap = new Date(now.getFullYear(), now.getMonth() - 35, 1);
        firstMonthStart = earliest > cap ? earliest : cap;
      }
    }

    const cursor = new Date(firstMonthStart);
    while (cursor <= currentMonthStart) {
      const key = toMonthKey(cursor);
      const hit = map.get(key);
      series.push({
        label: `${monthNames[cursor.getMonth()]} ${String(cursor.getFullYear()).slice(-2)}`,
        revenue: hit?.revenue ?? 0,
        ordersCount: hit?.ordersCount ?? 0,
      });
      cursor.setMonth(cursor.getMonth() + 1);
    }
    return series;
  }

  if (period === 'year') {
    const currentYear = now.getFullYear();
    let startYear = currentYear - 2;
    if (rows.length > 0) {
      const earliestYear = Number(rows[0].bucketKey);
      if (Number.isFinite(earliestYear) && earliestYear < startYear) {
        startYear = earliestYear;
      }
    }
    for (let yr = startYear; yr <= currentYear; yr++) {
      const hit = map.get(String(yr));
      series.push({
        label: String(yr),
        revenue: hit?.revenue ?? 0,
        ordersCount: hit?.ordersCount ?? 0,
      });
    }
    return series;
  }

  // 'all' — daily history (at least last 14 days, up to 90 days if older data exists)
  const todayStart = new Date(now);
  todayStart.setHours(0, 0, 0, 0);
  const minDefaultDay = new Date(todayStart);
  minDefaultDay.setDate(minDefaultDay.getDate() - 13);

  let firstDay = minDefaultDay;
  if (rows.length > 0) {
    const [y, m, d] = rows[0].bucketKey.split('-').map(Number);
    const earliest = new Date(y, m - 1, d);
    if (earliest < firstDay) {
      const cap = new Date(todayStart);
      cap.setDate(cap.getDate() - 89);
      firstDay = earliest > cap ? earliest : cap;
    }
  }

  const cursor = new Date(firstDay);
  while (cursor <= todayStart) {
    const key = toDayKey(cursor);
    const hit = map.get(key);
    series.push({
      label: `${cursor.getDate()} ${monthNames[cursor.getMonth()]}`,
      revenue: hit?.revenue ?? 0,
      ordersCount: hit?.ordersCount ?? 0,
    });
    cursor.setDate(cursor.getDate() + 1);
  }
  return series;
}

export async function getAnalyticsSummary(req: Request, res: Response) {
  const parsed = AnalyticsPeriodSchema.safeParse(req.query.period);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid period. Expected today, week, month, year, or all.' });
  }
  const period = parsed.data;

  // Return instantly from memory if cached within TTL
  const cached = getCachedAnalytics(period);
  if (cached) {
    return res.json(cached);
  }

  const startDate = getPeriodStartDate(period);
  const orderDateFilter = startDate ? { createdAt: { gte: startDate } } : {};
  const paymentDateFilter = startDate ? { paymentDate: { gte: startDate } } : {};
  const topItemsDateClause = startDate
    ? Prisma.sql`AND o."createdAt" >= ${startDate}`
    : Prisma.empty;
  const trendGranularity = getTrendGranularity(period);
  const serverTz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const localTsExpr = Prisma.sql`("createdAt" AT TIME ZONE 'UTC') AT TIME ZONE ${serverTz}`;
  const trendBucketExpr =
    trendGranularity === 'hour'
      ? Prisma.sql`to_char(${localTsExpr}, 'YYYY-MM-DD"T"HH24')`
      : trendGranularity === 'week'
      ? Prisma.sql`to_char(DATE_TRUNC('week', ${localTsExpr}), 'YYYY-MM-DD')`
      : trendGranularity === 'month'
      ? Prisma.sql`to_char(${localTsExpr}, 'YYYY-MM')`
      : trendGranularity === 'year'
      ? Prisma.sql`to_char(${localTsExpr}, 'YYYY')`
      : Prisma.sql`to_char(${localTsExpr}, 'YYYY-MM-DD')`;
  const trendStartDate = (() => {
    if (period === 'today' && startDate) return startDate;
    const d = new Date();
    if (period === 'week' || period === 'all') {
      d.setDate(d.getDate() - 90);
      return d;
    }
    if (period === 'month') {
      d.setDate(d.getDate() - 366);
      return d;
    }
    // 'year' — cap at 3 years
    d.setFullYear(d.getFullYear() - 3, 0, 1);
    d.setHours(0, 0, 0, 0);
    return d;
  })();
  const trendDateClause = Prisma.sql`AND "createdAt" >= ${trendStartDate}`;

  // Parallelize database aggregates to minimize payload & latency over remote Neon DB
  const [
    periodAgg,
    ingStatsRows,
    activeCashiersCount,
    activeShift,
    supplierPayableAgg,
    vendorPaymentAgg,
    topItemRows,
    salesTrendRows,
    onlineChannelRows,
    channelRows,
    peakHourRows,
    deadItemRows,
  ] = await Promise.all([
    prisma.order.aggregate({
      where: {
        status: 'PAID',
        ...orderDateFilter,
      },
      _sum: {
        grandTotal: true,
        taxAmount: true,
        discountAmount: true,
        amountPaidCash: true,
        amountPaidCard: true,
        amountPaidDigital: true,
      },
      _count: { _all: true },
    }),
    prisma.$queryRaw<Array<{ total: number; low_stock: number; negative_stock: number }>>`
      SELECT
        COUNT(*)::int AS total,
        COUNT(*) FILTER (WHERE "currentStock" <= "lowStockThreshold")::int AS low_stock,
        COUNT(*) FILTER (WHERE "currentStock" < 0)::int AS negative_stock
      FROM "Ingredient"
      WHERE "isActive" = true
    `,
    prisma.shift.count({
      where: { status: 'OPEN' },
    }),
    prisma.shift.findFirst({
      where: { status: 'OPEN' },
      select: {
        id: true,
        startTime: true,
        openingFloat: true,
        user: { select: { name: true, username: true } },
      },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.supplier.aggregate({
      where: { isActive: true, currentBalance: { gt: 0 } },
      _sum: { currentBalance: true },
      _count: { _all: true },
    }),
    prisma.vendorPayment.aggregate({
      where: paymentDateFilter,
      _sum: { amount: true },
      _count: { _all: true },
    }),
    prisma.$queryRaw<
      Array<{ productName: string; variantName: string; quantitySold: number; revenue: string | number }>
    >(Prisma.sql`
      SELECT
        p.name AS "productName",
        pv.name AS "variantName",
        SUM(oi.quantity)::int AS "quantitySold",
        COALESCE(SUM(oi.subtotal), 0)::numeric(12,2) AS "revenue"
      FROM "OrderItem" oi
      INNER JOIN "Order" o ON o.id = oi."orderId"
      INNER JOIN "ProductVariant" pv ON pv.id = oi."productVariantId"
      INNER JOIN "Product" p ON p.id = pv."productId"
      WHERE o.status = 'PAID'
        ${topItemsDateClause}
      GROUP BY p.id, p.name, pv.id, pv.name
      ORDER BY "quantitySold" DESC, "revenue" DESC
      LIMIT 5
    `),
    prisma.$queryRaw<
      Array<{ bucketKey: string; revenue: string | number; ordersCount: number }>
    >(Prisma.sql`
      SELECT
        ${trendBucketExpr} AS "bucketKey",
        COALESCE(SUM("grandTotal"), 0)::numeric(12,2) AS "revenue",
        COUNT(*)::int AS "ordersCount"
      FROM "Order"
      WHERE status = 'PAID'
        ${trendDateClause}
      GROUP BY 1
      ORDER BY 1 ASC
    `),
    prisma.$queryRaw<
      Array<{ onlineOrdersCount: number; buddyRevenue: string | number; onlineDirectRevenue: string | number }>
    >(Prisma.sql`
      SELECT
        COUNT(DISTINCT o.id)::int AS "onlineOrdersCount",
        COALESCE(SUM(CASE WHEN oi."addedViaBuddy" = true THEN oi.subtotal ELSE 0 END), 0)::numeric(12,2) AS "buddyRevenue",
        COALESCE(SUM(CASE WHEN oi."addedViaBuddy" = false THEN oi.subtotal ELSE 0 END), 0)::numeric(12,2) AS "onlineDirectRevenue"
      FROM "OrderItem" oi
      INNER JOIN "Order" o ON o.id = oi."orderId"
      WHERE o.status = 'PAID'
        AND o."orderType" = 'ONLINE'
        ${topItemsDateClause}
    `),
    prisma.order.groupBy({
      by: ['orderType'],
      where: {
        status: 'PAID',
        ...orderDateFilter,
      },
      _sum: { grandTotal: true },
      _count: { _all: true },
    }),
    prisma.$queryRaw<
      Array<{ hour: number; ordersCount: number; revenue: string | number }>
    >(Prisma.sql`
      SELECT
        EXTRACT(HOUR FROM (${localTsExpr}))::int AS "hour",
        COUNT(*)::int AS "ordersCount",
        COALESCE(SUM("grandTotal"), 0)::numeric(12,2) AS "revenue"
      FROM "Order" o
      WHERE o.status = 'PAID'
        ${topItemsDateClause}
      GROUP BY 1
      ORDER BY 1 ASC
    `),
    prisma.$queryRaw<
      Array<{
        variantId: string;
        productName: string;
        variantName: string;
        categoryName: string;
        price: string | number;
        quantitySold: number;
        revenue: string | number;
      }>
    >(Prisma.sql`
      SELECT
        pv.id AS "variantId",
        p.name AS "productName",
        pv.name AS "variantName",
        c.name AS "categoryName",
        pv.price::numeric(12,2) AS "price",
        COALESCE(SUM(oi.quantity), 0)::int AS "quantitySold",
        COALESCE(SUM(oi.subtotal), 0)::numeric(12,2) AS "revenue"
      FROM "ProductVariant" pv
      INNER JOIN "Product" p ON p.id = pv."productId"
      INNER JOIN "Category" c ON c.id = p."categoryId"
      LEFT JOIN (
        SELECT oi."productVariantId", oi.quantity, oi.subtotal
        FROM "OrderItem" oi
        INNER JOIN "Order" o ON o.id = oi."orderId"
        WHERE o.status = 'PAID'
          ${topItemsDateClause}
      ) oi ON oi."productVariantId" = pv.id
      WHERE p."isActive" = true
        AND pv."isActive" = true
      GROUP BY pv.id, p.name, pv.name, c.name, pv.price
      ORDER BY "quantitySold" ASC, c.name ASC, p.name ASC, pv.name ASC
    `),
  ]);

  const activeShiftAgg = activeShift
    ? await prisma.order.aggregate({
      where: { shiftId: activeShift.id, status: 'PAID' },
      _sum: { grandTotal: true },
      _count: { _all: true },
    })
    : null;

  const ingStats = ingStatsRows[0] || { total: 0, low_stock: 0, negative_stock: 0 };
  const onlineStats = onlineChannelRows[0] || { onlineOrdersCount: 0, buddyRevenue: 0, onlineDirectRevenue: 0 };

  const formattedShift = activeShift
    ? {
      id: activeShift.id,
      cashierName: activeShift.user.name,
      cashierUsername: activeShift.user.username,
      startTime: activeShift.startTime,
      openingFloat: Number(activeShift.openingFloat),
      totalSales: Number(activeShiftAgg?._sum.grandTotal || 0),
      ordersCount: activeShiftAgg?._count._all ?? 0,
    }
    : null;

  const totalRevenue = round2(Number(periodAgg._sum.grandTotal || 0));
  const taxCollected = round2(Number(periodAgg._sum.taxAmount || 0));
  const netSales = round2(Math.max(0, totalRevenue - taxCollected));

  const summary = {
    period,
    totalRevenue,
    netSales,
    taxCollected,
    todayTaxCollected: taxCollected,
    totalDiscounts: round2(Number(periodAgg._sum.discountAmount || 0)),
    totalCash: round2(Number(periodAgg._sum.amountPaidCash || 0)),
    totalCard: round2(Number(periodAgg._sum.amountPaidCard || 0)),
    totalDigital: round2(Number(periodAgg._sum.amountPaidDigital || 0)),
    ordersCount: periodAgg._count._all,
    todayOrdersCount: periodAgg._count._all,
    lowStockCount: Number(ingStats.low_stock || 0),
    negativeStockCount: Number(ingStats.negative_stock || 0),
    activeCashiersCount,
    totalIngredientsCount: Number(ingStats.total || 0),
    vendorPayable: round2(Number(supplierPayableAgg._sum.currentBalance || 0)),
    payableVendorsCount: supplierPayableAgg._count._all,
    vendorPaid: round2(Number(vendorPaymentAgg._sum.amount || 0)),
    vendorPaymentsCount: vendorPaymentAgg._count._all,
    topItems: topItemRows.map((row) => ({
      productName: row.productName,
      variantName: row.variantName,
      quantitySold: Number(row.quantitySold),
      revenue: round2(Number(row.revenue || 0)),
    })),
    salesTrend: buildSalesTrendSeries(period, salesTrendRows, startDate),
    activeShift: formattedShift,
    onlineOrdersCount: Number(onlineStats.onlineOrdersCount || 0),
    buddyRevenue: round2(Number(onlineStats.buddyRevenue || 0)),
    onlineDirectRevenue: round2(Number(onlineStats.onlineDirectRevenue || 0)),
    channelSummary: (['DINE_IN', 'TAKEAWAY', 'ONLINE'] as const).map((type) => {
      const hit = channelRows.find((r) => r.orderType === type);
      return {
        orderType: type,
        ordersCount: hit?._count._all ?? 0,
        revenue: round2(Number(hit?._sum.grandTotal || 0)),
      };
    }),
    peakHours: peakHourRows.map((row) => {
      const h = Number(row.hour);
      const suffix = h >= 12 ? 'PM' : 'AM';
      const h12 = h % 12 === 0 ? 12 : h % 12;
      return {
        hour: h,
        label: `${h12} ${suffix}`,
        ordersCount: Number(row.ordersCount || 0),
        revenue: round2(Number(row.revenue || 0)),
      };
    }),
    deadItemsCount: deadItemRows.filter((row) => Number(row.quantitySold || 0) === 0).length,
    itemSales: deadItemRows.map((row) => ({
      variantId: row.variantId,
      productName: row.productName,
      variantName: row.variantName,
      categoryName: row.categoryName,
      price: round2(Number(row.price || 0)),
      quantitySold: Number(row.quantitySold || 0),
      revenue: round2(Number(row.revenue || 0)),
    })),
  };

  setCachedAnalytics(summary, period);

  return res.json(summary);
}

const UpdateStaffSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  username: z
    .string()
    .trim()
    .min(3, 'Username must be at least 3 characters')
    .max(50)
    .regex(/^[a-zA-Z0-9._-]+$/, 'Username can only contain letters, numbers, dots, underscores, and hyphens'),
  role: z.nativeEnum(UserRole),
  password: z.string().min(6, 'Password must be at least 6 characters long.').max(100).optional().or(z.literal('')),
});

export async function updateStaffUser(req: Request, res: Response) {
  const { id } = req.params;
  const parsed = UpdateStaffSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Invalid staff payload',
      details: parsed.error.issues,
    });
  }

  const { name, username, role, password } = parsed.data;
  const normalizedUsername = username.toLowerCase();

  // Prevent admin from demoting themselves from SUPER_ADMIN
  if (req.user!.userId === id && role !== UserRole.SUPER_ADMIN) {
    return res.status(400).json({ error: 'You cannot remove Super Admin role from your own account.' });
  }

  // Check if username is taken by another user (case-insensitive)
  const existing = await prisma.user.findFirst({
    where: {
      username: { equals: normalizedUsername, mode: 'insensitive' },
      NOT: { id },
    },
  });
  if (existing) {
    return res.status(400).json({ error: 'Username is already taken by another employee.' });
  }

  const updateData: any = {
    name,
    username: normalizedUsername,
    role,
  };

  if (password && password.trim()) {
    const salt = await bcrypt.genSalt(10);
    updateData.passwordHash = await bcrypt.hash(password, salt);
  }

  try {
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
    invalidateUserAuthCache(id);

    return res.json({ success: true, user: updated });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2025') {
      return res.status(404).json({ error: 'Staff user not found.' });
    }
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      return res.status(400).json({ error: 'Username is already taken by another employee.' });
    }
    throw err;
  }
}

const ToggleUserStatusSchema = z.object({
  isActive: z.boolean({
    required_error: 'isActive must be a boolean',
    invalid_type_error: 'isActive must be a boolean',
  }),
});

export async function toggleUserStatus(req: Request, res: Response) {
  const { id } = req.params;
  const parsed = ToggleUserStatusSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'isActive must be a boolean' });
  }
  const { isActive } = parsed.data;

  // Review Focus 1: Prevent admin from deactivating their own account
  if (req.user!.userId === id && isActive === false) {
    return res.status(400).json({ error: 'You cannot deactivate your own account.' });
  }

  try {
    const updated = await prisma.user.update({
      where: { id },
      data: { isActive },
      select: {
        id: true,
        name: true,
        username: true,
        role: true,
        isActive: true,
      },
    });
    invalidateUserAuthCache(id);

    return res.json({ success: true, user: updated });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2025') {
      return res.status(404).json({ error: 'Staff user not found.' });
    }
    throw err;
  }
}

export async function adjustInventory(req: Request, res: Response) {
  try {
    const parsed = AdjustInventorySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid stock adjustment payload' });
    }

    const {
      ingredientId,
      quantityChange,
      type,
      supplierId,
      unitCost,
      reason,
      recordPurchaseBill,
      paidAmount,
      paymentMethod,
      unitLabel,
      unitMultiplier,
    } = parsed.data;
    const userId = req.user!.userId;
    const userRole = req.user!.role;

    if (type === 'RESTOCK_PURCHASE' && quantityChange <= 0) {
      return res.status(400).json({ error: 'Restock quantity must be positive.' });
    }

    if (type === 'WASTAGE_SPOILAGE' && (!reason || !reason.trim())) {
      return res.status(400).json({ error: 'A specific reason is required for wastage or spoilage logging.' });
    }

    if (paidAmount && paidAmount > 0 && !paymentMethod) {
      return res.status(400).json({ error: 'Payment method is required when paid amount is greater than zero.' });
    }

    const delta = type === 'WASTAGE_SPOILAGE' ? -Math.abs(quantityChange) : quantityChange;
    const logType =
      type === 'RESTOCK_PURCHASE' ? 'RESTOCK' : type === 'WASTAGE_SPOILAGE' ? 'WASTAGE' : 'ADJUSTMENT';

    const result = await prisma.$transaction(
      async (tx) => {
        const ingMap = await lockAndFetchActiveIngredients(tx, [ingredientId]);
        const ingredient = ingMap.get(ingredientId)!;

        let supplierRecord: { id: string; name: string; isActive: boolean } | null = null;
        if (supplierId) {
          supplierRecord = await lockActiveSupplier(tx, supplierId);
        }

        const nextCost =
          type === 'RESTOCK_PURCHASE' && unitCost !== null && unitCost !== undefined
            ? RecipeDeductionService.calculateWeightedAverageCost({
              existingStock: Number(ingredient.currentStock),
              existingCost: Number(ingredient.costPerBaseUnit),
              incomingQty: delta,
              incomingCost: unitCost,
            })
            : null;

        let purchaseInvoiceSummary: {
          id: string;
          invoiceNumber: string;
          totalAmount: number;
          paidAmount: number;
          status: string;
        } | null = null;

        if (type === 'RESTOCK_PURCHASE' && supplierRecord && recordPurchaseBill) {
          const now = new Date();
          const mult = unitMultiplier && unitMultiplier > 0 ? unitMultiplier : 1;
          const cleanLabel = unitLabel?.trim() || ingredient.baseUnitSymbol;
          const qtyInUnit = Math.round((Math.abs(delta) / mult) * 10000) / 10000;
          const baseCost = unitCost !== null && unitCost !== undefined ? unitCost : 0;
          const unitCostInUnit = Math.round(baseCost * mult * 10000) / 10000;
          const totalAmount = Math.round(Math.abs(delta) * baseCost * 100) / 100;
          const cleanPaid = Math.round(Math.max(0, paidAmount || 0) * 100) / 100;
          const applied = Math.round(Math.min(cleanPaid, totalAmount) * 100) / 100;
          const invStatus =
            applied >= totalAmount - 0.005 && totalAmount > 0
              ? 'PAID'
              : applied > 0
                ? 'PARTIAL'
                : totalAmount === 0
                  ? 'PAID'
                  : 'UNPAID';

          const invoiceNumber = await getNextVendorDocNumber(tx, 'PURCHASE_INVOICE', 'PUR');

          let shiftId: string | null = null;
          let cashMovementId: string | null = null;
          if (cleanPaid > 0 && paymentMethod === 'CASH_DRAWER') {
            const drawerRes = await assertAndRecordCashDrawerMovement(tx, {
              userId,
              role: userRole,
              direction: 'OUT',
              amount: cleanPaid,
              reason: `Vendor Pay: ${supplierRecord.name} (#${invoiceNumber})`,
            });
            shiftId = drawerRes.shiftId;
            cashMovementId = drawerRes.cashMovementId;
          }

          const createdInv = await tx.purchaseInvoice.create({
            data: {
              invoiceNumber,
              supplierId: supplierRecord.id,
              invoiceDate: now,
              subtotal: totalAmount,
              discountAmount: 0,
              otherCharges: 0,
              totalAmount,
              paidAmount: applied,
              status: invStatus,
              notes: reason || null,
              createdByUserId: userId,
              items: {
                create: [
                  {
                    ingredientId,
                    quantity: qtyInUnit,
                    unitLabel: cleanLabel,
                    unitMultiplier: mult,
                    baseQuantity: Math.abs(delta),
                    unitCostInput: unitCostInUnit,
                    costPerBaseUnit: baseCost,
                    lineTotal: totalAmount,
                  },
                ],
              },
            },
          });

          const narration = VendorNarrationService.formatPurchase({
            invoiceNumber,
            items: [{ name: ingredient.name, displayQtyUnit: `${qtyInUnit} ${cleanLabel}` }],
            totalAmount,
            paidAmount: 0,
          });

          await appendVendorLedgerEntry(tx, {
            supplierId: supplierRecord.id,
            entryDate: now,
            type: 'PURCHASE',
            refNumber: invoiceNumber,
            narration,
            debit: 0,
            credit: totalAmount,
            purchaseInvoiceId: createdInv.id,
            createdByUserId: userId,
          });

          const payDate = new Date(now.getTime() + 1);
          if (cleanPaid > 0 && paymentMethod) {
            const paymentNumber = await getNextVendorDocNumber(tx, 'VENDOR_PAYMENT', 'PAY');
            const pay = await tx.vendorPayment.create({
              data: {
                paymentNumber,
                supplierId: supplierRecord.id,
                purchaseInvoiceId: createdInv.id,
                shiftId,
                cashMovementId,
                paymentDate: payDate,
                amount: cleanPaid,
                paymentMethod,
                notes: `Against #${invoiceNumber}`,
                createdByUserId: userId,
              },
            });

            const payNarration = VendorNarrationService.formatPayment({
              paymentNumber,
              paymentMethod,
              settledInvoices: [invoiceNumber],
              amount: cleanPaid,
              isAdvance: cleanPaid > totalAmount,
            });

            await appendVendorLedgerEntry(tx, {
              supplierId: supplierRecord.id,
              entryDate: payDate,
              type: 'PAYMENT',
              refNumber: paymentNumber,
              narration: payNarration,
              debit: cleanPaid,
              credit: 0,
              paymentMethod,
              purchaseInvoiceId: createdInv.id,
              vendorPaymentId: pay.id,
              createdByUserId: userId,
            });
          }

          await updateSupplierAccountingStats(tx, {
            supplierId: supplierRecord.id,
            addPurchased: totalAmount,
            addPaid: cleanPaid,
            txDate: cleanPaid > 0 ? payDate : now,
          });

          purchaseInvoiceSummary = {
            id: createdInv.id,
            invoiceNumber: createdInv.invoiceNumber,
            totalAmount,
            paidAmount: applied,
            status: invStatus,
          };
        }

        await batchAdjustIngredientStock(tx, [
          {
            id: ingredientId,
            delta,
            nextCost,
            supId: type === 'RESTOCK_PURCHASE' && supplierId ? supplierId : null,
          },
        ]);

        await tx.stockLog.create({
          data: {
            ingredientId,
            supplierId: supplierId || null,
            userId,
            type: logType,
            quantityDelta: delta,
            unitCost: unitCost ?? null,
            reason: reason || null,
          },
        });

        return {
          newStock: Math.round((Number(ingredient.currentStock) + delta) * 10000) / 10000,
          name: ingredient.name,
          unit: ingredient.baseUnitSymbol,
          purchaseInvoiceSummary,
        };
      },
      { maxWait: 10000, timeout: 15000 }
    );

    invalidateAnalyticsCache();

    return res.json({
      success: true,
      ingredient: {
        id: ingredientId,
        name: result.name,
        newStock: result.newStock,
        unit: result.unit,
        type,
        reason,
      },
      ...(result.purchaseInvoiceSummary ? { purchaseInvoice: result.purchaseInvoiceSummary } : {}),
    });
  } catch (err) {
    if (err instanceof HttpError) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    return handleControllerError(res, err, 'Failed to adjust inventory');
  }
}

export async function createIngredient(req: Request, res: Response) {
  const parsed = CreateIngredientSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid raw material payload' });
  }

  const { name, sku, type, baseUnitId, supplierId, currentStock, lowStockThreshold, costPerBaseUnit } = parsed.data;
  const normalizedSku = sku.toUpperCase();
  const userId = req.user!.userId;

  const [unit, existingSku, supplier] = await Promise.all([
    prisma.unit.findUnique({ where: { id: baseUnitId }, select: { id: true, symbol: true } }),
    prisma.ingredient.findUnique({ where: { sku: normalizedSku }, select: { id: true } }),
    supplierId ? prisma.supplier.findUnique({ where: { id: supplierId }, select: { id: true, name: true } }) : null,
  ]);

  if (!unit) {
    return res.status(400).json({ error: 'Invalid measurement unit selected' });
  }
  if (existingSku) {
    return res.status(400).json({ error: `SKU "${normalizedSku}" already exists` });
  }
  if (supplierId && !supplier) {
    return res.status(400).json({ error: 'Selected supplier not found' });
  }

  const created = await prisma.$transaction(async (tx) => {
    const ing = await tx.ingredient.create({
      data: {
        name,
        sku: normalizedSku,
        type,
        baseUnitId,
        supplierId: supplierId || null,
        currentStock,
        lowStockThreshold,
        costPerBaseUnit,
      },
      include: {
        baseUnit: { select: { symbol: true } },
        supplier: { select: { id: true, name: true } },
      },
    });

    if (currentStock > 0) {
      await tx.stockLog.create({
        data: {
          ingredientId: ing.id,
          supplierId: supplierId || null,
          userId,
          type: 'RESTOCK',
          quantityDelta: currentStock,
          unitCost: costPerBaseUnit > 0 ? costPerBaseUnit : null,
          reason: 'Opening stock',
        },
      });
    }

    return ing;
  });

  invalidateAnalyticsCache();

  return res.status(201).json({
    success: true,
    ingredient: {
      id: created.id,
      name: created.name,
      sku: created.sku,
      type: created.type,
      unit: created.baseUnit.symbol,
      supplierId: created.supplierId,
      supplierName: created.supplier?.name || null,
      currentStock: Number(created.currentStock),
      lowStockThreshold: Number(created.lowStockThreshold),
      isLowStock: Number(created.currentStock) <= Number(created.lowStockThreshold),
      isNegative: Number(created.currentStock) < 0,
      costPerUnit: Number(created.costPerBaseUnit),
    },
  });
}

export async function deleteIngredient(req: Request, res: Response) {
  const { id } = req.params;
  const parsed = DeleteIngredientSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Admin password is required to delete inventory items' });
  }

  const admins = await prisma.user.findMany({
    where: { role: UserRole.SUPER_ADMIN, isActive: true },
    select: { id: true, passwordHash: true },
  });
  let authorized = false;
  for (const admin of admins) {
    if (await bcrypt.compare(parsed.data.adminPassword, admin.passwordHash)) {
      authorized = true;
      break;
    }
  }
  if (!authorized) {
    return res.status(403).json({ error: 'Invalid admin password: Delete denied' });
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<Array<{ id: string; name: string; sku: string; isActive: boolean }>>`
        SELECT id, name, sku, "isActive"
        FROM "Ingredient"
        WHERE id = ${id}
        FOR UPDATE
      `;
      const ing = locked[0];
      if (!ing || !ing.isActive) {
        return { errorStatus: 404 as const, errorMessage: 'Inventory item not found' };
      }

      // Automatically unlink from all recipes and modifiers while preserving
      // historical accounting records (PurchaseInvoiceItem, VendorReturnItem, StockLog)
      const [deletedRecipeItems, unlinkedModifiers] = await Promise.all([
        tx.recipeItem.deleteMany({
          where: { ingredientId: id },
        }),
        tx.modifier.updateMany({
          where: { ingredientId: id },
          data: {
            ingredientId: null,
            ingredientQuantity: null,
          },
        }),
      ]);

      const archivedSku = `${ing.sku}__DEL_${Date.now()}`;
      await tx.ingredient.update({
        where: { id },
        data: {
          isActive: false,
          sku: archivedSku,
        },
      });

      return {
        errorStatus: null,
        name: ing.name,
        removedFromRecipes: deletedRecipeItems.count,
        unlinkedFromModifiers: unlinkedModifiers.count,
      };
    }, { maxWait: 10000, timeout: 15000 });

    if (result.errorStatus) {
      return res.status(result.errorStatus).json({ error: result.errorMessage });
    }

    invalidateAnalyticsCache();
    return res.json({
      success: true,
      message: `"${result.name}" deleted from inventory`,
      removedFromRecipes: result.removedFromRecipes,
      unlinkedFromModifiers: result.unlinkedFromModifiers,
    });
  } catch (err) {
    return handleControllerError(res, err, 'Failed to delete inventory item');
  }
}

export async function getIngredientLogs(req: Request, res: Response) {
  const { ingredientId } = req.params;
  const logs = await prisma.stockLog.findMany({
    where: { ingredientId },
    orderBy: { createdAt: 'desc' },
    take: 30,
    select: {
      id: true,
      type: true,
      quantityDelta: true,
      unitCost: true,
      reason: true,
      createdAt: true,
      supplier: { select: { name: true } },
      user: { select: { name: true } },
    },
  });

  return res.json({
    logs: logs.map((l) => ({
      id: l.id,
      type: l.type,
      quantityDelta: Number(l.quantityDelta),
      unitCost: l.unitCost !== null ? Number(l.unitCost) : null,
      reason: l.reason,
      supplierName: l.supplier?.name || null,
      userName: l.user.name,
      createdAt: l.createdAt,
    })),
  });
}

export async function getSuppliers(req: Request, res: Response) {
  const suppliers = await prisma.supplier.findMany({
    where: { isActive: true },
    orderBy: { name: 'asc' },
    select: {
      id: true,
      name: true,
      phone: true,
      email: true,
      address: true,
      createdAt: true,
      ingredients: {
        where: { isActive: true },
        select: {
          id: true,
          name: true,
          sku: true,
          currentStock: true,
          baseUnit: { select: { symbol: true } },
        },
        orderBy: { name: 'asc' },
      },
      stockLogs: {
        orderBy: { createdAt: 'desc' },
        take: 50,
        select: {
          id: true,
          type: true,
          quantityDelta: true,
          unitCost: true,
          reason: true,
          createdAt: true,
          ingredient: {
            select: {
              name: true,
              baseUnit: { select: { symbol: true } },
            },
          },
          user: { select: { name: true } },
        },
      },
    },
  });

  const formatted = suppliers.map((s) => {
    const purchases = s.stockLogs.map((l) => {
      const qty = Number(l.quantityDelta);
      const cost = l.unitCost !== null ? Number(l.unitCost) : null;
      const totalCost = cost !== null && qty > 0 ? Math.round(qty * cost * 100) / 100 : null;
      return {
        id: l.id,
        type: l.type,
        ingredientName: l.ingredient.name,
        unit: l.ingredient.baseUnit.symbol,
        quantityDelta: qty,
        unitCost: cost,
        totalCost,
        reason: l.reason,
        userName: l.user.name,
        createdAt: l.createdAt,
      };
    });

    const restocks = purchases.filter((p) => p.type === 'RESTOCK');
    const totalSpent = Math.round(
      restocks.reduce((sum, p) => sum + (p.totalCost || 0), 0) * 100
    ) / 100;

    return {
      id: s.id,
      name: s.name,
      phone: s.phone,
      email: s.email,
      address: s.address,
      createdAt: s.createdAt,
      linkedItems: s.ingredients.map((i) => ({
        id: i.id,
        name: i.name,
        sku: i.sku,
        unit: i.baseUnit.symbol,
        currentStock: Number(i.currentStock),
      })),
      purchasesCount: restocks.length,
      totalSpent,
      lastPurchaseAt: restocks[0]?.createdAt || null,
      purchases,
    };
  });

  return res.json({ suppliers: formatted });
}

export async function createSupplier(req: Request, res: Response) {
  try {
    const parsed = CreateSupplierSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid supplier payload' });
    }

    const { name, phone, email, address, openingBalance } = parsed.data;

    const supplier = await prisma.$transaction(async (tx) => {
      const created = await tx.supplier.create({
        data: {
          name,
          phone: phone || null,
          email: email || null,
          address: address || null,
        },
        select: {
          id: true,
          name: true,
          phone: true,
          email: true,
          address: true,
          currentBalance: true,
        },
      });

      if (openingBalance && openingBalance.amount > 0) {
        const entryDate = openingBalance.entryDate ? new Date(openingBalance.entryDate) : new Date();
        const cleanAmt = Math.round(openingBalance.amount * 100) / 100;
        const credit = openingBalance.balanceType === 'PAYABLE' ? cleanAmt : 0;
        const debit = openingBalance.balanceType === 'ADVANCE' ? cleanAmt : 0;
        const narration = VendorNarrationService.formatOpening({
          balanceType: openingBalance.balanceType,
          amount: cleanAmt,
          notes: openingBalance.notes,
        });

        const entry = await appendVendorLedgerEntry(tx, {
          supplierId: created.id,
          entryDate,
          type: 'OPENING',
          refNumber: 'OPEN-BAL',
          narration,
          debit,
          credit,
          idempotencyKey: openingBalance.idempotencyKey || null,
          createdByUserId: req.user!.userId,
        });

        await updateSupplierAccountingStats(tx, { supplierId: created.id, txDate: entryDate });
        return { ...created, currentBalance: entry.currentSupplierBalance };
      }

      return { ...created, currentBalance: Number(created.currentBalance) };
    });

    return res.status(201).json({ success: true, supplier });
  } catch (err) {
    return handleControllerError(res, err, 'Failed to create vendor');
  }
}

export async function getVariantRecipe(req: Request, res: Response) {
  const { variantId } = req.params;
  const recipe = await prisma.recipe.findFirst({
    where: { productVariantId: variantId },
    select: {
      id: true,
      productVariantId: true,
      items: {
        select: {
          id: true,
          ingredientId: true,
          quantityRequired: true,
          skipOnDineIn: true,
          ingredient: {
            select: {
              id: true,
              name: true,
              type: true,
              costPerBaseUnit: true,
              baseUnit: { select: { symbol: true } },
            },
          },
        },
      },
    },
  });

  if (!recipe) {
    return res.json({ recipe: null });
  }

  return res.json({
    recipe: {
      id: recipe.id,
      productVariantId: recipe.productVariantId,
      items: recipe.items.map((i) => ({
        id: i.id,
        ingredientId: i.ingredientId,
        quantityRequired: Number(i.quantityRequired),
        skipOnDineIn: i.skipOnDineIn,
        ingredientName: i.ingredient.name,
        ingredientType: i.ingredient.type,
        unit: i.ingredient.baseUnit.symbol,
        costPerUnit: Number(i.ingredient.costPerBaseUnit),
      })),
    },
  });
}

export async function upsertVariantRecipe(req: Request, res: Response) {
  const { variantId } = req.params;
  const parsed = UpsertRecipeSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid recipe payload' });
  }

  // Merge duplicate ingredientIds cleanly
  const merged = new Map<string, { quantityRequired: number; skipOnDineIn: boolean }>();
  for (const item of parsed.data.items) {
    const prev = merged.get(item.ingredientId);
    const nextQty = Math.round(((prev?.quantityRequired ?? 0) + item.quantityRequired) * 10000) / 10000;
    const itemSkip = Boolean(item.skipOnDineIn);
    merged.set(item.ingredientId, {
      quantityRequired: nextQty,
      skipOnDineIn: prev ? prev.skipOnDineIn && itemSkip : itemSkip,
    });
  }
  const uniqueIngredientIds = Array.from(merged.keys());

  const result = await prisma.$transaction(async (tx) => {
    const variant = await tx.productVariant.findUnique({
      where: { id: variantId },
      select: { id: true },
    });
    if (!variant) {
      return { error: 'Product variant not found', status: 404 as const };
    }

    if (uniqueIngredientIds.length > 0) {
      const foundIngredients = await tx.ingredient.findMany({
        where: { id: { in: uniqueIngredientIds }, isActive: true },
        select: { id: true },
      });
      if (foundIngredients.length !== uniqueIngredientIds.length) {
        return { error: 'One or more selected ingredients do not exist', status: 400 as const };
      }
    }

    const existingRecipe = await tx.recipe.findFirst({
      where: { productVariantId: variantId },
      select: { id: true },
    });

    const recipeId = existingRecipe
      ? existingRecipe.id
      : (await tx.recipe.create({ data: { productVariantId: variantId }, select: { id: true } })).id;

    await tx.recipeItem.deleteMany({ where: { recipeId } });

    if (uniqueIngredientIds.length > 0) {
      await tx.recipeItem.createMany({
        data: uniqueIngredientIds.map((ingredientId) => {
          const entry = merged.get(ingredientId)!;
          return {
            recipeId,
            ingredientId,
            quantityRequired: entry.quantityRequired,
            skipOnDineIn: entry.skipOnDineIn,
          };
        }),
      });
    }

    return { status: 200 as const, recipeId, itemsCount: uniqueIngredientIds.length };
  });

  if ('error' in result) {
    return res.status(result.status).json({ error: result.error });
  }

  menuCache.invalidate();
  return res.json({ success: true, recipeId: result.recipeId, itemsCount: result.itemsCount });
}
