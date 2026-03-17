import type { InvestmentsResponse } from '../types';

const BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:3001';

export async function fetchInvestments(): Promise<InvestmentsResponse> {
  const res = await fetch(`${BASE}/api/investments`);
  if (!res.ok) throw new Error('Failed to fetch investments');
  return res.json();
}

export async function patchAnnualGrowth(id: string, annualGrowth: number): Promise<void> {
  const res = await fetch(`${BASE}/api/investments/${encodeURIComponent(id)}/annual-growth`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ annualGrowth }),
  });
  if (!res.ok) throw new Error('Failed to update annual growth');
}
