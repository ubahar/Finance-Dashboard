import { createClient } from '@supabase/supabase-js';
import { RealEstateHolding, StockOptionHolding, StockOptionTranche, InvestmentHolding, InvestmentBreakdown } from './types';
import { toGbp } from './investmentsProcessor';

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export async function getRealEstateHoldings(fxRates: Map<string, number>): Promise<RealEstateHolding[]> {
  const { data, error } = await supabase
    .from('holdings')
    .select(`
      id,
      institute,
      name,
      face_value,
      currency,
      real_estate_details (
        monthly_rent_income
      )
    `)
    .eq('category', 'Real Estate');

  if (error) throw new Error(error.message);

  return (data ?? []).map((row: any) => {
    const rate = row.currency === 'GBP' ? 1 : (fxRates.get(row.currency) ?? 0);
    const gbp_value = row.face_value * rate;
    return {
      id: row.id,
      institute: row.institute,
      name: row.name,
      face_value: row.face_value,
      currency: row.currency,
      gbp_value: isFinite(gbp_value) ? gbp_value : 0,
      monthly_rent_income: row.real_estate_details?.monthly_rent_income ?? null,
    };
  });
}

export async function getStockOptionHoldings(): Promise<
  { holding: Omit<StockOptionHolding, 'currentPriceGbp' | 'totalShares' | 'totalValueGbp' | 'tranches'>; tranches: StockOptionTranche[] }[]
> {
  const { data: holdingsData, error: holdingsError } = await supabase
    .from('holdings')
    .select('id, institute, name, type, currency')
    .ilike('category', 'stock options');

  if (holdingsError) throw new Error(holdingsError.message);

  const holdings = holdingsData ?? [];

  const results = await Promise.all(
    holdings.map(async (h: any) => {
      const { data: trancheData, error: trancheError } = await supabase
        .from('stock_option_tranches')
        .select('id, num_shares, vesting_month, vesting_year')
        .eq('holding_id', h.id);

      if (trancheError) throw new Error(trancheError.message);

      const tranches: StockOptionTranche[] = (trancheData ?? []).map((t: any) => ({
        id: t.id,
        num_shares: t.num_shares,
        vesting_month: t.vesting_month,
        vesting_year: t.vesting_year,
      }));

      return {
        holding: {
          id: h.id,
          institute: h.institute,
          name: h.name,
          symbol: h.name,
          currency: h.currency ?? 'GBP',
        },
        tranches,
      };
    })
  );
  return results;
}

export async function getInvestmentHoldings(fxRates: Map<string, number>): Promise<InvestmentHolding[]> {
  const { data, error } = await supabase
    .from('holdings')
    .select(`
      id,
      institute,
      name,
      face_value,
      currency,
      annual_growth,
      investment_breakdown (
        asset_type,
        allocation_pct
      )
    `)
    .eq('type', 'Investment');

  if (error) throw new Error(error.message);

  return (data ?? []).map((row: any) => {
    const breakdown: InvestmentBreakdown[] = (row.investment_breakdown ?? []).map((b: any) => ({
      asset_type: b.asset_type as 'stocks' | 'bonds',
      allocation_pct: b.allocation_pct,
    }));
    return {
      id: row.id,
      institute: row.institute,
      name: row.name,
      face_value: row.face_value,
      currency: row.currency,
      gbp_value: toGbp(row.face_value, row.currency, fxRates),
      annual_growth: row.annual_growth ?? null,
      breakdown,
    };
  });
}

export async function updateAnnualGrowth(holdingId: string, annualGrowth: number): Promise<void> {
  const { error } = await supabase
    .from('holdings')
    .update({ annual_growth: annualGrowth })
    .eq('id', holdingId);

  if (error) throw new Error(error.message);
}

export async function updateMonthlyRent(holdingId: string, monthlyRent: number): Promise<void> {
  const { error } = await supabase
    .from('real_estate_details')
    .upsert(
      { holding_id: holdingId, monthly_rent_income: monthlyRent },
      { onConflict: 'holding_id' }
    );

  if (error) throw new Error(error.message);
}
