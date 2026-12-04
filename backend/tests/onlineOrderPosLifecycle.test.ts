import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { randomUUID } from 'crypto';
import request from 'supertest';
import { app } from '../src/app.js';
import { prisma } from '../src/db/prisma.js';

describe('POS Backend Support for Online Order Lifecycle', () => {
  let adminToken: string;
  let cashierToken: string;
  let adminId: string;
  let cashierId: string;
  let categoryId: string;
  let variantId: string;
  let createdProductId: string | null = null;
  let createdShiftId: string | null = null;
  let existingShiftSnapshot: { id: string; status: 'OPEN' | 'CLOSED'; tokenCounter: number } | null = null;
  let prevInvoiceCounter: number | null = null;
  const createdOrderIds: string[] = [];
  const testPhone = `0399${Date.now().toString().slice(-7)}`;

  beforeAll(async () => {
    const adminRes = await request(app).post('/api/auth/login').send({
      username: 'admin',
      password: 'admin123',
    });
    expect(adminRes.status).toBe(200);
    adminToken = adminRes.body.token;
    adminId = adminRes.body.user.id;

    const cashierRes = await request(app).post('/api/auth/login').send({
      username: 'cashier',
      password: 'admin123',
    });
    expect(cashierRes.status).toBe(200);
    cashierToken = cashierRes.body.token;
    cashierId = cashierRes.body.user.id;

    const activeShift = await prisma.shift.findFirst({ where: { status: 'OPEN' } });
    if (!activeShift) {
      const shift = await prisma.shift.create({
        data: { userId: cashierId, openingFloat: 1000, status: 'OPEN' },
      });
      createdShiftId = shift.id;
    } else {
      existingShiftSnapshot = {
        id: activeShift.id,
        status: activeShift.status,
        tokenCounter: activeShift.tokenCounter,
      };
    }

    const invCounter = await prisma.systemCounter.findUnique({ where: { id: 'ORDER_INVOICE' } });
    if (invCounter) prevInvoiceCounter = invCounter.value;

    // Ensure website is not paused
    await prisma.websiteConfig.upsert({
      where: { id: 'default' },
      update: { isPaused: false },
      create: { id: 'default', isPaused: false, flatDeliveryFee: 150, couponsEnabled: true },
    });

    const variant = await prisma.productVariant.findFirst({
      where: {
        isActive: true,
        isAvailable: true,
        product: { isActive: true, isAvailable: true, showOnWebsite: true, category: { isActive: true } },
      },
      include: { product: true },
    });
    expect(variant).toBeDefined();
    variantId = variant!.id;
    categoryId = variant!.product.categoryId;
  });

  afterAll(async () => {
    if (createdOrderIds.length > 0) {
      await prisma.order.deleteMany({ where: { id: { in: createdOrderIds } } });
    }
    if (createdProductId) {
      await prisma.productVariant.deleteMany({ where: { productId: createdProductId } });
      await prisma.product.deleteMany({ where: { id: createdProductId } });
    }
    await prisma.customer.deleteMany({ where: { phone: testPhone } });
    if (createdShiftId) {
      await prisma.shift.deleteMany({ where: { id: createdShiftId } });
    }
    if (existingShiftSnapshot) {
      await prisma.shift.update({
        where: { id: existingShiftSnapshot.id },
        data: {
          status: existingShiftSnapshot.status,
          tokenCounter: existingShiftSnapshot.tokenCounter,
          endTime: null,
        },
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

  it('getActiveOrders includes ONLINE DRAFT orders with fulfillmentType and deliveryAddress', async () => {
    const publicRes = await request(app)
      .post('/api/public/orders')
      .send({
        fulfillmentType: 'DELIVERY',
        customerName: 'Online Draft User',
        customerPhone: testPhone,
        deliveryAddress: 'House 12, Street 4, DHA Phase 5',
        deliveryNotes: 'Ring bell twice',
        idempotencyKey: randomUUID(),
        items: [{ productVariantId: variantId, quantity: 1, modifierIds: [] }],
      });
    expect(publicRes.status).toBe(201);
    const orderNumber = publicRes.body.orderNumber;
    const dbOrder = await prisma.order.findUnique({ where: { invoiceNumber: orderNumber } });
    expect(dbOrder).toBeDefined();
    createdOrderIds.push(dbOrder!.id);

    const activeRes = await request(app)
      .get('/api/orders/active')
      .set('Authorization', `Bearer ${cashierToken}`);
    expect(activeRes.status).toBe(200);
    const found = activeRes.body.orders.find((o: any) => o.id === dbOrder!.id);
    expect(found).toBeDefined();
    expect(found.status).toBe('DRAFT');
    expect(found.orderType).toBe('ONLINE');
    expect(found.fulfillmentType).toBe('DELIVERY');
    expect(found.deliveryAddress).toBe('House 12, Street 4, DHA Phase 5');
    expect(found.deliveryNotes).toBe('Ring bell twice');
  });

  it('dispatchOrder sets dispatchedAt on ONLINE DELIVERY PUNCHED order and rejects PICKUP or DRAFT orders', async () => {
    // 1. Create DELIVERY online order and punch it
    const deliveryRes = await request(app)
      .post('/api/public/orders')
      .send({
        fulfillmentType: 'DELIVERY',
        customerName: 'Dispatch Test',
        customerPhone: testPhone,
        deliveryAddress: 'Plot 9, Gulberg III',
        idempotencyKey: randomUUID(),
        items: [{ productVariantId: variantId, quantity: 1, modifierIds: [] }],
      });
    expect(deliveryRes.status).toBe(201);
    const deliveryOrder = await prisma.order.findUnique({
      where: { invoiceNumber: deliveryRes.body.orderNumber },
    });
    createdOrderIds.push(deliveryOrder!.id);

    // Non-punched DRAFT should return 400
    const draftDispatchRes = await request(app)
      .post(`/api/orders/${deliveryOrder!.id}/dispatch`)
      .set('Authorization', `Bearer ${cashierToken}`);
    expect(draftDispatchRes.status).toBe(400);

    // Punch it
    const punchRes = await request(app)
      .post(`/api/orders/${deliveryOrder!.id}/punch`)
      .set('Authorization', `Bearer ${cashierToken}`);
    expect(punchRes.status).toBe(200);

    // Dispatch it
    const dispatchRes = await request(app)
      .post(`/api/orders/${deliveryOrder!.id}/dispatch`)
      .set('Authorization', `Bearer ${cashierToken}`);
    expect(dispatchRes.status).toBe(200);
    expect(dispatchRes.body.order.dispatchedAt).toBeTruthy();

    // Verify public tracking shows dispatchedAt
    const trackRes = await request(app).get(`/api/public/orders/${deliveryRes.body.orderNumber}`);
    expect(trackRes.status).toBe(200);
    expect(trackRes.body.dispatchedAt).toBeTruthy();

    // 2. Create PICKUP online order, punch it, and verify dispatch is rejected (400)
    const pickupRes = await request(app)
      .post('/api/public/orders')
      .send({
        fulfillmentType: 'PICKUP',
        customerName: 'Pickup Test',
        customerPhone: testPhone,
        idempotencyKey: randomUUID(),
        items: [{ productVariantId: variantId, quantity: 1, modifierIds: [] }],
      });
    expect(pickupRes.status).toBe(201);
    const pickupOrder = await prisma.order.findUnique({
      where: { invoiceNumber: pickupRes.body.orderNumber },
    });
    createdOrderIds.push(pickupOrder!.id);

    await request(app)
      .post(`/api/orders/${pickupOrder!.id}/punch`)
      .set('Authorization', `Bearer ${cashierToken}`);

    const pickupDispatchRes = await request(app)
      .post(`/api/orders/${pickupOrder!.id}/dispatch`)
      .set('Authorization', `Bearer ${cashierToken}`);
    expect(pickupDispatchRes.status).toBe(400);

    // 3. Unknown order returns 404
    const notFoundRes = await request(app)
      .post(`/api/orders/${randomUUID()}/dispatch`)
      .set('Authorization', `Bearer ${cashierToken}`);
    expect(notFoundRes.status).toBe(404);
  });

  it('wires markOrderReady to public tracking isReady flag', async () => {
    const pickupRes = await request(app)
      .post('/api/public/orders')
      .send({
        fulfillmentType: 'PICKUP',
        customerName: 'Ready Flag Test',
        customerPhone: testPhone,
        idempotencyKey: randomUUID(),
        items: [{ productVariantId: variantId, quantity: 1, modifierIds: [] }],
      });
    expect(pickupRes.status).toBe(201);
    const order = await prisma.order.findUnique({
      where: { invoiceNumber: pickupRes.body.orderNumber },
    });
    createdOrderIds.push(order!.id);

    await request(app)
      .post(`/api/orders/${order!.id}/punch`)
      .set('Authorization', `Bearer ${cashierToken}`);

    const beforeReady = await request(app).get(`/api/public/orders/${pickupRes.body.orderNumber}`);
    expect(beforeReady.status).toBe(200);
    expect(beforeReady.body.isReady).toBe(false);

    const markReadyRes = await request(app)
      .post(`/api/orders/${order!.id}/ready`)
      .set('Authorization', `Bearer ${cashierToken}`)
      .send({ ready: true });
    expect(markReadyRes.status).toBe(200);

    const afterReady = await request(app).get(`/api/public/orders/${pickupRes.body.orderNumber}`);
    expect(afterReady.status).toBe(200);
    expect(afterReady.body.isReady).toBe(true);
  });

  it('cancelOrder allows COUNTER to reject ONLINE DRAFT with RejectOnlineOrderSchema and persists cancelReason', async () => {
    const publicRes = await request(app)
      .post('/api/public/orders')
      .send({
        fulfillmentType: 'PICKUP',
        customerName: 'Reject Test',
        customerPhone: testPhone,
        idempotencyKey: randomUUID(),
        items: [{ productVariantId: variantId, quantity: 1, modifierIds: [] }],
      });
    expect(publicRes.status).toBe(201);
    const order = await prisma.order.findUnique({
      where: { invoiceNumber: publicRes.body.orderNumber },
    });
    createdOrderIds.push(order!.id);

    // Reject ONLINE DRAFT without adminPassword
    const rejectRes = await request(app)
      .post(`/api/orders/${order!.id}/cancel`)
      .set('Authorization', `Bearer ${cashierToken}`)
      .send({ reason: 'Item out of stock' });
    expect(rejectRes.status).toBe(200);
    expect(rejectRes.body.order.status).toBe('CANCELLED');
    expect(rejectRes.body.order.cancelReason).toBe('Item out of stock');

    // Public tracking reflects cancelReason
    const trackRes = await request(app).get(`/api/public/orders/${publicRes.body.orderNumber}`);
    expect(trackRes.status).toBe(200);
    expect(trackRes.body.status).toBe('CANCELLED');
    expect(trackRes.body.cancelReason).toBe('Item out of stock');

    // PUNCHED order still requires adminPassword
    const punchedRes = await request(app)
      .post('/api/public/orders')
      .send({
        fulfillmentType: 'PICKUP',
        customerName: 'Punched Cancel Guard',
        customerPhone: testPhone,
        idempotencyKey: randomUUID(),
        items: [{ productVariantId: variantId, quantity: 1, modifierIds: [] }],
      });
    const punchedOrder = await prisma.order.findUnique({
      where: { invoiceNumber: punchedRes.body.orderNumber },
    });
    createdOrderIds.push(punchedOrder!.id);

    await request(app)
      .post(`/api/orders/${punchedOrder!.id}/punch`)
      .set('Authorization', `Bearer ${cashierToken}`);

    const noPwdCancelRes = await request(app)
      .post(`/api/orders/${punchedOrder!.id}/cancel`)
      .set('Authorization', `Bearer ${cashierToken}`)
      .send({ reason: 'Should fail without password' });
    expect(noPwdCancelRes.status).toBe(400);
  });

  it('closeShift returns 409 with pendingOnlineOrdersCount when ONLINE DRAFT orders exist, and succeeds with force: true', async () => {
    const activeShift = await prisma.shift.findFirst({ where: { status: 'OPEN' } });
    expect(activeShift).toBeDefined();

    // Ensure at least one ONLINE DRAFT order exists in the active shift
    const draftRes = await request(app)
      .post('/api/public/orders')
      .send({
        fulfillmentType: 'PICKUP',
        customerName: 'Shift Guard Test',
        customerPhone: testPhone,
        idempotencyKey: randomUUID(),
        items: [{ productVariantId: variantId, quantity: 1, modifierIds: [] }],
      });
    expect(draftRes.status).toBe(201);
    const draftOrder = await prisma.order.findUnique({
      where: { invoiceNumber: draftRes.body.orderNumber },
    });
    createdOrderIds.push(draftOrder!.id);

    const closeBlockedRes = await request(app)
      .post('/api/shifts/close')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ countedCash: 1000 });
    expect(closeBlockedRes.status).toBe(409);
    expect(closeBlockedRes.body.pendingOnlineOrdersCount).toBeGreaterThanOrEqual(1);

    // Force close succeeds
    const forceCloseRes = await request(app)
      .post('/api/shifts/close')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ countedCash: 1000, force: true });
    expect(forceCloseRes.status).toBe(200);
  });

  it('createProduct and updateProduct accept showOnWebsite and websitePrice', async () => {
    const createRes = await request(app)
      .post('/api/menu/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        categoryId,
        name: `Web Test Latte ${Date.now()}`,
        showOnWebsite: false,
        variants: [
          {
            name: 'Regular',
            price: 500,
            websitePrice: 550,
            isDefault: true,
          },
        ],
      });
    expect(createRes.status).toBe(201);
    createdProductId = createRes.body.product.id;
    expect(createRes.body.product.showOnWebsite).toBe(false);
    expect(Number(createRes.body.product.variants[0].websitePrice)).toBe(550);

    const createdVariantId = createRes.body.product.variants[0].id;
    const updateRes = await request(app)
      .put(`/api/menu/products/${createdProductId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        showOnWebsite: true,
        variants: [
          {
            id: createdVariantId,
            name: 'Regular',
            price: 500,
            websitePrice: 600,
            isDefault: true,
          },
        ],
      });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.product.showOnWebsite).toBe(true);
    expect(Number(updateRes.body.product.variants[0].websitePrice)).toBe(600);
  });
});
