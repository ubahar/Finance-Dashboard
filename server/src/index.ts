import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { getMetadata, getData } from './sheetsService';
import { processPortfolio } from './portfolioProcessor';
import { getRealEstateHoldings, updateMonthlyRent, getStockOptionHoldings, getInvestmentHoldings, updateAnnualGrowth } from './supabaseService';
import { validateAnnualGrowth } from './investmentsProcessor';

dotenv.config();

const app = express();
const PORT = process.env.PORT ?? 3001;

app.use(cors({ origin: 'http://localhost:5173' }));
app.use(express.json());

app.get('/api/portfolio', async (_req, res) => {
  try {
    const [metadata, rawRows] = await Promise.all([getMetadata(), getData()]);
    const stockTaxRate = parseFloat(process.env.STOCK_TAX_RATE ?? '0');
    const portfolio = processPortfolio(rawRows, metadata);
    res.json({ ...portfolio, stockTaxRate: isNaN(stockTaxRate) ? 0 : stockTaxRate });
  } catch (error) {
    console.error('Failed to fetch portfolio:', error);
    res.status(500).json({ error: 'Failed to fetch portfolio data' });
  }
});

app.get('/api/real-estate', async (_req, res) => {
  try {
    const fxRates = await getMetadata();
    const holdings = await getRealEstateHoldings(fxRates);
    res.json(holdings);
  } catch (error) {
    console.error('Failed to fetch real estate holdings:', error);
    res.status(500).json({ error: 'Failed to fetch real estate data' });
  }
});

app.patch('/api/real-estate/:id/rent', async (req, res) => {
  const { id } = req.params;
  const { monthlyRent } = req.body;

  if (typeof monthlyRent !== 'number' || !isFinite(monthlyRent) || monthlyRent < 0) {
    res.status(400).json({ error: 'monthlyRent must be a non-negative number' });
    return;
  }

  try {
    await updateMonthlyRent(id, monthlyRent);
    res.json({ success: true });
  } catch (error) {
    console.error('Failed to update monthly rent:', error);
    res.status(500).json({ error: 'Failed to update monthly rent' });
  }
});

app.get('/api/stock-options', async (_req, res) => {
  try {
    const [metadata, rawHoldings] = await Promise.all([getMetadata(), getStockOptionHoldings()]);
    const stockTaxRate = parseFloat(process.env.STOCK_TAX_RATE ?? '0');

    const holdings = rawHoldings.map(({ holding, tranches }) => {
      const rawPrice = metadata.get(holding.symbol) ?? 0;
      const fxRate = holding.currency === 'GBP' ? 1 : (metadata.get(holding.currency) ?? 0);
      const currentPriceGbp = isFinite(rawPrice * fxRate) ? rawPrice * fxRate : 0;
      const totalShares = tranches.reduce((sum, t) => sum + t.num_shares, 0);
      return {
        ...holding,
        currentPriceGbp,
        totalShares,
        totalValueGbp: totalShares * currentPriceGbp,
        tranches,
      };
    });

    res.json({
      holdings,
      stockTaxRate: isNaN(stockTaxRate) ? 0 : stockTaxRate,
      lastFetched: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Failed to fetch stock options:', error);
    res.status(500).json({ error: 'Failed to fetch stock options data' });
  }
});

app.get('/api/investments', async (_req, res) => {
  try {
    const fxRates = await getMetadata();
    const holdings = await getInvestmentHoldings(fxRates);
    res.json({ holdings, lastFetched: new Date().toISOString() });
  } catch (error) {
    console.error('Failed to fetch investments:', error);
    res.status(500).json({ error: 'Failed to fetch investments data' });
  }
});

app.patch('/api/investments/:id/annual-growth', async (req, res) => {
  const { id } = req.params;
  const { annualGrowth } = req.body;

  if (!validateAnnualGrowth(annualGrowth)) {
    res.status(400).json({ error: 'annualGrowth must be a finite number between -100 and 100' });
    return;
  }

  try {
    await updateAnnualGrowth(id, annualGrowth);
    res.json({ success: true });
  } catch (error) {
    console.error('Failed to update annual growth:', error);
    res.status(500).json({ error: 'Failed to update annual growth' });
  }
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
