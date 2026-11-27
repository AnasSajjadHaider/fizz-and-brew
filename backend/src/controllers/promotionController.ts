import { Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import { prisma } from '../db/prisma.js';
import { CreatePromotionSchema, UpdatePromotionSchema } from '@fizz-and-brew/shared';
import {
  promotionsAllCache,
  promotionsActiveCache,
  invalidatePromotionsCache,
} from '../services/analyticsCache.js';

function serializePromotion(promo: {
  id: string;
  name: string;
  code: string | null;
  type: string;
  value: Prisma.Decimal | number;
  minOrderAmount: Prisma.Decimal | number;
  isActive: boolean;
  createdAt: Date;
}) {
  return {
    id: promo.id,
    name: promo.name,
    code: promo.code,
    type: promo.type,
    value: Number(promo.value),
    minOrderAmount: Number(promo.minOrderAmount),
    isActive: promo.isActive,
    createdAt: promo.createdAt.toISOString(),
  };
}

export async function getPromotions(req: Request, res: Response) {
  const activeOnly = req.query.activeOnly === 'true';
  const cache = activeOnly ? promotionsActiveCache : promotionsAllCache;
  const cached = cache.get();
  if (cached) {
    return res.json({ promotions: cached });
  }

  const promotions = await prisma.promotion.findMany({
    where: activeOnly ? { isActive: true } : undefined,
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      name: true,
      code: true,
      type: true,
      value: true,
      minOrderAmount: true,
      isActive: true,
      createdAt: true,
    },
  });
  const serialized = promotions.map(serializePromotion);
  cache.set(serialized);
  return res.json({ promotions: serialized });
}

export async function createPromotion(req: Request, res: Response) {
  const parsed = CreatePromotionSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid coupon data', details: parsed.error.issues });
  }

  const { name, code, type, value, minOrderAmount, isActive } = parsed.data;
  if (type === 'PERCENTAGE' && value > 100) {
    return res.status(400).json({ error: 'Percentage cannot exceed 100' });
  }

  const normalizedCode = code && code.trim().length > 0 ? code.trim().toUpperCase() : null;

  try {
    const promotion = await prisma.promotion.create({
      data: {
        name: name.trim(),
        code: normalizedCode,
        type,
        value,
        minOrderAmount: minOrderAmount ?? 0,
        isActive: isActive ?? true,
      },
    });
    invalidatePromotionsCache();
    return res.status(201).json({ promotion: serializePromotion(promotion) });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      return res.status(409).json({ error: 'Coupon code already exists' });
    }
    throw err;
  }
}

export async function updatePromotion(req: Request, res: Response) {
  const { id } = req.params;
  const parsed = UpdatePromotionSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid coupon data', details: parsed.error.issues });
  }

  const existing = await prisma.promotion.findUnique({ where: { id } });
  if (!existing) {
    return res.status(404).json({ error: 'Coupon not found' });
  }

  const nextType = parsed.data.type ?? existing.type;
  const nextValue = parsed.data.value ?? Number(existing.value);
  if (nextType === 'PERCENTAGE' && nextValue > 100) {
    return res.status(400).json({ error: 'Percentage cannot exceed 100' });
  }

  const data: Prisma.PromotionUpdateInput = {};
  if (parsed.data.name !== undefined) data.name = parsed.data.name.trim();
  if (parsed.data.code !== undefined) {
    data.code = parsed.data.code && parsed.data.code.trim().length > 0 ? parsed.data.code.trim().toUpperCase() : null;
  }
  if (parsed.data.type !== undefined) data.type = parsed.data.type;
  if (parsed.data.value !== undefined) data.value = parsed.data.value;
  if (parsed.data.minOrderAmount !== undefined) data.minOrderAmount = parsed.data.minOrderAmount;
  if (parsed.data.isActive !== undefined) data.isActive = parsed.data.isActive;

  try {
    const promotion = await prisma.promotion.update({
      where: { id },
      data,
    });
    invalidatePromotionsCache();
    return res.json({ promotion: serializePromotion(promotion) });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      return res.status(409).json({ error: 'Coupon code already exists' });
    }
    throw err;
  }
}

export async function deletePromotion(req: Request, res: Response) {
  const { id } = req.params;
  const existing = await prisma.promotion.findUnique({ where: { id } });
  if (!existing) {
    return res.status(404).json({ error: 'Coupon not found' });
  }

  await prisma.$transaction(async (tx) => {
    await tx.order.updateMany({
      where: { promotionId: id },
      data: { promotionId: null },
    });
    await tx.promotion.delete({ where: { id } });
  });
  invalidatePromotionsCache();

  return res.json({ success: true });
}

