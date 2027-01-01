import { describe, expect, it } from 'vitest';
import { BuddyRemoteConfigSchema } from '@fizz-and-brew/shared';
import { DEFAULT_BUDDY_SALES_CONFIG, getTimeSlot } from '../buddySalesConfig';

describe('buddySalesConfig', () => {
  it('maps hours to the correct cafe time slots', () => {
    expect(getTimeSlot(9)).toBe('morning');
    expect(getTimeSlot(14)).toBe('afternoon');
    expect(getTimeSlot(19)).toBe('evening');
    expect(getTimeSlot(1)).toBe('latenight');
    expect(getTimeSlot(23)).toBe('latenight');
  });

  it('provides non-empty spotlight, demanding, and combo defaults', () => {
    expect(DEFAULT_BUDDY_SALES_CONFIG.spotlightKeywords.length).toBeGreaterThan(0);
    expect(DEFAULT_BUDDY_SALES_CONFIG.mostDemandingKeywords.length).toBeGreaterThan(0);
    expect(DEFAULT_BUDDY_SALES_CONFIG.comboBoxes.length).toBeGreaterThan(0);
    expect(DEFAULT_BUDDY_SALES_CONFIG.upsellThresholdRs).toBeGreaterThan(0);
  });

  it('parses both legacy minimal and full admin-controlled BuddyRemoteConfig payloads', () => {
    const legacy = BuddyRemoteConfigSchema.safeParse({
      enabled: true,
      spotlightProductIds: ['p1'],
      mostDemandingProductIds: [],
      upsellThresholdRs: 1500,
    });
    expect(legacy.success).toBe(true);

    const full = BuddyRemoteConfigSchema.safeParse({
      enabled: true,
      spotlightProductIds: ['p1'],
      mostDemandingProductIds: ['p2'],
      upsellThresholdRs: 1500,
      excludedCategoryIds: ['cat-addons', 'cat-water'],
      excludedProductIds: ['prod-water'],
      mixAutoBestsellersInTrending: false,
      moodProductIds: {
        coffee: ['p-latte'],
        fizz: ['p-mojito'],
        sweet: ['p-brownie'],
        savory: ['p-sandwich'],
      },
      filterProductIds: {
        under500: ['p-cookie'],
        notTooSweet: ['p-americano'],
        caffeineFree: ['p-mojito'],
      },
      timeSlotProductIds: {
        morning: ['p-latte'],
        afternoon: ['p-mojito'],
        evening: ['p-brownie'],
        latenight: ['p-sandwich'],
      },
      groupDrinkProductIds: ['p-latte', 'p-mojito'],
      groupTreatProductIds: ['p-brownie', 'p-cookie'],
      upsellProductIds: ['p-cookie'],
    });
    expect(full.success).toBe(true);
    if (full.success) {
      expect(full.data.excludedCategoryIds).toEqual(['cat-addons', 'cat-water']);
      expect(full.data.moodProductIds?.fizz).toEqual(['p-mojito']);
      expect(full.data.filterProductIds?.under500).toEqual(['p-cookie']);
      expect(full.data.groupDrinkProductIds).toEqual(['p-latte', 'p-mojito']);
      expect(full.data.mixAutoBestsellersInTrending).toBe(false);
    }
  });
});

