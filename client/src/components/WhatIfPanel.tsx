import { useState, useMemo } from 'react';
import type { Holding } from '../types';
import { formatGBP } from '../lib/format';

interface Props {
  holdings: Holding[];
}

interface SymbolRow {
  symbol: string;
  amount: number;
  currentPrice: number;
  currentValue: number;
}

export function WhatIfPanel({ holdings }: Props) {
  const [open, setOpen] = useState(false);

  const symbolRows = useMemo<SymbolRow[]>(() => {
    const map = new Map<string, SymbolRow>();
    for (const h of holdings) {
      if (!h.isStockOption) continue;
      if (!map.has(h.name)) {
        const currentPrice = h.amount > 0 ? h.gbpValue / h.amount : 0;
        map.set(h.name, {
          symbol: h.name,
          amount: h.amount,
          currentPrice,
          currentValue: h.gbpValue,
        });
      } else {
        const existing = map.get(h.name)!;
        existing.amount += h.amount;
        existing.currentValue += h.gbpValue;
      }
    }
    return Array.from(map.values());
  }, [holdings]);

  const [adjustedPrices, setAdjustedPrices] = useState<Record<string, number>>(
    () => Object.fromEntries(symbolRows.map((r) => [r.symbol, r.currentPrice]))
  );

  if (symbolRows.length === 0) return null;

  const currentTotal = symbolRows.reduce((s, r) => s + r.currentValue, 0);
  const adjustedTotal = symbolRows.reduce(
    (s, r) => s + r.amount * (adjustedPrices[r.symbol] ?? r.currentPrice),
    0
  );
  const totalDelta = adjustedTotal - currentTotal;
  const totalDeltaPct = currentTotal > 0 ? (totalDelta / currentTotal) * 100 : 0;

  function handleReset() {
    setAdjustedPrices(Object.fromEntries(symbolRows.map((r) => [r.symbol, r.currentPrice])));
  }

  return (
    <div className="animate-fade-slide delay-100 rounded-xl border card-shadow overflow-hidden"
      style={{ borderColor: 'hsl(var(--border))' }}>
      <button
        className="w-full flex items-center justify-between px-6 py-4 text-left transition-colors hover:opacity-80"
        style={{ background: 'hsl(var(--muted))' }}
        onClick={() => setOpen((o) => !o)}
      >
        <span className="text-sm uppercase tracking-widest font-medium" style={{ color: 'hsl(var(--muted-foreground))' }}>
          What-If: Stock Price Scenarios
        </span>
        <span style={{ color: 'hsl(var(--accent))' }}>{open ? '▲' : '▼'}</span>
      </button>

      {open && (
        <div style={{ background: 'hsl(var(--card))' }}>
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr style={{ background: 'hsl(var(--muted))' }}>
                  {['Symbol', 'Shares', 'Current Price', 'Adjusted Price', 'Current Value', 'Adjusted Value', 'Delta'].map((h) => (
                    <th key={h} className="px-4 py-3 text-left font-medium whitespace-nowrap"
                      style={{ color: 'hsl(var(--muted-foreground))' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {symbolRows.map((row) => {
                  const adjPrice = adjustedPrices[row.symbol] ?? row.currentPrice;
                  const adjValue = row.amount * adjPrice;
                  const delta = adjValue - row.currentValue;
                  const deltaPct = row.currentValue > 0 ? (delta / row.currentValue) * 100 : 0;
                  const isPositive = delta >= 0;

                  return (
                    <tr key={row.symbol} className="border-t"
                      style={{ borderColor: 'hsl(var(--border))' }}>
                      <td className="px-4 py-3 font-semibold" style={{ color: 'hsl(var(--accent))' }}>
                        {row.symbol}
                      </td>
                      <td className="px-4 py-3 text-right" style={{ color: 'hsl(var(--muted-foreground))' }}>
                        {row.amount.toLocaleString('en-GB')}
                      </td>
                      <td className="px-4 py-3 text-right" style={{ color: 'hsl(var(--muted-foreground))' }}>
                        {formatGBP(row.currentPrice)}
                      </td>
                      <td className="px-4 py-3">
                        <input
                          type="number"
                          min={0}
                          step={0.01}
                          value={adjPrice}
                          onChange={(e) => setAdjustedPrices((prev) => ({
                            ...prev,
                            [row.symbol]: parseFloat(e.target.value) || 0,
                          }))}
                          className="w-28 rounded-lg border px-3 py-1.5 text-sm text-right outline-none focus:border-[hsl(152,40%,45%)] transition-colors"
                          style={{
                            background: 'hsl(var(--background))',
                            borderColor: 'hsl(var(--border))',
                            color: 'hsl(var(--foreground))',
                          }}
                        />
                      </td>
                      <td className="px-4 py-3 text-right">{formatGBP(row.currentValue)}</td>
                      <td className="px-4 py-3 text-right font-medium">{formatGBP(adjValue)}</td>
                      <td className="px-4 py-3 text-right font-semibold"
                        style={{ color: isPositive ? 'hsl(var(--accent))' : 'hsl(var(--destructive))' }}>
                        {isPositive ? '+' : ''}{formatGBP(delta)}
                        <span className="ml-1 text-xs">({isPositive ? '+' : ''}{deltaPct.toFixed(1)}%)</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t-2" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--muted))' }}>
                  <td className="px-4 py-3 font-semibold" colSpan={4}
                    style={{ color: 'hsl(var(--foreground))' }}>Total</td>
                  <td className="px-4 py-3 text-right font-semibold">{formatGBP(currentTotal)}</td>
                  <td className="px-4 py-3 text-right font-semibold">{formatGBP(adjustedTotal)}</td>
                  <td className="px-4 py-3 text-right font-bold"
                    style={{ color: totalDelta >= 0 ? 'hsl(var(--accent))' : 'hsl(var(--destructive))' }}>
                    {totalDelta >= 0 ? '+' : ''}{formatGBP(totalDelta)}
                    <span className="ml-1 text-xs">({totalDelta >= 0 ? '+' : ''}{totalDeltaPct.toFixed(1)}%)</span>
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
          <div className="px-6 py-4 flex justify-end border-t" style={{ borderColor: 'hsl(var(--border))' }}>
            <button
              onClick={handleReset}
              className="px-4 py-2 rounded-lg text-sm border transition-colors hover:opacity-80"
              style={{ borderColor: 'hsl(var(--border))', color: 'hsl(var(--muted-foreground))' }}
            >
              Reset to current prices
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
