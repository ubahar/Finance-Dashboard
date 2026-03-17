import type { StockOptionsResponse } from '../types';

const BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:3001';

export async function fetchStockOptions(): Promise<StockOptionsResponse> {
  const res = await fetch(`${BASE}/api/stock-options`);
  if (!res.ok) throw new Error('Failed to fetch stock options');
  return res.json();
}
