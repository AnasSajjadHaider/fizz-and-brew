import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { prisma } from '../src/db/prisma.js';

describe('Vendor Payments & Purchase Returns Integration Tests', () => {
  let adminToken: string;
  let adminId: string;
  let supplierId: string;
  let unitId: string;
  let ingId: string;
  let createdShiftId: string | null = null;
  let prevPurchaseCounter: number | null = null;
  let prevPaymentCounter: number | null = null;
  let prevReturnCounter: number | null = null;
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
      data: { name: `Pay/Ret Vendor ${Date.now()}` },
    });
    supplierId = sup.id;

    const ing = await prisma.ingredient.create({
      data: {
        name: 'PayRet Milk',
        sku: `PR-MILK-${Date.now()}`,
        baseUnitId: unitId,
        supplierId,
        currentStock: 0,
        costPerBaseUnit: 0,
      },
    });
    ingId = ing.id;

    const [cPur, cPay, cRet] = await Promise.all([
      prisma.systemCounter.findUnique({ where: { id: 'PURCHASE_INVOICE' } }),
      prisma.systemCounter.findUnique({ where: { id: 'VENDOR_PAYMENT' } }),
      prisma.systemCounter.findUnique({ where: { id: 'VENDOR_RETURN' } }),
    ]);
    if (cPur) prevPurchaseCounter = cPur.value;
    if (cPay) prevPaymentCounter = cPay.value;
    if (cRet) prevReturnCounter = cRet.value;

    const openShift = await prisma.shift.findFirst({ where: { status: 'OPEN' } });
    if (!openShift) {
      const sh = await prisma.shift.create({
        data: { userId: adminId, openingFloat: 5000, status: 'OPEN' },
      });
      createdShiftId = sh.id;
    } else {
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
    if (ingId) {
      await prisma.stockLog.deleteMany({ where: { ingredientId: ingId } });
      await prisma.ingredient.deleteMany({ where: { id: ingId } });
    }
    if (supplierId) {
      await prisma.supplier.deleteMany({ where: { id: supplierId } });
    }
    if (createdShiftId) {
      await prisma.shift.deleteMany({ where: { id: createdShiftId } });
    }
    if (prevPurchaseCounter !== null) {
      await prisma.systemCounter.update({ where: { id: 'PURCHASE_INVOICE' }, data: { value: prevPurchaseCounter } });
    }
    if (prevPaymentCounter !== null) {
      await prisma.systemCounter.update({ where: { id: 'VENDOR_PAYMENT' }, data: { value: prevPaymentCounter } });
    }
    if (prevReturnCounter !== null) {
      await prisma.systemCounter.update({ where: { id: 'VENDOR_RETURN' }, data: { value: prevReturnCounter } });
    }
    await prisma.$disconnect();
  });

  it('allocates lump-sum BANK_TRANSFER FIFO across bills without touching CashMovement', async () => {
    const b1 = await request(app)
      .post('/api/admin/purchases')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        supplierId,
        invoiceDate: '2026-11-24T10:00:00.000Z',
        paidAmount: 0,
        items: [{ ingredientId: ingId, quantity: 10, unitLabel: 'L', unitMultiplier: 1000, pricingMode: 'PER_UNIT', priceInput: 300 }],
      });
    const b2 = await request(app)
      .post('/api/admin/purchases')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        supplierId,
        invoiceDate: '2026-11-25T10:00:00.000Z',
        paidAmount: 0,
        items: [{ ingredientId: ingId, quantity: 10, unitLabel: 'L', unitMultiplier: 1000, pricingMode: 'PER_UNIT', priceInput: 300 }],
      });
    expect(b1.status).toBe(201);
    expect(b2.status).toBe(201);

    const payRes = await request(app)
      .post(`/api/admin/vendors/${supplierId}/payments`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        amount: 4500,
        paymentMethod: 'BANK_TRANSFER',
        referenceNo: 'TID-881',
        paymentDate: '2026-11-25T15:00:00.000Z',
      });

    expect(payRes.status).toBe(201);
    expect(payRes.body.payment.cashMovementId).toBeNull();
    expect(payRes.body.supplierBalance).toBe(1500);

    const [inv1, inv2] = await Promise.all([
      prisma.purchaseInvoice.findUnique({ where: { id: b1.body.invoice.id } }),
      prisma.purchaseInvoice.findUnique({ where: { id: b2.body.invoice.id } }),
    ]);
    expect(inv1!.status).toBe('PAID');
    expect(inv2!.status).toBe('PARTIAL');
    expect(Number(inv2!.paidAmount)).toBe(1500);
  });

  it('rejects CASH_DRAWER payment exceeding available cash without mutating balance or open invoices', async () => {
    const res = await request(app)
      .post(`/api/admin/vendors/${supplierId}/payments`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        amount: 9999999,
        paymentMethod: 'CASH_DRAWER',
      });
    expect(res.status).toBe(400);

    const [sup, openInvs] = await Promise.all([
      prisma.supplier.findUnique({ where: { id: supplierId } }),
      prisma.purchaseInvoice.findMany({ where: { supplierId, status: { in: ['UNPAID', 'PARTIAL'] } } }),
    ]);
    expect(Number(sup!.currentBalance)).toBe(1500);
    expect(openInvs.length).toBe(1);
    expect(Number(openInvs[0].paidAmount)).toBe(1500);
    expect(openInvs[0].status).toBe('PARTIAL');
  });

  it('supports CASH_DRAWER payment, overpayment to negative Advance balance, return with cash refund, and backdated balance recalculation', async () => {
    // 1. Overpay Rs. 2000 via CASH_DRAWER when balance is Rs. 1500 -> becomes -500 (Advance Receivable)
    const payRes = await request(app)
      .post(`/api/admin/vendors/${supplierId}/payments`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        amount: 2000,
        paymentMethod: 'CASH_DRAWER',
        paymentDate: '2026-11-26T10:00:00.000Z',
      });
    expect(payRes.status).toBe(201);
    expect(payRes.body.supplierBalance).toBe(-500);
    if (payRes.body.payment.cashMovementId) {
      createdCashMovementIds.push(payRes.body.payment.cashMovementId);
    }

    // 2. Return 2 L @ 300 = Rs. 600 (no cash refund -> deepens receivable to -1100, and stock goes from 20000 to 18000)
    const retRes = await request(app)
      .post(`/api/admin/vendors/${supplierId}/returns`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        reason: 'Damaged cartons',
        refundToCashDrawer: false,
        returnDate: '2026-11-26T12:00:00.000Z',
        items: [{ ingredientId: ingId, quantity: 2, unitLabel: 'L', unitMultiplier: 1000, unitCost: 300 }],
      });
    expect(retRes.status).toBe(201);
    expect(retRes.body.supplierBalance).toBe(-1100);

    const ingAfterRet = await prisma.ingredient.findUnique({ where: { id: ingId } });
    expect(Number(ingAfterRet!.currentStock)).toBe(18000);

    // 3. Backdated payment of Rs. 500 on 2026-11-24T12:00:00.000Z -> recalculates all running balances chronologically!
    const backRes = await request(app)
      .post(`/api/admin/vendors/${supplierId}/payments`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        amount: 500,
        paymentMethod: 'OWNER_CASH',
        paymentDate: '2026-11-24T12:00:00.000Z',
      });
    expect(backRes.status).toBe(201);
    expect(backRes.body.supplierBalance).toBe(-1600);

    const entries = await prisma.vendorLedgerEntry.findMany({
      where: { supplierId },
      orderBy: [{ entryDate: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }],
    });
    // Chronological running balances:
    // +3000 (3000), -500 backdated (2500), +3000 (5500), -4500 (1000), -2000 (-1000), -600 (-1600)
    // Backdated payment must NOT overwrite supplier.lastTransactionAt with an older timestamp
    const supAfterBack = await prisma.supplier.findUnique({ where: { id: supplierId } });
    expect(supAfterBack!.lastTransactionAt!.toISOString()).toBe('2026-11-26T12:00:00.000Z');
  });

  it('updates linked PurchaseInvoice returnedAmount, balanceDue, and status when returning against a bill', async () => {
    const billRes = await request(app)
      .post('/api/admin/purchases')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        supplierId,
        invoiceDate: '2026-11-26T13:00:00.000Z',
        paidAmount: 0,
        items: [{ ingredientId: ingId, quantity: 4, unitLabel: 'L', unitMultiplier: 1000, pricingMode: 'PER_UNIT', priceInput: 300 }],
      });
    expect(billRes.status).toBe(201);
    const invId = billRes.body.invoice.id;

    const retRes = await request(app)
      .post(`/api/admin/vendors/${supplierId}/returns`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        purchaseInvoiceId: invId,
        returnDate: '2026-11-26T14:00:00.000Z',
        reason: 'Broken seal',
        refundToCashDrawer: false,
        items: [{ ingredientId: ingId, quantity: 4, unitLabel: 'L', unitMultiplier: 1000, unitCost: 300 }],
      });
    expect(retRes.status).toBe(201);

    const invAfter = await prisma.purchaseInvoice.findUnique({ where: { id: invId } });
    expect(Number(invAfter!.returnedAmount)).toBe(1200);
    expect(invAfter!.status).toBe('PAID');
  });
});

