import { describe, it, expect } from 'vitest';
import { computeTaxableNetAmount, calculateTaxForOrder } from '../src/controllers/taxController.js';

describe('Category-level taxable amount & order tax calculation', () => {
  const taxCfg = { isEnabled: true, cashRate: 15, cardRate: 8 };

  it('computes taxableNetAmount only on taxable items in a mixed cart', () => {
    const res = computeTaxableNetAmount(
      [
        { lineTotal: 600, isTaxable: true },
        { lineTotal: 140, isTaxable: false },
      ],
      0
    );
    expect(res.grossSubtotal).toBe(740);
    expect(res.taxableSubtotal).toBe(600);
    expect(res.taxableNetAmount).toBe(600);
    expect(res.hasNonTaxableItems).toBe(true);
  });

  it('applies order-level discount proportionally to taxableSubtotal', () => {
    // 600 taxable + 140 non-taxable = 740 gross; 10% discount = 74 => taxable discount = 60 => taxable net = 540
    const res = computeTaxableNetAmount(
      [
        { lineTotal: 600, isTaxable: true },
        { lineTotal: 140, isTaxable: false },
      ],
      74
    );
    expect(res.taxableNetAmount).toBe(540);

    const tax = calculateTaxForOrder({
      items: [
        { lineTotal: 600, isTaxable: true },
        { lineTotal: 140, isTaxable: false },
      ],
      discountAmount: 74,
      paymentMethod: 'CASH',
      config: taxCfg,
    });
    // 15% of 540 = 81; grandTotal = (740 - 74) + 81 = 666 + 81 = 747
    expect(tax.taxRate).toBe(15);
    expect(tax.taxAmount).toBe(81);
    expect(tax.grandTotal).toBe(747);
  });

  it('returns 0 taxRate and 0 taxAmount when all items are non-taxable', () => {
    const tax = calculateTaxForOrder({
      items: [
        { lineTotal: 140, isTaxable: false },
        { lineTotal: 200, isTaxable: false },
      ],
      discountAmount: 0,
      paymentMethod: 'CASH',
      config: taxCfg,
    });
    expect(tax.taxRate).toBe(0);
    expect(tax.taxAmount).toBe(0);
    expect(tax.grandTotal).toBe(340);
  });

  it('returns 0 tax when global taxConfig is disabled', () => {
    const tax = calculateTaxForOrder({
      items: [{ lineTotal: 600, isTaxable: true }],
      discountAmount: 0,
      paymentMethod: 'CASH',
      config: { isEnabled: false, cashRate: 15, cardRate: 8 },
    });
    expect(tax.taxRate).toBe(0);
    expect(tax.taxAmount).toBe(0);
    expect(tax.grandTotal).toBe(600);
  });

  it('uses cardRate for CARD/DIGITAL payments on taxable items only', () => {
    const tax = calculateTaxForOrder({
      items: [
        { lineTotal: 1000, isTaxable: true },
        { lineTotal: 250, isTaxable: false },
      ],
      discountAmount: 0,
      paymentMethod: 'CARD',
      config: taxCfg,
    });
    // 8% of 1000 = 80; grandTotal = 1250 + 80 = 1330
    expect(tax.taxRate).toBe(8);
    expect(tax.taxAmount).toBe(80);
    expect(tax.grandTotal).toBe(1330);
  });
});

