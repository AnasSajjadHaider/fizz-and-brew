export interface ShiftTotals {
  openingFloat: number;
  cashSales: number;
  cashIn: number;
  cashOut: number;
}

export interface ShiftReconciliationParams extends ShiftTotals {
  countedCash: number;
}

export interface ShiftReconciliationResult {
  expectedCash: number;
  countedCash: number;
  variance: number;
  status: 'BALANCED' | 'OVER' | 'SHORT';
}

export interface OrderPaymentRecord {
  paymentMethod: string;
  amountPaidCash: number;
  amountPaidCard?: number;
  amountPaidDigital?: number;
}

export class ShiftAccountingService {
  /**
   * Rounds currency values to 2 decimal places to prevent IEEE-754 float drift.
   */
  static roundCurrency(value: number): number {
    const num = Number(value || 0);
    if (!Number.isFinite(num)) return 0;
    return Math.round((num + Number.EPSILON) * 100) / 100;
  }

  /**
   * Summarizes CASH_IN and CASH_OUT movement totals with currency rounding.
   */
  static summarizeMovements(
    movements: Array<{ type: string; amount: number | string }>
  ): { cashIn: number; cashOut: number } {
    let cashIn = 0;
    let cashOut = 0;

    for (const m of movements) {
      const amt = Number(m.amount || 0);
      if (!Number.isFinite(amt) || amt <= 0) continue;
      if (m.type === 'CASH_IN') cashIn += amt;
      else if (m.type === 'CASH_OUT') cashOut += amt;
    }

    return {
      cashIn: this.roundCurrency(cashIn),
      cashOut: this.roundCurrency(cashOut),
    };
  }

  /**
   * Computes the mathematical expected cash in drawer at any point:
   * Expected = Opening Float + Total Cash Collected + Cash In - Cash Out
   */
  static calculateExpectedCash(totals: ShiftTotals): number {
    const { openingFloat, cashSales, cashIn, cashOut } = totals;
    const expected = Number(openingFloat || 0) + Number(cashSales || 0) + Number(cashIn || 0) - Number(cashOut || 0);
    return this.roundCurrency(expected);
  }

  /**
   * Reconciles physical counted cash against expected cash and classifies variance.
   */
  static reconcileShift(params: ShiftReconciliationParams): ShiftReconciliationResult {
    const expectedCash = this.calculateExpectedCash(params);
    const countedCash = this.roundCurrency(params.countedCash);
    const variance = this.roundCurrency(countedCash - expectedCash);

    let status: 'BALANCED' | 'OVER' | 'SHORT' = 'BALANCED';
    if (variance > 0) {
      status = 'OVER';
    } else if (variance < 0) {
      status = 'SHORT';
    }

    return {
      expectedCash,
      countedCash,
      variance,
      status,
    };
  }

  /**
   * Accurately extracts the CASH component from all paid orders (including split payments).
   */
  static extractTotalCashSales(orders: OrderPaymentRecord[]): number {
    const total = orders.reduce((sum, order) => sum + Number(order.amountPaidCash || 0), 0);
    return this.roundCurrency(total);
  }
}

