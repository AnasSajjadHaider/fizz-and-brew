import { describe, it, expect } from 'vitest';
import {
  CreateOrderSchema,
  CashMovementSchema,
  OpenShiftSchema,
  CloseShiftSchema,
  VerifyAdminPasswordSchema,
  UpsertRecipeSchema,
  UserRole,
  OrderStatus,
  OrderType,
  PaymentMethod,
} from '../src/index.js';

describe('Shared Domain Contracts & Enums', () => {
  it('defines the 4 required user roles', () => {
    expect(UserRole.SUPER_ADMIN).toBe('SUPER_ADMIN');
    expect(UserRole.COUNTER).toBe('COUNTER');
    expect(UserRole.WAITER).toBe('WAITER');
    expect(UserRole.BARISTA).toBe('BARISTA');
  });

  it('defines valid order statuses', () => {
    expect(OrderStatus.DRAFT).toBe('DRAFT');
    expect(OrderStatus.PUNCHED).toBe('PUNCHED');
    expect(OrderStatus.PAID).toBe('PAID');
    expect(OrderStatus.CANCELLED).toBe('CANCELLED');
  });
});

describe('Zod Validation Schemas', () => {
  it('validates a valid order with optional customer name and phone', () => {
    const valid = {
      orderType: OrderType.DINE_IN,
      tableNumber: 'T-01',
      customerName: 'Hamza',
      customerPhone: '03001234567',
      items: [
        {
          productVariantId: 'var-uuid-1',
          quantity: 2,
          modifierIds: ['mod-uuid-1'],
        },
      ],
    };
    const parsed = CreateOrderSchema.safeParse(valid);
    expect(parsed.success).toBe(true);
  });

  it('validates an anonymous walk-in order without customer details', () => {
    const valid = {
      orderType: OrderType.TAKEAWAY,
      items: [
        {
          productVariantId: 'var-uuid-2',
          quantity: 1,
          modifierIds: [],
        },
      ],
    };
    const parsed = CreateOrderSchema.safeParse(valid);
    expect(parsed.success).toBe(true);
  });

  it('rejects order with zero items', () => {
    const invalid = {
      orderType: OrderType.DINE_IN,
      tableNumber: 'T-02',
      items: [],
    };
    const parsed = CreateOrderSchema.safeParse(invalid);
    expect(parsed.success).toBe(false);
  });

  it('validates cash movement for drawer petty cash (Lunch)', () => {
    const valid = {
      type: 'CASH_OUT',
      amount: 600,
      reason: 'Staff Lunch',
    };
    const parsed = CashMovementSchema.safeParse(valid);
    expect(parsed.success).toBe(true);
  });

  it('rejects cash movement with negative amount', () => {
    const invalid = {
      type: 'CASH_OUT',
      amount: -100,
      reason: 'Negative test',
    };
    const parsed = CashMovementSchema.safeParse(invalid);
    expect(parsed.success).toBe(false);
  });

  it('validates shift opening float', () => {
    const valid = { openingFloat: 5000 };
    expect(OpenShiftSchema.safeParse(valid).success).toBe(true);
    expect(OpenShiftSchema.safeParse({ openingFloat: -50 }).success).toBe(false);
  });

  it('validates shift closure with counted cash and optional notes', () => {
    const valid = { countedCash: 16500, notes: 'Drawer balanced' };
    expect(CloseShiftSchema.safeParse(valid).success).toBe(true);
    expect(CloseShiftSchema.safeParse({ countedCash: 16500, force: true }).success).toBe(true);
  });

  it('validates admin password override payload', () => {
    const valid = { adminPassword: 'superSecretPassword123' };
    expect(VerifyAdminPasswordSchema.safeParse(valid).success).toBe(true);
    expect(VerifyAdminPasswordSchema.safeParse({ adminPassword: '' }).success).toBe(false);
  });
});

describe('UpsertRecipeSchema', () => {
  it('defaults skipOnDineIn to false when omitted and preserves true when provided', () => {
    const parsed = UpsertRecipeSchema.parse({
      items: [
        { ingredientId: 'ing-coffee', quantityRequired: 18 },
        { ingredientId: 'ing-cup', quantityRequired: 1, skipOnDineIn: true },
      ],
    });
    expect(parsed.items[0].skipOnDineIn).toBe(false);
    expect(parsed.items[1].skipOnDineIn).toBe(true);
  });
});

