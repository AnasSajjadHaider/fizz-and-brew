import { describe, it, expect, vi, beforeEach } from 'vitest';
import { EscPosGenerator } from '../src/services/EscPosGenerator.js';

describe('POS Bug Fixes Regression Suite', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Thermal Receipt Formatting (80mm / 58mm)', () => {
    it('formats currency with thousands separator and 2 decimals (1,258.20) and never overflows 32/42 cols', () => {
      const payload = {
        invoiceNumber: 'FB-9999',
        dailyTokenNumber: 42,
        orderType: 'DINE_IN',
        tableNumber: 'T1',
        cashierName: 'Ali',
        items: [
          {
            name: 'Extremely Long Specialty Caramel Frappe Supreme Beverage Name',
            variantName: 'Large',
            quantity: 10,
            unitPrice: 1258.2,
            subtotal: 12582.0,
            modifiers: ['Extra Espresso Shot', 'Whipped Cream'],
          },
        ],
        subtotal: 12582.0,
        discountAmount: 0,
        taxRate: 16,
        taxAmount: 2013.12,
        grandTotal: 14595.12,
        paymentMethod: 'CASH',
        amountPaidCash: 15000,
        cashTendered: 15000,
        changeDue: 404.88,
        createdAt: new Date().toISOString(),
      };

      const receipt80 = EscPosGenerator.generateTextReceipt(payload, 80);
      expect(receipt80).toContain('14,595.12');
      for (const line of receipt80.split('\n')) {
        expect(line.length).toBeLessThanOrEqual(42);
      }

      const receipt58 = EscPosGenerator.generateTextReceipt(payload, 58);
      expect(receipt58).toContain('14,595.12');
      for (const line of receipt58.split('\n')) {
        expect(line.length).toBeLessThanOrEqual(32);
      }
    });
  });
});

