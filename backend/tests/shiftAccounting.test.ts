import { describe, it, expect } from 'vitest';
import { ShiftAccountingService } from '../src/services/ShiftAccountingService.js';
import { formatActiveShift } from '../src/controllers/shiftController.js';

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

  it('formatActiveShift computes duration and correctly flags fresh vs stale shifts', () => {
    // 1. Fresh shift (started 2 hours ago)
    const freshStart = new Date(Date.now() - 2 * 3600 * 1000);
    const freshRaw = {
      id: 'shift-1',
      userId: 'user-1',
      status: 'OPEN',
      startTime: freshStart,
      openingFloat: 5000,
      user: { name: 'Bilal', username: 'bilal' },
      orders: [
        { paymentMethod: 'CASH', amountPaidCash: 1200, amountPaidCard: 0 },
        { paymentMethod: 'CARD', amountPaidCash: 0, amountPaidCard: 800 },
      ],
      movements: [
        { type: 'CASH_OUT', amount: 500 },
      ],
    };

    const fresh = formatActiveShift(freshRaw);
    expect(fresh).not.toBeNull();
    expect(fresh!.cashierName).toBe('Bilal');
    expect(fresh!.ordersCount).toBe(2);
    expect(fresh!.cashSales).toBe(1200);
    expect(fresh!.cardSales).toBe(800);
    expect(fresh!.totalSales).toBe(2000);
    // Expected cash: 5000 float + 1200 cashSales - 500 cashOut = 5700
    expect(fresh!.expectedCash).toBe(5700);
    expect(fresh!.durationHours).toBe(2);
    expect(fresh!.isStale).toBe(false);

    // 2. Stale shift (started 20 hours ago)
    const staleStart = new Date(Date.now() - 20 * 3600 * 1000);
    const staleRaw = {
      ...freshRaw,
      id: 'shift-stale',
      startTime: staleStart,
    };
    const stale = formatActiveShift(staleRaw);
    expect(stale).not.toBeNull();
    expect(stale!.durationHours).toBe(20);
    expect(stale!.isStale).toBe(true);
  });

  it('rounds currency values cleanly without IEEE-754 float drift', () => {
    expect(ShiftAccountingService.roundCurrency(8517.67 + 5000 - 0.1)).toBe(13517.57);
    expect(ShiftAccountingService.roundCurrency(0.1 + 0.2)).toBe(0.3);
    expect(ShiftAccountingService.roundCurrency(Number.NaN)).toBe(0);
  });

  it('summarizes CASH_IN and CASH_OUT movements accurately with rounding', () => {
    const summary = ShiftAccountingService.summarizeMovements([
      { type: 'CASH_IN', amount: 100.1 },
      { type: 'CASH_IN', amount: 200.2 },
      { type: 'CASH_OUT', amount: 50.55 },
      { type: 'CASH_OUT', amount: 25.1 },
    ]);
    expect(summary.cashIn).toBe(300.3);
    expect(summary.cashOut).toBe(75.65);
  });
});

