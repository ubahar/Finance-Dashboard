import { RawRow, Holding, PortfolioResponse } from './types';

export function processPortfolio(rows: RawRow[], metadata: Map<string, number>): PortfolioResponse {
  const holdings: Holding[] = rows.map((row): Holding => {
    const isStockOption = row.category.toLowerCase() === 'stock options';
    let gbpValue = 0;

    if (isStockOption) {
      const stockPrice = metadata.get(row.name) ?? 0;
      gbpValue = row.amount * stockPrice;
    } else {
      const rate = row.currency === 'GBP' ? 1 : (metadata.get(row.currency) ?? 0);
      gbpValue = row.amount * rate;
     
    }

    // Security: ensure gbpValue is a valid finite number
    if (!isFinite(gbpValue) || isNaN(gbpValue)) {
      
      gbpValue = 0;
    }

    return {
      institute: row.institute,
      name: row.name,
      category: row.category,
      type: row.type,
      liquidity: row.liquidity,
      amount: row.amount,
      currency: row.currency,
      annualGrowth: row.annualGrowth,
      gbpValue,
      isStockOption,
    };
  });

  const totalGbp = holdings
    .filter((h) => !h.isStockOption)
    .reduce((sum, h) => sum + h.gbpValue, 0);

  return {
    holdings,
    totalGbp,
    stockTaxRate: parseFloat(process.env.STOCK_TAX_RATE ?? '0'),
    lastFetched: new Date().toISOString(),
  };
}
