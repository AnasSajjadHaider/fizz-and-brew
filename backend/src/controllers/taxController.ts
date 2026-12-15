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

export interface TaxableLineItem {
  lineTotal: number;
  isTaxable?: boolean;
}

export function computeTaxableNetAmount(items: TaxableLineItem[], totalDiscount: number) {
  let grossSubtotal = 0;
  let taxableSubtotal = 0;
  let hasNonTaxableItems = false;

  for (const item of items) {
    const line = Math.max(0, Number(item.lineTotal) || 0);
    grossSubtotal += line;
    if (item.isTaxable === false) {
      hasNonTaxableItems = true;
    } else {
      taxableSubtotal += line;
    }
  }

  grossSubtotal = Math.round(grossSubtotal * 100) / 100;
  taxableSubtotal = Math.round(taxableSubtotal * 100) / 100;
  const cleanDiscount = Math.min(grossSubtotal, Math.max(0, Number(totalDiscount) || 0));
  const netTotal = Math.round(Math.max(0, grossSubtotal - cleanDiscount) * 100) / 100;

  let taxableNetAmount = 0;
  if (taxableSubtotal > 0 && grossSubtotal > 0) {
    if (!hasNonTaxableItems || taxableSubtotal >= grossSubtotal) {
      taxableNetAmount = netTotal;
    } else {
      const proportionalDiscount = Math.round(cleanDiscount * (taxableSubtotal / grossSubtotal) * 100) / 100;
      taxableNetAmount = Math.round(Math.max(0, taxableSubtotal - proportionalDiscount) * 100) / 100;
    }
  }

  return {
    grossSubtotal,
    taxableSubtotal,
    netTotal,
    taxableNetAmount,
    hasNonTaxableItems,
  };
}

export function calculateTaxForOrder(params: {
  items: TaxableLineItem[];
  discountAmount: number;
  paymentMethod: 'CASH' | 'CARD' | 'DIGITAL' | 'SPLIT';
  config: { isEnabled: boolean; cashRate: number; cardRate: number };
  amountPaidCard?: number;
  amountPaidCash?: number;
}) {
  const { netTotal, taxableSubtotal, taxableNetAmount, hasNonTaxableItems } = computeTaxableNetAmount(
    params.items,
    params.discountAmount
  );
  const taxCalc = calculateTaxForPayment(
    taxableNetAmount,
    params.paymentMethod,
    params.config,
    params.amountPaidCard ?? 0,
    params.amountPaidCash ?? 0
  );
  const grandTotal = Math.round((netTotal + taxCalc.taxAmount) * 100) / 100;

  return {
    taxRate: taxCalc.taxRate,
    taxAmount: taxCalc.taxAmount,
    grandTotal,
    taxableSubtotal,
    taxableNetAmount,
    hasNonTaxableItems,
  };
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

