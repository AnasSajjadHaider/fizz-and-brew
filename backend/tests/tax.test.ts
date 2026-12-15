import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { prisma } from '../src/db/prisma.js';
import { EscPosGenerator } from '../src/services/EscPosGenerator.js';

describe('SRB Split Tax Calculation & Persistence Tests', () => {
  let adminToken: string;
  let cashierToken: string;
  let variantId: string;
  let variantPrice = 0;
  let createdShiftId: string | null = null;
  let existingShiftSnapshot: { id: string; tokenCounter: number } | null = null;
  let prevInvoiceCounter: number | null = null;
  const createdOrderIds: string[] = [];
  let prevTax: { isEnabled: boolean; cashRate: number; cardRate: number; taxLabel: string } | null = null;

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

    const existingTax = await prisma.taxConfig.findUnique({ where: { id: 'DEFAULT' } });
    if (existingTax) {
      prevTax = {
        isEnabled: existingTax.isEnabled,
        cashRate: Number(existingTax.cashRate),
        cardRate: Number(existingTax.cardRate),
        taxLabel: existingTax.taxLabel,
      };
    }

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

    const variant = await prisma.productVariant.findFirst({
      where: {
        isActive: true,
        product: {
          isActive: true,
          category: { isActive: true, isTaxable: true },
        },
      },
    });
    expect(variant).toBeDefined();
    variantId = variant!.id;
    variantPrice = Number(variant!.price);
  });

  afterAll(async () => {
    if (createdOrderIds.length > 0) {
      await prisma.order.deleteMany({ where: { id: { in: createdOrderIds } } });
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
    if (prevTax) {
      await prisma.taxConfig.upsert({
        where: { id: 'DEFAULT' },
        update: prevTax,
        create: { id: 'DEFAULT', ...prevTax },
      });
    }
    await prisma.$disconnect();
  });

  it('applies 15% tax on Cash and 8% tax on Card, persists taxAmount, and prints on receipt', async () => {
    // 1. Admin configures 15% Cash / 8% Card
    const cfgRes = await request(app)
      .put('/api/tax/config')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isEnabled: true, cashRate: 15, cardRate: 8, taxLabel: 'SRB Tax' });
    expect(cfgRes.status).toBe(200);
    expect(cfgRes.body.config.cashRate).toBe(15);
    expect(cfgRes.body.config.cardRate).toBe(8);

    // 2. Cash order -> 15% tax
    const oCash = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${cashierToken}`)
      .send({
        orderType: 'TAKEAWAY',
        items: [{ productVariantId: variantId, quantity: 1, modifierIds: [] }],
      });
    expect(oCash.status).toBe(201);
    createdOrderIds.push(oCash.body.order.id);

    const expectedCashTax = Math.round(((variantPrice * 15) / 100) * 100) / 100;
    const expectedCashTotal = Math.round((variantPrice + expectedCashTax) * 100) / 100;

    const payCash = await request(app)
      .post(`/api/orders/${oCash.body.order.id}/pay`)
      .set('Authorization', `Bearer ${cashierToken}`)
      .send({
        paymentMethod: 'CASH',
        amountPaidCash: expectedCashTotal,
        amountPaidCard: 0,
        amountPaidDigital: 0,
      });
    expect(payCash.status).toBe(200);
    expect(Number(payCash.body.order.taxRate)).toBe(15);
    expect(Number(payCash.body.order.taxAmount)).toBeCloseTo(expectedCashTax, 2);
    expect(Number(payCash.body.order.grandTotal)).toBeCloseTo(expectedCashTotal, 2);

    // 3. Card order -> 8% tax
    const oCard = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${cashierToken}`)
      .send({
        orderType: 'TAKEAWAY',
        items: [{ productVariantId: variantId, quantity: 1, modifierIds: [] }],
      });
    expect(oCard.status).toBe(201);
    createdOrderIds.push(oCard.body.order.id);

    const expectedCardTax = Math.round(((variantPrice * 8) / 100) * 100) / 100;
    const expectedCardTotal = Math.round((variantPrice + expectedCardTax) * 100) / 100;

    const payCard = await request(app)
      .post(`/api/orders/${oCard.body.order.id}/pay`)
      .set('Authorization', `Bearer ${cashierToken}`)
      .send({
        paymentMethod: 'CARD',
        amountPaidCash: 0,
        amountPaidCard: expectedCardTotal,
        amountPaidDigital: 0,
      });
    expect(payCard.status).toBe(200);
    expect(Number(payCard.body.order.taxRate)).toBe(8);
    expect(Number(payCard.body.order.taxAmount)).toBeCloseTo(expectedCardTax, 2);
    expect(Number(payCard.body.order.grandTotal)).toBeCloseTo(expectedCardTotal, 2);

    // 4. Receipt text includes Tax line
    const receiptText = EscPosGenerator.generateTextReceipt(
      {
        invoiceNumber: 'FB-1099',
        dailyTokenNumber: 1,
        orderType: 'TAKEAWAY',
        items: [{ name: 'Latte', variantName: 'Regular', quantity: 1, unitPrice: 1000, subtotal: 1000 }],
        subtotal: 1000,
        discountAmount: 0,
        taxRate: 15,
        taxAmount: 150,
        grandTotal: 1150,
        paymentMethod: 'CASH',
      },
      80
    );
    expect(receiptText).toContain('GST (15%):');
    expect(receiptText).toContain('Rs. 150');
  }, 60000);
});

