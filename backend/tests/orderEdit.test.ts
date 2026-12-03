import { describe, it, expect } from 'vitest';
import { EditOrderItemsSchema } from '@fizz-and-brew/shared';

describe('EditOrderItemsSchema', () => {
  it('accepts valid items with optional existing item id', () => {
    const res = EditOrderItemsSchema.safeParse({
      items: [
        { id: 'item-1', productVariantId: 'var-1', quantity: 2, modifierIds: ['mod-1'], notes: 'Less ice' },
        { productVariantId: 'var-2', quantity: 1, modifierIds: [] },
      ],
      reason: 'Customer switched coffee',
    });
    expect(res.success).toBe(true);
  });

  it('rejects empty items array', () => {
    const res = EditOrderItemsSchema.safeParse({ items: [] });
    expect(res.success).toBe(false);
  });

  it('rejects non-positive quantity', () => {
    const res = EditOrderItemsSchema.safeParse({
      items: [{ productVariantId: 'var-1', quantity: 0, modifierIds: [] }],
    });
    expect(res.success).toBe(false);
  });
});

