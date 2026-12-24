import { describe, expect, it } from 'vitest';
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
});

