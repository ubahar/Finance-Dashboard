import { formatGBP } from '../lib/format';
import { Switch } from './ui/switch';
import { Label } from './ui/label';

interface KPICardProps {
  totalGbp: number;
  lastFetched: string;
  includeRealEstate: boolean;
  includeStockOptions: boolean;
  onToggleRealEstate: (val: boolean) => void;
  onToggleStockOptions: (val: boolean) => void;
}

export function KPICard({
  totalGbp,
  lastFetched,
  includeRealEstate,
  includeStockOptions,
  onToggleRealEstate,
  onToggleStockOptions,
}: KPICardProps) {
  const date = new Date(lastFetched).toLocaleString('en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  const filters = [
    !includeRealEstate && 'excl. real estate',
    !includeStockOptions && 'excl. stock options',
  ].filter(Boolean);

  const subtitle = filters.length ? filters.join(' · ') : 'all assets included';

  return (
    <div className="animate-fade-slide delay-100 rounded-xl border card-shadow p-6"
      style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}>
      <div className="flex flex-wrap items-start justify-between gap-6">
        <div>
          <p className="text-xs font-medium uppercase tracking-widest mb-2" style={{ color: 'hsl(var(--muted-foreground))' }}>
            Total Portfolio Value
          </p>
          <p className="text-5xl font-bold tracking-tight" style={{ color: 'hsl(var(--accent))' }}>
            {formatGBP(totalGbp)}
          </p>
          <p className="text-xs mt-3" style={{ color: 'hsl(var(--muted-foreground))' }}>
            {subtitle} · As of {date}
          </p>
        </div>

        <div className="flex flex-col gap-4 pt-1">
          <div className="flex items-center gap-3">
            <Switch
              id="toggle-real-estate"
              checked={includeRealEstate}
              onCheckedChange={onToggleRealEstate}
            />
            <Label htmlFor="toggle-real-estate" className="text-sm cursor-pointer" style={{ color: 'hsl(var(--foreground))' }}>
              Include Real Estate
            </Label>
          </div>
          <div className="flex items-center gap-3">
            <Switch
              id="toggle-stock-options"
              checked={includeStockOptions}
              onCheckedChange={onToggleStockOptions}
            />
            <Label htmlFor="toggle-stock-options" className="text-sm cursor-pointer" style={{ color: 'hsl(var(--foreground))' }}>
              Include Stock Options
            </Label>
          </div>
        </div>
      </div>
    </div>
  );
}
