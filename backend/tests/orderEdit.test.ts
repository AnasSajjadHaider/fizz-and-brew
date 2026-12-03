import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { prisma } from '../src/db/prisma.js';
import { generateToken } from '../src/middleware/auth.js';
import { EditOrderItemsSchema, UserRole } from '@fizz-and-brew/shared';

describe('EditOrderItemsSchema', () => {
  it('accepts valid items with optional existing item id', () => {
    const res = EditOrderItemsSchema.safeParse({
      items: [
        { id: 'item-1', productVariantId: 'var-1', quantity: 2, modifierIds: ['mod-1'], notes: 'Less ice' },
        { productVariantId: 'var-2', quantity: 1, modifierIds: [] },
      ],
      reason: 'Customer switched coffee',
    });
    expect(res.success).toBe(true);
  });

  it('rejects empty items array', () => {
    const res = EditOrderItemsSchema.safeParse({ items: [] });
    expect(res.success).toBe(false);
  });

  it('rejects non-positive quantity', () => {
    const res = EditOrderItemsSchema.safeParse({
      items: [{ productVariantId: 'var-1', quantity: 0, modifierIds: [] }],
    });
    expect(res.success).toBe(false);
  });
});

describe('PUT /api/orders/:id/items (Pre-Payment Punched Order Edit)', () => {
  let adminToken: string;
  let cashierToken: string;
  let waiterToken: string;
  let baristaToken: string;
  let baristaUserId: string | null = null;
  let variantA: { id: string; price: number };
  let variantB: { id: string; price: number };
  let createdShiftId: string | null = null;
  let existingShiftSnapshot: { id: string; tokenCounter: number } | null = null;
  let prevInvoiceCounter: number | null = null;
  const createdOrderIds: string[] = [];
  let createdPromoId: string | null = null;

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

    const baristaUser = await prisma.user.create({
      data: {
        name: 'Test Barista',
        username: `barista_test_${Date.now()}`,
        passwordHash: 'not-used',
        role: 'BARISTA',
        isActive: true,
      },
    });
    baristaUserId = baristaUser.id;
    baristaToken = generateToken({
      userId: baristaUser.id,
      username: baristaUser.username,
      role: UserRole.BARISTA,
      name: baristaUser.name,
    });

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

    const variants = await prisma.productVariant.findMany({
      where: { isActive: true, product: { isAvailable: true } },
      take: 2,
      orderBy: { price: 'asc' },
    });
    expect(variants.length).toBeGreaterThanOrEqual(2);
    variantA = { id: variants[0].id, price: Number(variants[0].price) };
    variantB = { id: variants[1].id, price: Number(variants[1].price) };
  });

  afterAll(async () => {
    if (createdOrderIds.length > 0) {
      await prisma.order.deleteMany({ where: { id: { in: createdOrderIds } } });
    }
    if (createdPromoId) {
      await prisma.promotion.deleteMany({ where: { id: createdPromoId } });
    }
    if (baristaUserId) {
      await prisma.user.deleteMany({ where: { id: baristaUserId } });
    }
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

  it('blocks BARISTA from editing a PUNCHED order (403)', async () => {
    const res = await request(app)
      .put('/api/orders/some-order-id/items')
      .set('Authorization', `Bearer ${baristaToken}`)
      .send({ items: [{ productVariantId: variantA.id, quantity: 1, modifierIds: [] }] });
    expect(res.status).toBe(403);
  });

  it('allows WAITER and COUNTER to edit a PUNCHED order, marks only changed/new items as isEdited, recalculates totals, and logs ORDER_EDITED', async () => {
    const createRes = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${waiterToken}`)
      .send({
        orderType: 'DINE_IN',
        tableNumber: 'T-01',
        items: [
          { productVariantId: variantA.id, quantity: 1, modifierIds: [] },
          { productVariantId: variantB.id, quantity: 1, modifierIds: [] },
        ],
      });
    expect(createRes.status).toBe(201);
    const order = createRes.body.order;
    createdOrderIds.push(order.id);
    expect(order.isEdited).toBe(false);

    const itemA = order.items.find((i: any) => i.productVariantId === variantA.id);
    const itemB = order.items.find((i: any) => i.productVariantId === variantB.id);
    expect(itemA).toBeDefined();
    expect(itemB).toBeDefined();

    // Waiter edits itemB quantity from 1 -> 2, leaves itemA untouched
    const waiterEditRes = await request(app)
      .put(`/api/orders/${order.id}/items`)
      .set('Authorization', `Bearer ${waiterToken}`)
      .send({
        items: [
          { id: itemA.id, productVariantId: variantA.id, quantity: 1, modifierIds: [] },
          { id: itemB.id, productVariantId: variantB.id, quantity: 2, modifierIds: [] },
        ],
        reason: 'Customer wanted extra cup',
      });
    expect(waiterEditRes.status).toBe(200);
    const updatedByWaiter = waiterEditRes.body.order;
    expect(updatedByWaiter.isEdited).toBe(true);
    expect(Number(updatedByWaiter.subtotal)).toBeCloseTo(variantA.price + variantB.price * 2, 2);

    const updatedItemA = updatedByWaiter.items.find((i: any) => i.productVariantId === variantA.id);
    const updatedItemB = updatedByWaiter.items.find((i: any) => i.productVariantId === variantB.id);
    expect(updatedItemA.isEdited).toBe(false);
    expect(updatedItemB.isEdited).toBe(true);

    // Cashier replaces itemA with variantB (so 1 new item + 1 existing edited item)
    const cashierEditRes = await request(app)
      .put(`/api/orders/${order.id}/items`)
      .set('Authorization', `Bearer ${cashierToken}`)
      .send({
        items: [
          { id: updatedItemB.id, productVariantId: variantB.id, quantity: 2, modifierIds: [] },
          { productVariantId: variantB.id, quantity: 1, modifierIds: [], notes: 'Swapped' },
        ],
      });
    expect(cashierEditRes.status).toBe(200);
    expect(cashierEditRes.body.order.isEdited).toBe(true);
    expect(cashierEditRes.body.order.items.every((i: any) => i.isEdited === true)).toBe(true);

    const auditLogs = await prisma.orderAuditLog.findMany({
      where: { orderId: order.id, action: 'ORDER_EDITED' },
    });
    expect(auditLogs.length).toBe(2);
  });

  it('recalculates PERCENTAGE promotion discount when order items are edited', async () => {
    const promo = await prisma.promotion.create({
      data: {
        name: 'Test 10% Edit Promo',
        code: `EDIT10_${Date.now()}`,
        type: 'PERCENTAGE',
        value: 10,
        minOrderAmount: 0,
        isActive: true,
      },
    });
    createdPromoId = promo.id;

    const createRes = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${cashierToken}`)
      .send({
        orderType: 'TAKEAWAY',
        promotionId: promo.id,
        items: [{ productVariantId: variantA.id, quantity: 1, modifierIds: [] }],
      });
    expect(createRes.status).toBe(201);
    const order = createRes.body.order;
    createdOrderIds.push(order.id);

    const editRes = await request(app)
      .put(`/api/orders/${order.id}/items`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        items: [{ id: order.items[0].id, productVariantId: variantA.id, quantity: 3, modifierIds: [] }],
      });
    expect(editRes.status).toBe(200);
    const expectedSub = Math.round(variantA.price * 3 * 100) / 100;
    const expectedDisc = Math.round(expectedSub * 0.1 * 100) / 100;
    expect(Number(editRes.body.order.subtotal)).toBeCloseTo(expectedSub, 2);
    expect(Number(editRes.body.order.discountAmount)).toBeCloseTo(expectedDisc, 2);
    expect(Number(editRes.body.order.grandTotal)).toBeCloseTo(expectedSub - expectedDisc, 2);
  });

  it('rejects editing a PAID order (400)', async () => {
    const taxCfg = await prisma.taxConfig.findFirst();
    const cashRate = taxCfg?.isEnabled ? Number(taxCfg.cashRate || 0) : 0;
    const taxAmount = Math.round(((variantA.price * cashRate) / 100) * 100) / 100;
    const cashTotal = Math.round((variantA.price + taxAmount) * 100) / 100;

    const createRes = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${cashierToken}`)
      .send({
        orderType: 'TAKEAWAY',
        items: [{ productVariantId: variantA.id, quantity: 1, modifierIds: [] }],
        payment: {
          paymentMethod: 'CASH',
          amountPaidCash: cashTotal,
          amountPaidCard: 0,
          amountPaidDigital: 0,
          cashTendered: cashTotal,
        },
      });
    expect(createRes.status).toBe(201);
    const paidOrder = createRes.body.order;
    createdOrderIds.push(paidOrder.id);

    const editRes = await request(app)
      .put(`/api/orders/${paidOrder.id}/items`)
      .set('Authorization', `Bearer ${cashierToken}`)
      .send({
        items: [{ productVariantId: variantB.id, quantity: 1, modifierIds: [] }],
      });
    expect(editRes.status).toBe(400);
  });
});
