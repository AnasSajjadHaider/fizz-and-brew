import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { prisma } from '../src/db/prisma.js';

describe('Vendor Accounts Summary, Opening Balance & Keyset Ledger Query Tests', () => {
  let adminToken: string;
  let supPayableId: string;
  let supAdvanceId: string;
  let unitId: string;
  let ingId: string;

  beforeAll(async () => {
    const loginRes = await request(app).post('/api/auth/login').send({
      username: 'admin',
      password: 'admin123',
    });
    expect(loginRes.status).toBe(200);
    adminToken = loginRes.body.token;

    const unit = await prisma.unit.findFirst({ where: { symbol: 'g' } });
    expect(unit).toBeDefined();
    unitId = unit!.id;

    const [s1, s2] = await Promise.all([
      prisma.supplier.create({ data: { name: `Acc Payable Vendor ${Date.now()}` } }),
      prisma.supplier.create({ data: { name: `Acc Advance Vendor ${Date.now()}` } }),
    ]);
    supPayableId = s1.id;
    supAdvanceId = s2.id;

    const ing = await prisma.ingredient.create({
      data: {
        name: 'Ledger Test Coffee',
        sku: `LT-COF-${Date.now()}`,
        baseUnitId: unitId,
        supplierId: supPayableId,
        currentStock: 0,
        costPerBaseUnit: 0,
      },
    });
    ingId = ing.id;
  }, 60000);

  afterAll(async () => {
    const supIds = [supPayableId, supAdvanceId].filter(Boolean);
    if (supIds.length > 0) {
      await prisma.vendorLedgerEntry.deleteMany({ where: { supplierId: { in: supIds } } });
      await prisma.vendorReturn.deleteMany({ where: { supplierId: { in: supIds } } });
      await prisma.vendorPayment.deleteMany({ where: { supplierId: { in: supIds } } });
      await prisma.purchaseInvoice.deleteMany({ where: { supplierId: { in: supIds } } });
    }
    if (ingId) {
      await prisma.stockLog.deleteMany({ where: { ingredientId: ingId } });
      await prisma.ingredient.deleteMany({ where: { id: ingId } });
    }
    if (supIds.length > 0) {
      await prisma.supplier.deleteMany({ where: { id: { in: supIds } } });
    }
    await prisma.$disconnect();
  });

  it('sets opening balances (PAYABLE & ADVANCE), computes unified accounts summary, and blocks archiving with non-zero balance', async () => {
    const ob1 = await request(app)
      .post(`/api/admin/vendors/${supPayableId}/opening-balance`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        balanceType: 'PAYABLE',
        amount: 5000,
        entryDate: '2026-11-20T09:00:00.000Z',
        notes: 'Oct closing',
      });
    expect(ob1.status).toBe(201);
    expect(ob1.body.supplierBalance).toBe(5000);

    const ob2 = await request(app)
      .post(`/api/admin/vendors/${supAdvanceId}/opening-balance`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        balanceType: 'ADVANCE',
        amount: 2000,
        entryDate: '2026-11-20T09:00:00.000Z',
        notes: 'Advance deposit',
      });
    expect(ob2.status).toBe(201);
    expect(ob2.body.supplierBalance).toBe(-2000);

    // Block deactivation when balance != 0
    const blockRes = await request(app)
      .put(`/api/admin/suppliers/${supPayableId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false });
    expect(blockRes.status).toBe(400);

    const accRes = await request(app)
      .get('/api/admin/vendors/accounts')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(accRes.status).toBe(200);
    expect(accRes.body.summary.totalPayable).toBeGreaterThanOrEqual(5000);
    expect(accRes.body.summary.totalReceivable).toBeGreaterThanOrEqual(2000);

    const v1 = accRes.body.vendors.find((v: any) => v.id === supPayableId);
    const v2 = accRes.body.vendors.find((v: any) => v.id === supAdvanceId);
    expect(v1.currentBalance).toBe(5000);
    expect(v2.currentBalance).toBe(-2000);
  });

  it('returns date-filtered opening/closing balances, keyset cursor pagination without overlap, and CSV export', async () => {
    // Add 2 more transactions after Nov 21
    await request(app)
      .post('/api/admin/purchases')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        supplierId: supPayableId,
        invoiceDate: '2026-11-22T10:00:00.000Z',
        paidAmount: 0,
        items: [{ ingredientId: ingId, quantity: 2, unitLabel: 'kg', unitMultiplier: 1000, pricingMode: 'PER_UNIT', priceInput: 1500 }],
      });

    await request(app)
      .post(`/api/admin/vendors/${supPayableId}/payments`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        amount: 1000,
        paymentMethod: 'BANK_TRANSFER',
        paymentDate: '2026-11-23T12:00:00.000Z',
      });

    // Date filter from Nov 21 -> Nov 25 should show openingBalance = 5000, credit = 3000, debit = 1000, closing = 7000
    const page1 = await request(app)
      .get(`/api/admin/vendors/${supPayableId}/ledger?from=2026-11-21T00:00:00.000Z&to=2026-11-25T23:59:59.000Z&limit=1`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(page1.status).toBe(200);
    expect(page1.body.period.openingBalance).toBe(5000);
    expect(page1.body.period.periodCredit).toBe(3000);
    expect(page1.body.period.periodDebit).toBe(1000);
    expect(page1.body.period.closingBalance).toBe(7000);
    expect(page1.body.entries.length).toBe(1);
    expect(page1.body.nextCursor).toBeTruthy();

    const page2 = await request(app)
      .get(`/api/admin/vendors/${supPayableId}/ledger?from=2026-11-21T00:00:00.000Z&to=2026-11-25T23:59:59.000Z&limit=1&cursor=${encodeURIComponent(page1.body.nextCursor)}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(page2.status).toBe(200);
    expect(page2.body.entries.length).toBe(1);
    expect(page2.body.entries[0].id).not.toBe(page1.body.entries[0].id);

    const csvRes = await request(app)
      .get(`/api/admin/vendors/${supPayableId}/ledger?format=csv`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers['content-type']).toContain('text/csv');
    expect(csvRes.text).toContain('Date,Type,Ref #,Narration,Payment Mode,Debit,Credit,Balance');
  });
});

