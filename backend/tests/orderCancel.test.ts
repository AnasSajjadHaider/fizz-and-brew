import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { prisma } from '../src/db/prisma.js';

describe('PAID Order Cancellation & Reversal Tests', () => {
  let adminToken: string;
  let cashierToken: string;
  let variantId: string;
  let ingredientId: string | null = null;
  let initialStock = 0;
  let createdShiftId: string | null = null;
  let existingShiftSnapshot: { id: string; tokenCounter: number } | null = null;
  let prevInvoiceCounter: number | null = null;
  let createdOrderId: string | null = null;
  const testPhone = `0388${Date.now().toString().slice(-7)}`;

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

    const activeShift = await prisma.shift.findFirst({ where: { status: 'OPEN' } });
    if (!activeShift) {
      const shift = await prisma.shift.create({
        data: { userId: adminRes.body.user.id, openingFloat: 1000, status: 'OPEN' },
      });
      createdShiftId = shift.id;
    } else {
      existingShiftSnapshot = { id: activeShift.id, tokenCounter: activeShift.tokenCounter };
    }
    const invCounter = await prisma.systemCounter.findUnique({ where: { id: 'ORDER_INVOICE' } });
    if (invCounter) prevInvoiceCounter = invCounter.value;

    let recipeVariant = await prisma.productVariant.findFirst({
      where: { isActive: true, recipes: { some: { items: { some: {} } } } },
      include: { recipes: { include: { items: { include: { ingredient: true } } } } },
    });
    if (!recipeVariant) {
      recipeVariant = await prisma.productVariant.findFirst({
        where: { isActive: true },
        include: { recipes: { include: { items: { include: { ingredient: true } } } } },
      });
    }
    expect(recipeVariant).toBeDefined();
    variantId = recipeVariant!.id;
    const firstIng = recipeVariant!.recipes[0]?.items[0]?.ingredient;
    if (firstIng) {
      ingredientId = firstIng.id;
      initialStock = Number(firstIng.currentStock);
    }
  });

  afterAll(async () => {
    if (createdOrderId) {
      await prisma.order.deleteMany({ where: { id: createdOrderId } });
    }
    await prisma.customer.deleteMany({ where: { phone: testPhone } });
    if (createdShiftId) {
      await prisma.shift.deleteMany({ where: { id: createdShiftId } });
    }
    if (existingShiftSnapshot) {
      await prisma.shift.update({
        where: { id: existingShiftSnapshot.id },
        data: { tokenCounter: existingShiftSnapshot.tokenCounter },
      });
    }
    if (prevInvoiceCounter !== null) {
      await prisma.systemCounter.update({
        where: { id: 'ORDER_INVOICE' },
        data: { value: prevInvoiceCounter },
      });
    }
    await prisma.$disconnect();
  });

  it('reverses inventory stock, customer loyalty/visits, and shift cash when cancelling a PAID order', async () => {
    const shiftBefore = await request(app)
      .get('/api/shifts/active')
      .set('Authorization', `Bearer ${adminToken}`);
    const expectedCashBefore = shiftBefore.body.activeShift.expectedCash;

    // 1. Create & Pay order
    const ordRes = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${cashierToken}`)
      .send({
        orderType: 'TAKEAWAY',
        customerName: 'Cancel Test',
        customerPhone: testPhone,
        items: [{ productVariantId: variantId, quantity: 1, modifierIds: [] }],
      });
    expect(ordRes.status).toBe(201);
    createdOrderId = ordRes.body.order.id;
    const orderTotal = Number(ordRes.body.order.grandTotal);

    const payRes = await request(app)
      .post(`/api/orders/${createdOrderId}/pay`)
      .set('Authorization', `Bearer ${cashierToken}`)
      .send({
        paymentMethod: 'CASH',
        amountPaidCash: orderTotal,
        amountPaidCard: 0,
        amountPaidDigital: 0,
      });
    expect(payRes.status).toBe(200);

    // Stock should be lower than initialStock (when variant has recipe)
    if (ingredientId) {
      const ingAfterPay = await prisma.ingredient.findUnique({ where: { id: ingredientId } });
      expect(Number(ingAfterPay!.currentStock)).toBeLessThan(initialStock);
    }

    // 2. Cancel PAID order with wrong password -> 403
    const badRes = await request(app)
      .post(`/api/orders/${createdOrderId}/cancel`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'Customer changed mind', adminPassword: 'wrong' });
    expect(badRes.status).toBe(403);

    // 3. Cancel PAID order with valid admin password -> 200 & reverses everything
    const cancelRes = await request(app)
      .post(`/api/orders/${createdOrderId}/cancel`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'Customer changed mind', adminPassword: 'admin123' });
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.order.status).toBe('CANCELLED');

    if (ingredientId) {
      const ingAfterCancel = await prisma.ingredient.findUnique({ where: { id: ingredientId } });
      expect(Number(ingAfterCancel!.currentStock)).toBeCloseTo(initialStock, 2);
    }

    const custAfterCancel = await prisma.customer.findUnique({ where: { phone: testPhone } });
    expect(custAfterCancel!.totalVisits).toBe(0);
    expect(custAfterCancel!.loyaltyPoints).toBe(0);

    const shiftAfter = await request(app)
      .get('/api/shifts/active')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(shiftAfter.body.activeShift.expectedCash).toBeCloseTo(expectedCashBefore, 2);

    // 4. Double-cancel returns 400
    const doubleRes = await request(app)
      .post(`/api/orders/${createdOrderId}/cancel`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'Retry', adminPassword: 'admin123' });
    expect(doubleRes.status).toBe(400);
  }, 60000);
});
