export class UnitConversionService {
  /**
   * Converts a purchase/bulk quantity to its fundamental base unit (e.g. Liters to ml, Kg to grams).
   */
  static toBaseUnit(quantity: number, conversionFactor: number): number {
    if (quantity < 0 || conversionFactor <= 0) {
      throw new Error('Quantity must be non-negative and conversion factor must be positive');
    }
    // Round to 4 decimal places to prevent standard floating-point binary inaccuracies
    return Math.round(quantity * conversionFactor * 10000) / 10000;
  }

  /**
   * Converts a base unit quantity back to purchase/display unit (e.g. 250g to 0.25kg).
   */
  static fromBaseUnit(quantityInBase: number, conversionFactor: number): number {
    if (quantityInBase < 0 || conversionFactor <= 0) {
      throw new Error('Quantity must be non-negative and conversion factor must be positive');
    }
    return Math.round((quantityInBase / conversionFactor) * 10000) / 10000;
  }
}

