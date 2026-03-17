import { useState } from 'react';
import type { Holding } from '../types';
import { formatGBP, formatPercent } from '../lib/format';

type SortKey = keyof Pick<Holding, 'institute' | 'name' | 'type' | 'category' | 'liquidity' | 'amount' | 'currency' | 'gbpValue' | 'annualGrowth'>;
type SortDir = 'asc' | 'desc';

interface Props {
  holdings: Holding[];
}

const COLUMNS: { key: SortKey; label: string }[] = [
  { key: 'institute', label: 'Institute' },
  { key: 'name', label: 'Name' },
  { key: 'type', label: 'Type' },
  { key: 'category', label: 'Category' },
  { key: 'liquidity', label: 'Liquidity' },
  { key: 'amount', label: 'Amount' },
  { key: 'currency', label: 'Currency' },
  { key: 'gbpValue', label: 'GBP Value' },
  { key: 'annualGrowth', label: 'Annual Growth' },
];

export function PortfolioTable({ holdings }: Props) {
  const [sortKey, setSortKey] = useState<SortKey>('gbpValue');
  const [sortDir, setSortDir] = useState<SortDir>('desc');

  const visible = holdings.filter((h) => !h.isStockOption);

  const sorted = [...visible].sort((a, b) => {
    const av = a[sortKey] ?? -Infinity;
    const bv = b[sortKey] ?? -Infinity;
    const cmp = av < bv ? -1 : av > bv ? 1 : 0;
    return sortDir === 'asc' ? cmp : -cmp;
  });

  function handleSort(key: SortKey) {
    if (key === sortKey) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('desc');
    }
  }

  const arrow = (key: SortKey) => {
    if (key !== sortKey) return <span className="opacity-20 ml-1">↕</span>;
    return <span className="ml-1" style={{ color: 'hsl(var(--accent))' }}>{sortDir === 'asc' ? '↑' : '↓'}</span>;
  };

  return (
    <div className="animate-fade-slide delay-200 overflow-x-auto rounded-xl border card-shadow"
      style={{ borderColor: 'hsl(var(--border))' }}>
      <table className="w-full text-sm border-collapse">
        <thead>
          <tr style={{ background: 'hsl(var(--muted))' }}>
            {COLUMNS.map((col) => (
              <th
                key={col.key}
                className="px-4 py-3 text-left font-medium cursor-pointer select-none whitespace-nowrap hover:opacity-80 transition-opacity"
                style={{ color: 'hsl(var(--muted-foreground))' }}
                onClick={() => handleSort(col.key)}
              >
                {col.label}{arrow(col.key)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sorted.map((h, i) => (
            <tr
              key={`${h.institute}-${h.name}-${i}`}
              className="border-t transition-colors hover:opacity-90"
              style={{
                borderColor: 'hsl(var(--border))',
                background: i % 2 === 0 ? 'hsl(var(--card))' : 'hsl(var(--background))',
              }}
            >
              <td className="px-4 py-3 font-medium">{h.institute}</td>
              <td className="px-4 py-3" style={{ color: 'hsl(var(--muted-foreground))' }}>{h.name}</td>
              <td className="px-4 py-3" style={{ color: 'hsl(var(--muted-foreground))' }}>{h.type}</td>
              <td className="px-4 py-3">
                <span className="px-2 py-0.5 rounded-full text-xs border" style={{ borderColor: 'hsl(var(--border))' }}>
                  {h.category}
                </span>
              </td>
              <td className="px-4 py-3" style={{ color: 'hsl(var(--muted-foreground))' }}>{h.liquidity}</td>
              <td className="px-4 py-3 text-right">{h.amount.toLocaleString('en-GB')}</td>
              <td className="px-4 py-3">{h.currency}</td>
              <td className="px-4 py-3 text-right font-semibold" style={{ color: 'hsl(var(--accent))' }}>
                {formatGBP(h.gbpValue)}
              </td>
              <td className="px-4 py-3 text-right" style={{ color: 'hsl(var(--muted-foreground))' }}>
                {formatPercent(h.annualGrowth)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
