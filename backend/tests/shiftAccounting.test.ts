import { describe, it, expect } from 'vitest';
import { ShiftAccountingService } from '../src/services/ShiftAccountingService.js';

describe('ShiftAccountingService (TDD)', () => {
  it('calculates expected physical cash in drawer: Float + CashSales + CashIn - CashOut', () => {
    const expected = ShiftAccountingService.calculateExpectedCash({
      openingFloat: 5000,
      cashSales: 12400,
      cashIn: 1000,  // Added change
      cashOut: 600,  // Staff lunch
    });
    // 5000 + 12400 + 1000 - 600 = 17800
    expect(expected).toBe(17800);
  });

  it('reconciles balanced shift when physical cash matches expected', () => {
    const result = ShiftAccountingService.reconcileShift({
      openingFloat: 5000,
      cashSales: 10000,
      cashIn: 0,
      cashOut: 0,
      countedCash: 15000,
    });
    expect(result.expectedCash).toBe(15000);
    expect(result.variance).toBe(0);
    expect(result.status).toBe('BALANCED');
  });

  it('reconciles SHORT variance when cash is missing in drawer', () => {
    const result = ShiftAccountingService.reconcileShift({
      openingFloat: 5000,
      cashSales: 10000,
      cashIn: 0,
      cashOut: 0,
      countedCash: 14700, // 300 PKR short
    });
    expect(result.expectedCash).toBe(15000);
    expect(result.variance).toBe(-300);
    expect(result.status).toBe('SHORT');
  });

  it('reconciles OVER variance when excess cash is present in drawer', () => {
    const result = ShiftAccountingService.reconcileShift({
      openingFloat: 5000,
      cashSales: 10000,
      cashIn: 0,
      cashOut: 0,
      countedCash: 15250, // 250 PKR over
    });
    expect(result.expectedCash).toBe(15000);
    expect(result.variance).toBe(250);
    expect(result.status).toBe('OVER');
  });

  it('extracts only the cash portion from multi-tender (Split) payments', () => {
    const orders = [
      { paymentMethod: 'CASH', amountPaidCash: 2500, amountPaidCard: 0 },
      { paymentMethod: 'CARD', amountPaidCash: 0, amountPaidCard: 1800 },
      { paymentMethod: 'SPLIT', amountPaidCash: 1000, amountPaidCard: 1500 }, // 1000 cash, 1500 card
      { paymentMethod: 'DIGITAL', amountPaidCash: 0, amountPaidCard: 0, amountPaidDigital: 900 },
    ];
    const totalCash = ShiftAccountingService.extractTotalCashSales(orders);
    // 2500 + 0 + 1000 + 0 = 3500
    expect(totalCash).toBe(3500);
  });
});

