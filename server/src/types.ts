export interface RawRow {
  institute: string;
  name: string;
  category: string;
  type: string;
  liquidity: string;
  amount: number;
  currency: string;
  annualGrowth: number | null;
}

export interface Holding {
  institute: string;
  name: string;
  category: string;
  type: string;
  liquidity: string;
  amount: number;
  currency: string;
  annualGrowth: number | null;
  gbpValue: number;
  isStockOption: boolean;
}

export interface PortfolioResponse {
  holdings: Holding[];
  totalGbp: number;
  stockTaxRate: number;
  lastFetched: string;
}

export interface RealEstateHolding {
  id: string;
  institute: string;
  name: string;
  face_value: number;
  currency: string;
  gbp_value: number;
  monthly_rent_income: number | null;
}

export interface StockOptionTranche {
  id: string;
  num_shares: number;
  vesting_month: number; // 1–12
  vesting_year: number;
}

export interface StockOptionHolding {
  id: string;
  institute: string;
  name: string;
  symbol: string;      // holdings.type = stock ticker
  currency: string;
  currentPriceGbp: number;
  totalShares: number;
  totalValueGbp: number;
  tranches: StockOptionTranche[];
}

export interface StockOptionsResponse {
  holdings: StockOptionHolding[];
  stockTaxRate: number;
  lastFetched: string;
}

export interface InvestmentBreakdown {
  asset_type: 'stocks' | 'bonds';
  allocation_pct: number;
}

export interface InvestmentHolding {
  id: string;
  institute: string;
  name: string;
  face_value: number;
  currency: string;
  gbp_value: number;
  annual_growth: number | null;
  breakdown: InvestmentBreakdown[];
}

export interface InvestmentsResponse {
  holdings: InvestmentHolding[];
  lastFetched: string;
}
