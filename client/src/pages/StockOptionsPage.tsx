import { useState, useMemo } from 'react';
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import { useStockOptions } from '../hooks/useStockOptions';
import { formatGBP, formatCompact } from '../lib/format';
import type { StockOptionHolding } from '../types';

// ─── Pure helpers (mirrors server/src/stockOptionsProcessor.ts for client use) ─

const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

function applyTax(gross: number, rate: number) {
  const r = Math.max(0, Math.min(100, rate));
  return gross * (1 - r / 100);
}


function cumulativePoints(
  holdings: StockOptionHolding[],
  prices: Record<string, number>,
  taxRate: number,
  now: Date
) {
  const keys = new Set<string>();
  for (const h of holdings)
    for (const t of h.tranches)
      keys.add(`${t.vesting_year}-${String(t.vesting_month).padStart(2, '0')}`);
  // always include today for the reference line anchor
  keys.add(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`);

  return Array.from(keys)
    .sort()
    .map((key) => {
      const [yr, mo] = key.split('-').map(Number);
      let gross = 0;
      const atDate: { symbol: string; num_shares: number }[] = [];
      for (const h of holdings) {
        const price = prices[h.symbol] ?? h.currentPriceGbp;
        for (const t of h.tranches) {
          if (t.vesting_year < yr || (t.vesting_year === yr && t.vesting_month <= mo))
            gross += t.num_shares * price;
          if (t.vesting_year === yr && t.vesting_month === mo)
            atDate.push({ symbol: h.symbol, num_shares: t.num_shares });
        }
      }
      return {
        label: `${MONTHS[mo - 1]} ${yr}`,
        month: mo,
        year: yr,
        gross: isFinite(gross) ? gross : 0,
        afterTax: applyTax(isFinite(gross) ? gross : 0, taxRate),
        atDate,
      };
    });
}


function kpis(holdings: StockOptionHolding[], prices: Record<string, number>, now: Date) {
  const y = now.getFullYear(), m = now.getMonth() + 1;
  let vested = 0, future = 0;
  for (const h of holdings) {
    const price = prices[h.symbol] ?? h.currentPriceGbp;
    for (const t of h.tranches) {
      const v = t.vesting_year < y || (t.vesting_year === y && t.vesting_month <= m);
      if (v) vested += t.num_shares * price;
      else future += t.num_shares * price;
    }
  }
  return { vested: isFinite(vested) ? vested : 0, future: isFinite(future) ? future : 0 };
}

// ─── Sub-components ──────────────────────────────────────────────────────────

function KPICard({ label, value, sub }: { label: string; value: number; sub?: string }) {
  return (
    <div
      className="animate-fade-slide rounded-xl border card-shadow p-6 flex flex-col justify-between"
      style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}
    >
      <p className="text-xs font-medium uppercase tracking-widest mb-2" style={{ color: 'hsl(var(--muted-foreground))' }}>
        {label}
      </p>
      <p className="text-3xl font-bold tracking-tight" style={{ color: 'hsl(var(--accent))' }}>
        {formatGBP(value)}
      </p>
      {sub && <p className="text-xs mt-2" style={{ color: 'hsl(var(--muted-foreground))' }}>{sub}</p>}
    </div>
  );
}

function PriceEditor({
  holdings,
  prices,
  onChange,
  onReset,
}: {
  holdings: StockOptionHolding[];
  prices: Record<string, number>;
  onChange: (symbol: string, value: number) => void;
  onReset: () => void;
}) {
  return (
    <div
      className="animate-fade-slide rounded-xl border card-shadow p-6"
      style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}
    >
      <div className="flex items-center justify-between mb-4">
        <p className="text-sm font-medium" style={{ color: 'hsl(var(--foreground))' }}>
          Price Adjustment
        </p>
        <button
          onClick={onReset}
          className="text-xs px-3 py-1.5 rounded-lg border transition-opacity hover:opacity-70"
          style={{ borderColor: 'hsl(var(--border))', color: 'hsl(var(--muted-foreground))' }}
        >
          Reset
        </button>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
        {holdings.map((h) => (
          <div key={h.symbol} className="flex flex-col gap-1">
            <label className="text-xs font-medium uppercase tracking-widest" style={{ color: 'hsl(var(--muted-foreground))' }}>
              {h.symbol}
            </label>
            <div className="flex items-center gap-2">
              <span className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
                Current: £{h.currentPriceGbp.toFixed(2)}
              </span>
            </div>
            <input
              type="number"
              min="0"
              step="0.01"
              value={Number(prices[h.symbol] ?? h.currentPriceGbp).toFixed(2)}
              onChange={(e) => {
                const v = parseFloat(e.target.value);
                if (isFinite(v) && v >= 0) onChange(h.symbol, v);
              }}
              className="w-full rounded px-3 py-1.5 text-sm border outline-none"
              style={{
                background: 'hsl(var(--background))',
                borderColor: 'hsl(var(--border))',
                color: 'hsl(var(--foreground))',
              }}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

function CumulativeChart({
  points,
  applyTaxToggle,
  todayLabel,
}: {
  points: ReturnType<typeof cumulativePoints>;
  applyTaxToggle: boolean;
  todayLabel: string;
}) {
  return (
    <div
      className="animate-fade-slide rounded-xl border card-shadow p-6"
      style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}
    >
      <p className="text-sm font-medium mb-4" style={{ color: 'hsl(var(--foreground))' }}>
        Cumulative Vesting Value
      </p>
      <ResponsiveContainer width="100%" height={280}>
        <LineChart data={points} margin={{ top: 4, right: 16, left: 8, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
          <XAxis
            dataKey="label"
            tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }}
            tickLine={false}
            interval="preserveStartEnd"
          />
          <YAxis
            tickFormatter={formatCompact}
            tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip
            formatter={(value: number, name: string) => [formatGBP(value), name]}
            contentStyle={{
              background: 'hsl(var(--card))',
              border: '1px solid hsl(var(--border))',
              borderRadius: 8,
              fontSize: 12,
            }}
          />
          {applyTaxToggle && <Legend wrapperStyle={{ fontSize: 12 }} />}
          <ReferenceLine
            x={todayLabel}
            stroke="hsl(var(--muted-foreground))"
            strokeDasharray="4 4"
            label={{ value: 'Today', fill: 'hsl(var(--muted-foreground))', fontSize: 10 }}
          />
          <Line
            type="stepAfter"
            dataKey="gross"
            name="Gross"
            stroke="hsl(var(--accent))"
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 4 }}
          />
          {applyTaxToggle && (
            <Line
              type="stepAfter"
              dataKey="afterTax"
              name="After Tax"
              stroke="hsl(var(--muted-foreground))"
              strokeWidth={2}
              strokeDasharray="5 3"
              dot={false}
              activeDot={{ r: 4 }}
            />
          )}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

const CHART_COLORS = ['hsl(var(--accent))', '#818cf8', '#fb923c', '#34d399'];

function VestingChart({
  holdings,
  prices,
  applyTaxToggle,
  taxRate,
  now,
}: {
  holdings: StockOptionHolding[];
  prices: Record<string, number>;
  applyTaxToggle: boolean;
  taxRate: number;
  now: Date;
}) {
  const todayLabel = `${MONTHS[now.getMonth()]} ${now.getFullYear()}`;

  const nowKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  const keySet = new Set<string>();
  for (const h of holdings)
    for (const t of h.tranches)
      keySet.add(`${t.vesting_year}-${String(t.vesting_month).padStart(2, '0')}`);

  const sortedKeys = Array.from(keySet).sort();

  const data = sortedKeys.map((key) => {
    const [yr, mo] = key.split('-').map(Number);
    const point: Record<string, unknown> = {
      label: `${MONTHS[mo - 1]} ${yr}`,
      isPast: key < nowKey,
    };
    for (const h of holdings) {
      const price = prices[h.symbol] ?? h.currentPriceGbp;
      const tranche = h.tranches.find((t) => t.vesting_year === yr && t.vesting_month === mo);
      if (tranche) {
        const gross = tranche.num_shares * price;
        point[h.symbol] = isFinite(gross) ? (applyTaxToggle ? applyTax(gross, taxRate) : gross) : 0;
      }
    }
    return point;
  });

  const symbols = holdings.map((h) => h.symbol);

  return (
    <div
      className="animate-fade-slide rounded-xl border card-shadow p-6"
      style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}
    >
      <p className="text-sm font-medium mb-4" style={{ color: 'hsl(var(--foreground))' }}>
        Vesting Schedule
      </p>
      <ResponsiveContainer width="100%" height={300}>
        <BarChart data={data} margin={{ top: 4, right: 16, left: 8, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
          <XAxis
            dataKey="label"
            tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }}
            tickLine={false}
            interval="preserveStartEnd"
          />
          <YAxis
            tickFormatter={formatCompact}
            tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip
            cursor={false}
            formatter={(value: number, name: string) => [formatGBP(value), name]}
            contentStyle={{
              background: 'hsl(var(--card))',
              border: '1px solid hsl(var(--border))',
              borderRadius: 8,
              fontSize: 12,
            }}
          />
          {symbols.length > 1 && <Legend wrapperStyle={{ fontSize: 12 }} />}
          <ReferenceLine
            x={todayLabel}
            stroke="hsl(var(--muted-foreground))"
            strokeDasharray="4 4"
            label={{ value: 'Today', fill: 'hsl(var(--muted-foreground))', fontSize: 10 }}
          />
          {symbols.map((symbol, i) => (
            <Bar key={symbol} dataKey={symbol} stackId="vesting" fill={CHART_COLORS[i % CHART_COLORS.length]} activeBar={false}>
              {data.map((entry, idx) => (
                <Cell
                  key={`cell-${idx}`}
                  fill={CHART_COLORS[i % CHART_COLORS.length]}
                  fillOpacity={(entry as { isPast?: boolean }).isPast ? 0.3 : 1}
                />
              ))}
            </Bar>
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// ─── Main Page ───────────────────────────────────────────────────────────────

export function StockOptionsPage() {
  const { data, isLoading, error } = useStockOptions();
  const [applyTaxToggle, setApplyTaxToggle] = useState(false);
  const [adjustedPrices, setAdjustedPrices] = useState<Record<string, number>>({});

  const now = new Date();
  const todayLabel = `${MONTHS[now.getMonth()]} ${now.getFullYear()}`;

  const effectivePrices = useMemo(() => {
    if (!data) return {};
    const defaults: Record<string, number> = {};
    for (const h of data.holdings) defaults[h.symbol] = h.currentPriceGbp;
    return { ...defaults, ...adjustedPrices };
  }, [data, adjustedPrices]);

  const { vested, future } = useMemo(
    () => (data ? kpis(data.holdings, effectivePrices, now) : { vested: 0, future: 0 }),
    [data, effectivePrices]
  );

  const chartPoints = useMemo(
    () => (data ? cumulativePoints(data.holdings, effectivePrices, data.stockTaxRate, now) : []),
    [data, effectivePrices]
  );

  function handlePriceChange(symbol: string, value: number) {
    setAdjustedPrices((prev) => ({ ...prev, [symbol]: value }));
  }

  function handleReset() {
    setAdjustedPrices({});
  }

  const taxRate = data?.stockTaxRate ?? 0;

  return (
    <div className="max-w-7xl mx-auto px-6 py-10 space-y-6">
      <header className="animate-fade-slide flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight" style={{ color: 'hsl(var(--foreground))' }}>
            Stock Options
          </h1>
          <p className="mt-1 text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>
            Vesting schedule and cumulative value
          </p>
        </div>
      </header>

      {isLoading && (
        <div className="text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>Loading…</div>
      )}

      {error && (
        <div className="rounded-xl border p-5 text-sm" style={{ borderColor: 'hsl(var(--destructive))', color: 'hsl(var(--destructive))' }}>
          Failed to load stock options data. Please check your server connection.
        </div>
      )}

      {data && (
        <>
          {/* KPI row */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <KPICard
              label="Total Vested"
              value={applyTaxToggle ? applyTax(vested, taxRate) : vested}
              sub={applyTaxToggle ? `After ${taxRate}% tax` : 'Gross market value'}
            />
            <KPICard
              label="Total Future"
              value={applyTaxToggle ? applyTax(future, taxRate) : future}
              sub={applyTaxToggle ? `After ${taxRate}% tax` : 'Gross market value'}
            />
            {/* Tax toggle card */}
            <div
              className="animate-fade-slide rounded-xl border card-shadow p-6 flex flex-col justify-center"
              style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}
            >
              <p className="text-xs font-medium uppercase tracking-widest mb-3" style={{ color: 'hsl(var(--muted-foreground))' }}>
                Display Options
              </p>
              <label className="flex items-center gap-3 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={applyTaxToggle}
                  onChange={(e) => setApplyTaxToggle(e.target.checked)}
                  className="w-4 h-4 rounded cursor-pointer"
                  style={{ accentColor: 'hsl(var(--accent))' }}
                />
                <span className="text-sm" style={{ color: 'hsl(var(--foreground))' }}>
                  Show after-tax values ({taxRate}%)
                </span>
              </label>
            </div>
          </div>

          {/* Price editor */}
          <PriceEditor
            holdings={data.holdings}
            prices={effectivePrices}
            onChange={handlePriceChange}
            onReset={handleReset}
          />

          {/* Cumulative chart */}
          <CumulativeChart
            points={chartPoints}
            applyTaxToggle={applyTaxToggle}
            todayLabel={todayLabel}
          />

          {/* Vesting schedule */}
          <VestingChart
            holdings={data.holdings}
            prices={effectivePrices}
            applyTaxToggle={applyTaxToggle}
            taxRate={taxRate}
            now={now}
          />
        </>
      )}
    </div>
  );
}
