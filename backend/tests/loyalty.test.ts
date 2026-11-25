import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { prisma } from '../src/db/prisma.js';

describe('Customer Loyalty Tracking API Tests', () => {
  let adminToken: string;
  let cashierToken: string;
  let variantId: string;
  let createdShiftId: string | null = null;
  let existingShiftSnapshot: { id: string; tokenCounter: number } | null = null;
  let prevInvoiceCounter: number | null = null;
  const testPhone = `0399${Date.now().toString().slice(-7)}`;
  const createdOrderIds: string[] = [];
  let prevConfig: { targetOrders: number; prizeName: string; isEnabled: boolean } | null = null;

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

    const existingCfg = await prisma.loyaltyConfig.findUnique({ where: { id: 'DEFAULT' } });
    if (existingCfg) {
      prevConfig = {
        targetOrders: existingCfg.targetOrders,
        prizeName: existingCfg.prizeName,
        isEnabled: existingCfg.isEnabled,
      };
    }

    const activeShift = await prisma.shift.findFirst({ where: { status: 'OPEN' } });
    if (!activeShift) {
      const shift = await prisma.shift.create({
        data: {
          userId: adminRes.body.user.id,
          openingFloat: 1000,
          status: 'OPEN',
        },
      });
      createdShiftId = shift.id;
    } else {
      existingShiftSnapshot = { id: activeShift.id, tokenCounter: activeShift.tokenCounter };
    }
    const invCounter = await prisma.systemCounter.findUnique({ where: { id: 'ORDER_INVOICE' } });
    if (invCounter) prevInvoiceCounter = invCounter.value;

    const variant = await prisma.productVariant.findFirst({ where: { isActive: true } });
    expect(variant).toBeDefined();
    variantId = variant!.id;
  });

  afterAll(async () => {
    if (createdOrderIds.length > 0) {
      await prisma.order.deleteMany({ where: { id: { in: createdOrderIds } } });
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
    if (prevConfig) {
      await prisma.loyaltyConfig.upsert({
        where: { id: 'DEFAULT' },
        update: prevConfig,
        create: { id: 'DEFAULT', ...prevConfig },
      });
    }
    await prisma.$disconnect();
  });

  it('tracks loyalty points per paid order, triggers reward on target order, and resets to 0', async () => {
    // 1. Admin configures targetOrders = 3, prizeName = "Free Latte"
    const cfgRes = await request(app)
      .put('/api/loyalty/config')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ targetOrders: 3, prizeName: 'Free Latte', isEnabled: true });
    expect(cfgRes.status).toBe(200);
    expect(cfgRes.body.config.targetOrders).toBe(3);
    expect(cfgRes.body.config.prizeName).toBe('Free Latte');

    const createAndPay = async (phoneInput: string) => {
      const ordRes = await request(app)
        .post('/api/orders')
        .set('Authorization', `Bearer ${cashierToken}`)
        .send({
          orderType: 'TAKEAWAY',
          customerName: 'Ali Loyalty',
          customerPhone: phoneInput,
          items: [{ productVariantId: variantId, quantity: 1, modifierIds: [] }],
        });
      expect(ordRes.status).toBe(201);
      createdOrderIds.push(ordRes.body.order.id);

      const payRes = await request(app)
        .post(`/api/orders/${ordRes.body.order.id}/pay`)
        .set('Authorization', `Bearer ${cashierToken}`)
        .send({
          paymentMethod: 'CASH',
          amountPaidCash: Number(ordRes.body.order.grandTotal),
          amountPaidCard: 0,
          amountPaidDigital: 0,
        });
      expect(payRes.status).toBe(200);
      return ordRes.body.order;
    };

    // Order 1 paid -> loyaltyPoints: 1, isRewardOrder: false
    const o1 = await createAndPay(testPhone);
    const l1 = await request(app)
      .get(`/api/customers/lookup?phone=${testPhone}`)
      .set('Authorization', `Bearer ${cashierToken}`);
    expect(l1.status).toBe(200);
    expect(l1.body.customer.loyaltyPoints).toBe(1);
    expect(l1.body.customer.totalVisits).toBe(1);
    expect(l1.body.isRewardOrder).toBe(false);

    // Order 2 paid (with spaces in phone!) -> loyaltyPoints: 2, next order is 3rd (reward!) -> isRewardOrder: true
    const spacedPhone = `${testPhone.slice(0, 4)} ${testPhone.slice(4)}`;
    const o2 = await createAndPay(spacedPhone);
    const l2 = await request(app)
      .get(`/api/customers/lookup?phone=${testPhone}`)
      .set('Authorization', `Bearer ${cashierToken}`);
    expect(l2.status).toBe(200);
    expect(l2.body.customer.loyaltyPoints).toBe(2);
    expect(l2.body.isRewardOrder).toBe(true);

    // Unpaid DRAFT order does NOT affect loyaltyPoints
    const draftRes = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${cashierToken}`)
      .send({
        orderType: 'TAKEAWAY',
        customerName: 'Ali Loyalty',
        customerPhone: testPhone,
        items: [{ productVariantId: variantId, quantity: 1, modifierIds: [] }],
      });
    expect(draftRes.status).toBe(201);
    createdOrderIds.push(draftRes.body.order.id);
    const lDraft = await request(app)
      .get(`/api/customers/lookup?phone=${testPhone}`)
      .set('Authorization', `Bearer ${cashierToken}`);
    expect(lDraft.body.customer.loyaltyPoints).toBe(2);

    // Order 3 paid -> completes target 3 -> resets loyaltyPoints to 0, rewardsRedeemed = 1
    const o3 = await createAndPay(testPhone);
    const l3 = await request(app)
      .get(`/api/customers/lookup?phone=${testPhone}`)
      .set('Authorization', `Bearer ${cashierToken}`);
    expect(l3.status).toBe(200);
    expect(l3.body.customer.loyaltyPoints).toBe(0);
    expect(l3.body.customer.rewardsRedeemed).toBe(1);
    expect(l3.body.isRewardOrder).toBe(false);

    // Admin search returns customer with invoice numbers
    const searchRes = await request(app)
      .get(`/api/customers?search=${testPhone}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.totalCustomers).toBeGreaterThanOrEqual(1);
    const found = searchRes.body.customers.find((c: any) => c.phone === testPhone);
    expect(found).toBeDefined();
    expect(found.invoiceNumbers).toContain(o1.invoiceNumber);
    expect(found.invoiceNumbers).toContain(o2.invoiceNumber);
    expect(found.invoiceNumbers).toContain(o3.invoiceNumber);
  }, 60000);
});

