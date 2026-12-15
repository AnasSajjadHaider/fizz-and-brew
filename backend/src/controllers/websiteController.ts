import { Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../db/prisma.js';
import {
  UpdateWebsiteConfigSchema,
  CreateCarouselSlideSchema,
  UpdateCarouselSlideSchema,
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
    const [openShift, websiteConfig, taxConfig, carouselSlides] = await Promise.all([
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
      carouselSlides,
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
    return res.json({ success: true, slide });
  } catch (err: any) {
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
    return res.json({ success: true, slide: updated });
  } catch (err: any) {
    console.error('Error in uploadCarouselSlideImage:', err);
    return res.status(500).json({ error: 'Failed to upload carousel image' });
  }
}
