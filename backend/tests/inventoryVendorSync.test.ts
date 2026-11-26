import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { prisma } from '../src/db/prisma.js';

describe('Inventory Restock <-> AP Ledger Sync Tests', () => {
  let adminToken: string;
  let supplierId: string;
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

    const sup = await prisma.supplier.create({
      data: { name: `Sync Vendor ${Date.now()}` },
    });
    supplierId = sup.id;

    const ing = await prisma.ingredient.create({
      data: {
        name: 'Sync Cocoa Powder',
        sku: `SYNC-COC-${Date.now()}`,
        baseUnitId: unit!.id,
        supplierId,
        currentStock: 0,
        costPerBaseUnit: 0,
      },
    });
    ingId = ing.id;
  }, 60000);

  afterAll(async () => {
    if (supplierId) {
      await prisma.vendorLedgerEntry.deleteMany({ where: { supplierId } });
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
    await prisma.$disconnect();
  });

  it('creates PurchaseInvoice and VendorLedgerEntry when adjustInventory restocks with recordPurchaseBill=true', async () => {
    const res = await request(app)
      .post('/api/admin/inventory/adjust')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        ingredientId: ingId,
        quantityChange: 5000,
        type: 'RESTOCK_PURCHASE',
        supplierId,
        unitCost: 2,
        unitLabel: 'kg',
        unitMultiplier: 1000,
        recordPurchaseBill: true,
        paidAmount: 3000,
        paymentMethod: 'BANK_TRANSFER',
        reason: 'Quick restock',
      });

    expect(res.status).toBe(200);
    expect(res.body.ingredient.newStock).toBe(5000);
    expect(res.body.purchaseInvoice).toBeDefined();
    expect(res.body.purchaseInvoice.totalAmount).toBe(10000);
    expect(res.body.purchaseInvoice.status).toBe('PARTIAL');

    const sup = await prisma.supplier.findUnique({ where: { id: supplierId } });
    expect(Number(sup!.currentBalance)).toBe(7000);
  });

  it('rejects negative quantityChange when type is RESTOCK_PURCHASE', async () => {
    const badRes = await request(app)
      .post('/api/admin/inventory/adjust')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        ingredientId: ingId,
        quantityChange: -500,
        type: 'RESTOCK_PURCHASE',
        supplierId,
        unitCost: 2,
        recordPurchaseBill: true,
      });
    expect(badRes.status).toBe(400);
  });
});

