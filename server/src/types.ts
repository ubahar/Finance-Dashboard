export interface RawRow {
  institute: string;
  type: string;
  category: string;
  liquidity: string;
  amount: number;
  currency: string;
  annualGrowth: number | null;
}

export interface Holding {
  institute: string;
  type: string;
  category: string;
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
