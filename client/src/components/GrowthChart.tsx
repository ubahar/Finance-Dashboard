import { useState, useMemo } from 'react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from 'recharts';
import type { Holding } from '../types';
import { formatGBP, formatCompact } from '../lib/format';

interface Props {
  holdings: Holding[];
}

const HORIZONS = [5, 10, 15] as const;
type Horizon = typeof HORIZONS[number];

const SCENARIOS = {
  bear: { multiplier: 0.5, color: 'hsl(0, 55%, 55%)',   label: 'Bear (×0.5)' },
  base: { multiplier: 1.0, color: 'hsl(152, 40%, 45%)', label: 'Base'        },
  bull: { multiplier: 1.5, color: 'hsl(210, 60%, 55%)', label: 'Bull (×1.5)' },
} as const;
type Scenario = keyof typeof SCENARIOS;

interface DataPoint {
  year: number;
  bear: number;
  base: number;
  bull: number;
}

interface TooltipEntry {
  dataKey: Scenario;
  value: number;
  color: string;
}

function CustomTooltip({ active, payload, label }: { active?: boolean; payload?: TooltipEntry[]; label?: number }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border px-4 py-3 text-sm shadow-lg space-y-1"
      style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}>
      <p className="font-medium mb-2" style={{ color: 'hsl(var(--muted-foreground))' }}>Year {label}</p>
      {payload.map((entry) => (
        <p key={entry.dataKey} className="font-semibold" style={{ color: entry.color }}>
          {SCENARIOS[entry.dataKey].label}: {formatGBP(entry.value)}
        </p>
      ))}
    </div>
  );
}

export function GrowthChart({ holdings }: Props) {
  const [horizon, setHorizon] = useState<Horizon>(10);
  const [panelOpen, setPanelOpen] = useState(false);

  const eligible = useMemo(
    () => holdings.filter((h) => !h.isStockOption && h.category !== 'Real Estate'),
    [holdings]
  );

  const [adjustedGrowth, setAdjustedGrowth] = useState<Record<string, number>>(() =>
    Object.fromEntries(eligible.map((h) => [`${h.institute}||${h.name}`, h.annualGrowth ?? 0]))
  );

  const isAdjusted = useMemo(
    () => eligible.some((h) => {
      const key = `${h.institute}||${h.name}`;
      return adjustedGrowth[key] !== (h.annualGrowth ?? 0);
    }),
    [eligible, adjustedGrowth]
  );

  const chartData = useMemo<DataPoint[]>(() => {
    return Array.from({ length: horizon }, (_, i) => {
      const year = i + 1;
      const compute = (multiplier: number) =>
        eligible.reduce((sum, h) => {
          const key = `${h.institute}||${h.name}`;
          const base = adjustedGrowth[key] ?? (h.annualGrowth ?? 0);
          const growth = base * multiplier;
          return sum + h.gbpValue * Math.pow(1 + growth / 100, year);
        }, 0);

      return {
        year,
        bear: compute(SCENARIOS.bear.multiplier),
        base: compute(SCENARIOS.base.multiplier),
        bull: compute(SCENARIOS.bull.multiplier),
      };
    });
  }, [eligible, adjustedGrowth, horizon]);

  function handleReset() {
    setAdjustedGrowth(
      Object.fromEntries(eligible.map((h) => [`${h.institute}||${h.name}`, h.annualGrowth ?? 0]))
    );
  }

  return (
    <div className="animate-fade-slide delay-200 rounded-xl border card-shadow"
      style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}>

      {/* Header */}
      <div className="flex items-center justify-between px-6 pt-6 pb-4">
        <p className="text-sm uppercase tracking-widest" style={{ color: 'hsl(var(--muted-foreground))' }}>
          Portfolio Growth Projection
        </p>
        <div className="flex gap-1">
          {HORIZONS.map((h) => (
            <button
              key={h}
              onClick={() => setHorizon(h)}
              className="px-3 py-1 rounded-lg text-xs font-medium transition-colors"
              style={{
                background: horizon === h ? 'hsl(var(--accent))' : 'hsl(var(--muted))',
                color: horizon === h ? 'hsl(var(--accent-foreground))' : 'hsl(var(--muted-foreground))',
              }}
            >
              {h}Y
            </button>
          ))}
        </div>
      </div>

      {/* Chart */}
      <div className="px-6 pb-4">
        <ResponsiveContainer width="100%" height={320}>
          <LineChart data={chartData} margin={{ top: 4, right: 16, bottom: 0, left: 16 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
            <XAxis
              dataKey="year"
              tickLine={false}
              axisLine={false}
              tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }}
              tickFormatter={(v) => `Yr ${v}`}
            />
            <YAxis
              tickLine={false}
              axisLine={false}
              tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }}
              tickFormatter={formatCompact}
              width={72}
            />
            <Tooltip content={<CustomTooltip />} />
            <Legend
              formatter={(value) => (
                <span style={{ color: 'hsl(var(--foreground))', fontSize: '0.8rem' }}>
                  {SCENARIOS[value as Scenario]?.label ?? value}
                </span>
              )}
            />
            <Line type="monotone" dataKey="bear" stroke={SCENARIOS.bear.color}
              strokeWidth={1.5} strokeDasharray="4 4" dot={false}
              activeDot={{ r: 4, fill: SCENARIOS.bear.color, strokeWidth: 0 }} />
            <Line type="monotone" dataKey="base" stroke={SCENARIOS.base.color}
              strokeWidth={2.5} dot={false}
              activeDot={{ r: 5, fill: SCENARIOS.base.color, strokeWidth: 0 }} />
            <Line type="monotone" dataKey="bull" stroke={SCENARIOS.bull.color}
              strokeWidth={1.5} strokeDasharray="4 4" dot={false}
              activeDot={{ r: 4, fill: SCENARIOS.bull.color, strokeWidth: 0 }} />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Adjust Growth Rates panel */}
      <div className="border-t" style={{ borderColor: 'hsl(var(--border))' }}>
        <button
          className="w-full flex items-center justify-between px-6 py-3 text-left transition-colors hover:opacity-80"
          style={{ background: 'hsl(var(--muted))' }}
          onClick={() => setPanelOpen((o) => !o)}
        >
          <span className="text-xs uppercase tracking-widest font-medium" style={{ color: 'hsl(var(--muted-foreground))' }}>
            Adjust Base Growth Rates{isAdjusted && <span style={{ color: 'hsl(var(--accent))' }}> · modified</span>}
          </span>
          <span style={{ color: 'hsl(var(--accent))' }}>{panelOpen ? '▲' : '▼'}</span>
        </button>

        {panelOpen && (
          <div style={{ background: 'hsl(var(--card))' }}>
            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr style={{ background: 'hsl(var(--muted))' }}>
                    {['Institute', 'Name', 'Type', 'Current Rate', 'Base Rate'].map((col) => (
                      <th key={col} className="px-4 py-3 text-left font-medium whitespace-nowrap"
                        style={{ color: 'hsl(var(--muted-foreground))' }}>{col}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {eligible.map((h, i) => {
                    const key = `${h.institute}||${h.name}`;
                    const original = h.annualGrowth ?? 0;
                    const adj = adjustedGrowth[key] ?? original;
                    const changed = adj !== original;
                    return (
                      <tr key={key} className="border-t"
                        style={{ borderColor: 'hsl(var(--border))', background: i % 2 === 0 ? 'hsl(var(--card))' : 'hsl(var(--background))' }}>
                        <td className="px-4 py-3 font-medium">{h.institute}</td>
                        <td className="px-4 py-3" style={{ color: 'hsl(var(--accent))' }}>{h.name}</td>
                        <td className="px-4 py-3" style={{ color: 'hsl(var(--muted-foreground))' }}>{h.type}</td>
                        <td className="px-4 py-3 text-right" style={{ color: 'hsl(var(--muted-foreground))' }}>
                          {original.toFixed(1)}%
                        </td>
                        <td className="px-4 py-3">
                          <input
                            type="number"
                            step={0.1}
                            value={adj}
                            onChange={(e) => setAdjustedGrowth((prev) => ({
                              ...prev,
                              [key]: parseFloat(e.target.value) || 0,
                            }))}
                            className="w-24 rounded-lg border px-3 py-1.5 text-sm text-right outline-none transition-colors"
                            style={{
                              background: 'hsl(var(--background))',
                              borderColor: changed ? 'hsl(152, 40%, 45%)' : 'hsl(var(--border))',
                              color: changed ? 'hsl(152, 40%, 45%)' : 'hsl(var(--foreground))',
                            }}
                          />
                          <span className="ml-1 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>%</span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="px-6 py-4 flex justify-end border-t" style={{ borderColor: 'hsl(var(--border))' }}>
              <button
                onClick={handleReset}
                className="px-4 py-2 rounded-lg text-sm border transition-colors hover:opacity-80"
                style={{ borderColor: 'hsl(var(--border))', color: 'hsl(var(--muted-foreground))' }}
              >
                Reset to original rates
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
