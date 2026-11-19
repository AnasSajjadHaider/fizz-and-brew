import { describe, it, expect } from 'vitest';
import { DiscountService, PromotionRule } from '../src/services/DiscountService.js';

describe('DiscountService (TDD)', () => {
  it('applies percentage discount correctly (e.g. 10% on 2400 PKR = 240 PKR)', () => {
    const promo: PromotionRule = {
      type: 'PERCENTAGE',
      value: 10,
      minOrderAmount: 500,
      isActive: true,
    };
    const result = DiscountService.calculateDiscount(2400, promo);
    expect(result.discountAmount).toBe(240);
    expect(result.finalTotal).toBe(2160);
  });

  it('applies fixed amount discount correctly (e.g. 200 PKR off on 1500 PKR)', () => {
    const promo: PromotionRule = {
      type: 'FIXED_AMOUNT',
      value: 200,
      minOrderAmount: 1000,
      isActive: true,
    };
    const result = DiscountService.calculateDiscount(1500, promo);
    expect(result.discountAmount).toBe(200);
    expect(result.finalTotal).toBe(1300);
  });

  it('rejects discount if order subtotal is below minimum order amount', () => {
    const promo: PromotionRule = {
      type: 'PERCENTAGE',
      value: 15,
      minOrderAmount: 1000,
      isActive: true,
    };
    const result = DiscountService.calculateDiscount(750, promo);
    expect(result.discountAmount).toBe(0);
    expect(result.finalTotal).toBe(750);
  });

  it('caps discount so final total never drops below zero', () => {
    const promo: PromotionRule = {
      type: 'FIXED_AMOUNT',
      value: 1000,
      minOrderAmount: 0,
      isActive: true,
    };
    const result = DiscountService.calculateDiscount(600, promo);
    expect(result.discountAmount).toBe(600);
    expect(result.finalTotal).toBe(0);
  });

  it('ignores inactive promotions', () => {
    const promo: PromotionRule = {
      type: 'PERCENTAGE',
      value: 50,
      minOrderAmount: 0,
      isActive: false,
    };
    const result = DiscountService.calculateDiscount(1000, promo);
    expect(result.discountAmount).toBe(0);
    expect(result.finalTotal).toBe(1000);
  });
});

