import { describe, it, expect } from 'vitest';
import {
  applyTax,
  getVestingStatus,
  getTimeToVest,
  isCliffTranche,
  computeCumulativeValues,
  computeAnnualSummary,
  computeKPIs,
} from './stockOptionsProcessor';
import type { StockOptionTranche, StockOptionHolding } from './types';

// Fixed "now": 16 March 2026
const NOW = new Date(2026, 2, 16);

const mkTranche = (overrides: Partial<StockOptionTranche> = {}): StockOptionTranche => ({
  id: 'tid',
  num_shares: 100,
  vesting_month: 6,
  vesting_year: 2027,
  ...overrides,
});

const mkHolding = (
  symbol: string,
  tranches: StockOptionTranche[],
  currentPriceGbp = 10
): StockOptionHolding => ({
  id: 'h1',
  institute: 'Corp',
  name: symbol,
  symbol,
  currency: 'GBP',
  currentPriceGbp,
  totalShares: tranches.reduce((s, t) => s + t.num_shares, 0),
  totalValueGbp: tranches.reduce((s, t) => s + t.num_shares, 0) * currentPriceGbp,
  tranches,
});

// ─── applyTax ────────────────────────────────────────────────────────────────

describe('applyTax', () => {
  it('applies tax correctly', () => {
    expect(applyTax(1000, 40)).toBeCloseTo(600);
  });

  it('returns gross unchanged when rate is 0', () => {
    expect(applyTax(1000, 0)).toBe(1000);
  });

  it('returns 0 when rate is 100', () => {
    expect(applyTax(1000, 100)).toBe(0);
  });

  // Security: out-of-range tax rate must not produce nonsensical values
  it('clamps rate above 100 to 100 (returns 0)', () => {
    expect(applyTax(1000, 150)).toBe(0);
  });

  it('clamps negative rate to 0 (returns gross)', () => {
    expect(applyTax(1000, -10)).toBe(1000);
  });
});

// ─── getVestingStatus ────────────────────────────────────────────────────────

describe('getVestingStatus', () => {
  it('returns past for tranche before current month', () => {
    expect(getVestingStatus(mkTranche({ vesting_year: 2026, vesting_month: 1 }), NOW)).toBe('past');
  });

  it('returns past for tranche in a previous year', () => {
    expect(getVestingStatus(mkTranche({ vesting_year: 2025, vesting_month: 12 }), NOW)).toBe('past');
  });

  it('returns current for tranche in current month', () => {
    expect(getVestingStatus(mkTranche({ vesting_year: 2026, vesting_month: 3 }), NOW)).toBe('current');
  });

  it('returns future for tranche next month', () => {
    expect(getVestingStatus(mkTranche({ vesting_year: 2026, vesting_month: 4 }), NOW)).toBe('future');
  });

  it('returns future for tranche in a future year', () => {
    expect(getVestingStatus(mkTranche({ vesting_year: 2027, vesting_month: 1 }), NOW)).toBe('future');
  });
});

// ─── getTimeToVest ───────────────────────────────────────────────────────────

describe('getTimeToVest', () => {
  it('returns "Vested" for past tranche', () => {
    expect(getTimeToVest(mkTranche({ vesting_year: 2025, vesting_month: 6 }), NOW)).toBe('Vested');
  });

  it('returns "This month" for current month', () => {
    expect(getTimeToVest(mkTranche({ vesting_year: 2026, vesting_month: 3 }), NOW)).toBe('This month');
  });

  it('returns "in 1 month" for next month', () => {
    expect(getTimeToVest(mkTranche({ vesting_year: 2026, vesting_month: 4 }), NOW)).toBe('in 1 month');
  });

  it('returns "in X months" for less than a year away', () => {
    expect(getTimeToVest(mkTranche({ vesting_year: 2026, vesting_month: 9 }), NOW)).toBe('in 6 months');
  });

  it('returns compact form for exactly 1 year away', () => {
    expect(getTimeToVest(mkTranche({ vesting_year: 2027, vesting_month: 3 }), NOW)).toBe('in 1 year');
  });

  it('returns compact form with remainder months', () => {
    expect(getTimeToVest(mkTranche({ vesting_year: 2027, vesting_month: 6 }), NOW)).toBe('in 1y 3m');
  });
});

// ─── isCliffTranche ──────────────────────────────────────────────────────────

describe('isCliffTranche', () => {
  it('flags tranche with >= 2x average shares as cliff', () => {
    const tranches = [
      mkTranche({ num_shares: 400 }),
      mkTranche({ num_shares: 100 }),
      mkTranche({ num_shares: 100 }),
    ];
    // avg = 200; 400 >= 400 → cliff
    expect(isCliffTranche(tranches[0], tranches)).toBe(true);
  });

  it('does not flag a normal tranche', () => {
    const tranches = [
      mkTranche({ num_shares: 100 }),
      mkTranche({ num_shares: 100 }),
      mkTranche({ num_shares: 100 }),
    ];
    expect(isCliffTranche(tranches[0], tranches)).toBe(false);
  });

  // Edge case: single-tranche holding must never trigger cliff (no false positives)
  it('never flags cliff for a single-tranche holding', () => {
    const tranches = [mkTranche({ num_shares: 9999 })];
    expect(isCliffTranche(tranches[0], tranches)).toBe(false);
  });
});

// ─── computeCumulativeValues ─────────────────────────────────────────────────

describe('computeCumulativeValues', () => {
  const t1 = mkTranche({ vesting_year: 2026, vesting_month: 6, num_shares: 100 });
  const t2 = mkTranche({ vesting_year: 2026, vesting_month: 12, num_shares: 50 });
  const h = mkHolding('ACME', [t1, t2], 10);

  it('cumulative value at first vesting date equals first tranche only', () => {
    const points = computeCumulativeValues([h], { ACME: 10 }, 0, NOW);
    const june = points.find((p) => p.month === 6 && p.year === 2026)!;
    expect(june.cumulativeGross).toBeCloseTo(1000);
  });

  it('cumulative value at second vesting date includes both tranches', () => {
    const points = computeCumulativeValues([h], { ACME: 10 }, 0, NOW);
    const dec = points.find((p) => p.month === 12 && p.year === 2026)!;
    expect(dec.cumulativeGross).toBeCloseTo(1500);
  });

  it('uses adjusted price over current price', () => {
    const points = computeCumulativeValues([h], { ACME: 20 }, 0, NOW);
    const june = points.find((p) => p.month === 6 && p.year === 2026)!;
    expect(june.cumulativeGross).toBeCloseTo(2000);
  });

  it('falls back to currentPriceGbp when symbol not in adjustedPrices', () => {
    const points = computeCumulativeValues([h], {}, 0, NOW);
    const june = points.find((p) => p.month === 6 && p.year === 2026)!;
    expect(june.cumulativeGross).toBeCloseTo(1000); // 100 * 10
  });

  it('computes after-tax value correctly', () => {
    const points = computeCumulativeValues([h], { ACME: 10 }, 40, NOW);
    const june = points.find((p) => p.month === 6 && p.year === 2026)!;
    expect(june.cumulativeAfterTax).toBeCloseTo(600); // 1000 * 0.6
  });

  it('always includes a today data point', () => {
    const points = computeCumulativeValues([h], { ACME: 10 }, 0, NOW);
    // NOW is March 2026 — should appear even though no tranche vests then
    const today = points.find((p) => p.month === 3 && p.year === 2026);
    expect(today).toBeDefined();
  });
});

// ─── computeAnnualSummary ────────────────────────────────────────────────────

describe('computeAnnualSummary', () => {
  const t1 = mkTranche({ vesting_year: 2026, vesting_month: 6, num_shares: 100 });
  const t2 = mkTranche({ vesting_year: 2026, vesting_month: 12, num_shares: 50 });
  const t3 = mkTranche({ vesting_year: 2027, vesting_month: 3, num_shares: 200 });
  const h = mkHolding('ACME', [t1, t2, t3], 10);

  it('groups tranches by calendar year', () => {
    const summary = computeAnnualSummary([h], { ACME: 10 }, 0);
    expect(summary).toHaveLength(2);
    expect(summary[0].year).toBe(2026);
    expect(summary[1].year).toBe(2027);
  });

  it('totals shares and gross value per year', () => {
    const summary = computeAnnualSummary([h], { ACME: 10 }, 0);
    expect(summary[0].totalShares).toBe(150);
    expect(summary[0].grossValue).toBeCloseTo(1500);
    expect(summary[1].totalShares).toBe(200);
    expect(summary[1].grossValue).toBeCloseTo(2000);
  });

  it('computes after-tax value correctly', () => {
    const summary = computeAnnualSummary([h], { ACME: 10 }, 40);
    expect(summary[0].afterTaxValue).toBeCloseTo(900); // 1500 * 0.6
  });
});

// ─── computeKPIs ────────────────────────────────────────────────────────────

describe('computeKPIs', () => {
  const past = mkTranche({ vesting_year: 2026, vesting_month: 1, num_shares: 100 });
  const current = mkTranche({ vesting_year: 2026, vesting_month: 3, num_shares: 50 }); // same month as NOW
  const future = mkTranche({ vesting_year: 2026, vesting_month: 9, num_shares: 200 });
  const h = mkHolding('ACME', [past, current, future], 10);

  it('includes past and current-month tranches in vestedGross', () => {
    const { vestedGross } = computeKPIs([h], { ACME: 10 }, NOW);
    expect(vestedGross).toBeCloseTo(1500); // (100 + 50) * 10
  });

  it('puts only future tranches in futureGross', () => {
    const { futureGross } = computeKPIs([h], { ACME: 10 }, NOW);
    expect(futureGross).toBeCloseTo(2000); // 200 * 10
  });

  it('uses adjusted price', () => {
    const { vestedGross } = computeKPIs([h], { ACME: 20 }, NOW);
    expect(vestedGross).toBeCloseTo(3000); // (100 + 50) * 20
  });

  it('falls back to currentPriceGbp when no adjusted price', () => {
    const { vestedGross } = computeKPIs([h], {}, NOW);
    expect(vestedGross).toBeCloseTo(1500);
  });

  // Security: num_shares of 0 should contribute nothing
  it('zero-share tranche contributes nothing', () => {
    const zeroTranche = mkTranche({ vesting_year: 2026, vesting_month: 1, num_shares: 0 });
    const { vestedGross } = computeKPIs([mkHolding('ACME', [zeroTranche], 10)], { ACME: 10 }, NOW);
    expect(vestedGross).toBe(0);
  });
});
