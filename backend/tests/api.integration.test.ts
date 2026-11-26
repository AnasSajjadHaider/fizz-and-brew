import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { prisma } from '../src/db/prisma.js';

describe('Fizz & Brew API End-to-End Integration Tests (Live Neon DB)', () => {
  let adminToken: string;
  let cashierToken: string;
  let cashierUserId: string;
  let activeShiftId: string;
  let testVariantId: string;
  let testOrderId: string;

  beforeAll(async () => {
    // 1. Login as Admin
    const adminRes = await request(app).post('/api/auth/login').send({
      username: 'admin',
      password: 'admin123',
    });
    expect(adminRes.status).toBe(200);
    adminToken = adminRes.body.token;

    // 2. Login as Cashier
    const cashierRes = await request(app).post('/api/auth/login').send({
      username: 'cashier',
      password: 'admin123',
    });
    expect(cashierRes.status).toBe(200);
    cashierToken = cashierRes.body.token;
    cashierUserId = cashierRes.body.user.userId;

    // 3. Find Caramel Frappe Regular variant
    const variant = await prisma.productVariant.findFirst({ where: { name: 'Regular' } });
    testVariantId = variant!.id;
  });

  afterAll(async () => {
    // Cleanup any remaining test orders
    if (testOrderId) {
      await prisma.orderItem.deleteMany({ where: { orderId: testOrderId } });
      await prisma.order.deleteMany({ where: { id: testOrderId } });
    }
    if (activeShiftId) {
      await prisma.cashMovement.deleteMany({ where: { shiftId: activeShiftId } });
      await prisma.shift.deleteMany({ where: { id: activeShiftId } });
    }
    await prisma.$disconnect();
  });

  it('verifies Super Admin password authorization', async () => {
    const unauthRes = await request(app).post('/api/auth/verify-admin-password').send({
      adminPassword: 'admin123',
    });
    expect(unauthRes.status).toBe(401);

    const validRes = await request(app)
      .post('/api/auth/verify-admin-password')
      .set('Authorization', `Bearer ${cashierToken}`)
      .send({
        adminPassword: 'admin123',
      });
    expect(validRes.status).toBe(200);
    expect(validRes.body.verified).toBe(true);

    const invalidRes = await request(app)
      .post('/api/auth/verify-admin-password')
      .set('Authorization', `Bearer ${cashierToken}`)
      .send({
        adminPassword: 'wrongPassword',
      });
    expect(invalidRes.status).toBe(401);
    expect(invalidRes.body.verified).toBe(false);
  });

  it('opens a cashier shift with opening float 5000 PKR', async () => {
    // Ensure no open shift exists
    await prisma.shift.updateMany({
      where: { userId: cashierUserId, status: 'OPEN' },
      data: { status: 'CLOSED' },
    });

    const res = await request(app)
      .post('/api/shifts/open')
      .set('Authorization', `Bearer ${cashierToken}`)
      .send({ openingFloat: 5000, notes: 'Morning counter shift' });

    expect(res.status).toBe(201);
    expect(Number(res.body.shift.openingFloat)).toBe(5000);
    activeShiftId = res.body.shift.id;
  });

  it('records cash movement (petty cash out for lunch: 600 PKR)', async () => {
    const res = await request(app)
      .post('/api/shifts/cash-movement')
      .set('Authorization', `Bearer ${cashierToken}`)
      .send({
        type: 'CASH_OUT',
        amount: 600,
        reason: 'Staff Lunch',
      });

    expect(res.status).toBe(201);
    expect(Number(res.body.movement.amount)).toBe(600);
    expect(res.body.movement.reason).toBe('Staff Lunch');
  });

  it('fetches menu categories and product variants', async () => {
    const res = await request(app).get('/api/menu');
    expect(res.status).toBe(200);
    expect(res.body.categories.length).toBeGreaterThan(0);

    const frappes = res.body.categories.find((c: any) => c.name === 'Frappes');
    expect(frappes).toBeDefined();
    expect(frappes.products.length).toBeGreaterThan(0);
  });

  it('toggles product availability (1-click out-of-stock toggle)', async () => {
    const res = await request(app)
      .post('/api/menu/availability')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        targetType: 'VARIANT',
        targetId: testVariantId,
        isAvailable: false,
      });

    expect(res.status).toBe(200);
    expect(res.body.variant.isAvailable).toBe(false);

    // Toggle back on
    await request(app)
      .post('/api/menu/availability')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        targetType: 'VARIANT',
        targetId: testVariantId,
        isAvailable: true,
      });
  });

  it('creates an order with optional customer name and phone', async () => {
    const res = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${cashierToken}`)
      .send({
        orderType: 'DINE_IN',
        tableNumber: 'T-05',
        customerName: 'Hamza Khan',
        customerPhone: '03001234567',
        items: [
          {
            productVariantId: testVariantId,
            quantity: 1,
            modifierIds: [],
            notes: 'Less sugar',
          },
        ],
      });

    expect(res.status).toBe(201);
    expect(res.body.order.status).toBe('DRAFT');
    expect(res.body.order.customerName).toBe('Hamza Khan');
    expect(Number(res.body.order.grandTotal)).toBe(850);
    testOrderId = res.body.order.id;
  });

  it('punches order and prints KOT', async () => {
    const res = await request(app)
      .post(`/api/orders/${testOrderId}/punch`)
      .set('Authorization', `Bearer ${cashierToken}`);

    expect(res.status).toBe(200);
    expect(res.body.order.status).toBe('PUNCHED');
    expect(res.body.order.kotPrintedAt).toBeDefined();
  });

  it('collects payment, marks order PAID, and deducts inventory stock atomically', async () => {
    const milkBefore = await prisma.ingredient.findUnique({ where: { sku: 'RAW-MILK' } });

    const res = await request(app)
      .post(`/api/orders/${testOrderId}/pay`)
      .set('Authorization', `Bearer ${cashierToken}`)
      .send({
        paymentMethod: 'CASH',
        amountPaidCash: 850,
        cashTendered: 1000,
      });

    expect(res.status).toBe(200);
    expect(res.body.order.status).toBe('PAID');
    expect(Number(res.body.order.changeDue)).toBe(150);

    // Verify 35ml milk was deducted
    const milkAfter = await prisma.ingredient.findUnique({ where: { sku: 'RAW-MILK' } });
    expect(Number(milkAfter!.currentStock)).toBe(Number(milkBefore!.currentStock) - 35);
  });

  it('closes cashier shift and reconciles exact cash drawer balance', async () => {
    // Expected = Float(5000) + CashSale(850) - CashOut(600) = 5250
    const res = await request(app)
      .post('/api/shifts/close')
      .set('Authorization', `Bearer ${cashierToken}`)
      .send({
        countedCash: 5250,
        notes: 'End of morning shift',
      });

    expect(res.status).toBe(200);
    expect(res.body.summary.expectedCash).toBe(5250);
    expect(res.body.summary.countedCash).toBe(5250);
    expect(res.body.summary.variance).toBe(0);
    expect(res.body.summary.varianceStatus).toBe('BALANCED');
  });
});

