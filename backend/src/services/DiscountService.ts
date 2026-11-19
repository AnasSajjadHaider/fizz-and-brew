export interface PromotionRule {
  type: 'PERCENTAGE' | 'FIXED_AMOUNT';
  value: number;
  minOrderAmount?: number;
  isActive: boolean;
}

export interface DiscountCalculationResult {
  discountAmount: number;
  finalTotal: number;
}

export class DiscountService {
  /**
   * Applies promotional rules to order subtotal while safeguarding against negative balances.
   */
  static calculateDiscount(subtotal: number, promo?: PromotionRule | null): DiscountCalculationResult {
    const cleanSubtotal = Math.max(0, Math.round(subtotal * 100) / 100);

    if (!promo || !promo.isActive) {
      return { discountAmount: 0, finalTotal: cleanSubtotal };
    }

    if (promo.minOrderAmount && cleanSubtotal < promo.minOrderAmount) {
      return { discountAmount: 0, finalTotal: cleanSubtotal };
    }

    let calculatedDiscount = 0;
    if (promo.type === 'PERCENTAGE') {
      calculatedDiscount = (cleanSubtotal * promo.value) / 100;
    } else if (promo.type === 'FIXED_AMOUNT') {
      calculatedDiscount = promo.value;
    }

    // Ensure discount does not exceed subtotal
    const discountAmount = Math.min(cleanSubtotal, Math.round(calculatedDiscount * 100) / 100);
    const finalTotal = Math.round((cleanSubtotal - discountAmount) * 100) / 100;

    return {
      discountAmount,
      finalTotal,
    };
  }
}

