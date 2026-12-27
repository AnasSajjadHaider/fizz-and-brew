import { describe, expect, it } from 'vitest';
import type { WebsiteCategoryDTO } from '../api';
import type { CartItem } from '../../context/CartContext';
import {
  buildGroupPlan,
  getCartUpsellSuggestion,
  getMoodRecommendations,
  getSpotlightSuggestion,
} from '../buddySalesEngine';

const SAMPLE_CATEGORIES: WebsiteCategoryDTO[] = [
  {
    id: 'cat-coffee',
    name: 'Signature Coffee',
    sortOrder: 1,
    products: [
      {
        id: 'p-latte',
        categoryId: 'cat-coffee',
        name: 'Iced Spanish Latte',
        description: 'Rich espresso over condensed milk',
        imageUrl: null,
        isKitchenItem: false,
        isAvailable: true,
        variants: [
          { id: 'v-latte-r', productId: 'p-latte', name: 'Regular', price: 650, isDefault: true, isAvailable: true },
        ],
        modifierGroups: [],
      },
      {
        id: 'p-soldout',
        categoryId: 'cat-coffee',
        name: 'Caramel Frappe',
        description: 'Sold out special',
        imageUrl: null,
        isKitchenItem: false,
        isAvailable: false,
        variants: [
          { id: 'v-soldout', productId: 'p-soldout', name: 'Regular', price: 750, isDefault: true, isAvailable: true },
        ],
        modifierGroups: [],
      },
    ],
  },
  {
    id: 'cat-fizz',
    name: 'Craft Fizz',
    sortOrder: 2,
    products: [
      {
        id: 'p-mojito',
        categoryId: 'cat-fizz',
        name: 'Mint Mojito Fizz',
        description: 'Chilled lime & mint soda',
        imageUrl: null,
        isKitchenItem: false,
        isAvailable: true,
        variants: [
          { id: 'v-mojito', productId: 'p-mojito', name: 'Regular', price: 480, isDefault: true, isAvailable: true },
        ],
        modifierGroups: [],
      },
    ],
  },
  {
    id: 'cat-dessert',
    name: 'Desserts',
    sortOrder: 3,
    products: [
      {
        id: 'p-brownie',
        categoryId: 'cat-dessert',
        name: 'Warm Fudge Brownie',
        description: 'Gooey chocolate brownie',
        imageUrl: null,
        isKitchenItem: true,
        isAvailable: true,
        variants: [
          { id: 'v-brownie', productId: 'p-brownie', name: 'Slice', price: 450, isDefault: true, isAvailable: true },
        ],
        modifierGroups: [],
      },
    ],
  },
  {
    id: 'cat-savory',
    name: 'Savory Bites',
    sortOrder: 4,
    products: [
      {
        id: 'p-sandwich',
        categoryId: 'cat-savory',
        name: 'Grilled Club Sandwich',
        description: 'Toasted triple-decker',
        imageUrl: null,
        isKitchenItem: true,
        isAvailable: true,
        variants: [
          { id: 'v-sandwich', productId: 'p-sandwich', name: 'Full', price: 820, isDefault: true, isAvailable: true },
        ],
        modifierGroups: [],
      },
    ],
  },
];

describe('buddySalesEngine', () => {
  it('handles empty categories safely without throwing', () => {
    expect(getSpotlightSuggestion([])).toBeNull();
    expect(getMoodRecommendations([], 'coffee')).toEqual([]);
    expect(getCartUpsellSuggestion([], [], 0)).toBeNull();
    expect(buildGroupPlan([], 3)).toBeNull();
  });

  it('never recommends unavailable products even if matched by spotlight', () => {
    const spotlight = getSpotlightSuggestion(SAMPLE_CATEGORIES, {
      spotlightKeywords: ['caramel frappe', 'latte'],
      mostDemandingKeywords: ['latte'],
      dessertKeywords: ['brownie'],
      drinkKeywords: ['latte'],
      upsellThresholdRs: 1500,
      comboBoxes: [],
    });
    expect(spotlight).not.toBeNull();
    expect(spotlight?.product.id).not.toBe('p-soldout');
    expect(spotlight?.product.id).toBe('p-latte');
  });

  it('pitches a dessert upsell when cart has a drink and no dessert', () => {
    const cartItems: CartItem[] = [
      {
        cartKey: 'v-latte-r::::',
        productId: 'p-latte',
        productName: 'Iced Spanish Latte',
        imageUrl: null,
        productVariantId: 'v-latte-r',
        variantName: 'Regular',
        unitPrice: 650,
        quantity: 1,
        modifiers: [],
      },
    ];
    const upsell = getCartUpsellSuggestion(SAMPLE_CATEGORIES, cartItems, 650);
    expect(upsell).not.toBeNull();
    expect(upsell?.product.id).toBe('p-brownie');
    expect(upsell?.reasonTag).toBe('upsell');
  });

  it('builds a group plan with per-person price partitioning and rotates items on seed change', () => {
    const plan0 = buildGroupPlan(SAMPLE_CATEGORIES, 2, undefined, 0);
    const plan1 = buildGroupPlan(SAMPLE_CATEGORIES, 2, undefined, 1);
    expect(plan0).not.toBeNull();
    expect(plan0?.peopleCount).toBe(2);
    expect(plan0?.items.length).toBeGreaterThan(0);
    expect(plan0?.perPersonPrice).toBe(Math.round((plan0?.totalPrice ?? 0) / 2));
    // First item should be a beverage and second a dessert (cookie/cake/brownie/ice cream)
    expect(plan0?.items.some((i) => i.product.id === 'p-brownie')).toBe(true);
    expect(plan1?.items[0].product.id).not.toBe(plan0?.items[0].product.id);
  });

  it('returns mood-matched available recommendations', () => {
    const fizzRecs = getMoodRecommendations(SAMPLE_CATEGORIES, 'fizz', 2);
    expect(fizzRecs.length).toBeGreaterThan(0);
    expect(fizzRecs[0].product.id).toBe('p-mojito');
  });
});

