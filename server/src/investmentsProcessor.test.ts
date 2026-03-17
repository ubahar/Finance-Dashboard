import { describe, it, expect } from 'vitest';
import {
  toGbp,
  weightedAverageReturn,
  projectValue,
  allocationSplit,
  validateAnnualGrowth,
} from './investmentsProcessor';

const fxRates = new Map<string, number>([
  ['USD', 0.79],
  ['EUR', 0.85],
]);

// ─── toGbp ───────────────────────────────────────────────────────────────────

describe('toGbp', () => {
  it('returns face_value unchanged for GBP holdings', () => {
    expect(toGbp(10000, 'GBP', fxRates)).toBe(10000);
  });

  it('converts non-GBP currency correctly', () => {
    expect(toGbp(10000, 'USD', fxRates)).toBeCloseTo(7900);
  });

  it('returns 0 when FX rate is missing', () => {
    expect(toGbp(10000, 'JPY', fxRates)).toBe(0);
  });

  it('returns 0 for NaN face_value', () => {
    expect(toGbp(NaN, 'GBP', fxRates)).toBe(0);
  });

  it('returns 0 for Infinity face_value', () => {
    expect(toGbp(Infinity, 'USD', fxRates)).toBe(0);
  });
});

// ─── weightedAverageReturn ────────────────────────────────────────────────────
// annual_growth is stored as a percentage number (e.g. 10 = 10%)

describe('weightedAverageReturn', () => {
  it('computes correctly for a single holding', () => {
    expect(weightedAverageReturn([{ gbp_value: 10000, annual_growth: 7 }])).toBeCloseTo(7);
  });

  it('weights by gbp_value', () => {
    const result = weightedAverageReturn([
      { gbp_value: 10000, annual_growth: 10 },
      { gbp_value: 10000, annual_growth: 6 },
    ]);
    expect(result).toBeCloseTo(8);
  });

  it('excludes null annual_growth from both numerator and denominator', () => {
    const result = weightedAverageReturn([
      { gbp_value: 10000, annual_growth: 10 },
      { gbp_value: 90000, annual_growth: null },
    ]);
    // Only the £10k holding contributes, so result = 10%
    expect(result).toBeCloseTo(10);
  });

  it('returns null when all holdings have null annual_growth', () => {
    expect(weightedAverageReturn([{ gbp_value: 10000, annual_growth: null }])).toBeNull();
  });

  it('returns null for empty array', () => {
    expect(weightedAverageReturn([])).toBeNull();
  });
});

// ─── projectValue ─────────────────────────────────────────────────────────────
// annual_growth is stored as percentage (e.g. 7 = 7%), divided by 100 in formula

describe('projectValue', () => {
  it('returns gbp_value unchanged at year 0', () => {
    expect(projectValue(10000, 7, 0)).toBeCloseTo(10000);
  });

  it('compounds correctly over multiple years', () => {
    expect(projectValue(10000, 7, 2)).toBeCloseTo(10000 * 1.07 * 1.07);
  });

  it('treats null annual_growth as 0% (flat line)', () => {
    expect(projectValue(10000, null, 10)).toBeCloseTo(10000);
  });

  it('handles negative growth rates', () => {
    expect(projectValue(10000, -5, 2)).toBeCloseTo(10000 * 0.95 * 0.95);
  });

  it('falls back to gbp_value on non-finite result', () => {
    expect(projectValue(10000, Infinity, 1)).toBe(10000);
  });
});

// ─── allocationSplit ──────────────────────────────────────────────────────────

describe('allocationSplit', () => {
  it('splits 60/40 stocks/bonds correctly', () => {
    const { stocks, bonds } = allocationSplit([
      { gbp_value: 10000, breakdown: [
        { asset_type: 'stocks', allocation_pct: 60 },
        { asset_type: 'bonds', allocation_pct: 40 },
      ]},
    ]);
    expect(stocks).toBeCloseTo(6000);
    expect(bonds).toBeCloseTo(4000);
  });

  it('accumulates across multiple holdings', () => {
    const { stocks } = allocationSplit([
      { gbp_value: 10000, breakdown: [{ asset_type: 'stocks', allocation_pct: 100 }] },
      { gbp_value: 10000, breakdown: [{ asset_type: 'stocks', allocation_pct: 50 }, { asset_type: 'bonds', allocation_pct: 50 }] },
    ]);
    expect(stocks).toBeCloseTo(15000);
  });

  it('assigns holdings with no breakdown to unallocated', () => {
    const { unallocated } = allocationSplit([
      { gbp_value: 5000, breakdown: [] },
    ]);
    expect(unallocated).toBe(5000);
  });

  it('returns zeros for empty holdings array', () => {
    const result = allocationSplit([]);
    expect(result).toEqual({ stocks: 0, bonds: 0, unallocated: 0 });
  });
});

// ─── validateAnnualGrowth ─────────────────────────────────────────────────────
// DB stores percentages: valid range is -100 to 100

describe('validateAnnualGrowth', () => {
  it('accepts a typical percentage value', () => {
    expect(validateAnnualGrowth(7)).toBe(true);
  });

  it('accepts boundary values -100 and 100', () => {
    expect(validateAnnualGrowth(-100)).toBe(true);
    expect(validateAnnualGrowth(100)).toBe(true);
  });

  it('rejects values outside -100 to 100', () => {
    expect(validateAnnualGrowth(100.01)).toBe(false);
    expect(validateAnnualGrowth(-100.01)).toBe(false);
  });

  it('rejects non-number types', () => {
    expect(validateAnnualGrowth('7')).toBe(false);
    expect(validateAnnualGrowth(null)).toBe(false);
    expect(validateAnnualGrowth(undefined)).toBe(false);
  });

  it('rejects NaN and Infinity', () => {
    expect(validateAnnualGrowth(NaN)).toBe(false);
    expect(validateAnnualGrowth(Infinity)).toBe(false);
  });
});
