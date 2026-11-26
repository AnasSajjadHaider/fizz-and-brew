import { describe, it, expect } from 'vitest';
import {
  UpdateSupplierSchema,
  VendorOpeningBalanceSchema,
  CreatePurchaseInvoiceSchema,
  VoidPurchaseInvoiceSchema,
  CreateVendorPaymentSchema,
  CreatePurchaseReturnSchema,
} from '../src/schemas.js';

describe('Vendor Purchasing & AP Ledger Zod Schemas', () => {
  it('validates a multi-item purchase invoice with pack multiplier and optional payment', () => {
    const valid = CreatePurchaseInvoiceSchema.safeParse({
      supplierId: 'sup-1',
      vendorBillNo: 'INV-882',
      invoiceDate: '2026-11-26T10:00:00.000Z',
      discountAmount: 200,
      otherCharges: 150,
      paidAmount: 5000,
      paymentMethod: 'CASH_DRAWER',
      idempotencyKey: 'idem-pur-1',
      items: [
        {
          ingredientId: 'ing-milk',
          quantity: 2,
          unitLabel: 'Carton (12 L)',
          unitMultiplier: 12000,
          pricingMode: 'LINE_TOTAL',
          priceInput: 6500,
        },
        {
          ingredientId: 'ing-beans',
          quantity: 5,
          unitLabel: 'kg',
          unitMultiplier: 1000,
          pricingMode: 'PER_UNIT',
          priceInput: 3800,
        },
      ],
    });
    expect(valid.success).toBe(true);

    const emptyItems = CreatePurchaseInvoiceSchema.safeParse({
      supplierId: 'sup-1',
      items: [],
    });
    expect(emptyItems.success).toBe(false);

    const paidWithoutMethod = CreatePurchaseInvoiceSchema.safeParse({
      supplierId: 'sup-1',
      paidAmount: 500,
      items: [
        {
          ingredientId: 'ing-milk',
          quantity: 1,
          unitLabel: 'L',
          unitMultiplier: 1000,
          pricingMode: 'PER_UNIT',
          priceInput: 300,
        },
      ],
    });
    expect(paidWithoutMethod.success).toBe(false);
  });

  it('validates vendor payment schema', () => {
    expect(
      CreateVendorPaymentSchema.safeParse({
        amount: 2500,
        paymentMethod: 'BANK_TRANSFER',
        referenceNo: 'TID-9910',
        idempotencyKey: 'idem-pay-1',
      }).success
    ).toBe(true);

    expect(
      CreateVendorPaymentSchema.safeParse({
        amount: 0,
        paymentMethod: 'CASH_DRAWER',
      }).success
    ).toBe(false);
  });

  it('validates purchase return and void schemas', () => {
    expect(
      CreatePurchaseReturnSchema.safeParse({
        reason: 'Sour milk batch',
        refundToCashDrawer: false,
        items: [{ ingredientId: 'ing-milk', quantity: 2, unitMultiplier: 1000, unitLabel: 'L', unitCost: 280 }],
      }).success
    ).toBe(true);

    expect(
      CreatePurchaseReturnSchema.safeParse({
        reason: '',
        items: [{ ingredientId: 'ing-milk', quantity: 2, unitMultiplier: 1000, unitLabel: 'L', unitCost: 280 }],
      }).success
    ).toBe(false);

    expect(
      VoidPurchaseInvoiceSchema.safeParse({
        reason: 'Duplicate invoice',
        adminPassword: 'secret',
      }).success
    ).toBe(true);
  });

  it('validates supplier update and opening balance schemas', () => {
    expect(
      UpdateSupplierSchema.safeParse({
        name: 'Al-Noor Dairy',
        phone: '03001234567',
        email: 'dairy@example.com',
        isActive: true,
      }).success
    ).toBe(true);

    expect(
      VendorOpeningBalanceSchema.safeParse({
        balanceType: 'PAYABLE',
        amount: 12000,
        notes: 'Previous month balance',
      }).success
    ).toBe(true);
  });
});

