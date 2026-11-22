import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { prisma } from '../src/db/prisma.js';

describe('TICKET-18: Full End-to-End System Integration Testing', () => {
  let authToken = '';
  let cashierUserId = '';
  let testShiftId = '';
  let testOrderId = '';
  let testVariantId = '';
  let initialStock = 0;
  let testIngredientId = '';

  beforeAll(async () => {
    // 1. Login as Cashier / Admin
    const loginRes = await request(app).post('/api/auth/login').send({
      username: 'cashier',
      password: 'admin123',
    });
    expect(loginRes.status).toBe(200);
    authToken = loginRes.body.token;
    cashierUserId = loginRes.body.user.userId;

    // 2. Ensure an open shift exists
    let activeShift = await prisma.shift.findFirst({
      where: { status: 'OPEN' },
      select: { id: true },
    });

    if (!activeShift) {
      const shiftRes = await request(app)
        .post('/api/shifts/open')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ openingFloat: 5000, notes: 'E2E Testing Shift' });
      testShiftId = shiftRes.body.shift.id;
    } else {
      testShiftId = activeShift.id;
    }

    // 3. Find a product variant with recipe ingredients
    const variant = await prisma.productVariant.findFirst({
      where: {
        recipes: {
          some: {
            items: { some: {} },
          },
        },
      },
      include: {
        recipes: {
          include: { items: true },
        },
      },
    });

    if (variant) {
      testVariantId = variant.id;
      const firstItem = variant.recipes[0]?.items[0];
      if (firstItem) {
        testIngredientId = firstItem.ingredientId;
        const ing = await prisma.ingredient.findUnique({
          where: { id: testIngredientId },
          select: { currentStock: true },
        });
        initialStock = Number(ing?.currentStock || 0);
      }
    }
  });

  afterAll(async () => {
    if (testOrderId) {
      await prisma.orderItemModifier.deleteMany({
        where: { orderItem: { orderId: testOrderId } },
      });
      await prisma.orderItem.deleteMany({ where: { orderId: testOrderId } });
      await prisma.order.deleteMany({ where: { id: testOrderId } });
    }
    await prisma.$disconnect();
  });

  it('Step 1: Waiter punches an order for Table T-03 to Kitchen (KOT)', async () => {
    const createRes = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        orderType: 'DINE_IN',
        tableNumber: 'T-03',
        customerName: 'Ahmad Khan',
        customerPhone: '03001112233',
        items: [
          {
            productVariantId: testVariantId,
            quantity: 2,
            modifierIds: [],
            notes: 'Extra chilled, less sweet',
          },
        ],
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.order).toBeDefined();
    expect(createRes.body.order.status).toBe('DRAFT');
    testOrderId = createRes.body.order.id;

    // Punch order to kitchen
    const punchRes = await request(app)
      .post(`/api/orders/${testOrderId}/punch`)
      .set('Authorization', `Bearer ${authToken}`);

    expect(punchRes.status).toBe(200);
    expect(punchRes.body.order.status).toBe('PUNCHED');
  });

  it('Step 2: Generates Barista KOT with token #, table #, notes and ESC/POS cut', async () => {
    const kotRes = await request(app)
      .get(`/api/orders/${testOrderId}/escpos/kot?width=80`)
      .set('Authorization', `Bearer ${authToken}`);

    expect(kotRes.status).toBe(200);
    expect(kotRes.body.success).toBe(true);
    expect(kotRes.body.text).toContain('FIZZ & BREW');
    expect(kotRes.body.text).toContain('THE SPOT FOR CHILL');
    expect(kotRes.body.text).toContain('* KITCHEN TOKEN *');
    expect(kotRes.body.text).toContain('Table: T-03');
    expect(kotRes.body.text).toContain('Extra chilled, less sweet');
    expect(kotRes.body.escposBase64).toBeDefined();
  });

  it('Step 3: Cashier views active orders list showing Table T-03', async () => {
    const activeRes = await request(app)
      .get('/api/orders/active')
      .set('Authorization', `Bearer ${authToken}`);

    expect(activeRes.status).toBe(200);
    expect(activeRes.body.orders).toBeDefined();
    const foundOrder = activeRes.body.orders.find((o: any) => o.id === testOrderId);
    expect(foundOrder).toBeDefined();
    expect(foundOrder.tableNumber).toBe('T-03');
  });

  it('Step 4: Cashier collects split-tender payment and recipe stock deducts atomically', async () => {
    const orderBefore = await prisma.order.findUnique({
      where: { id: testOrderId },
      select: { grandTotal: true },
    });
    const total = Number(orderBefore?.grandTotal || 1000);

    const cashPart = Math.floor(total / 2);
    const cardPart = total - cashPart;

    const payRes = await request(app)
      .post(`/api/orders/${testOrderId}/pay`)
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        paymentMethod: 'SPLIT',
        amountPaidCash: cashPart,
        amountPaidCard: cardPart,
        amountPaidDigital: 0,
        cashTendered: cashPart + 500, // tendered extra cash
      });

    expect(payRes.status).toBe(200);
    expect(payRes.body.success).toBe(true);
    expect(payRes.body.order.status).toBe('PAID');
    expect(Number(payRes.body.order.changeDue)).toBe(500);

    // Verify atomic recipe ingredient stock decrement
    if (testIngredientId) {
      const ingAfter = await prisma.ingredient.findUnique({
        where: { id: testIngredientId },
        select: { currentStock: true },
      });
      const stockAfter = Number(ingAfter?.currentStock || 0);
      expect(stockAfter).toBeLessThan(initialStock);
    }
  });

  it('Step 5: Customer Tax Invoice generates with invoice #, change due, and branding', async () => {
    const receiptRes = await request(app)
      .get(`/api/orders/${testOrderId}/escpos/receipt?width=80`)
      .set('Authorization', `Bearer ${authToken}`);

    expect(receiptRes.status).toBe(200);
    expect(receiptRes.body.success).toBe(true);
    expect(receiptRes.body.text).toContain('FIZZ & BREW');
    expect(receiptRes.body.text).toContain('THE SPOT FOR CHILL');
    expect(receiptRes.body.text).toContain('TOTAL PAYABLE:');
    expect(receiptRes.body.text).toContain('Change Returned:');
    expect(receiptRes.body.text).toContain('Rs. 500');
    expect(receiptRes.body.text).toContain('Thank you for chilling with us!');
  });
});

