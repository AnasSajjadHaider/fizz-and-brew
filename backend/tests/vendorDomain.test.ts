import { describe, it, expect } from 'vitest';
import { UnitConversionService } from '../src/services/UnitConversionService.js';
import { VendorNarrationService } from '../src/services/VendorNarrationService.js';
import { PurchaseAccountingService } from '../src/services/PurchaseAccountingService.js';

describe('Vendor Purchasing Domain Services (TDD)', () => {
  describe('UnitConversionService.resolvePurchaseLine', () => {
    it('resolves pack/carton line-total pricing into base units and 4-decimal cost', () => {
      const res = UnitConversionService.resolvePurchaseLine({
        quantity: 2,
        unitLabel: 'Carton (12 L)',
        unitMultiplier: 12000,
        pricingMode: 'LINE_TOTAL',
        priceInput: 6500,
        baseUnitSymbol: 'ml',
      });

      expect(res.baseQty).toBe(24000);
      expect(res.lineTotal).toBe(6500);
      expect(res.costPerBaseUnit).toBe(0.2708);
      expect(res.displayQtyUnit).toBe('2 Carton (12 L)');
    });

    it('resolves derived kg per-unit pricing accurately', () => {
      const res = UnitConversionService.resolvePurchaseLine({
        quantity: 5,
        unitLabel: 'kg',
        unitMultiplier: 1000,
        pricingMode: 'PER_UNIT',
        priceInput: 3800,
        baseUnitSymbol: 'g',
      });

      expect(res.baseQty).toBe(5000);
      expect(res.lineTotal).toBe(19000);
      expect(res.costPerBaseUnit).toBe(3.8);
      expect(res.unitCostInput).toBe(3800);
    });
  });

  describe('PurchaseAccountingService', () => {
    it('allocates discount and delivery charges proportionally to effective cost per base unit', () => {
      const calc = PurchaseAccountingService.calculateInvoiceTotals(
        [
          { ingredientId: 'a', baseQty: 10000, lineTotal: 4000 },
          { ingredientId: 'b', baseQty: 1000, lineTotal: 6000 },
        ],
        500,
        300
      );

      expect(calc.subtotal).toBe(10000);
      expect(calc.totalAmount).toBe(9800);
      // Net factor = 9800 / 10000 = 0.98
      expect(calc.allocatedLines[0].effectiveCostPerBaseUnit).toBe(0.392);
      expect(calc.allocatedLines[1].effectiveCostPerBaseUnit).toBe(5.88);
    });

    it('allocates lump-sum payment across oldest unpaid invoices FIFO and tracks excess as advance', () => {
      const res = PurchaseAccountingService.allocatePaymentFifo(
        [
          { id: 'inv-1', invoiceNumber: 'PUR-1001', totalAmount: 4000, paidAmount: 0 },
          { id: 'inv-2', invoiceNumber: 'PUR-1002', totalAmount: 3000, paidAmount: 500 },
        ],
        8000
      );

      expect(res.allocations).toEqual([
        {
          invoiceId: 'inv-1',
          invoiceNumber: 'PUR-1001',
          appliedAmount: 4000,
          nextPaidAmount: 4000,
          nextStatus: 'PAID',
        },
        {
          invoiceId: 'inv-2',
          invoiceNumber: 'PUR-1002',
          appliedAmount: 2500,
          nextPaidAmount: 3000,
          nextStatus: 'PAID',
        },
      ]);
      expect(res.unallocatedAdvance).toBe(1500);
    });
  });

  describe('VendorNarrationService', () => {
    it('generates concise 1-line purchase narration and caps long item lists cleanly', () => {
      const line = VendorNarrationService.formatPurchase({
        invoiceNumber: 'PUR-1001',
        vendorBillNo: 'DN-45',
        items: [
          { name: 'Whole Milk', displayQtyUnit: '24 L' },
          { name: 'Espresso Beans', displayQtyUnit: '5 kg' },
          { name: 'Sugar', displayQtyUnit: '10 kg' },
          { name: 'Cold Cups', displayQtyUnit: '500 pcs' },
        ],
        totalAmount: 25000,
        paidAmount: 0,
      });

      expect(line).not.toContain('\n');
      expect(line.length).toBeLessThanOrEqual(160);
      expect(line).toContain('PUR-1001');
      expect(line).toContain('+2 more');
      expect(line).toContain('Credit');
    });

    it('generates crisp 1-line narrations for payment, return, void, and opening balance', () => {
      const payLine = VendorNarrationService.formatPayment({
        paymentNumber: 'PAY-1001',
        paymentMethod: 'BANK_TRANSFER',
        referenceNo: 'TID-99',
        settledInvoices: ['PUR-1001'],
        amount: 5000,
      });
      expect(payLine).toContain('PAY-1001');
      expect(payLine).toContain('Bank');
      expect(payLine).toContain('TID-99');
      expect(payLine).toContain('PUR-1001');

      const retLine = VendorNarrationService.formatReturn({
        returnNumber: 'RET-1001',
        items: [{ name: 'Whole Milk', displayQtyUnit: '6 L' }],
        reason: 'Sour batch',
        refundToCashDrawer: true,
      });
      expect(retLine).toContain('RET-1001');
      expect(retLine).toContain('Cash Refund');

      const voidLine = VendorNarrationService.formatVoid({
        invoiceNumber: 'PUR-1001',
        reason: 'Duplicate entry',
      });
      expect(voidLine).toContain('Void #PUR-1001');
      expect(voidLine).toContain('Duplicate entry');
    });
  });
});

