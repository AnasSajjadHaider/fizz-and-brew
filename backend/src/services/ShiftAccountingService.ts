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
   * Computes the mathematical expected cash in drawer at any point:
   * Expected = Opening Float + Total Cash Collected + Cash In - Cash Out
   */
  static calculateExpectedCash(totals: ShiftTotals): number {
    const { openingFloat, cashSales, cashIn, cashOut } = totals;
    const expected = openingFloat + cashSales + cashIn - cashOut;
    return Math.round(expected * 100) / 100;
  }

  /**
   * Reconciles physical counted cash against expected cash and classifies variance.
   */
  static reconcileShift(params: ShiftReconciliationParams): ShiftReconciliationResult {
    const expectedCash = this.calculateExpectedCash(params);
    const countedCash = Math.round(params.countedCash * 100) / 100;
    const variance = Math.round((countedCash - expectedCash) * 100) / 100;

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
    const total = orders.reduce((sum, order) => sum + (order.amountPaidCash || 0), 0);
    return Math.round(total * 100) / 100;
  }
}

