import { useState, useEffect, useRef } from 'react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import { useInvestments } from '../hooks/useInvestments';
import { patchAnnualGrowth } from '../api/investments';
import { formatGBP, formatCompact } from '../lib/format';
import type { InvestmentHolding, InvestmentBreakdown } from '../types';

// ─── Constants ────────────────────────────────────────────────────────────────

const PROJECTION_YEARS = [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20];
const CHART_COLORS = ['hsl(var(--accent))', '#818cf8', '#fb923c', '#34d399', '#f43f5e', '#06b6d4'];

// ─── Pure helpers ─────────────────────────────────────────────────────────────

function weightedAverageReturn(holdings: InvestmentHolding[]): number | null {
  let sumWeighted = 0, sumValue = 0;
  for (const h of holdings) {
    if (h.annual_growth == null) continue;
    sumWeighted += h.gbp_value * h.annual_growth;
    sumValue += h.gbp_value;
  }
  return sumValue > 0 ? sumWeighted / sumValue : null;
}

function computeProjection(holdings: InvestmentHolding[]) {
  return PROJECTION_YEARS.map((year) => {
    const point: Record<string, unknown> = { year };
    for (const h of holdings) {
      const rate = (h.annual_growth ?? 0) / 100;
      const value = h.gbp_value * Math.pow(1 + rate, year);
      point[h.name] = isFinite(value) ? value : h.gbp_value;
    }
    return point;
  });
}


// ─── Sub-components ───────────────────────────────────────────────────────────

function KPICard({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div
      className="animate-fade-slide rounded-xl border card-shadow p-6 flex flex-col justify-between"
      style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}
    >
      <p className="text-xs font-medium uppercase tracking-widest mb-2" style={{ color: 'hsl(var(--muted-foreground))' }}>
        {label}
      </p>
      <p className="text-3xl font-bold tracking-tight" style={{ color: 'hsl(var(--accent))' }}>
        {value}
      </p>
      {sub && <p className="text-xs mt-2" style={{ color: 'hsl(var(--muted-foreground))' }}>{sub}</p>}
    </div>
  );
}

function AllocationBar({ breakdown }: { breakdown: InvestmentBreakdown[] }) {
  if (!breakdown.length) {
    return (
      <div className="w-24 h-2 rounded-full" style={{ background: 'hsl(var(--muted))' }} title="Unallocated" />
    );
  }
  const stocks = breakdown.find((b) => b.asset_type === 'stocks')?.allocation_pct ?? 0;
  const bonds = breakdown.find((b) => b.asset_type === 'bonds')?.allocation_pct ?? 0;
  return (
    <div className="w-24 h-2 rounded-full overflow-hidden flex" title={`Stocks ${stocks}% / Bonds ${bonds}%`}>
      {stocks > 0 && <div style={{ width: `${stocks}%`, background: 'hsl(var(--accent))' }} />}
      {bonds > 0 && <div style={{ width: `${bonds}%`, background: '#818cf8' }} />}
    </div>
  );
}

type RowStatus = 'idle' | 'saving' | 'saved' | 'error';

function StatusCell({ status }: { status: RowStatus }) {
  if (status === 'idle') return null;
  if (status === 'saving') {
    return (
      <span className="text-xs animate-spin inline-block" style={{ color: 'hsl(var(--muted-foreground))' }}>
        ↻
      </span>
    );
  }
  if (status === 'saved') {
    return <span className="text-xs font-medium" style={{ color: 'hsl(var(--accent))' }}>✓ Saved</span>;
  }
  return <span className="text-xs font-medium" style={{ color: 'hsl(var(--destructive))' }}>✗ Failed</span>;
}

function HoldingRow({
  holding,
  expanded,
  onToggle,
  onGrowthChange,
  status,
}: {
  holding: InvestmentHolding;
  expanded: boolean;
  onToggle: () => void;
  onGrowthChange: (pct: number) => void;
  status: RowStatus;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const displayPct = holding.annual_growth != null ? +holding.annual_growth.toFixed(2) : '';

  return (
    <>
      <tr
        className="border-b transition-colors"
        style={{ borderColor: 'hsl(var(--border))' }}
      >
        {/* Chevron */}
        <td className="px-3 py-3 w-8">
          <button
            onClick={onToggle}
            className="text-xs transition-transform"
            style={{
              color: 'hsl(var(--muted-foreground))',
              display: 'inline-block',
              transform: expanded ? 'rotate(90deg)' : 'rotate(0deg)',
            }}
            aria-label={expanded ? 'Collapse' : 'Expand'}
          >
            ›
          </button>
        </td>
        {/* Name + institute */}
        <td className="px-4 py-3">
          <p className="text-sm font-medium" style={{ color: 'hsl(var(--foreground))' }}>{holding.name}</p>
          <p className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>{holding.institute}</p>
        </td>
        {/* Allocation bar */}
        <td className="px-4 py-3">
          <AllocationBar breakdown={holding.breakdown} />
        </td>
        {/* GBP value */}
        <td className="px-4 py-3 text-sm" style={{ color: 'hsl(var(--foreground))' }}>
          {formatGBP(holding.gbp_value)}
        </td>
        {/* Annual growth input */}
        <td className="px-4 py-3">
          <div className="flex items-center gap-1">
            <input
              ref={inputRef}
              type="number"
              step="0.1"
              min="-100"
              max="100"
              defaultValue={displayPct}
              key={displayPct} // re-mount if reverted
              onBlur={(e) => {
                const v = parseFloat(e.target.value);
                if (isFinite(v)) onGrowthChange(v);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') inputRef.current?.blur();
              }}
              className="w-20 rounded px-2 py-1 text-sm border outline-none text-right"
              style={{
                background: 'hsl(var(--background))',
                borderColor: 'hsl(var(--border))',
                color: 'hsl(var(--foreground))',
              }}
            />
            <span className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>%</span>
          </div>
        </td>
        {/* Status */}
        <td className="px-4 py-3 w-20">
          <StatusCell status={status} />
        </td>
      </tr>

      {/* Expanded breakdown sub-rows */}
      {expanded && holding.breakdown.map((b) => (
        <tr
          key={b.asset_type}
          className="border-b"
          style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--muted))' }}
        >
          <td />
          <td className="px-4 py-2 pl-8">
            <span className="text-xs font-medium capitalize" style={{ color: 'hsl(var(--muted-foreground))' }}>
              {b.asset_type}
            </span>
          </td>
          <td className="px-4 py-2">
            <div className="flex items-center gap-2">
              <div
                className="w-2 h-2 rounded-full"
                style={{ background: b.asset_type === 'stocks' ? 'hsl(var(--accent))' : '#818cf8' }}
              />
              <span className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
                {b.allocation_pct}%
              </span>
            </div>
          </td>
          <td className="px-4 py-2 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
            {formatGBP(holding.gbp_value * (b.allocation_pct / 100))}
          </td>
          <td colSpan={2} />
        </tr>
      ))}

      {expanded && !holding.breakdown.length && (
        <tr
          className="border-b"
          style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--muted))' }}
        >
          <td />
          <td className="px-4 py-2 pl-8 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }} colSpan={5}>
            No breakdown data
          </td>
        </tr>
      )}
    </>
  );
}


function ProjectionChart({ holdings }: { holdings: InvestmentHolding[] }) {
  const data = computeProjection(holdings);

  return (
    <div
      className="animate-fade-slide rounded-xl border card-shadow p-6"
      style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}
    >
      <p className="text-sm font-medium mb-4" style={{ color: 'hsl(var(--foreground))' }}>
        20-Year Projection
      </p>
      <ResponsiveContainer width="100%" height={360}>
        <AreaChart data={data} margin={{ top: 4, right: 16, left: 8, bottom: 4 }}>
          <defs>
            {holdings.map((h, i) => (
              <linearGradient key={h.id} id={`grad-${i}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={CHART_COLORS[i % CHART_COLORS.length]} stopOpacity={0.6} />
                <stop offset="95%" stopColor={CHART_COLORS[i % CHART_COLORS.length]} stopOpacity={0.1} />
              </linearGradient>
            ))}
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
          <XAxis
            dataKey="year"
            tickFormatter={(y) => `Yr ${y}`}
            tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }}
            tickLine={false}
          />
          <YAxis
            tickFormatter={formatCompact}
            tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip
            content={({ active, payload, label }) => {
              if (!active || !payload?.length) return null;
              const total = payload.reduce((sum, p) => sum + ((p.value as number) ?? 0), 0);
              return (
                <div style={{
                  background: 'hsl(var(--card))',
                  border: '1px solid hsl(var(--border))',
                  borderRadius: 8,
                  fontSize: 12,
                  padding: '8px 12px',
                }}>
                  <p style={{ color: 'hsl(var(--muted-foreground))', marginBottom: 4 }}>Year {label}</p>
                  <p style={{ color: 'hsl(var(--foreground))', fontWeight: 600 }}>{formatGBP(total)}</p>
                </div>
              );
            }}
          />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          {holdings.map((h, i) => (
            <Area
              key={h.id}
              type="monotone"
              dataKey={h.name}
              stackId="projection"
              stroke={CHART_COLORS[i % CHART_COLORS.length]}
              strokeWidth={2}
              fill={`url(#grad-${i})`}
              dot={false}
              activeDot={{ r: 4 }}
            />
          ))}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export function InvestmentsPage() {
  const { data, isLoading, error } = useInvestments();
  const [localHoldings, setLocalHoldings] = useState<InvestmentHolding[]>([]);
  const [statuses, setStatuses] = useState<Record<string, RowStatus>>({});
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (data) setLocalHoldings(data.holdings);
  }, [data]);

  const totalValue = localHoldings.reduce((sum, h) => sum + h.gbp_value, 0);
  const wtdReturn = weightedAverageReturn(localHoldings);

  function toggleExpand(id: string) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function handleGrowthChange(id: string, pct: number) {
    const prevGrowth = localHoldings.find((h) => h.id === id)?.annual_growth ?? null;

    setLocalHoldings((hs) => hs.map((h) => h.id === id ? { ...h, annual_growth: pct } : h));
    setStatuses((s) => ({ ...s, [id]: 'saving' }));

    try {
      await patchAnnualGrowth(id, pct);
      setStatuses((s) => ({ ...s, [id]: 'saved' }));
      setTimeout(() => setStatuses((s) => ({ ...s, [id]: 'idle' })), 2000);
    } catch {
      setLocalHoldings((hs) => hs.map((h) => h.id === id ? { ...h, annual_growth: prevGrowth } : h));
      setStatuses((s) => ({ ...s, [id]: 'error' }));
    }
  }

  return (
    <div className="max-w-7xl mx-auto px-6 py-10 space-y-6">
      <header className="animate-fade-slide">
        <h1 className="text-3xl font-semibold tracking-tight" style={{ color: 'hsl(var(--foreground))' }}>
          Investments
        </h1>
        <p className="mt-1 text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>
          Portfolio breakdown, growth rates, and projections
        </p>
      </header>

      {isLoading && (
        <div className="text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>Loading…</div>
      )}

      {error && (
        <div className="rounded-xl border p-5 text-sm" style={{ borderColor: 'hsl(var(--destructive))', color: 'hsl(var(--destructive))' }}>
          Failed to load investments data. Please check your server connection.
        </div>
      )}

      {localHoldings.length > 0 && (
        <>
          {/* KPIs */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <KPICard
              label="Total Investment Value"
              value={formatGBP(totalValue)}
              sub="Sum of all holdings in GBP"
            />
            <KPICard
              label="Weighted Avg. Return"
              value={wtdReturn != null ? `${wtdReturn.toFixed(2)}%` : '—'}
              sub={wtdReturn != null ? 'Weighted by holding value' : 'No growth rates set'}
            />
          </div>

          {/* Charts */}
          <ProjectionChart holdings={localHoldings} />

          {/* Holdings table */}
          <div
            className="animate-fade-slide rounded-xl border card-shadow overflow-hidden"
            style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}
          >
            <div className="px-5 py-4 border-b" style={{ borderColor: 'hsl(var(--border))' }}>
              <p className="text-sm font-medium" style={{ color: 'hsl(var(--foreground))' }}>Holdings</p>
            </div>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b" style={{ borderColor: 'hsl(var(--border))' }}>
                  {['', 'Name', 'Allocation', 'Value (GBP)', 'Annual Growth', 'Status'].map((h) => (
                    <th
                      key={h}
                      className="px-4 py-3 text-left text-xs font-medium uppercase tracking-widest"
                      style={{ color: 'hsl(var(--muted-foreground))' }}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {localHoldings.map((h) => (
                  <HoldingRow
                    key={h.id}
                    holding={h}
                    expanded={expanded.has(h.id)}
                    onToggle={() => toggleExpand(h.id)}
                    onGrowthChange={(pct) => handleGrowthChange(h.id, pct)}
                    status={statuses[h.id] ?? 'idle'}
                  />
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
