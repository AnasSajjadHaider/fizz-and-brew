import { describe, it, expect } from 'vitest';
import { RecipeDeductionService } from '../src/services/RecipeDeductionService.js';

describe('RecipeDeductionService (Raw Materials + Packaging + Vendor Ready Goods)', () => {
  it('deducts raw materials, cups/lids/spoons, and 1:1 vendor items together across an order', () => {
    const deductions = RecipeDeductionService.calculateDeductions([
      {
        productVariantId: 'latte-large',
        quantity: 2,
        recipe: {
          items: [
            { ingredientId: 'ing-beans', quantityRequired: 18 },
            { ingredientId: 'ing-milk', quantityRequired: 250 },
            { ingredientId: 'ing-cup-l', quantityRequired: 1 },
            { ingredientId: 'ing-lid', quantityRequired: 1 },
            { ingredientId: 'ing-spoon', quantityRequired: 1 },
          ],
        },
        modifiers: [{ modifierId: 'mod-shot', ingredientId: 'ing-beans', ingredientQuantity: 9 }],
      },
      {
        productVariantId: 'water-bottle',
        quantity: 3,
        recipe: {
          items: [{ ingredientId: 'ing-water', quantityRequired: 1 }],
        },
        modifiers: [],
      },
      {
        productVariantId: 'pastry-croissant',
        quantity: 1,
        recipe: {
          items: [
            { ingredientId: 'ing-croissant', quantityRequired: 1 },
            { ingredientId: 'ing-napkin', quantityRequired: 2 },
          ],
        },
        modifiers: [],
      },
    ]);

    // 2 lattes * (18g + 9g extra shot) = 54g beans
    expect(deductions.get('ing-beans')).toBe(54);
    expect(deductions.get('ing-milk')).toBe(500);
    expect(deductions.get('ing-cup-l')).toBe(2);
    expect(deductions.get('ing-lid')).toBe(2);
    expect(deductions.get('ing-spoon')).toBe(2);
    expect(deductions.get('ing-water')).toBe(3);
    expect(deductions.get('ing-croissant')).toBe(1);
    expect(deductions.get('ing-napkin')).toBe(2);
  });

  it('handles items with no recipe cleanly (0 deductions)', () => {
    const deductions = RecipeDeductionService.calculateDeductions([
      { productVariantId: 'unlinked-item', quantity: 2, recipe: null, modifiers: [] },
    ]);
    expect(deductions.size).toBe(0);
  });

  it('computes Weighted Average Cost (WAC) on restock and handles negative/zero stock cleanly', () => {
    // 1000g @ 0.10/g (100/kg) + 1000g @ 0.12/g (120/kg) => 0.11/g (110/kg)
    expect(
      RecipeDeductionService.calculateWeightedAverageCost({
        existingStock: 1000,
        existingCost: 0.1,
        incomingQty: 1000,
        incomingCost: 0.12,
      })
    ).toBe(0.11);

    // Negative rush stock (-200g) + 1000g @ 0.12/g => uses 0.12/g directly
    expect(
      RecipeDeductionService.calculateWeightedAverageCost({
        existingStock: -200,
        existingCost: 0.1,
        incomingQty: 1000,
        incomingCost: 0.12,
      })
    ).toBe(0.12);
  });
});
