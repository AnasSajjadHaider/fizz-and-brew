import { describe, it, expect } from 'vitest';
import {
  CreatePublicOrderSchema,
  UpdateWebsiteConfigSchema,
  RejectOnlineOrderSchema,
  OnlineFulfillmentType,
} from '@fizz-and-brew/shared';

describe('CreatePublicOrderSchema', () => {
  it('accepts valid PICKUP order without deliveryAddress', () => {
    const res = CreatePublicOrderSchema.safeParse({
      fulfillmentType: OnlineFulfillmentType.PICKUP,
      customerName: 'Ali Khan',
      customerPhone: '03001234567',
      idempotencyKey: '550e8400-e29b-41d4-a716-446655440000',
      items: [{ productVariantId: 'var-1', quantity: 1, modifierIds: [] }],
    });
    expect(res.success).toBe(true);
  });

  it('rejects DELIVERY order missing deliveryAddress', () => {
    const res = CreatePublicOrderSchema.safeParse({
      fulfillmentType: OnlineFulfillmentType.DELIVERY,
      customerName: 'Ali Khan',
      customerPhone: '03001234567',
      idempotencyKey: '550e8400-e29b-41d4-a716-446655440000',
      items: [{ productVariantId: 'var-1', quantity: 1, modifierIds: [] }],
    });
    expect(res.success).toBe(false);
  });

  it('accepts valid DELIVERY order with deliveryAddress and normalizes phone with spaces/dashes', () => {
    const res = CreatePublicOrderSchema.safeParse({
      fulfillmentType: OnlineFulfillmentType.DELIVERY,
      customerName: '  Ali Khan  ',
      customerPhone: '+92 300-1234567',
      deliveryAddress: 'House 12, Street 4, Gulberg III',
      deliveryNotes: 'Ring the bell',
      promoCode: 'FIZZ10',
      idempotencyKey: '550e8400-e29b-41d4-a716-446655440000',
      items: [{ productVariantId: 'var-1', quantity: 2, modifierIds: [] }],
    });
    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.customerName).toBe('Ali Khan');
      expect(res.data.customerPhone).toBe('+923001234567');
    }
  });

  it('rejects invalid phone format', () => {
    const res = CreatePublicOrderSchema.safeParse({
      fulfillmentType: OnlineFulfillmentType.PICKUP,
      customerName: 'Ali Khan',
      customerPhone: '123',
      idempotencyKey: '550e8400-e29b-41d4-a716-446655440000',
      items: [{ productVariantId: 'var-1', quantity: 1, modifierIds: [] }],
    });
    expect(res.success).toBe(false);
  });
});

describe('UpdateWebsiteConfigSchema', () => {
  it('rejects negative flatDeliveryFee', () => {
    const res = UpdateWebsiteConfigSchema.safeParse({
      isPaused: false,
      flatDeliveryFee: -10,
      couponsEnabled: true,
    });
    expect(res.success).toBe(false);
  });

  it('accepts valid website config with optional nullable cafePhone', () => {
    const res = UpdateWebsiteConfigSchema.safeParse({
      isPaused: false,
      flatDeliveryFee: 150,
      couponsEnabled: true,
      cafePhone: null,
    });
    expect(res.success).toBe(true);
  });
});

describe('RejectOnlineOrderSchema', () => {
  it('rejects empty reason and accepts valid reason', () => {
    expect(RejectOnlineOrderSchema.safeParse({ reason: '   ' }).success).toBe(false);
    expect(RejectOnlineOrderSchema.safeParse({ reason: 'Out of stock' }).success).toBe(true);
  });
});

