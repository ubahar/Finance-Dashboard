import { StockOptionHolding, StockOptionTranche } from './types';

export interface CumulativeDataPoint {
  label: string;   // "MMM YYYY"
  month: number;
  year: number;
  cumulativeGross: number;
  cumulativeAfterTax: number;
  tranches: { symbol: string; num_shares: number }[];
}

export interface AnnualSummaryRow {
  year: number;
  totalShares: number;
  grossValue: number;
  afterTaxValue: number;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function applyTax(grossValue: number, taxRate: number): number {
  const rate = Math.max(0, Math.min(100, taxRate));
  return grossValue * (1 - rate / 100);
}

export function getVestingStatus(
  tranche: StockOptionTranche,
  now: Date
): 'past' | 'current' | 'future' {
  const nowYear = now.getFullYear();
  const nowMonth = now.getMonth() + 1;
  if (
    tranche.vesting_year < nowYear ||
    (tranche.vesting_year === nowYear && tranche.vesting_month < nowMonth)
  ) {
    return 'past';
  }
  if (tranche.vesting_year === nowYear && tranche.vesting_month === nowMonth) {
    return 'current';
  }
  return 'future';
}

export function getTimeToVest(tranche: StockOptionTranche, now: Date): string {
  const status = getVestingStatus(tranche, now);
  if (status === 'past') return 'Vested';
  if (status === 'current') return 'This month';

  const nowYear = now.getFullYear();
  const nowMonth = now.getMonth() + 1;
  const monthsAway =
    (tranche.vesting_year - nowYear) * 12 + (tranche.vesting_month - nowMonth);

  if (monthsAway === 1) return 'in 1 month';
  if (monthsAway < 12) return `in ${monthsAway} months`;
  const years = Math.floor(monthsAway / 12);
  const rem = monthsAway % 12;
  if (rem === 0) return `in ${years} year${years > 1 ? 's' : ''}`;
  return `in ${years}y ${rem}m`;
}

export function isCliffTranche(
  tranche: StockOptionTranche,
  allTranches: StockOptionTranche[]
): boolean {
  if (allTranches.length <= 1) return false;
  const avg = allTranches.reduce((sum, t) => sum + t.num_shares, 0) / allTranches.length;
  return tranche.num_shares >= 2 * avg;
}

export function computeCumulativeValues(
  holdings: StockOptionHolding[],
  adjustedPrices: Record<string, number>,
  stockTaxRate: number,
  now: Date
): CumulativeDataPoint[] {
  const nowYear = now.getFullYear();
  const nowMonth = now.getMonth() + 1;

  // Collect all unique vesting (year, month) date keys
  const vestingDateKeys = new Set<string>();
  for (const h of holdings) {
    for (const t of h.tranches) {
      vestingDateKeys.add(`${t.vesting_year}-${String(t.vesting_month).padStart(2, '0')}`);
    }
  }

  // Always include today so the reference line has an anchor
  const todayKey = `${nowYear}-${String(nowMonth).padStart(2, '0')}`;
  vestingDateKeys.add(todayKey);

  const sorted = Array.from(vestingDateKeys).sort();

  return sorted.map((dateKey) => {
    const [yearStr, monthStr] = dateKey.split('-');
    const year = parseInt(yearStr, 10);
    const month = parseInt(monthStr, 10);

    // Tranches vesting exactly on this date
    const tranchesAtDate: { symbol: string; num_shares: number }[] = [];
    for (const h of holdings) {
      for (const t of h.tranches) {
        if (t.vesting_year === year && t.vesting_month === month) {
          tranchesAtDate.push({ symbol: h.symbol, num_shares: t.num_shares });
        }
      }
    }

    // Cumulative: all tranches vesting up to and including this date
    let cumulativeGross = 0;
    for (const h of holdings) {
      const price = adjustedPrices[h.symbol] ?? h.currentPriceGbp;
      for (const t of h.tranches) {
        const isBeforeOrAt =
          t.vesting_year < year || (t.vesting_year === year && t.vesting_month <= month);
        if (isBeforeOrAt) {
          cumulativeGross += t.num_shares * price;
        }
      }
    }

    return {
      label: `${MONTHS[month - 1]} ${year}`,
      month,
      year,
      cumulativeGross: isFinite(cumulativeGross) ? cumulativeGross : 0,
      cumulativeAfterTax: applyTax(isFinite(cumulativeGross) ? cumulativeGross : 0, stockTaxRate),
      tranches: tranchesAtDate,
    };
  });
}

export function computeAnnualSummary(
  holdings: StockOptionHolding[],
  adjustedPrices: Record<string, number>,
  stockTaxRate: number
): AnnualSummaryRow[] {
  const byYear = new Map<number, { totalShares: number; grossValue: number }>();

  for (const h of holdings) {
    const price = adjustedPrices[h.symbol] ?? h.currentPriceGbp;
    for (const t of h.tranches) {
      const existing = byYear.get(t.vesting_year) ?? { totalShares: 0, grossValue: 0 };
      byYear.set(t.vesting_year, {
        totalShares: existing.totalShares + t.num_shares,
        grossValue: existing.grossValue + t.num_shares * price,
      });
    }
  }

  return Array.from(byYear.entries())
    .sort(([a], [b]) => a - b)
    .map(([year, { totalShares, grossValue }]) => ({
      year,
      totalShares,
      grossValue: isFinite(grossValue) ? grossValue : 0,
      afterTaxValue: applyTax(isFinite(grossValue) ? grossValue : 0, stockTaxRate),
    }));
}

export function computeKPIs(
  holdings: StockOptionHolding[],
  adjustedPrices: Record<string, number>,
  now: Date
): { vestedGross: number; futureGross: number } {
  const nowYear = now.getFullYear();
  const nowMonth = now.getMonth() + 1;

  let vestedGross = 0;
  let futureGross = 0;

  for (const h of holdings) {
    const price = adjustedPrices[h.symbol] ?? h.currentPriceGbp;
    for (const t of h.tranches) {
      const isVested =
        t.vesting_year < nowYear ||
        (t.vesting_year === nowYear && t.vesting_month <= nowMonth);
      if (isVested) {
        vestedGross += t.num_shares * price;
      } else {
        futureGross += t.num_shares * price;
      }
    }
  }

  return {
    vestedGross: isFinite(vestedGross) ? vestedGross : 0,
    futureGross: isFinite(futureGross) ? futureGross : 0,
  };
}
