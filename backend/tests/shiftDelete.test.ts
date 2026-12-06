import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { prisma } from '../src/db/prisma.js';

describe('DELETE /api/admin/shifts/:id', () => {
  let adminToken = '';
  let cashierToken = '';
  let adminUserId = '';
  let openShiftId = '';
  let closedShiftId = '';
  let tempOrderId = '';
  let testVariantId = '';

  beforeAll(async () => {
    const adminRes = await request(app).post('/api/auth/login').send({
      username: 'admin',
      password: 'admin123',
    });
    expect(adminRes.status).toBe(200);
    adminToken = adminRes.body.token;
    adminUserId = adminRes.body.user.userId;

    const cashierRes = await request(app).post('/api/auth/login').send({
      username: 'cashier',
      password: 'admin123',
    });
    expect(cashierRes.status).toBe(200);
    cashierToken = cashierRes.body.token;

    const variant = await prisma.productVariant.findFirst({ select: { id: true } });
    expect(variant).not.toBeNull();
    testVariantId = variant!.id;

    const openShift = await prisma.shift.create({
      data: {
        userId: adminUserId,
        openingFloat: 1000,
        status: 'OPEN',
      },
    });
    openShiftId = openShift.id;

    const closedShift = await prisma.shift.create({
      data: {
        userId: adminUserId,
        openingFloat: 2000,
        closingCountedCash: 2500,
        closingExpectedCash: 2500,
        variance: 0,
        endTime: new Date(),
        status: 'CLOSED',
      },
    });
    closedShiftId = closedShift.id;

    await prisma.cashMovement.create({
      data: {
        shiftId: closedShiftId,
        userId: adminUserId,
        type: 'CASH_IN',
        amount: 500,
        reason: '__TEST_SHIFT_DELETE_MOVEMENT__',
      },
    });

    const order = await prisma.order.create({
      data: {
        invoiceNumber: `TEST-DEL-${Date.now()}`,
        dailyTokenNumber: 9999,
        orderType: 'TAKEAWAY',
        status: 'PAID',
        subtotal: 100,
        taxAmount: 0,
        discountAmount: 0,
        grandTotal: 100,
        paymentMethod: 'CASH',
        amountPaidCash: 100,
        shiftId: closedShiftId,
        cashierId: adminUserId,
        items: {
          create: [
            {
              productVariantId: testVariantId,
              quantity: 1,
              unitPrice: 100,
              subtotal: 100,
            },
          ],
        },
      },
    });
    tempOrderId = order.id;
  });

  afterAll(async () => {
    if (tempOrderId) {
      await prisma.orderItem.deleteMany({ where: { orderId: tempOrderId } });
      await prisma.order.deleteMany({ where: { id: tempOrderId } });
    }
    if (openShiftId) {
      await prisma.cashMovement.deleteMany({ where: { shiftId: openShiftId } });
      await prisma.shift.deleteMany({ where: { id: openShiftId } });
    }
    if (closedShiftId) {
      await prisma.cashMovement.deleteMany({ where: { shiftId: closedShiftId } });
      await prisma.shift.deleteMany({ where: { id: closedShiftId } });
    }
    await prisma.$disconnect();
  });

  it('rejects non-SUPER_ADMIN callers with 403', async () => {
    const res = await request(app)
      .delete(`/api/admin/shifts/${closedShiftId}`)
      .set('Authorization', `Bearer ${cashierToken}`)
      .send({ adminPassword: 'admin123' });
    expect(res.status).toBe(403);
  });

  it('rejects invalid adminPassword with 401', async () => {
    const res = await request(app)
      .delete(`/api/admin/shifts/${closedShiftId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ adminPassword: 'wrong-password' });
    expect(res.status).toBe(401);
  });

  it('refuses to delete an active OPEN shift with 409', async () => {
    const res = await request(app)
      .delete(`/api/admin/shifts/${openShiftId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ adminPassword: 'admin123' });
    expect(res.status).toBe(409);
  });

  it('deletes a CLOSED shift, removes its CashMovements, and unlinks Orders without deleting sales history', async () => {
    const res = await request(app)
      .delete(`/api/admin/shifts/${closedShiftId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ adminPassword: 'admin123' });
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);

    const shiftAfter = await prisma.shift.findUnique({ where: { id: closedShiftId } });
    expect(shiftAfter).toBeNull();

    const movementsAfter = await prisma.cashMovement.findMany({ where: { shiftId: closedShiftId } });
    expect(movementsAfter).toHaveLength(0);

    const orderAfter = await prisma.order.findUnique({ where: { id: tempOrderId } });
    expect(orderAfter).not.toBeNull();
    expect(orderAfter!.shiftId).toBeNull();
  });
});

