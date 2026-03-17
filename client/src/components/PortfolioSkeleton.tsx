export function PortfolioSkeleton() {
  return (
    <div className="space-y-6">
      <div className="h-36 rounded-2xl animate-pulse" style={{ background: 'hsl(var(--muted))' }} />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="h-80 rounded-2xl animate-pulse" style={{ background: 'hsl(var(--muted))' }} />
        <div className="h-80 rounded-2xl animate-pulse" style={{ background: 'hsl(var(--muted))' }} />
      </div>
      <div className="h-14 rounded-2xl animate-pulse" style={{ background: 'hsl(var(--muted))' }} />
      <div className="h-80 rounded-2xl animate-pulse" style={{ background: 'hsl(var(--muted))' }} />
      <div className="h-96 rounded-2xl animate-pulse" style={{ background: 'hsl(var(--muted))' }} />
    </div>
  );
}
