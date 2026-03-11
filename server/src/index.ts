import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { getMetadata, getData } from './sheetsService';
import { processPortfolio } from './portfolioProcessor';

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

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
