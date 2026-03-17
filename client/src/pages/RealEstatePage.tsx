import { useState, useRef } from 'react';
import { useRealEstate, useUpdateRent } from '../hooks/useRealEstate';
import { formatGBP } from '../lib/format';
import type { RealEstateHolding } from '../types';

function RentCell({ holding }: { holding: RealEstateHolding }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const { mutate: updateRent, isPending } = useUpdateRent();

  function startEdit() {
    setDraft(holding.monthly_rent_income?.toString() ?? '');
    setEditing(true);
    setTimeout(() => inputRef.current?.select(), 0);
  }

  function commit() {
    const value = parseFloat(draft);
    if (!isNaN(value) && value >= 0 && value !== holding.monthly_rent_income) {
      updateRent({ id: holding.id, monthlyRent: value });
    }
    setEditing(false);
  }

  function cancel() {
    setEditing(false);
  }

  if (editing) {
    return (
      <input
        ref={inputRef}
        type="number"
        min="0"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') commit();
          if (e.key === 'Escape') cancel();
        }}
        className="w-28 rounded px-2 py-1 text-sm text-right border outline-none"
        style={{
          background: 'hsl(var(--background))',
          borderColor: 'hsl(var(--accent))',
          color: 'hsl(var(--foreground))',
        }}
        autoFocus
      />
    );
  }

  return (
    <button
      onClick={startEdit}
      disabled={isPending}
      className="text-sm text-center w-full rounded px-2 py-1 hover:opacity-70 transition-opacity disabled:opacity-40 cursor-text"
      style={{ color: holding.monthly_rent_income != null ? 'hsl(var(--foreground))' : 'hsl(var(--muted-foreground))' }}
      title="Click to edit"
    >
      {holding.monthly_rent_income != null
        ? formatGBP(holding.monthly_rent_income)
        : '—'}
    </button>
  );
}

export function RealEstatePage() {
  const { data, isLoading, error } = useRealEstate();

  const annualRentIncome = (data ?? []).reduce(
    (sum, h) => sum + (h.monthly_rent_income ?? 0) * 12,
    0
  );

  return (
    <div className="max-w-7xl mx-auto px-6 py-10 space-y-6">
      <header className="animate-fade-slide">
        <h1 className="text-3xl font-semibold tracking-tight" style={{ color: 'hsl(var(--foreground))' }}>
          Real Estate
        </h1>
        <p className="mt-1 text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>
          Property holdings and rental income
        </p>
      </header>

      {/* KPI */}
      <div className="animate-fade-slide delay-100 rounded-xl border card-shadow p-6 inline-block"
        style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}>
        <p className="text-xs font-medium uppercase tracking-widest mb-2" style={{ color: 'hsl(var(--muted-foreground))' }}>
          Annual Rent Income
        </p>
        <p className="text-5xl font-bold tracking-tight" style={{ color: 'hsl(var(--accent))' }}>
          {formatGBP(annualRentIncome)}
        </p>
        <p className="text-xs mt-3" style={{ color: 'hsl(var(--muted-foreground))' }}>
          Sum of monthly rent × 12 across all properties
        </p>
      </div>

      {/* Table */}
      {isLoading && (
        <div className="text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>Loading…</div>
      )}

      {error && (
        <div className="rounded-xl border p-5 text-sm" style={{ borderColor: 'hsl(var(--destructive))', color: 'hsl(var(--destructive))' }}>
          Failed to load real estate data. Please check your server connection.
        </div>
      )}

      {data && (
        <div className="animate-fade-slide delay-200 rounded-xl border card-shadow overflow-hidden"
          style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b" style={{ borderColor: 'hsl(var(--border))' }}>
                {['Institute', 'Property', 'Local Value', 'GBP Value', 'Monthly Rent', 'Annual Rent'].map((h) => (
                  <th
                    key={h}
                    className={`px-4 py-3 text-xs font-medium uppercase tracking-widest ${h === 'Monthly Rent' ? 'text-center' : 'text-left'}`}
                    style={{ color: 'hsl(var(--muted-foreground))' }}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.map((holding) => (
                <tr
                  key={holding.id}
                  className="border-b last:border-0 hover:opacity-80 transition-opacity"
                  style={{ borderColor: 'hsl(var(--border))' }}
                >
                  <td className="px-4 py-3" style={{ color: 'hsl(var(--muted-foreground))' }}>
                    {holding.institute}
                  </td>
                  <td className="px-4 py-3 font-medium" style={{ color: 'hsl(var(--foreground))' }}>
                    {holding.name}
                  </td>
                  <td className="px-4 py-3" style={{ color: 'hsl(var(--foreground))' }}>
                    {new Intl.NumberFormat('en-GB', { style: 'currency', currency: holding.currency, maximumFractionDigits: 0 }).format(holding.face_value)}
                  </td>
                  <td className="px-4 py-3" style={{ color: 'hsl(var(--foreground))' }}>
                    {formatGBP(holding.gbp_value)}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <RentCell holding={holding} />
                  </td>
                  <td className="px-4 py-3" style={{ color: 'hsl(var(--foreground))' }}>
                    {holding.monthly_rent_income != null
                      ? formatGBP(holding.monthly_rent_income * 12)
                      : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
