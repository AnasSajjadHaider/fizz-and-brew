import { describe, it, expect } from 'vitest';
import {
  RecipeDeductionService,
  OrderItemForDeduction,
} from '../src/services/RecipeDeductionService.js';

describe('RecipeDeductionService (TDD)', () => {
  it('deducts exact ingredient quantities for multiple order items and variants', () => {
    // 2 x Regular Frappe (35ml milk, 110g ice, 30g powder, 90ml ice cream, 1 cup)
    const items: OrderItemForDeduction[] = [
      {
        productVariantId: 'var-regular',
        quantity: 2,
        recipe: {
          items: [
            { ingredientId: 'ing-milk', quantityRequired: 35 },
            { ingredientId: 'ing-ice', quantityRequired: 110 },
            { ingredientId: 'ing-powder', quantityRequired: 30 },
            { ingredientId: 'ing-icecream', quantityRequired: 90 },
            { ingredientId: 'ing-reg-cup', quantityRequired: 1 },
          ],
        },
        modifiers: [],
      },
    ];

    const deductions = RecipeDeductionService.calculateDeductions(items);

    expect(deductions.get('ing-milk')).toBe(70);
    expect(deductions.get('ing-ice')).toBe(220);
    expect(deductions.get('ing-powder')).toBe(60);
    expect(deductions.get('ing-icecream')).toBe(180);
    expect(deductions.get('ing-reg-cup')).toBe(2);
  });

  it('correctly includes modifier ingredients (e.g. Extra Espresso Shot)', () => {
    // 1 x Regular Frappe + Extra Espresso Shot (18g coffee beans)
    const items: OrderItemForDeduction[] = [
      {
        productVariantId: 'var-regular',
        quantity: 1,
        recipe: {
          items: [{ ingredientId: 'ing-milk', quantityRequired: 35 }],
        },
        modifiers: [
          {
            modifierId: 'mod-extra-shot',
            ingredientId: 'ing-beans',
            ingredientQuantity: 18,
          },
        ],
      },
    ];

    const deductions = RecipeDeductionService.calculateDeductions(items);

    expect(deductions.get('ing-milk')).toBe(35);
    expect(deductions.get('ing-beans')).toBe(18);
  });

  it('aggregates shared ingredients across different products in the same order', () => {
    // Item 1: Iced Latte (200ml milk, 18g coffee beans)
    // Item 2: Regular Frappe (35ml milk)
    const items: OrderItemForDeduction[] = [
      {
        productVariantId: 'var-latte',
        quantity: 1,
        recipe: {
          items: [
            { ingredientId: 'ing-milk', quantityRequired: 200 },
            { ingredientId: 'ing-beans', quantityRequired: 18 },
          ],
        },
        modifiers: [],
      },
      {
        productVariantId: 'var-frappe',
        quantity: 1,
        recipe: {
          items: [{ ingredientId: 'ing-milk', quantityRequired: 35 }],
        },
        modifiers: [],
      },
    ];

    const deductions = RecipeDeductionService.calculateDeductions(items);

    // Total milk = 200 + 35 = 235 ml
    expect(deductions.get('ing-milk')).toBe(235);
    expect(deductions.get('ing-beans')).toBe(18);
  });
});

