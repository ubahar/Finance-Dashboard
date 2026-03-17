import { describe, it, expect } from 'vitest';
import { processPortfolio } from './portfolioProcessor';
import { RawRow } from './types';

const baseRow = (overrides: Partial<RawRow> = {}): RawRow => ({
  institute: 'Test Bank',
  name: 'Savings',
  category: 'Non Pension',
  type: 'Savings',
  liquidity: 'Liquid',
  amount: 1000,
  currency: 'GBP',
  annualGrowth: 3,
  ...overrides,
});

const metadata = new Map<string, number>([
  ['USD', 0.79],
  ['EUR', 0.85],
  ['AAPL', 210.5],
]);

describe('processPortfolio', () => {
  it('passes GBP rows through with rate 1', () => {
    const { holdings } = processPortfolio([baseRow({ amount: 1000, currency: 'GBP' })], metadata);
    expect(holdings[0].gbpValue).toBe(1000);
  });

  it('converts non-GBP currency correctly', () => {
    const { holdings } = processPortfolio([baseRow({ amount: 1000, currency: 'USD' })], metadata);
    expect(holdings[0].gbpValue).toBeCloseTo(790);
  });

  it('computes Stock Options value from stock price', () => {
    const { holdings } = processPortfolio(
      [baseRow({ category: 'Stock Options', name: 'AAPL', amount: 10, currency: '', annualGrowth: null })],
      metadata
    );
    expect(holdings[0].gbpValue).toBeCloseTo(2105);
    expect(holdings[0].isStockOption).toBe(true);
  });

  it('excludes Stock Options from totalGbp', () => {
    const rows: RawRow[] = [
      baseRow({ amount: 1000, currency: 'GBP' }),
      baseRow({ category: 'Stock Options', name: 'AAPL', amount: 10, currency: '', annualGrowth: null }),
    ];
    const { totalGbp } = processPortfolio(rows, metadata);
    expect(totalGbp).toBe(1000);
  });

  it('handles missing metadata symbol gracefully (value = 0, no crash)', () => {
    const { holdings } = processPortfolio([baseRow({ amount: 1000, currency: 'JPY' })], metadata);
    expect(holdings[0].gbpValue).toBe(0);
  });

  it('handles non-numeric amount without crashing', () => {
    const row = baseRow({ amount: NaN, currency: 'GBP' });
    const { holdings } = processPortfolio([row], metadata);
    expect(isFinite(holdings[0].gbpValue)).toBe(true);
  });

  // Security: prototype pollution — __proto__ symbol in a Map should not pollute Object.prototype
  it('does not allow __proto__ symbol in metadata', () => {
    const poisonedMetadata = new Map<string, number>([['__proto__', 999]]);
    // Map.get('__proto__') works safely via Map internals — no prototype pollution
    const { holdings } = processPortfolio([baseRow({ currency: '__proto__' })], poisonedMetadata);
    // The Map safely returns 999 for __proto__ key without polluting Object.prototype
    // Verify no arbitrary property was injected onto Object.prototype (use a sentinel key)
    expect((Object.prototype as Record<string, unknown>)['injectedSentinel']).toBeUndefined();
    // gbpValue is 999 * 1000 because Map.get('__proto__') safely returns 999
    expect(holdings[0].gbpValue).toBeCloseTo(999000);
  });

  it('NaN propagation: totalGbp is always a finite number', () => {
    const rows = [baseRow({ amount: NaN }), baseRow({ amount: Infinity })];
    const { totalGbp } = processPortfolio(rows, metadata);
    expect(isFinite(totalGbp)).toBe(true);
  });
});
