import { describe, expect, it } from 'vitest';
import type { WebsiteCategoryDTO } from '../api';
import type { CartItem } from '../../context/CartContext';
import {
  buildGroupPlan,
  getCartUpsellSuggestion,
  getMoodRecommendations,
  getMostDemandingSuggestions,
  getObjectionFilteredRecommendations,
  getSpotlightSuggestion,
  getTimeAwareSuggestion,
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

  it('never returns coffee or iced latte items under the fizz mood', () => {
    const withMoreCoffee: WebsiteCategoryDTO[] = [
      ...SAMPLE_CATEGORIES,
      {
        id: 'cat-cold-coffee',
        name: 'Iced Coffee',
        sortOrder: 5,
        products: [
          {
            id: 'p-iced-frappe',
            categoryId: 'cat-cold-coffee',
            name: 'Coffee Frappe',
            description: 'Blended espresso frappe',
            imageUrl: null,
            isKitchenItem: false,
            isAvailable: true,
            variants: [
              { id: 'v-frappe', productId: 'p-iced-frappe', name: 'Regular', price: 690, isDefault: true, isAvailable: true },
            ],
            modifierGroups: [],
          },
        ],
      },
    ];
    const fizzRecs = getMoodRecommendations(withMoreCoffee, 'fizz', 5);
    expect(fizzRecs.map((r) => r.product.id)).toEqual(['p-mojito']);
  });

  it('excludes water bottles, add-ons, and excluded categories/products from under500 filter', () => {
    const withWaterAndAddons: WebsiteCategoryDTO[] = [
      ...SAMPLE_CATEGORIES,
      {
        id: 'cat-addons',
        name: 'Add-ons',
        sortOrder: 6,
        products: [
          {
            id: 'p-extra-shot',
            categoryId: 'cat-addons',
            name: 'Extra Espresso Shot',
            description: 'Add-on shot',
            imageUrl: null,
            isKitchenItem: false,
            isAvailable: true,
            variants: [
              { id: 'v-shot', productId: 'p-extra-shot', name: 'Single', price: 120, isDefault: true, isAvailable: true },
            ],
            modifierGroups: [],
          },
        ],
      },
      {
        id: 'cat-beverages',
        name: 'Beverages',
        sortOrder: 7,
        products: [
          {
            id: 'p-water',
            categoryId: 'cat-beverages',
            name: 'Mineral Water Bottle',
            description: '500ml water',
            imageUrl: null,
            isKitchenItem: false,
            isAvailable: true,
            variants: [
              { id: 'v-water', productId: 'p-water', name: '500ml', price: 80, isDefault: true, isAvailable: true },
            ],
            modifierGroups: [],
          },
        ],
      },
    ];

    const recs = getObjectionFilteredRecommendations(withWaterAndAddons, 'under500', 5);
    const ids = recs.map((r) => r.product.id);
    expect(ids).not.toContain('p-water');
    expect(ids).not.toContain('p-extra-shot');
    expect(ids).toContain('p-brownie');
    expect(ids).toContain('p-mojito');

    // Explicit category/product exclusions also apply
    const excludedRecs = getObjectionFilteredRecommendations(withWaterAndAddons, 'under500', 5, undefined, {
      excludedCategoryIds: ['cat-dessert'],
    });
    expect(excludedRecs.map((r) => r.product.id)).not.toContain('p-brownie');
  });

  it('honors admin-selected mood, filter, timeSlot, and strict trending lists', () => {
    const trending = getMostDemandingSuggestions(
      SAMPLE_CATEGORIES,
      undefined,
      3,
      0,
      ['p-brownie'],
      undefined,
      { strictPriorityOnly: true }
    );
    expect(trending.map((r) => r.product.id)).toEqual(['p-brownie']);

    const fizzOverride = getMoodRecommendations(SAMPLE_CATEGORIES, 'fizz', 2, undefined, {
      overrideProductIds: ['p-mojito'],
    });
    expect(fizzOverride.map((r) => r.product.id)).toEqual(['p-mojito']);

    const under500Override = getObjectionFilteredRecommendations(SAMPLE_CATEGORIES, 'under500', 3, undefined, {
      overrideProductIds: ['p-brownie'],
    });
    expect(under500Override.map((r) => r.product.id)).toEqual(['p-brownie']);

    const timeOverride = getTimeAwareSuggestion(SAMPLE_CATEGORIES, 9, undefined, undefined, {
      overrideProductIds: ['p-sandwich'],
    });
    expect(timeOverride?.product.id).toBe('p-sandwich');
  });

  it('scales group plans per person: 1 person gets 1 drink + 1 treat, 2 people get 2 drinks + 1-2 treats', () => {
    const solo = buildGroupPlan(SAMPLE_CATEGORIES, 1, undefined, 0);
    expect(solo).not.toBeNull();
    const soloTotalQty = solo!.items.reduce((sum, i) => sum + (i.quantity ?? 1), 0);
    expect(soloTotalQty).toBe(2);

    const duo = buildGroupPlan(SAMPLE_CATEGORIES, 2, undefined, 0);
    expect(duo).not.toBeNull();
    // Duo must have 2 drink units (e.g., 2 drinks or 1 drink x2) + at least 1 treat
    const drinkIds = new Set(['p-latte', 'p-mojito']);
    const duoDrinkQty = duo!.items
      .filter((i) => drinkIds.has(i.product.id))
      .reduce((sum, i) => sum + (i.quantity ?? 1), 0);
    const duoTreatQty = duo!.items
      .filter((i) => i.product.id === 'p-brownie')
      .reduce((sum, i) => sum + (i.quantity ?? 1), 0);
    expect(duoDrinkQty).toBe(2);
    expect(duoTreatQty).toBeGreaterThanOrEqual(1);
    expect(duo!.totalPrice).toBe(
      duo!.items.reduce((sum, i) => sum + i.variant.price * (i.quantity ?? 1), 0)
    );

    // Honors admin-selected groupDrinkProductIds and groupTreatProductIds
    const customDuo = buildGroupPlan(SAMPLE_CATEGORIES, 2, undefined, 0, undefined, {
      groupDrinkProductIds: ['p-latte'],
      groupTreatProductIds: ['p-brownie'],
    });
    expect(customDuo?.items.some((i) => i.product.id === 'p-latte' && (i.quantity ?? 1) === 2)).toBe(true);
    expect(customDuo?.items.some((i) => i.product.id === 'p-brownie')).toBe(true);
  });

  it('honors admin-configured groupPlanCounts for 4 people (squad)', () => {
    const squad = buildGroupPlan(SAMPLE_CATEGORIES, 4, undefined, 0, undefined, {
      groupPlanCounts: {
        squad: { drinks: 4, treats: 3 },
      },
    });
    expect(squad).not.toBeNull();
    const drinkIds = new Set(['p-latte', 'p-mojito']);
    const drinkQty = squad!.items
      .filter((i) => drinkIds.has(i.product.id))
      .reduce((sum, i) => sum + (i.quantity ?? 1), 0);
    const treatQty = squad!.items
      .filter((i) => i.product.id === 'p-brownie')
      .reduce((sum, i) => sum + (i.quantity ?? 1), 0);
    expect(drinkQty).toBe(4);
    expect(treatQty).toBe(3);
  });
});

