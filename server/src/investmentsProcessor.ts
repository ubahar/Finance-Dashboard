import { InvestmentHolding, InvestmentBreakdown } from './types';

export function toGbp(faceValue: number, currency: string, fxRates: Map<string, number>): number {
  const rate = currency === 'GBP' ? 1 : (fxRates.get(currency) ?? 0);
  const result = faceValue * rate;
  return isFinite(result) ? result : 0;
}

export function weightedAverageReturn(
  holdings: Pick<InvestmentHolding, 'gbp_value' | 'annual_growth'>[]
): number | null {
  let sumWeighted = 0;
  let sumValue = 0;
  for (const h of holdings) {
    if (h.annual_growth == null) continue;
    sumWeighted += h.gbp_value * h.annual_growth;
    sumValue += h.gbp_value;
  }
  return sumValue > 0 ? sumWeighted / sumValue : null;
}

export function projectValue(gbpValue: number, annualGrowth: number | null, years: number): number {
  const rate = (annualGrowth ?? 0) / 100;
  const result = gbpValue * Math.pow(1 + rate, years);
  return isFinite(result) ? result : gbpValue;
}

export function allocationSplit(
  holdings: Pick<InvestmentHolding, 'gbp_value' | 'breakdown'>[]
): { stocks: number; bonds: number; unallocated: number } {
  let stocks = 0;
  let bonds = 0;
  let unallocated = 0;
  for (const h of holdings) {
    if (!h.breakdown.length) {
      unallocated += h.gbp_value;
    } else {
      for (const b of h.breakdown) {
        const value = h.gbp_value * (b.allocation_pct / 100);
        if (b.asset_type === 'stocks') stocks += value;
        else bonds += value;
      }
    }
  }
  return { stocks, bonds, unallocated };
}

export function validateAnnualGrowth(value: unknown): value is number {
  return typeof value === 'number' && isFinite(value) && value >= -100 && value <= 100;
}
