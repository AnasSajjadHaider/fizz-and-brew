import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { prisma } from '../src/db/prisma.js';
import { DiscountService } from '../src/services/DiscountService.js';
import { EscPosGenerator } from '../src/services/EscPosGenerator.js';

describe('Coupon CRUD & Order Discount Tests', () => {
  let adminToken: string;
  let cashierToken: string;
  let createdPromoId: string | null = null;

  beforeAll(async () => {
    const adminRes = await request(app).post('/api/auth/login').send({
      username: 'admin',
      password: 'admin123',
    });
    expect(adminRes.status).toBe(200);
    adminToken = adminRes.body.token;

    const cashierRes = await request(app).post('/api/auth/login').send({
      username: 'cashier',
      password: 'admin123',
    });
    expect(cashierRes.status).toBe(200);
    cashierToken = cashierRes.body.token;
  });

  afterAll(async () => {
    if (createdPromoId) {
      await prisma.promotion.deleteMany({ where: { id: createdPromoId } });
    }
    await prisma.$disconnect();
  });

  it('allows Super Admin to create, toggle, and delete a coupon, while restricting Cashier writes', async () => {
    const code = `TEST${Date.now().toString().slice(-4)}`;

    // Cashier cannot create
    const forbiddenRes = await request(app)
      .post('/api/promotions')
      .set('Authorization', `Bearer ${cashierToken}`)
      .send({ name: 'Unauthorized', type: 'PERCENTAGE', value: 10 });
    expect(forbiddenRes.status).toBe(403);

    // Admin creates coupon
    const createRes = await request(app)
      .post('/api/promotions')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Student Offer',
        code,
        type: 'PERCENTAGE',
        value: 15,
        minOrderAmount: 500,
        isActive: true,
      });
    expect(createRes.status).toBe(201);
    expect(createRes.body.promotion.name).toBe('Student Offer');
    expect(createRes.body.promotion.code).toBe(code);
    createdPromoId = createRes.body.promotion.id;

    // Cashier can read active coupons
    const activeRes = await request(app)
      .get('/api/promotions?activeOnly=true')
      .set('Authorization', `Bearer ${cashierToken}`);
    expect(activeRes.status).toBe(200);
    expect(activeRes.body.promotions.some((p: any) => p.id === createdPromoId)).toBe(true);

    // Admin disables coupon
    const toggleRes = await request(app)
      .put(`/api/promotions/${createdPromoId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false });
    expect(toggleRes.status).toBe(200);
    expect(toggleRes.body.promotion.isActive).toBe(false);

    // Disabled coupon is excluded from activeOnly=true
    const activeAfterRes = await request(app)
      .get('/api/promotions?activeOnly=true')
      .set('Authorization', `Bearer ${cashierToken}`);
    expect(activeAfterRes.body.promotions.some((p: any) => p.id === createdPromoId)).toBe(false);

    // Admin deletes coupon
    const delRes = await request(app)
      .delete(`/api/promotions/${createdPromoId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delRes.status).toBe(200);
    createdPromoId = null;
  });

  it('calculates percentage and flat discounts accurately and prints Discount on 80mm/58mm receipts', () => {
    const pct = DiscountService.calculateDiscount(1000, {
      type: 'PERCENTAGE',
      value: 15,
      minOrderAmount: 0,
      isActive: true,
    });
    expect(pct.discountAmount).toBe(150);
    expect(pct.finalTotal).toBe(850);

    const flat = DiscountService.calculateDiscount(400, {
      type: 'FIXED_AMOUNT',
      value: 600,
      minOrderAmount: 0,
      isActive: true,
    });
    expect(flat.discountAmount).toBe(400);
    expect(flat.finalTotal).toBe(0);

    const receipt80 = EscPosGenerator.generateTextReceipt(
      {
        invoiceNumber: 'FB-1099',
        dailyTokenNumber: 12,
        orderType: 'DINE_IN',
        tableNumber: 'T-01',
        items: [{ name: 'Latte', variantName: 'Regular', quantity: 1, unitPrice: 1000, subtotal: 1000 }],
        subtotal: 1000,
        discountAmount: 150,
        grandTotal: 850,
        paymentMethod: 'CASH',
        cashTendered: 1000,
        changeDue: 150,
      },
      80
    );
    expect(receipt80).toContain('Discount:');
    expect(receipt80).toContain('-Rs. 150');

    const receipt58 = EscPosGenerator.generateTextReceipt(
      {
        invoiceNumber: 'FB-1099',
        dailyTokenNumber: 12,
        orderType: 'TAKEAWAY',
        items: [{ name: 'Latte', variantName: 'Regular', quantity: 1, unitPrice: 1000, subtotal: 1000 }],
        subtotal: 1000,
        discountAmount: 150,
        grandTotal: 850,
        paymentMethod: 'CASH',
      },
      58
    );
    expect(receipt58).toContain('Discount:');
    expect(receipt58).toContain('-Rs. 150');
  });
});

