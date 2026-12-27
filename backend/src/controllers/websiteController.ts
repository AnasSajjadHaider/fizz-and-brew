import { Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../db/prisma.js';
import {
  UpdateWebsiteConfigSchema,
  CreateCarouselSlideSchema,
  UpdateCarouselSlideSchema,
  OrderType,
  OrderStatus,
} from '@fizz-and-brew/shared';
import { menuCache } from '../services/analyticsCache.js';
import {
  isCloudinaryConfigured,
  uploadImageToCloudinary,
  deleteImageFromCloudinary,
} from '../services/cloudinaryService.js';

const PauseWebsiteSchema = z.object({
  isPaused: z.boolean(),
});

const PUBLIC_CONFIG_TTL_MS = 30_000;
const BESTSELLERS_TTL_MS = 15 * 60 * 1000;

interface PublicConfigPayload {
  isOpen: boolean;
  isPaused: boolean;
  flatDeliveryFee: number;
  couponsEnabled: boolean;
  taxRate: number;
  taxEnabled: boolean;
  cafePhone: string | null;
  buddyConfig: unknown;
  bestsellerProductIds: string[];
  carouselSlides: Array<{
    id: string;
    title: string;
    subtitle: string | null;
    imageUrl: string | null;
    linkUrl: string | null;
    sortOrder: number;
    isActive: boolean;
  }>;
}

let publicConfigCache: { data: PublicConfigPayload; expiresAt: number } | null = null;
let bestsellersCache: { data: string[]; expiresAt: number } | null = null;

async function getCachedBestsellerProductIds(): Promise<string[]> {
  if (bestsellersCache && bestsellersCache.expiresAt > Date.now()) {
    return bestsellersCache.data;
  }

  try {
    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const rows = await prisma.$queryRaw<Array<{ productId: string }>>`
      SELECT p.id AS "productId"
      FROM "OrderItem" oi
      INNER JOIN "Order" o ON o.id = oi."orderId"
      INNER JOIN "ProductVariant" pv ON pv.id = oi."productVariantId"
      INNER JOIN "Product" p ON p.id = pv."productId"
      WHERE o.status = 'PAID'
        AND o."createdAt" >= ${since}
        AND p."isActive" = true
        AND p."isAvailable" = true
        AND p."showOnWebsite" = true
      GROUP BY p.id
      ORDER BY SUM(oi.quantity) DESC
      LIMIT 12
    `;
    const ids = rows.map((r) => r.productId);
    bestsellersCache = {
      data: ids,
      expiresAt: Date.now() + BESTSELLERS_TTL_MS,
    };
    return ids;
  } catch (err) {
    console.error('Error fetching bestseller product IDs:', err);
    return bestsellersCache?.data ?? [];
  }
}

export function invalidatePublicConfigCache(): void {
  publicConfigCache = null;
}

function serializeWebsiteConfig(cfg: {
  id: string;
  isPaused: boolean;
  flatDeliveryFee: unknown;
  couponsEnabled: boolean;
  cafePhone: string | null;
  buddyConfig?: unknown;
}) {
  return {
    id: cfg.id,
    isPaused: cfg.isPaused,
    flatDeliveryFee: Number(cfg.flatDeliveryFee),
    couponsEnabled: cfg.couponsEnabled,
    cafePhone: cfg.cafePhone,
    buddyConfig: cfg.buddyConfig ?? null,
  };
}

export async function getPublicConfig(_req: Request, res: Response) {
  try {
    res.setHeader('Cache-Control', 'public, s-maxage=30, stale-while-revalidate=120');

    if (publicConfigCache && publicConfigCache.expiresAt > Date.now()) {
      return res.json(publicConfigCache.data);
    }

    const [openShift, websiteConfig, taxConfig, carouselSlides, bestsellerProductIds] = await Promise.all([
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
          buddyConfig: true,
        },
      }),
      prisma.taxConfig.findUnique({
        where: { id: 'DEFAULT' },
        select: {
          isEnabled: true,
          cashRate: true,
        },
      }),
      prisma.websiteCarouselSlide.findMany({
        where: { isActive: true },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
        select: {
          id: true,
          title: true,
          subtitle: true,
          imageUrl: true,
          linkUrl: true,
          sortOrder: true,
          isActive: true,
        },
      }),
      getCachedBestsellerProductIds(),
    ]);

    const isPaused = websiteConfig?.isPaused ?? false;
    const isOpen = Boolean(openShift) && !isPaused;

    const payload: PublicConfigPayload = {
      isOpen,
      isPaused,
      flatDeliveryFee: Number(websiteConfig?.flatDeliveryFee ?? 0),
      couponsEnabled: websiteConfig?.couponsEnabled ?? true,
      taxRate: Number(taxConfig?.cashRate ?? 15),
      taxEnabled: taxConfig?.isEnabled ?? true,
      cafePhone: websiteConfig?.cafePhone ?? null,
      buddyConfig: websiteConfig?.buddyConfig ?? null,
      bestsellerProductIds,
      carouselSlides,
    };

    publicConfigCache = {
      data: payload,
      expiresAt: Date.now() + PUBLIC_CONFIG_TTL_MS,
    };

    return res.json(payload);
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

    const { isPaused, flatDeliveryFee, couponsEnabled, cafePhone, buddyConfig } = parsed.data;
    const config = await prisma.websiteConfig.upsert({
      where: { id: 'default' },
      update: {
        isPaused,
        flatDeliveryFee,
        couponsEnabled,
        cafePhone: cafePhone ?? null,
        ...(buddyConfig !== undefined ? { buddyConfig: buddyConfig ?? undefined } : {}),
      },
      create: {
        id: 'default',
        isPaused,
        flatDeliveryFee,
        couponsEnabled,
        cafePhone: cafePhone ?? null,
        ...(buddyConfig !== undefined && buddyConfig !== null ? { buddyConfig } : {}),
      },
      select: {
        id: true,
        isPaused: true,
        flatDeliveryFee: true,
        couponsEnabled: true,
        cafePhone: true,
        buddyConfig: true,
      },
    });

    invalidatePublicConfigCache();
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
        buddyConfig: true,
      },
    });

    invalidatePublicConfigCache();
    return res.json({ success: true, config: serializeWebsiteConfig(config) });
  } catch (err: any) {
    console.error('Error in toggleWebsitePause:', err);
    return res.status(500).json({ error: 'Failed to toggle website pause' });
  }
}

async function persistUploadedWebsiteImage(
  file: Express.Multer.File,
  previousUrl: string | null | undefined,
  folder: string
): Promise<string> {
  await deleteImageFromCloudinary(previousUrl);
  if (isCloudinaryConfigured() && file.buffer) {
    return uploadImageToCloudinary(file.buffer, file.mimetype, folder);
  }
  if (file.buffer) {
    return `data:${file.mimetype};base64,${file.buffer.toString('base64')}`;
  }
  return `/uploads/products/${file.filename}`;
}

export async function uploadWebsiteProductImage(req: Request, res: Response) {
  try {
    const { id } = req.params;
    if (!req.file) {
      return res.status(400).json({ error: 'No image file uploaded' });
    }
    const product = await prisma.product.findUnique({
      where: { id },
      select: { id: true, websiteImageUrl: true },
    });
    if (!product) {
      return res.status(404).json({ error: 'Product not found' });
    }

    const websiteImageUrl = await persistUploadedWebsiteImage(
      req.file,
      product.websiteImageUrl,
      'fizz-and-brew/website/products'
    );
    const updated = await prisma.product.update({
      where: { id },
      data: { websiteImageUrl },
      select: { id: true, websiteImageUrl: true },
    });
    menuCache.invalidate();
    return res.json({ success: true, product: updated });
  } catch (err: any) {
    console.error('Error in uploadWebsiteProductImage:', err);
    return res.status(500).json({ error: 'Failed to upload website product image' });
  }
}

export async function removeWebsiteProductImage(req: Request, res: Response) {
  try {
    const { id } = req.params;
    const product = await prisma.product.findUnique({
      where: { id },
      select: { id: true, websiteImageUrl: true },
    });
    if (!product) {
      return res.status(404).json({ error: 'Product not found' });
    }

    await deleteImageFromCloudinary(product.websiteImageUrl);
    const updated = await prisma.product.update({
      where: { id },
      data: { websiteImageUrl: null },
      select: { id: true, websiteImageUrl: true },
    });
    menuCache.invalidate();
    return res.json({ success: true, product: updated });
  } catch (err: any) {
    console.error('Error in removeWebsiteProductImage:', err);
    return res.status(500).json({ error: 'Failed to remove website product image' });
  }
}

export async function uploadCategoryBanner(req: Request, res: Response) {
  try {
    const { id } = req.params;
    if (!req.file) {
      return res.status(400).json({ error: 'No image file uploaded' });
    }
    const category = await prisma.category.findUnique({
      where: { id },
      select: { id: true, bannerImageUrl: true },
    });
    if (!category) {
      return res.status(404).json({ error: 'Category not found' });
    }

    const bannerImageUrl = await persistUploadedWebsiteImage(
      req.file,
      category.bannerImageUrl,
      'fizz-and-brew/website/banners'
    );
    const updated = await prisma.category.update({
      where: { id },
      data: { bannerImageUrl },
      select: { id: true, bannerImageUrl: true },
    });
    menuCache.invalidate();
    return res.json({ success: true, category: updated });
  } catch (err: any) {
    console.error('Error in uploadCategoryBanner:', err);
    return res.status(500).json({ error: 'Failed to upload category banner' });
  }
}

export async function removeCategoryBanner(req: Request, res: Response) {
  try {
    const { id } = req.params;
    const category = await prisma.category.findUnique({
      where: { id },
      select: { id: true, bannerImageUrl: true },
    });
    if (!category) {
      return res.status(404).json({ error: 'Category not found' });
    }

    await deleteImageFromCloudinary(category.bannerImageUrl);
    const updated = await prisma.category.update({
      where: { id },
      data: { bannerImageUrl: null },
      select: { id: true, bannerImageUrl: true },
    });
    menuCache.invalidate();
    return res.json({ success: true, category: updated });
  } catch (err: any) {
    console.error('Error in removeCategoryBanner:', err);
    return res.status(500).json({ error: 'Failed to remove category banner' });
  }
}

export async function listCarouselSlides(_req: Request, res: Response) {
  try {
    const slides = await prisma.websiteCarouselSlide.findMany({
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
    return res.json({ slides });
  } catch (err: any) {
    console.error('Error in listCarouselSlides:', err);
    return res.status(500).json({ error: 'Failed to fetch carousel slides' });
  }
}

export async function createCarouselSlide(req: Request, res: Response) {
  try {
    const parsed = CreateCarouselSlideSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid carousel slide', details: parsed.error.issues });
    }
    const { title, subtitle, linkUrl, sortOrder, isActive } = parsed.data;
    let finalSortOrder = sortOrder;
    if (finalSortOrder === undefined) {
      const maxSort = await prisma.websiteCarouselSlide.findFirst({
        orderBy: { sortOrder: 'desc' },
        select: { sortOrder: true },
      });
      finalSortOrder = (maxSort?.sortOrder ?? 0) + 1;
    }

    const slide = await prisma.websiteCarouselSlide.create({
      data: {
        title,
        subtitle: subtitle ?? null,
        linkUrl: linkUrl ?? null,
        sortOrder: finalSortOrder,
        isActive: isActive ?? true,
      },
    });
    invalidatePublicConfigCache();
    return res.status(201).json({ success: true, slide });
  } catch (err: any) {
    console.error('Error in createCarouselSlide:', err);
    return res.status(500).json({ error: 'Failed to create carousel slide' });
  }
}

export async function updateCarouselSlide(req: Request, res: Response) {
  try {
    const { id } = req.params;
    const parsed = UpdateCarouselSlideSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid carousel slide', details: parsed.error.issues });
    }
    const slide = await prisma.websiteCarouselSlide.update({
      where: { id },
      data: parsed.data,
    });
    invalidatePublicConfigCache();
    return res.json({ success: true, slide });
  } catch (err: any) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2025') {
      return res.status(404).json({ error: 'Carousel slide not found' });
    }
    console.error('Error in updateCarouselSlide:', err);
    return res.status(500).json({ error: 'Failed to update carousel slide' });
  }
}

export async function deleteCarouselSlide(req: Request, res: Response) {
  try {
    const { id } = req.params;
    const existing = await prisma.websiteCarouselSlide.findUnique({
      where: { id },
      select: { id: true, imageUrl: true },
    });
    if (!existing) {
      return res.status(404).json({ error: 'Carousel slide not found' });
    }
    await deleteImageFromCloudinary(existing.imageUrl);
    await prisma.websiteCarouselSlide.delete({ where: { id } });
    invalidatePublicConfigCache();
    return res.json({ success: true });
  } catch (err: any) {
    console.error('Error in deleteCarouselSlide:', err);
    return res.status(500).json({ error: 'Failed to delete carousel slide' });
  }
}

export async function uploadCarouselSlideImage(req: Request, res: Response) {
  try {
    const { id } = req.params;
    if (!req.file) {
      return res.status(400).json({ error: 'No image file uploaded' });
    }
    const slide = await prisma.websiteCarouselSlide.findUnique({
      where: { id },
      select: { id: true, imageUrl: true },
    });
    if (!slide) {
      return res.status(404).json({ error: 'Carousel slide not found' });
    }
    const imageUrl = await persistUploadedWebsiteImage(
      req.file,
      slide.imageUrl,
      'fizz-and-brew/website/carousels'
    );
    const updated = await prisma.websiteCarouselSlide.update({
      where: { id },
      data: { imageUrl },
    });
    invalidatePublicConfigCache();
    return res.json({ success: true, slide: updated });
  } catch (err: any) {
    console.error('Error in uploadCarouselSlideImage:', err);
    return res.status(500).json({ error: 'Failed to upload carousel image' });
  }
}

export interface BuddyRoiOrderItemRow {
  productId: string;
  productName: string;
  quantity: number;
  subtotal: number;
  addedViaBuddy: boolean;
}

export interface BuddyRoiOrderRow {
  id: string;
  grandTotal: number;
  items: BuddyRoiOrderItemRow[];
}

export interface BuddyRoiMetrics {
  buddyRevenue: number;
  directRevenue: number;
  buddyItemsSold: number;
  directItemsSold: number;
  buddyOrdersCount: number;
  directOrdersCount: number;
  buddyOrderSharePct: number;
  buddyOrderAov: number;
  directOrderAov: number;
  aovLiftPct: number;
  topBuddyItems: Array<{
    productId: string;
    productName: string;
    quantitySold: number;
    revenue: number;
  }>;
}

export function computeBuddyRoiMetrics(orders: BuddyRoiOrderRow[]): BuddyRoiMetrics {
  let buddyRevenue = 0;
  let directRevenue = 0;
  let buddyItemsSold = 0;
  let directItemsSold = 0;
  let buddyOrdersCount = 0;
  let directOrdersCount = 0;
  let buddyOrdersTotal = 0;
  let directOrdersTotal = 0;

  const productMap = new Map<
    string,
    { productId: string; productName: string; quantitySold: number; revenue: number }
  >();

  for (const order of orders) {
    let orderHasBuddyItem = false;
    for (const item of order.items) {
      if (item.addedViaBuddy) {
        orderHasBuddyItem = true;
        buddyRevenue += item.subtotal;
        buddyItemsSold += item.quantity;
        const prev = productMap.get(item.productId) ?? {
          productId: item.productId,
          productName: item.productName,
          quantitySold: 0,
          revenue: 0,
        };
        prev.quantitySold += item.quantity;
        prev.revenue = Math.round((prev.revenue + item.subtotal) * 100) / 100;
        productMap.set(item.productId, prev);
      } else {
        directRevenue += item.subtotal;
        directItemsSold += item.quantity;
      }
    }

    if (orderHasBuddyItem) {
      buddyOrdersCount += 1;
      buddyOrdersTotal += order.grandTotal;
    } else {
      directOrdersCount += 1;
      directOrdersTotal += order.grandTotal;
    }
  }

  const totalOrders = buddyOrdersCount + directOrdersCount;
  const buddyOrderSharePct =
    totalOrders > 0 ? Math.round((buddyOrdersCount / totalOrders) * 100) : 0;
  const buddyOrderAov =
    buddyOrdersCount > 0 ? Math.round(buddyOrdersTotal / buddyOrdersCount) : 0;
  const directOrderAov =
    directOrdersCount > 0 ? Math.round(directOrdersTotal / directOrdersCount) : 0;
  const aovLiftPct =
    directOrderAov > 0 && buddyOrderAov > 0
      ? Math.round(((buddyOrderAov - directOrderAov) / directOrderAov) * 100)
      : 0;

  const topBuddyItems = Array.from(productMap.values())
    .sort((a, b) => b.revenue - a.revenue || b.quantitySold - a.quantitySold)
    .slice(0, 10);

  return {
    buddyRevenue: Math.round(buddyRevenue * 100) / 100,
    directRevenue: Math.round(directRevenue * 100) / 100,
    buddyItemsSold,
    directItemsSold,
    buddyOrdersCount,
    directOrdersCount,
    buddyOrderSharePct,
    buddyOrderAov,
    directOrderAov,
    aovLiftPct,
    topBuddyItems,
  };
}

export async function getBuddyRoiReport(req: Request, res: Response) {
  try {
    const rawDays = Number(req.query.days ?? 30);
    const days = Number.isFinite(rawDays) && rawDays > 0 ? Math.min(Math.floor(rawDays), 90) : 30;
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    const [orders, draftOrdersCount] = await Promise.all([
      prisma.order.findMany({
        where: {
          orderType: OrderType.ONLINE,
          status: OrderStatus.PAID,
          createdAt: { gte: since },
        },
        select: {
          id: true,
          grandTotal: true,
          items: {
            select: {
              quantity: true,
              subtotal: true,
              addedViaBuddy: true,
              productVariant: {
                select: {
                  product: {
                    select: { id: true, name: true },
                  },
                },
              },
            },
          },
        },
      }),
      prisma.order.count({
        where: {
          orderType: OrderType.ONLINE,
          status: OrderStatus.DRAFT,
          createdAt: { gte: since },
        },
      }),
    ]);

    const mapped: BuddyRoiOrderRow[] = orders.map((o) => ({
      id: o.id,
      grandTotal: Number(o.grandTotal),
      items: o.items.map((it) => ({
        productId: it.productVariant.product.id,
        productName: it.productVariant.product.name,
        quantity: it.quantity,
        subtotal: Number(it.subtotal),
        addedViaBuddy: it.addedViaBuddy,
      })),
    }));

    return res.json({
      days,
      draftOrdersCount,
      ...computeBuddyRoiMetrics(mapped),
    });
  } catch (err: any) {
    console.error('Error in getBuddyRoiReport:', err);
    return res.status(500).json({ error: 'Failed to generate Brew Buddy ROI report' });
  }
}
