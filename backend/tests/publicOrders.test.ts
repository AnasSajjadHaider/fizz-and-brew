import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { randomUUID } from 'crypto';
import { app } from '../src/app.js';
import { prisma } from '../src/db/prisma.js';
import { OrderStatus, OrderType, OnlineFulfillmentType } from '@fizz-and-brew/shared';

describe('Public Online Order & Sanitized Tracking Endpoints', () => {
  let adminUserId: string;
  let createdCategoryId: string | null = null;
  let createdModifierGroupId: string | null = null;
  let createdModifierId: string | null = null;
  let createdIngredientId: string | null = null;
  let createdUnitId: string | null = null;
  let createdPromotionId: string | null = null;
  let createdShiftId: string | null = null;

  let websiteVariantId: string;
  let fallbackPriceVariantId: string;
  let unavailableVariantId: string;
  let inactiveVariantId: string;
  let hiddenProductVariantId: string;

  const createdOrderNumbers: string[] = [];
  const createdCustomerPhones: string[] = [];

  let originalWebsiteConfig: {
    isPaused: boolean;
    flatDeliveryFee: any;
    couponsEnabled: boolean;
    cafePhone: string | null;
  } | null = null;
  let existingOpenShiftIds: string[] = [];
  let originalOrderCounterValue: number | null = null;

  beforeAll(async () => {
    const adminUser = await prisma.user.findUnique({
      where: { username: 'admin' },
      select: { id: true },
    });
    expect(adminUser).not.toBeNull();
    adminUserId = adminUser!.id;

    // Snapshot WebsiteConfig
    const existingCfg = await prisma.websiteConfig.findUnique({ where: { id: 'default' } });
    if (existingCfg) {
      originalWebsiteConfig = {
        isPaused: existingCfg.isPaused,
        flatDeliveryFee: existingCfg.flatDeliveryFee,
        couponsEnabled: existingCfg.couponsEnabled,
        cafePhone: existingCfg.cafePhone,
      };
    }

    // Snapshot OPEN shifts
    const openShifts = await prisma.shift.findMany({
      where: { status: 'OPEN' },
      select: { id: true },
    });
    existingOpenShiftIds = openShifts.map((s) => s.id);

    // Snapshot SystemCounter
    const counter = await prisma.systemCounter.findUnique({ where: { id: 'ORDER_INVOICE' } });
    if (counter) {
      originalOrderCounterValue = counter.value;
    }

    // Ensure WebsiteConfig defaults for test
    await prisma.websiteConfig.upsert({
      where: { id: 'default' },
      update: {
        isPaused: false,
        flatDeliveryFee: 150,
        couponsEnabled: true,
      },
      create: {
        id: 'default',
        isPaused: false,
        flatDeliveryFee: 150,
        couponsEnabled: true,
      },
    });

    // Create isolated unit & ingredient to verify recipe stock is NOT deducted on DRAFT
    const unit = await prisma.unit.create({
      data: {
        name: `TestUnit_${Date.now()}`,
        symbol: `tu_${Date.now()}`,
      },
    });
    createdUnitId = unit.id;

    const ingredient = await prisma.ingredient.create({
      data: {
        name: `TestBeans_${Date.now()}`,
        sku: `TB-${Date.now()}`,
        baseUnitId: unit.id,
        currentStock: 1000,
        lowStockThreshold: 100,
      },
    });
    createdIngredientId = ingredient.id;

    // Create isolated category, products, variants, recipe, and modifier
    const category = await prisma.category.create({
      data: {
        name: `PubOrderCat_${Date.now()}`,
        sortOrder: 998,
        isActive: true,
      },
    });
    createdCategoryId = category.id;

    const modGroup = await prisma.modifierGroup.create({
      data: {
        name: `PubOrderMods_${Date.now()}`,
        isRequired: false,
        minSelection: 0,
        maxSelection: 2,
      },
    });
    createdModifierGroupId = modGroup.id;

    const modifier = await prisma.modifier.create({
      data: {
        modifierGroupId: modGroup.id,
        name: 'Extra Shot',
        extraPrice: 80,
      },
    });
    createdModifierId = modifier.id;

    const mainProduct = await prisma.product.create({
      data: {
        categoryId: category.id,
        name: 'Public Iced Latte',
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
              recipes: {
                create: {
                  yieldQuantity: 1,
                  items: {
                    create: {
                      ingredientId: ingredient.id,
                      quantityRequired: 25,
                    },
                  },
                },
              },
            },
            {
              name: 'Large',
              price: 550,
              websitePrice: null,
              costPrice: 160,
              isDefault: false,
              isAvailable: true,
              isActive: true,
            },
            {
              name: 'OutOfStockSize',
              price: 600,
              isAvailable: false,
              isActive: true,
            },
            {
              name: 'ArchivedSize',
              price: 650,
              isAvailable: true,
              isActive: false,
            },
          ],
        },
      },
      include: { variants: true },
    });

    websiteVariantId = mainProduct.variants.find((v) => v.name === 'Regular')!.id;
    fallbackPriceVariantId = mainProduct.variants.find((v) => v.name === 'Large')!.id;
    unavailableVariantId = mainProduct.variants.find((v) => v.name === 'OutOfStockSize')!.id;
    inactiveVariantId = mainProduct.variants.find((v) => v.name === 'ArchivedSize')!.id;

    const hiddenProduct = await prisma.product.create({
      data: {
        categoryId: category.id,
        name: 'POS Only Item',
        isAvailable: true,
        showOnWebsite: false,
        isActive: true,
        variants: {
          create: {
            name: 'Standard',
            price: 300,
            isAvailable: true,
            isActive: true,
          },
        },
      },
      include: { variants: true },
    });
    hiddenProductVariantId = hiddenProduct.variants[0].id;

    // Create active promotion
    const promoCode = `PUB10_${Date.now()}`;
    const promo = await prisma.promotion.create({
      data: {
        name: 'Public 10% Off',
        code: promoCode,
        type: 'PERCENTAGE',
        value: 10,
        minOrderAmount: 0,
        isActive: true,
      },
    });
    createdPromotionId = promo.id;
  });

  afterAll(async () => {
    // Delete created orders first (cascades OrderItem & OrderItemModifier)
    if (createdOrderNumbers.length > 0) {
      await prisma.order.deleteMany({
        where: { invoiceNumber: { in: createdOrderNumbers } },
      });
    }

    // Delete created test customers
    if (createdCustomerPhones.length > 0) {
      await prisma.customer.deleteMany({
        where: { phone: { in: createdCustomerPhones } },
      });
    }

    // Delete created promotion
    if (createdPromotionId) {
      await prisma.promotion.deleteMany({ where: { id: createdPromotionId } });
    }

    // Delete created category products, recipes, variants, modifier group, ingredient, unit
    if (createdCategoryId) {
      const products = await prisma.product.findMany({
        where: { categoryId: createdCategoryId },
        select: { id: true },
      });
      const productIds = products.map((p) => p.id);
      if (productIds.length > 0) {
        const variants = await prisma.productVariant.findMany({
          where: { productId: { in: productIds } },
          select: { id: true },
        });
        const variantIds = variants.map((v) => v.id);
        if (variantIds.length > 0) {
          await prisma.recipe.deleteMany({ where: { productVariantId: { in: variantIds } } });
        }
        await prisma.productVariant.deleteMany({ where: { productId: { in: productIds } } });
        await prisma.product.deleteMany({ where: { id: { in: productIds } } });
      }
      await prisma.category.deleteMany({ where: { id: createdCategoryId } });
    }

    if (createdModifierId) {
      await prisma.modifier.deleteMany({ where: { id: createdModifierId } });
    }
    if (createdModifierGroupId) {
      await prisma.modifierGroup.deleteMany({ where: { id: createdModifierGroupId } });
    }
    if (createdIngredientId) {
      await prisma.ingredient.deleteMany({ where: { id: createdIngredientId } });
    }
    if (createdUnitId) {
      await prisma.unit.deleteMany({ where: { id: createdUnitId } });
    }

    // Delete test shift & restore originally OPEN shifts
    if (createdShiftId) {
      await prisma.shift.deleteMany({ where: { id: createdShiftId } });
    }
    if (existingOpenShiftIds.length > 0) {
      await prisma.shift.updateMany({
        where: { id: { in: existingOpenShiftIds } },
        data: { status: 'OPEN', endTime: null },
      });
    }

    // Restore WebsiteConfig
    if (originalWebsiteConfig) {
      await prisma.websiteConfig.upsert({
        where: { id: 'default' },
        update: originalWebsiteConfig,
        create: { id: 'default', ...originalWebsiteConfig },
      });
    }

    // Restore SystemCounter
    if (originalOrderCounterValue !== null) {
      await prisma.systemCounter.updateMany({
        where: { id: 'ORDER_INVOICE' },
        data: { value: originalOrderCounterValue },
      });
    }
  });

  it('rejects with 409 when no OPEN shift exists', async () => {
    await prisma.shift.updateMany({
      where: { status: 'OPEN' },
      data: { status: 'CLOSED', endTime: new Date() },
    });

    const res = await request(app).post('/api/public/orders').send({
      fulfillmentType: OnlineFulfillmentType.PICKUP,
      customerName: 'Ali Khan',
      customerPhone: '03001234567',
      idempotencyKey: randomUUID(),
      items: [{ productVariantId: websiteVariantId, quantity: 1, modifierIds: [] }],
    });

    expect(res.status).toBe(409);
  });

  it('rejects with 409 when WebsiteConfig.isPaused is true', async () => {
    const shift = await prisma.shift.create({
      data: { userId: adminUserId, openingFloat: 1000, status: 'OPEN' },
    });
    createdShiftId = shift.id;

    await prisma.websiteConfig.update({
      where: { id: 'default' },
      data: { isPaused: true },
    });

    const res = await request(app).post('/api/public/orders').send({
      fulfillmentType: OnlineFulfillmentType.PICKUP,
      customerName: 'Ali Khan',
      customerPhone: '03001234567',
      idempotencyKey: randomUUID(),
      items: [{ productVariantId: websiteVariantId, quantity: 1, modifierIds: [] }],
    });

    expect(res.status).toBe(409);

    // Unpause for subsequent tests
    await prisma.websiteConfig.update({
      where: { id: 'default' },
      data: { isPaused: false },
    });
  });

  it('creates a DRAFT ONLINE order with DB-computed prices, tax, deliveryFee, Customer upsert, and no stock deduction', async () => {
    const phoneInput = '0300-5551234';
    const normalizedPhone = '03005551234';
    createdCustomerPhones.push(normalizedPhone);

    const taxCfg = await prisma.taxConfig.findUnique({ where: { id: 'DEFAULT' } });
    const taxEnabled = taxCfg?.isEnabled ?? true;
    const cashRate = Number(taxCfg?.cashRate ?? 15);

    // 1x websiteVariant (websitePrice 490) + Extra Shot (80) = 570
    // 1x fallbackPriceVariant (price 550) = 550
    // subtotal = 1120, deliveryFee = 150
    const expectedSubtotal = 1120;
    const expectedTax = taxEnabled ? Math.round(((expectedSubtotal * cashRate) / 100) * 100) / 100 : 0;
    const expectedDeliveryFee = 150;
    const expectedGrandTotal = Math.round((expectedSubtotal + expectedTax + expectedDeliveryFee) * 100) / 100;

    const idempotencyKey = randomUUID();
    const res = await request(app).post('/api/public/orders').send({
      fulfillmentType: OnlineFulfillmentType.DELIVERY,
      customerName: 'Sara Ahmed',
      customerPhone: phoneInput,
      deliveryAddress: 'House 42, Street 7, Clifton, Karachi',
      deliveryNotes: '',
      promoCode: '',
      idempotencyKey,
      items: [
        { productVariantId: websiteVariantId, quantity: 1, modifierIds: [createdModifierId!] },
        { productVariantId: fallbackPriceVariantId, quantity: 1, modifierIds: [] },
      ],
    });

    expect(res.status).toBe(201);
    expect(res.body.orderNumber).toMatch(/^FB-\d+$/);
    createdOrderNumbers.push(res.body.orderNumber);

    expect(res.body.status).toBe(OrderStatus.DRAFT);
    expect(res.body.fulfillmentType).toBe(OnlineFulfillmentType.DELIVERY);
    expect(res.body.subtotal).toBe(expectedSubtotal);
    expect(res.body.discountAmount).toBe(0);
    expect(res.body.taxAmount).toBe(expectedTax);
    expect(res.body.deliveryFee).toBe(expectedDeliveryFee);
    expect(res.body.grandTotal).toBe(expectedGrandTotal);
    expect(Array.isArray(res.body.items)).toBe(true);
    expect(res.body.items).toHaveLength(2);

    // Verify DB state
    const dbOrder = await prisma.order.findUnique({
      where: { invoiceNumber: res.body.orderNumber },
    });
    expect(dbOrder).not.toBeNull();
    expect(dbOrder!.orderType).toBe(OrderType.ONLINE);
    expect(dbOrder!.status).toBe(OrderStatus.DRAFT);
    expect(dbOrder!.shiftId).toBe(createdShiftId);
    expect(dbOrder!.createdByUserId).toBeNull();
    expect(dbOrder!.deliveryNotes).toBeNull();
    expect(dbOrder!.promotionId).toBeNull();

    const dbCustomer = await prisma.customer.findUnique({
      where: { phone: normalizedPhone },
    });
    expect(dbCustomer).not.toBeNull();
    expect(dbCustomer!.name).toBe('Sara Ahmed');
    expect(dbOrder!.customerId).toBe(dbCustomer!.id);

    // Verify recipe ingredient stock was NOT deducted
    const dbIngredient = await prisma.ingredient.findUnique({
      where: { id: createdIngredientId! },
    });
    expect(Number(dbIngredient!.currentStock)).toBe(1000);
  });

  it('sets deliveryFee to 0 for PICKUP orders', async () => {
    const phone = '03015559988';
    createdCustomerPhones.push(phone);

    const res = await request(app).post('/api/public/orders').send({
      fulfillmentType: OnlineFulfillmentType.PICKUP,
      customerName: 'Bilal Raza',
      customerPhone: phone,
      idempotencyKey: randomUUID(),
      items: [{ productVariantId: websiteVariantId, quantity: 1, modifierIds: [] }],
    });

    expect(res.status).toBe(201);
    createdOrderNumbers.push(res.body.orderNumber);
    expect(res.body.fulfillmentType).toBe(OnlineFulfillmentType.PICKUP);
    expect(res.body.deliveryFee).toBe(0);
    expect(res.body.subtotal).toBe(490);
  });

  it('replaying the same idempotencyKey returns 200 with the same orderNumber and no duplicate row', async () => {
    const phone = '03025557766';
    createdCustomerPhones.push(phone);
    const idempotencyKey = randomUUID();

    const payload = {
      fulfillmentType: OnlineFulfillmentType.PICKUP,
      customerName: 'Zainab Tariq',
      customerPhone: phone,
      idempotencyKey,
      items: [{ productVariantId: websiteVariantId, quantity: 2, modifierIds: [] }],
    };

    const first = await request(app).post('/api/public/orders').send(payload);
    expect(first.status).toBe(201);
    createdOrderNumbers.push(first.body.orderNumber);

    const replay = await request(app).post('/api/public/orders').send(payload);
    expect(replay.status).toBe(200);
    expect(replay.body.orderNumber).toBe(first.body.orderNumber);
    expect(replay.body.grandTotal).toBe(first.body.grandTotal);

    const count = await prisma.order.count({ where: { idempotencyKey } });
    expect(count).toBe(1);
  });

  it('rejects promoCode with 400 when couponsEnabled is false, and applies Promotion when couponsEnabled is true', async () => {
    const promo = await prisma.promotion.findUnique({ where: { id: createdPromotionId! } });
    expect(promo?.code).toBeTruthy();

    const phone = '03035554433';
    createdCustomerPhones.push(phone);

    // Disable coupons
    await prisma.websiteConfig.update({
      where: { id: 'default' },
      data: { couponsEnabled: false },
    });

    const disabledRes = await request(app).post('/api/public/orders').send({
      fulfillmentType: OnlineFulfillmentType.PICKUP,
      customerName: 'Hamza Ali',
      customerPhone: phone,
      promoCode: promo!.code!,
      idempotencyKey: randomUUID(),
      items: [{ productVariantId: websiteVariantId, quantity: 1, modifierIds: [] }],
    });
    expect(disabledRes.status).toBe(400);

    // Re-enable coupons
    await prisma.websiteConfig.update({
      where: { id: 'default' },
      data: { couponsEnabled: true },
    });

    const enabledRes = await request(app).post('/api/public/orders').send({
      fulfillmentType: OnlineFulfillmentType.PICKUP,
      customerName: 'Hamza Ali',
      customerPhone: phone,
      promoCode: promo!.code!,
      idempotencyKey: randomUUID(),
      items: [{ productVariantId: websiteVariantId, quantity: 1, modifierIds: [] }],
    });

    expect(enabledRes.status).toBe(201);
    createdOrderNumbers.push(enabledRes.body.orderNumber);
    expect(enabledRes.body.subtotal).toBe(490);
    expect(enabledRes.body.discountAmount).toBe(49); // 10% of 490
  });

  it('rejects with 409 when any item variant/product is unavailable, inactive, or hidden from website', async () => {
    const basePayload = {
      fulfillmentType: OnlineFulfillmentType.PICKUP,
      customerName: 'Test Buyer',
      customerPhone: '03045551122',
    };

    const unavailRes = await request(app).post('/api/public/orders').send({
      ...basePayload,
      idempotencyKey: randomUUID(),
      items: [{ productVariantId: unavailableVariantId, quantity: 1, modifierIds: [] }],
    });
    expect(unavailRes.status).toBe(409);

    const inactiveRes = await request(app).post('/api/public/orders').send({
      ...basePayload,
      idempotencyKey: randomUUID(),
      items: [{ productVariantId: inactiveVariantId, quantity: 1, modifierIds: [] }],
    });
    expect(inactiveRes.status).toBe(409);

    const hiddenRes = await request(app).post('/api/public/orders').send({
      ...basePayload,
      idempotencyKey: randomUUID(),
      items: [{ productVariantId: hiddenProductVariantId, quantity: 1, modifierIds: [] }],
    });
    expect(hiddenRes.status).toBe(409);
  });

  it('GET /api/public/orders/:orderNumber returns sanitized tracking DTO and 404 for unknown orderNumber', async () => {
    const orderNumber = createdOrderNumbers[0];
    expect(orderNumber).toBeTruthy();

    const res = await request(app).get(`/api/public/orders/${orderNumber}`);
    expect(res.status).toBe(200);

    expect(res.body.orderNumber).toBe(orderNumber);
    expect(res.body.status).toBe(OrderStatus.DRAFT);
    expect(res.body.fulfillmentType).toBe(OnlineFulfillmentType.DELIVERY);
    expect(typeof res.body.isReady).toBe('boolean');
    expect(res.body).toHaveProperty('dispatchedAt');
    expect(res.body).toHaveProperty('paidAt');
    expect(res.body).toHaveProperty('cancelReason');
    expect(res.body).toHaveProperty('subtotal');
    expect(res.body).toHaveProperty('discountAmount');
    expect(res.body).toHaveProperty('taxAmount');
    expect(res.body).toHaveProperty('deliveryFee');
    expect(res.body).toHaveProperty('grandTotal');
    expect(res.body).toHaveProperty('createdAt');
    expect(Array.isArray(res.body.items)).toBe(true);

    // Explicitly verify PII & internal fields are omitted
    expect(res.body).not.toHaveProperty('customerPhone');
    expect(res.body).not.toHaveProperty('customerName');
    expect(res.body).not.toHaveProperty('deliveryAddress');
    expect(res.body).not.toHaveProperty('deliveryNotes');
    expect(res.body).not.toHaveProperty('shiftId');
    expect(res.body).not.toHaveProperty('createdByUserId');
    expect(res.body).not.toHaveProperty('idempotencyKey');
    expect(res.body).not.toHaveProperty('customerId');
    for (const item of res.body.items) {
      expect(item).not.toHaveProperty('costPrice');
    }

    const notFoundRes = await request(app).get('/api/public/orders/FB-99999999');
    expect(notFoundRes.status).toBe(404);
  });

  it('GET /api/public/orders/:orderNumber supports case-insensitive lookup (fb-1001)', async () => {
    const orderNumber = createdOrderNumbers[0];
    expect(orderNumber).toBeTruthy();

    const lowerRes = await request(app).get(`/api/public/orders/${orderNumber.toLowerCase()}`);
    expect(lowerRes.status).toBe(200);
    expect(lowerRes.body.orderNumber).toBe(orderNumber);
    expect(lowerRes.body).not.toHaveProperty('customerPhone');
    expect(lowerRes.body).not.toHaveProperty('customerName');
  });
});
