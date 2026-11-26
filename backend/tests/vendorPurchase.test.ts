import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { prisma } from '../src/db/prisma.js';

describe('Vendor Purchase Bill API Integration Tests', () => {
  let adminToken: string;
  let adminId: string;
  let supplierId: string;
  let unitId: string;
  let ingMilkId: string;
  let ingBeansId: string;
  let createdShiftId: string | null = null;
  let existingShiftId: string | null = null;
  let prevPurchaseCounter: number | null = null;
  let prevPaymentCounter: number | null = null;
  const createdCashMovementIds: string[] = [];

  beforeAll(async () => {
    const loginRes = await request(app).post('/api/auth/login').send({
      username: 'admin',
      password: 'admin123',
    });
    expect(loginRes.status).toBe(200);
    adminToken = loginRes.body.token;
    adminId = loginRes.body.user.userId || loginRes.body.user.id;

    const unit = await prisma.unit.findFirst({ where: { symbol: 'ml' } });
    expect(unit).toBeDefined();
    unitId = unit!.id;

    const sup = await prisma.supplier.create({
      data: { name: `Test Vendor ${Date.now()}`, phone: '03001112233' },
    });
    supplierId = sup.id;

    const milk = await prisma.ingredient.create({
      data: {
        name: 'Test Purchase Milk',
        sku: `TP-MILK-${Date.now()}`,
        baseUnitId: unitId,
        supplierId,
        currentStock: 1000,
        costPerBaseUnit: 0.25,
      },
    });
    ingMilkId = milk.id;

    const beans = await prisma.ingredient.create({
      data: {
        name: 'Test Purchase Beans',
        sku: `TP-BEAN-${Date.now()}`,
        baseUnitId: unitId,
        supplierId,
        currentStock: 0,
        costPerBaseUnit: 0,
      },
    });
    ingBeansId = beans.id;

    const purCounter = await prisma.systemCounter.findUnique({ where: { id: 'PURCHASE_INVOICE' } });
    if (purCounter) prevPurchaseCounter = purCounter.value;
    const payCounter = await prisma.systemCounter.findUnique({ where: { id: 'VENDOR_PAYMENT' } });
    if (payCounter) prevPaymentCounter = payCounter.value;

    const openShift = await prisma.shift.findFirst({ where: { status: 'OPEN' }, orderBy: { createdAt: 'desc' } });
    if (!openShift) {
      const sh = await prisma.shift.create({
        data: { userId: adminId, openingFloat: 10000, status: 'OPEN' },
      });
      createdShiftId = sh.id;
    } else {
      existingShiftId = openShift.id;
      const cm = await prisma.cashMovement.create({
        data: {
          shiftId: openShift.id,
          userId: adminId,
          type: 'CASH_IN',
          amount: 5000,
          reason: 'Test cash buffer',
        },
      });
      createdCashMovementIds.push(cm.id);
    }
  }, 60000);

  afterAll(async () => {
    if (createdCashMovementIds.length > 0) {
      await prisma.cashMovement.deleteMany({ where: { id: { in: createdCashMovementIds } } });
    }
    if (supplierId) {
      await prisma.vendorLedgerEntry.deleteMany({ where: { supplierId } });
      await prisma.vendorReturn.deleteMany({ where: { supplierId } });
      await prisma.vendorPayment.deleteMany({ where: { supplierId } });
      await prisma.purchaseInvoice.deleteMany({ where: { supplierId } });
    }
    const ingIds = [ingMilkId, ingBeansId].filter(Boolean);
    if (ingIds.length > 0) {
      await prisma.stockLog.deleteMany({ where: { ingredientId: { in: ingIds } } });
      await prisma.ingredient.deleteMany({ where: { id: { in: ingIds } } });
    }
    if (supplierId) {
      await prisma.supplier.deleteMany({ where: { id: supplierId } });
    }
    if (createdShiftId) {
      await prisma.shift.deleteMany({ where: { id: createdShiftId } });
    }
    if (prevPurchaseCounter !== null) {
      await prisma.systemCounter.update({ where: { id: 'PURCHASE_INVOICE' }, data: { value: prevPurchaseCounter } });
    } else {
      await prisma.systemCounter.deleteMany({ where: { id: 'PURCHASE_INVOICE' } });
    }
    if (prevPaymentCounter !== null) {
      await prisma.systemCounter.update({ where: { id: 'VENDOR_PAYMENT' }, data: { value: prevPaymentCounter } });
    } else {
      await prisma.systemCounter.deleteMany({ where: { id: 'VENDOR_PAYMENT' } });
    }
    await prisma.$disconnect();
  });

  it('posts a multi-item credit purchase invoice, updates WAC stock, creates ledger credit & enforces idempotency', async () => {
    const nextRes = await request(app)
      .get('/api/admin/purchases/next-number')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(nextRes.status).toBe(200);
    expect(nextRes.body.nextInvoiceNumber).toMatch(/^PUR-\d+$/);

    const idemKey = `idem-pur-${Date.now()}`;
    const payload = {
      supplierId,
      vendorBillNo: 'V-101',
      discountAmount: 0,
      otherCharges: 0,
      paidAmount: 0,
      idempotencyKey: idemKey,
      items: [
        {
          ingredientId: ingMilkId,
          quantity: 1,
          unitLabel: 'Carton (12 L)',
          unitMultiplier: 12000,
          pricingMode: 'LINE_TOTAL',
          priceInput: 3600,
        },
        {
          ingredientId: ingBeansId,
          quantity: 2,
          unitLabel: 'L',
          unitMultiplier: 1000,
          pricingMode: 'PER_UNIT',
          priceInput: 500,
        },
      ],
    };

    const res = await request(app)
      .post('/api/admin/purchases')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(payload);

    expect(res.status).toBe(201);
    expect(res.body.invoice.invoiceNumber).toBe(nextRes.body.nextInvoiceNumber);
    expect(res.body.invoice.totalAmount).toBe(4600);
    expect(res.body.invoice.status).toBe('UNPAID');

    // Idempotent retry returns the same invoice without doubling stock or balance
    const retryRes = await request(app)
      .post('/api/admin/purchases')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(payload);
    expect(retryRes.status).toBe(200);
    expect(retryRes.body.invoice.id).toBe(res.body.invoice.id);

    const [supAfter, milkAfter, beansAfter] = await Promise.all([
      prisma.supplier.findUnique({ where: { id: supplierId } }),
      prisma.ingredient.findUnique({ where: { id: ingMilkId } }),
      prisma.ingredient.findUnique({ where: { id: ingBeansId } }),
    ]);

    expect(Number(supAfter!.currentBalance)).toBe(4600);
    expect(Number(milkAfter!.currentStock)).toBe(13000);
    expect(Number(beansAfter!.currentStock)).toBe(2000);
    // WAC for milk: (1000*0.25 + 12000*0.30) / 13000 = 3850 / 13000 = 0.2962
    expect(Number(milkAfter!.costPerBaseUnit)).toBeCloseTo(0.2962, 3);
  });

  it('voids a posted invoice only with valid admin password, reverses stock & posts debit ledger entry', async () => {
    const createRes = await request(app)
      .post('/api/admin/purchases')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        supplierId,
        paidAmount: 0,
        items: [
          {
            ingredientId: ingBeansId,
            quantity: 1,
            unitLabel: 'L',
            unitMultiplier: 1000,
            pricingMode: 'PER_UNIT',
            priceInput: 500,
          },
        ],
      });
    expect(createRes.status).toBe(201);
    const invId = createRes.body.invoice.id;

    const badPassRes = await request(app)
      .post(`/api/admin/purchases/${invId}/void`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'Mistake', adminPassword: 'wrong' });
    expect(badPassRes.status).toBe(403);

    const voidRes = await request(app)
      .post(`/api/admin/purchases/${invId}/void`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'Duplicate entry', adminPassword: 'admin123' });
    expect(voidRes.status).toBe(200);
    expect(voidRes.body.invoice.status).toBe('VOIDED');

    const [supAfter, beansAfter, ledgerCount] = await Promise.all([
      prisma.supplier.findUnique({ where: { id: supplierId } }),
      prisma.ingredient.findUnique({ where: { id: ingBeansId } }),
      prisma.vendorLedgerEntry.count({ where: { purchaseInvoiceId: invId } }),
    ]);
    expect(Number(supAfter!.currentBalance)).toBe(4600);
    expect(Number(beansAfter!.currentStock)).toBe(2000);
    expect(ledgerCount).toBe(2); // PURCHASE credit + VOID debit (append-only)
  });

  it('supports immediate CASH_DRAWER payment on purchase and creates CashMovement(CASH_OUT)', async () => {
    const shiftId = createdShiftId || existingShiftId!;
    expect(shiftId).toBeDefined();

    const res = await request(app)
      .post('/api/admin/purchases')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        supplierId,
        paidAmount: 1000,
        paymentMethod: 'CASH_DRAWER',
        items: [
          {
            ingredientId: ingBeansId,
            quantity: 2,
            unitLabel: 'L',
            unitMultiplier: 1000,
            pricingMode: 'PER_UNIT',
            priceInput: 500,
          },
        ],
      });

    expect(res.status).toBe(201);
    expect(res.body.invoice.status).toBe('PAID');
    expect(res.body.payment?.cashMovementId).toBeTruthy();
    if (res.body.payment?.cashMovementId) {
      createdCashMovementIds.push(res.body.payment.cashMovementId);
    }

    const supAfter = await prisma.supplier.findUnique({ where: { id: supplierId } });
    expect(Number(supAfter!.currentBalance)).toBe(4600);

    // Verify PURCHASE sorts before PAYMENT in ledger & backdated ordering never inverts
    const ledgerRows = await prisma.vendorLedgerEntry.findMany({
      where: { purchaseInvoiceId: res.body.invoice.id },
      orderBy: [{ entryDate: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }],
    });
    expect(ledgerRows.map((r) => r.type)).toEqual(['PURCHASE', 'PAYMENT']);
    expect(Number(ledgerRows[0].balanceAfter)).toBe(5600);
    expect(Number(ledgerRows[1].balanceAfter)).toBe(4600);
  });

  it('rolls back entire purchase invoice and stock updates if immediate CASH_DRAWER payment fails', async () => {
    const milkBefore = await prisma.ingredient.findUnique({ where: { id: ingMilkId } });
    const countBefore = await prisma.purchaseInvoice.count({ where: { supplierId } });

    const failRes = await request(app)
      .post('/api/admin/purchases')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        supplierId,
        paidAmount: 9999999,
        paymentMethod: 'CASH_DRAWER',
        items: [
          {
            ingredientId: ingMilkId,
            quantity: 1,
            unitLabel: 'L',
            unitMultiplier: 1000,
            pricingMode: 'PER_UNIT',
            priceInput: 9999999,
          },
        ],
      });

    expect(failRes.status).toBe(400);

    const [milkAfter, countAfter, supAfter] = await Promise.all([
      prisma.ingredient.findUnique({ where: { id: ingMilkId } }),
      prisma.purchaseInvoice.count({ where: { supplierId } }),
      prisma.supplier.findUnique({ where: { id: supplierId } }),
    ]);
    expect(Number(milkAfter!.currentStock)).toBe(Number(milkBefore!.currentStock));
    expect(countAfter).toBe(countBefore);
    expect(Number(supAfter!.currentBalance)).toBe(4600);
  });
});

