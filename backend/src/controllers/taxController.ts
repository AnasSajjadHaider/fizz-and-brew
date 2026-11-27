import { Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import { prisma } from '../db/prisma.js';
import { UpdateTaxConfigSchema } from '@fizz-and-brew/shared';
import { taxConfigCache } from '../services/analyticsCache.js';

export async function getOrCreateTaxConfig(tx: Prisma.TransactionClient | typeof prisma = prisma) {
  const cached = taxConfigCache.get();
  if (cached) return cached;

  let config = await tx.taxConfig.findUnique({ where: { id: 'DEFAULT' } });
  if (!config) {
    try {
      config = await tx.taxConfig.create({
        data: {
          id: 'DEFAULT',
          isEnabled: true,
          cashRate: 15.0,
          cardRate: 8.0,
          taxLabel: 'SRB Tax',
        },
      });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        config = await tx.taxConfig.findUnique({ where: { id: 'DEFAULT' } });
      } else {
        throw err;
      }
    }
  }
  return taxConfigCache.set(config!);
}

export function serializeTaxConfig(cfg: {
  id: string;
  isEnabled: boolean;
  cashRate: Prisma.Decimal | number;
  cardRate: Prisma.Decimal | number;
  taxLabel: string;
}) {
  return {
    id: cfg.id,
    isEnabled: cfg.isEnabled,
    cashRate: Number(cfg.cashRate),
    cardRate: Number(cfg.cardRate),
    taxLabel: cfg.taxLabel,
  };
}

export function calculateTaxForPayment(
  netAmount: number,
  paymentMethod: 'CASH' | 'CARD' | 'DIGITAL' | 'SPLIT',
  config: { isEnabled: boolean; cashRate: number; cardRate: number },
  amountPaidCard = 0,
  amountPaidCash = 0
) {
  const cleanNet = Math.max(0, netAmount);
  if (!config.isEnabled || cleanNet <= 0) {
    return { taxRate: 0, taxAmount: 0, grandTotal: Math.round(cleanNet * 100) / 100 };
  }

  let taxRate = config.cashRate;
  if (paymentMethod === 'CARD' || paymentMethod === 'DIGITAL') {
    taxRate = config.cardRate;
  } else if (paymentMethod === 'SPLIT') {
    taxRate = amountPaidCard > amountPaidCash ? config.cardRate : config.cashRate;
  }

  const taxAmount = Math.round(((cleanNet * taxRate) / 100) * 100) / 100;
  const grandTotal = Math.round((cleanNet + taxAmount) * 100) / 100;
  return { taxRate, taxAmount, grandTotal };
}

export async function getTaxConfig(_req: Request, res: Response) {
  const config = await getOrCreateTaxConfig();
  return res.json({ config: serializeTaxConfig(config) });
}

export async function updateTaxConfig(req: Request, res: Response) {
  const parsed = UpdateTaxConfigSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid tax config', details: parsed.error.issues });
  }

  const { isEnabled, cashRate, cardRate, taxLabel } = parsed.data;
  const config = await prisma.taxConfig.upsert({
    where: { id: 'DEFAULT' },
    update: {
      isEnabled,
      cashRate,
      cardRate,
      ...(taxLabel ? { taxLabel } : {}),
    },
    create: {
      id: 'DEFAULT',
      isEnabled,
      cashRate,
      cardRate,
      taxLabel: taxLabel || 'SRB Tax',
    },
  });

  taxConfigCache.set(config);
  return res.json({ config: serializeTaxConfig(config) });
}

