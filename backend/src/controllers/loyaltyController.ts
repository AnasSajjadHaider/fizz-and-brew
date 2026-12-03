import { Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import { prisma } from '../db/prisma.js';
import { UpdateLoyaltyConfigSchema, UserRole } from '@fizz-and-brew/shared';
import { loyaltyConfigCache } from '../services/analyticsCache.js';

export function normalizePhone(raw: string): string {
  return raw.replace(/[\s-]+/g, '').trim();
}

export async function getOrCreateLoyaltyConfig(tx: Prisma.TransactionClient | typeof prisma = prisma) {
  const cached = loyaltyConfigCache.get();
  if (cached) return cached;

  let config = await tx.loyaltyConfig.findUnique({ where: { id: 'DEFAULT' } });
  if (!config) {
    try {
      config = await tx.loyaltyConfig.create({
        data: {
          id: 'DEFAULT',
          targetOrders: 5,
          prizeName: 'Free Coffee',
          isEnabled: true,
        },
      });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        config = await tx.loyaltyConfig.findUnique({ where: { id: 'DEFAULT' } });
      } else {
        throw err;
      }
    }
  }
  return loyaltyConfigCache.set(config!);
}

export async function getLoyaltyConfig(_req: Request, res: Response) {
  const config = await getOrCreateLoyaltyConfig();
  return res.json({
    config: {
      id: config.id,
      targetOrders: config.targetOrders,
      prizeName: config.prizeName,
      isEnabled: config.isEnabled,
    },
  });
}

export async function updateLoyaltyConfig(req: Request, res: Response) {
  const parsed = UpdateLoyaltyConfigSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid loyalty config', details: parsed.error.issues });
  }

  const { targetOrders, prizeName, isEnabled } = parsed.data;
  const config = await prisma.loyaltyConfig.upsert({
    where: { id: 'DEFAULT' },
    update: {
      targetOrders,
      prizeName,
      ...(isEnabled !== undefined ? { isEnabled } : {}),
    },
    create: {
      id: 'DEFAULT',
      targetOrders,
      prizeName,
      isEnabled: isEnabled ?? true,
    },
  });
  loyaltyConfigCache.set(config);

  return res.json({
    config: {
      id: config.id,
      targetOrders: config.targetOrders,
      prizeName: config.prizeName,
      isEnabled: config.isEnabled,
    },
  });
}

export async function getCustomers(req: Request, res: Response) {
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
  const isLite = req.query.lite === '1';
  const normalizedSearch = normalizePhone(search);

  const where: Prisma.CustomerWhereInput | undefined = search
    ? {
        OR: [
          { name: { contains: search, mode: 'insensitive' } },
          { phone: { contains: normalizedSearch || search, mode: 'insensitive' } },
        ],
      }
    : undefined;

  if (isLite || req.user?.role === UserRole.WAITER) {
    const config = await getOrCreateLoyaltyConfig();
    if (!search) {
      return res.json({
        totalCustomers: 0,
        targetOrders: config.targetOrders,
        prizeName: config.prizeName,
        customers: [],
      });
    }
    const customers = await prisma.customer.findMany({
      where,
      orderBy: [{ totalVisits: 'desc' }, { updatedAt: 'desc' }],
      take: 12,
      select: {
        id: true,
        name: true,
        phone: true,
        totalVisits: true,
        loyaltyPoints: true,
        rewardsRedeemed: true,
      },
    });

    return res.json({
      totalCustomers: customers.length,
      targetOrders: config.targetOrders,
      prizeName: config.prizeName,
      customers,
    });
  }

  const [config, customers] = await Promise.all([
    getOrCreateLoyaltyConfig(),
    prisma.customer.findMany({
      where,
      orderBy: [{ totalVisits: 'desc' }, { updatedAt: 'desc' }],
      take: 200,
      select: {
        id: true,
        name: true,
        phone: true,
        totalVisits: true,
        loyaltyPoints: true,
        rewardsRedeemed: true,
        createdAt: true,
      },
    }),
  ]);

  const customerIds = customers.map((c) => c.id);
  const [totalCustomers, orderAggRows] = await Promise.all([
    !search && customers.length < 200 ? Promise.resolve(customers.length) : prisma.customer.count(),
    customerIds.length > 0
      ? prisma.$queryRaw<
          Array<{
            customerId: string;
            totalSpent: Prisma.Decimal;
            lastOrderAt: Date | null;
            invoiceNumbers: string[];
          }>
        >`
          SELECT
            "customerId",
            COALESCE(SUM(CASE WHEN status = 'PAID' THEN "grandTotal" ELSE 0 END), 0) AS "totalSpent",
            MAX("createdAt") AS "lastOrderAt",
            ARRAY_AGG("invoiceNumber" ORDER BY "createdAt" DESC) AS "invoiceNumbers"
          FROM "Order"
          WHERE "customerId" = ANY(${customerIds}::text[])
          GROUP BY "customerId"
        `
      : Promise.resolve([]),
  ]);

  const statsMap = new Map(orderAggRows.map((r) => [r.customerId, r]));

  return res.json({
    totalCustomers,
    targetOrders: config.targetOrders,
    prizeName: config.prizeName,
    customers: customers.map((c) => {
      const stats = statsMap.get(c.id);
      return {
        id: c.id,
        name: c.name,
        phone: c.phone,
        totalVisits: c.totalVisits,
        loyaltyPoints: c.loyaltyPoints,
        rewardsRedeemed: c.rewardsRedeemed,
        totalSpent: Math.round(Number(stats?.totalSpent || 0) * 100) / 100,
        createdAt: c.createdAt.toISOString(),
        lastOrderAt: stats?.lastOrderAt ? new Date(stats.lastOrderAt).toISOString() : null,
        invoiceNumbers: stats?.invoiceNumbers || [],
      };
    }),
  });
}

export async function lookupCustomerByPhone(req: Request, res: Response) {
  const rawPhone = typeof req.query.phone === 'string' ? req.query.phone : '';
  const phone = normalizePhone(rawPhone);

  if (!phone) {
    const config = await getOrCreateLoyaltyConfig();
    return res.json({
      customer: null,
      config: {
        id: config.id,
        targetOrders: config.targetOrders,
        prizeName: config.prizeName,
        isEnabled: config.isEnabled,
      },
      isRewardOrder: false,
    });
  }

  const [config, customer] = await Promise.all([
    getOrCreateLoyaltyConfig(),
    prisma.customer.findUnique({
      where: { phone },
      select: {
        id: true,
        name: true,
        phone: true,
        totalVisits: true,
        loyaltyPoints: true,
        rewardsRedeemed: true,
      },
    }),
  ]);

  const isRewardOrder = Boolean(
    customer &&
      config.isEnabled &&
      customer.loyaltyPoints + 1 >= config.targetOrders
  );

  return res.json({
    customer: customer || null,
    config: {
      id: config.id,
      targetOrders: config.targetOrders,
      prizeName: config.prizeName,
      isEnabled: config.isEnabled,
    },
    isRewardOrder,
  });
}

