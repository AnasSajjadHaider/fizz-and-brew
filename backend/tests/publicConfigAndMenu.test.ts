import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { prisma } from '../src/db/prisma.js';
import { generateToken } from '../src/middleware/auth.js';
import { UserRole } from '@fizz-and-brew/shared';

describe('Public Config & Slim Website Menu Endpoints', () => {
  let adminToken: string;
  let cashierToken: string;
  let waiterToken: string;
  let adminUserId: string;

  let createdCategoryId: string | null = null;
  let hiddenOnlyCategoryId: string | null = null;
  let visibleProductId: string | null = null;
  let hiddenProductId: string | null = null;

  let originalWebsiteConfig: {
    isPaused: boolean;
    flatDeliveryFee: any;
    couponsEnabled: boolean;
    cafePhone: string | null;
  } | null = null;

  let existingOpenShiftIds: string[] = [];
  let createdShiftId: string | null = null;

  beforeAll(async () => {
    const [adminRes, cashierRes, waiterRes] = await Promise.all([
      request(app).post('/api/auth/login').send({ username: 'admin', password: 'admin123' }),
      request(app).post('/api/auth/login').send({ username: 'cashier', password: 'admin123' }),
      request(app).post('/api/auth/login').send({ username: 'waiter', password: 'admin123' }),
    ]);

    expect(adminRes.status).toBe(200);
    expect(cashierRes.status).toBe(200);
    expect(waiterRes.status).toBe(200);

    adminToken = adminRes.body.token;
    cashierToken = cashierRes.body.token;
    waiterToken = waiterRes.body.token;
    const adminUser = await prisma.user.findUnique({
      where: { username: 'admin' },
      select: { id: true },
    });
    expect(adminUser).not.toBeNull();
    adminUserId = adminUser!.id;

    // Snapshot existing WebsiteConfig
    const existingCfg = await prisma.websiteConfig.findUnique({ where: { id: 'default' } });
    if (existingCfg) {
      originalWebsiteConfig = {
        isPaused: existingCfg.isPaused,
        flatDeliveryFee: existingCfg.flatDeliveryFee,
        couponsEnabled: existingCfg.couponsEnabled,
        cafePhone: existingCfg.cafePhone,
      };
    }

    // Snapshot any currently OPEN shifts so we can restore them in afterAll
    const openShifts = await prisma.shift.findMany({
      where: { status: 'OPEN' },
      select: { id: true },
    });
    existingOpenShiftIds = openShifts.map((s) => s.id);

    // Create isolated category & products for website menu tests
    const category = await prisma.category.create({
      data: {
        name: `WebTestCat_${Date.now()}`,
        sortOrder: 999,
        isActive: true,
      },
    });
    createdCategoryId = category.id;

    const visibleProduct = await prisma.product.create({
      data: {
        categoryId: category.id,
        name: 'Website Latte',
        description: 'Available online',
        isKitchenItem: true,
        isAvailable: true,
        showOnWebsite: true,
        isActive: true,
        variants: {
          create: [
            {
              name: 'Regular',
              price: 450,
              websitePrice: 490,
              costPrice: 120,
              isDefault: true,
              isAvailable: true,
              isActive: true,
            },
            {
              name: 'Large',
              price: 550,
              websitePrice: null,
              costPrice: 150,
              isDefault: false,
              isAvailable: true,
              isActive: true,
            },
          ],
        },
      },
    });
    visibleProductId = visibleProduct.id;

    const hiddenProduct = await prisma.product.create({
      data: {
        categoryId: category.id,
        name: 'POS Only Secret Brew',
        description: 'Hidden from website',
        isKitchenItem: true,
        isAvailable: true,
        showOnWebsite: false,
        isActive: true,
        variants: {
          create: [
            {
              name: 'Single',
              price: 300,
              costPrice: 80,
              isDefault: true,
              isAvailable: true,
              isActive: true,
            },
          ],
        },
      },
    });
    hiddenProductId = hiddenProduct.id;

    const hiddenOnlyCategory = await prisma.category.create({
      data: {
        name: `WebHiddenOnlyCat_${Date.now()}`,
        sortOrder: 1000,
        isActive: true,
        products: {
          create: {
            name: 'Internal POS Only Item',
            isKitchenItem: true,
            isAvailable: true,
            showOnWebsite: false,
            isActive: true,
            variants: {
              create: {
                name: 'Regular',
                price: 250,
                costPrice: 50,
                isDefault: true,
                isAvailable: true,
                isActive: true,
              },
            },
          },
        },
      },
    });
    hiddenOnlyCategoryId = hiddenOnlyCategory.id;
  });

  afterAll(async () => {
    if (createdCategoryId) {
      await prisma.productVariant.deleteMany({
        where: { product: { categoryId: createdCategoryId } },
      });
      await prisma.product.deleteMany({ where: { categoryId: createdCategoryId } });
      await prisma.category.deleteMany({ where: { id: createdCategoryId } });
    }
    if (hiddenOnlyCategoryId) {
      await prisma.productVariant.deleteMany({
        where: { product: { categoryId: hiddenOnlyCategoryId } },
      });
      await prisma.product.deleteMany({ where: { categoryId: hiddenOnlyCategoryId } });
      await prisma.category.deleteMany({ where: { id: hiddenOnlyCategoryId } });
    }

    if (createdShiftId) {
      await prisma.shift.deleteMany({ where: { id: createdShiftId } });
    }

    if (existingOpenShiftIds.length > 0) {
      await prisma.shift.updateMany({
        where: { id: { in: existingOpenShiftIds } },
        data: { status: 'OPEN', endTime: null },
      });
    }

    if (originalWebsiteConfig) {
      await prisma.websiteConfig.upsert({
        where: { id: 'default' },
        update: originalWebsiteConfig,
        create: { id: 'default', ...originalWebsiteConfig },
      });
    } else {
      await prisma.websiteConfig.deleteMany({ where: { id: 'default' } });
    }
  });

  describe('GET /api/menu?channel=website', () => {
    it('excludes showOnWebsite: false products, resolves websitePrice ?? price, omits costPrice & recipes, and sets Cache-Control', async () => {
      const res = await request(app).get('/api/menu?channel=website');
      expect(res.status).toBe(200);
      expect(res.headers['cache-control']).toBe('public, s-maxage=60, stale-while-revalidate=300');

      const allProducts = (res.body.categories as any[]).flatMap((c) => c.products);
      const visible = allProducts.find((p) => p.id === visibleProductId);
      const hidden = allProducts.find((p) => p.id === hiddenProductId);

      expect(visible).toBeDefined();
      expect(hidden).toBeUndefined();

      const regularVar = visible.variants.find((v: any) => v.name === 'Regular');
      const largeVar = visible.variants.find((v: any) => v.name === 'Large');

      expect(regularVar.price).toBe(490);
      expect(largeVar.price).toBe(550);
      expect(regularVar.costPrice).toBeUndefined();
      expect(regularVar.recipes).toBeUndefined();
      expect(largeVar.costPrice).toBeUndefined();
      expect(largeVar.recipes).toBeUndefined();
    });

    it('excludes categories with zero showOnWebsite products on channel=website while keeping them on POS menu', async () => {
      const webRes = await request(app).get('/api/menu?channel=website');
      expect(webRes.status).toBe(200);
      const webCat = (webRes.body.categories as any[]).find((c) => c.id === hiddenOnlyCategoryId);
      expect(webCat).toBeUndefined();

      const posRes = await request(app).get('/api/menu');
      expect(posRes.status).toBe(200);
      const posCat = (posRes.body.categories as any[]).find((c) => c.id === hiddenOnlyCategoryId);
      expect(posCat).toBeDefined();
      expect(posCat.products.length).toBe(1);
    });

    it('preserves full POS menu behavior when channel=website is omitted', async () => {
      const res = await request(app).get('/api/menu');
      expect(res.status).toBe(200);

      const allProducts = (res.body.categories as any[]).flatMap((c) => c.products);
      const hidden = allProducts.find((p) => p.id === hiddenProductId);
      const visible = allProducts.find((p) => p.id === visibleProductId);

      expect(hidden).toBeDefined();
      expect(visible).toBeDefined();
      const regularVar = visible.variants.find((v: any) => v.name === 'Regular');
      expect(Number(regularVar.price)).toBe(450);
      expect(regularVar.costPrice).toBeDefined();
      expect(regularVar.recipes).toBeDefined();
    });
  });

  describe('GET /api/public/config', () => {
    it('returns isOpen: false when no OPEN shift exists', async () => {
      // Temporarily close any open shifts
      if (existingOpenShiftIds.length > 0) {
        await prisma.shift.updateMany({
          where: { id: { in: existingOpenShiftIds } },
          data: { status: 'CLOSED', endTime: new Date() },
        });
      }
      await prisma.websiteConfig.upsert({
        where: { id: 'default' },
        update: { isPaused: false, flatDeliveryFee: 150, couponsEnabled: true, cafePhone: '03001234567' },
        create: { id: 'default', isPaused: false, flatDeliveryFee: 150, couponsEnabled: true, cafePhone: '03001234567' },
      });

      const res = await request(app).get('/api/public/config');
      expect(res.status).toBe(200);
      expect(res.headers['cache-control']).toBe('public, s-maxage=30, stale-while-revalidate=120');
      expect(res.body.isOpen).toBe(false);
      expect(res.body.isPaused).toBe(false);
      expect(res.body.flatDeliveryFee).toBe(150);
      expect(res.body.couponsEnabled).toBe(true);
      expect(res.body.cafePhone).toBe('03001234567');
      expect(typeof res.body.taxRate).toBe('number');
      expect(typeof res.body.taxEnabled).toBe('boolean');
    });

    it('returns isOpen: true when an OPEN shift exists and isPaused is false', async () => {
      const shift = await prisma.shift.create({
        data: { userId: adminUserId, openingFloat: 500, status: 'OPEN' },
      });
      createdShiftId = shift.id;

      await prisma.websiteConfig.upsert({
        where: { id: 'default' },
        update: { isPaused: false },
        create: { id: 'default', isPaused: false },
      });

      const res = await request(app).get('/api/public/config');
      expect(res.status).toBe(200);
      expect(res.body.isOpen).toBe(true);
      expect(res.body.isPaused).toBe(false);
    });

    it('returns isOpen: false when an OPEN shift exists but isPaused is true', async () => {
      await prisma.websiteConfig.upsert({
        where: { id: 'default' },
        update: { isPaused: true },
        create: { id: 'default', isPaused: true },
      });

      const res = await request(app).get('/api/public/config');
      expect(res.status).toBe(200);
      expect(res.body.isOpen).toBe(false);
      expect(res.body.isPaused).toBe(true);
    });
  });

  describe('PUT /api/admin/website/config', () => {
    it('rejects unauthenticated and non-SUPER_ADMIN requests', async () => {
      const unauthRes = await request(app).put('/api/admin/website/config').send({
        isPaused: false,
        flatDeliveryFee: 100,
        couponsEnabled: true,
      });
      expect(unauthRes.status).toBe(401);

      const cashierRes = await request(app)
        .put('/api/admin/website/config')
        .set('Authorization', `Bearer ${cashierToken}`)
        .send({
          isPaused: false,
          flatDeliveryFee: 100,
          couponsEnabled: true,
        });
      expect(cashierRes.status).toBe(403);
    });

    it('allows SUPER_ADMIN to update flatDeliveryFee, couponsEnabled, and cafePhone', async () => {
      const res = await request(app)
        .put('/api/admin/website/config')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          isPaused: false,
          flatDeliveryFee: 250,
          couponsEnabled: false,
          cafePhone: '+923009998877',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.config.flatDeliveryFee).toBe(250);
      expect(res.body.config.couponsEnabled).toBe(false);
      expect(res.body.config.cafePhone).toBe('+923009998877');
      expect(res.body.config.isPaused).toBe(false);
    });
  });

  describe('POST /api/admin/website/pause', () => {
    it('allows COUNTER and SUPER_ADMIN to toggle isPaused, and rejects WAITER', async () => {
      const waiterRes = await request(app)
        .post('/api/admin/website/pause')
        .set('Authorization', `Bearer ${waiterToken}`)
        .send({ isPaused: true });
      expect(waiterRes.status).toBe(403);

      const cashierRes = await request(app)
        .post('/api/admin/website/pause')
        .set('Authorization', `Bearer ${cashierToken}`)
        .send({ isPaused: true });
      expect(cashierRes.status).toBe(200);
      expect(cashierRes.body.config.isPaused).toBe(true);

      const adminRes = await request(app)
        .post('/api/admin/website/pause')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ isPaused: false });
      expect(adminRes.status).toBe(200);
      expect(adminRes.body.config.isPaused).toBe(false);
    });
  });
});
