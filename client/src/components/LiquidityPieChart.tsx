import { PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import type { Holding } from '../types';
import { formatGBP } from '../lib/format';

interface Props {
  holdings: Holding[];
}

const COLORS = [
  'hsl(152, 40%, 45%)',
  'hsl(210, 15%, 55%)',
  'hsl(45, 70%, 55%)',
  'hsl(200, 55%, 50%)',
  'hsl(320, 45%, 55%)',
];

interface DataEntry {
  name: string;
  value: number;
  percent: number;
}

interface TooltipEntry {
  payload: DataEntry;
}

function CustomTooltip({ active, payload }: { active?: boolean; payload?: TooltipEntry[] }) {
  if (!active || !payload?.length) return null;
  const { name, value, percent } = payload[0].payload;
  return (
    <div className="rounded-xl border px-4 py-3 text-sm shadow-lg"
      style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}>
      <p className="font-medium mb-1">{name}</p>
      <p style={{ color: 'hsl(var(--accent))' }}>{formatGBP(value)}</p>
      <p style={{ color: 'hsl(var(--muted-foreground))' }}>{(percent * 100).toFixed(1)}%</p>
    </div>
  );
}

export function LiquidityPieChart({ holdings }: Props) {
  const grouped = holdings
    .filter((h) => !h.isStockOption)
    .reduce<Record<string, number>>((acc, h) => {
      const key = h.liquidity || 'Unknown';
      acc[key] = (acc[key] ?? 0) + h.gbpValue;
      return acc;
    }, {});

  const total = Object.values(grouped).reduce((s, v) => s + v, 0);
  const data: DataEntry[] = Object.entries(grouped).map(([name, value]) => ({
    name,
    value,
    percent: total > 0 ? value / total : 0,
  }));

  return (
    <div className="animate-fade-slide delay-200 rounded-xl border card-shadow p-6"
      style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}>
      <p className="text-sm uppercase tracking-widest mb-4" style={{ color: 'hsl(var(--muted-foreground))' }}>
        Liquidity Split
      </p>
      <ResponsiveContainer width="100%" height={260}>
        <PieChart>
          <Pie
            data={data}
            cx="50%"
            cy="50%"
            innerRadius={60}
            outerRadius={100}
            paddingAngle={3}
            dataKey="value"
          >
            {data.map((_, i) => (
              <Cell key={i} fill={COLORS[i % COLORS.length]} stroke="transparent" />
            ))}
          </Pie>
          <Tooltip content={<CustomTooltip />} />
          <Legend
            formatter={(value) => (
              <span style={{ color: 'hsl(var(--foreground))', fontSize: '0.8rem' }}>{value}</span>
            )}
          />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
