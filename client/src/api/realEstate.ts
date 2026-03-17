import type { RealEstateHolding } from '../types';

const BASE = 'http://localhost:3001';

export async function fetchRealEstateHoldings(): Promise<RealEstateHolding[]> {
  const res = await fetch(`${BASE}/api/real-estate`);
  if (!res.ok) throw new Error('Failed to fetch real estate holdings');
  return res.json();
}

export async function patchMonthlyRent(id: string, monthlyRent: number): Promise<void> {
  const res = await fetch(`${BASE}/api/real-estate/${id}/rent`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ monthlyRent }),
  });
  if (!res.ok) throw new Error('Failed to update monthly rent');
}
