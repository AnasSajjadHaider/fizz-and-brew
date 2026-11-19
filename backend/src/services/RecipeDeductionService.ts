export interface RecipeItemForDeduction {
  ingredientId: string;
  quantityRequired: number;
}

export interface ModifierForDeduction {
  modifierId: string;
  ingredientId?: string | null;
  ingredientQuantity?: number | null;
}

export interface OrderItemForDeduction {
  productVariantId: string;
  quantity: number;
  recipe?: {
    items: RecipeItemForDeduction[];
  } | null;
  modifiers: ModifierForDeduction[];
}

export class RecipeDeductionService {
  /**
   * Calculates the exact total base units to deduct for each raw ingredient
   * across all items and modifiers in an order.
   */
  static calculateDeductions(orderItems: OrderItemForDeduction[]): Map<string, number> {
    const deductions = new Map<string, number>();

    for (const item of orderItems) {
      if (item.quantity <= 0) continue;

      // 1. Deduct Base Recipe Ingredients
      if (item.recipe && Array.isArray(item.recipe.items)) {
        for (const recipeItem of item.recipe.items) {
          const required = recipeItem.quantityRequired * item.quantity;
          const currentTotal = deductions.get(recipeItem.ingredientId) || 0;
          deductions.set(recipeItem.ingredientId, Math.round((currentTotal + required) * 10000) / 10000);
        }
      }

      // 2. Deduct Modifier Ingredients (e.g. Extra Shots, Alternative Milks)
      if (Array.isArray(item.modifiers)) {
        for (const mod of item.modifiers) {
          if (mod.ingredientId && mod.ingredientQuantity && mod.ingredientQuantity > 0) {
            const required = mod.ingredientQuantity * item.quantity;
            const currentTotal = deductions.get(mod.ingredientId) || 0;
            deductions.set(mod.ingredientId, Math.round((currentTotal + required) * 10000) / 10000);
          }
        }
      }
    }

    return deductions;
  }
}

