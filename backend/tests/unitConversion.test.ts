import { describe, it, expect } from 'vitest';
import { UnitConversionService } from '../src/services/UnitConversionService.js';

describe('UnitConversionService (TDD)', () => {
  it('converts 1.5 Liters of milk to 1500 ml using multiplier 1000', () => {
    expect(UnitConversionService.toBaseUnit(1.5, 1000)).toBe(1500);
  });

  it('converts 1 carton (12 x 1L) to 12000 ml using multiplier 12000', () => {
    expect(UnitConversionService.toBaseUnit(3, 12000)).toBe(36000);
  });

  it('converts 250 grams to 0.25 kg using multiplier 1000', () => {
    expect(UnitConversionService.fromBaseUnit(250, 1000)).toBe(0.25);
  });

  it('handles pieces (multiplier 1) unchanged', () => {
    expect(UnitConversionService.toBaseUnit(42, 1)).toBe(42);
    expect(UnitConversionService.fromBaseUnit(42, 1)).toBe(42);
  });

  it('safely handles precision rounding for fractional quantities', () => {
    // 0.1 + 0.2 floating point anomaly prevention
    expect(UnitConversionService.toBaseUnit(0.333, 1000)).toBe(333);
  });
});

