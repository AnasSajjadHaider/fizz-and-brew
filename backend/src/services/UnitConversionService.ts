export interface PurchaseLineInput {
  quantity: number;
  unitLabel: string;
  unitMultiplier: number;
  pricingMode: 'PER_UNIT' | 'LINE_TOTAL';
  priceInput: number;
  baseUnitSymbol: string;
}

export interface ResolvedPurchaseLine {
  baseQty: number;
  lineTotal: number;
  unitCostInput: number;
  costPerBaseUnit: number;
  displayQtyUnit: string;
}

const round2 = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100;
const round4 = (v: number) => Math.round((v + Number.EPSILON) * 10000) / 10000;

export class UnitConversionService {
  /**
   * Converts a purchase/bulk quantity to its fundamental base unit (e.g. Liters to ml, Kg to grams).
   */
  static toBaseUnit(quantity: number, conversionFactor: number): number {
    if (quantity < 0 || conversionFactor <= 0) {
      throw new Error('Quantity must be non-negative and conversion factor must be positive');
    }
    return round4(quantity * conversionFactor);
  }

  /**
   * Converts a base unit quantity back to purchase/display unit (e.g. 250g to 0.25kg).
   */
  static fromBaseUnit(quantityInBase: number, conversionFactor: number): number {
    if (quantityInBase < 0 || conversionFactor <= 0) {
      throw new Error('Quantity must be non-negative and conversion factor must be positive');
    }
    return round4(quantityInBase / conversionFactor);
  }

  /**
   * Resolves a vendor purchase line (base unit, derived kg/L, or pack/carton multiplier)
   * using either PER_UNIT or LINE_TOTAL pricing mode without rounding drift on AP totals.
   */
  static resolvePurchaseLine(input: PurchaseLineInput): ResolvedPurchaseLine {
    const { quantity, unitLabel, unitMultiplier, pricingMode, priceInput } = input;
    if (!Number.isFinite(quantity) || quantity <= 0) {
      throw new Error('Purchase quantity must be greater than zero');
    }
    if (!Number.isFinite(unitMultiplier) || unitMultiplier <= 0) {
      throw new Error('Unit multiplier must be greater than zero');
    }
    if (!Number.isFinite(priceInput) || priceInput < 0) {
      throw new Error('Purchase price cannot be negative');
    }

    const baseQty = round4(quantity * unitMultiplier);
    const cleanQtyStr = Number(quantity.toFixed(4)).toString();
    const cleanUnit = unitLabel.trim() || input.baseUnitSymbol;

    if (pricingMode === 'LINE_TOTAL') {
      const lineTotal = round2(priceInput);
      const unitCostInput = round4(lineTotal / quantity);
      const costPerBaseUnit = round4(lineTotal / baseQty);
      return {
        baseQty,
        lineTotal,
        unitCostInput,
        costPerBaseUnit,
        displayQtyUnit: `${cleanQtyStr} ${cleanUnit}`,
      };
    }

    const unitCostInput = round4(priceInput);
    const lineTotal = round2(quantity * unitCostInput);
    const costPerBaseUnit = round4(unitCostInput / unitMultiplier);
    return {
      baseQty,
      lineTotal,
      unitCostInput,
      costPerBaseUnit,
      displayQtyUnit: `${cleanQtyStr} ${cleanUnit}`,
    };
  }
}
