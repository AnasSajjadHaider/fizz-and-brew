import { Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../db/prisma.js';
import { UpdateWebsiteConfigSchema } from '@fizz-and-brew/shared';

const PauseWebsiteSchema = z.object({
  isPaused: z.boolean(),
});

function serializeWebsiteConfig(cfg: {
  id: string;
  isPaused: boolean;
  flatDeliveryFee: unknown;
  couponsEnabled: boolean;
  cafePhone: string | null;
}) {
  return {
    id: cfg.id,
    isPaused: cfg.isPaused,
    flatDeliveryFee: Number(cfg.flatDeliveryFee),
    couponsEnabled: cfg.couponsEnabled,
    cafePhone: cfg.cafePhone,
  };
}

export async function getPublicConfig(_req: Request, res: Response) {
  try {
    const [openShift, websiteConfig, taxConfig] = await Promise.all([
      prisma.shift.findFirst({
        where: { status: 'OPEN' },
        select: { id: true },
      }),
      prisma.websiteConfig.findUnique({
        where: { id: 'default' },
        select: {
          isPaused: true,
          flatDeliveryFee: true,
          couponsEnabled: true,
          cafePhone: true,
        },
      }),
      prisma.taxConfig.findUnique({
        where: { id: 'DEFAULT' },
        select: {
          isEnabled: true,
          cashRate: true,
        },
      }),
    ]);

    const isPaused = websiteConfig?.isPaused ?? false;
    const isOpen = Boolean(openShift) && !isPaused;

    res.setHeader('Cache-Control', 'public, s-maxage=30, stale-while-revalidate=120');
    return res.json({
      isOpen,
      isPaused,
      flatDeliveryFee: Number(websiteConfig?.flatDeliveryFee ?? 0),
      couponsEnabled: websiteConfig?.couponsEnabled ?? true,
      taxRate: Number(taxConfig?.cashRate ?? 15),
      taxEnabled: taxConfig?.isEnabled ?? true,
      cafePhone: websiteConfig?.cafePhone ?? null,
    });
  } catch (err: any) {
    console.error('Error in getPublicConfig:', err);
    return res.status(500).json({ error: 'Failed to fetch public config' });
  }
}

export async function updateWebsiteConfig(req: Request, res: Response) {
  try {
    const parsed = UpdateWebsiteConfigSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid website config', details: parsed.error.issues });
    }

    const { isPaused, flatDeliveryFee, couponsEnabled, cafePhone } = parsed.data;
    const config = await prisma.websiteConfig.upsert({
      where: { id: 'default' },
      update: {
        isPaused,
        flatDeliveryFee,
        couponsEnabled,
        cafePhone: cafePhone ?? null,
      },
      create: {
        id: 'default',
        isPaused,
        flatDeliveryFee,
        couponsEnabled,
        cafePhone: cafePhone ?? null,
      },
      select: {
        id: true,
        isPaused: true,
        flatDeliveryFee: true,
        couponsEnabled: true,
        cafePhone: true,
      },
    });

    return res.json({ success: true, config: serializeWebsiteConfig(config) });
  } catch (err: any) {
    console.error('Error in updateWebsiteConfig:', err);
    return res.status(500).json({ error: 'Failed to update website config' });
  }
}

export async function toggleWebsitePause(req: Request, res: Response) {
  try {
    const parsed = PauseWebsiteSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid payload', details: parsed.error.issues });
    }

    const { isPaused } = parsed.data;
    const config = await prisma.websiteConfig.upsert({
      where: { id: 'default' },
      update: { isPaused },
      create: { id: 'default', isPaused },
      select: {
        id: true,
        isPaused: true,
        flatDeliveryFee: true,
        couponsEnabled: true,
        cafePhone: true,
      },
    });

    return res.json({ success: true, config: serializeWebsiteConfig(config) });
  } catch (err: any) {
    console.error('Error in toggleWebsitePause:', err);
    return res.status(500).json({ error: 'Failed to toggle website pause' });
  }
}
