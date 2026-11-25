import { Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import { prisma } from '../db/prisma.js';
import { UpdateLoyaltyConfigSchema } from '@fizz-and-brew/shared';

export function normalizePhone(raw: string): string {
  return raw.replace(/[\s-]+/g, '').trim();
}

export async function getOrCreateLoyaltyConfig(tx: Prisma.TransactionClient | typeof prisma = prisma) {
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
  return config!;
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

  if (isLite) {
    const [config, customers] = await Promise.all([
      getOrCreateLoyaltyConfig(),
      prisma.customer.findMany({
        where,
        orderBy: [{ totalVisits: 'desc' }, { updatedAt: 'desc' }],
        take: search ? 12 : 100,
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

    return res.json({
      totalCustomers: customers.length,
      targetOrders: config.targetOrders,
      prizeName: config.prizeName,
      customers,
    });
  }

  const [config, totalCustomers, customers] = await Promise.all([
    getOrCreateLoyaltyConfig(),
    prisma.customer.count(),
    prisma.customer.findMany({
      where,
      orderBy: [{ totalVisits: 'desc' }, { updatedAt: 'desc' }],
      take: 200,
      include: {
        orders: {
          orderBy: { createdAt: 'desc' },
          select: { invoiceNumber: true, grandTotal: true, status: true, createdAt: true },
        },
      },
    }),
  ]);

  return res.json({
    totalCustomers,
    targetOrders: config.targetOrders,
    prizeName: config.prizeName,
    customers: customers.map((c) => {
      const paidOrders = c.orders.filter((o) => o.status === 'PAID');
      const totalSpent = paidOrders.reduce((sum, o) => sum + Number(o.grandTotal), 0);
      return {
        id: c.id,
        name: c.name,
        phone: c.phone,
        totalVisits: c.totalVisits,
        loyaltyPoints: c.loyaltyPoints,
        rewardsRedeemed: c.rewardsRedeemed,
        totalSpent: Math.round(totalSpent * 100) / 100,
        createdAt: c.createdAt.toISOString(),
        lastOrderAt: c.orders[0]?.createdAt ? c.orders[0].createdAt.toISOString() : null,
        invoiceNumbers: c.orders.map((o) => o.invoiceNumber),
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

