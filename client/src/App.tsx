import { useState } from 'react';
import { Routes, Route } from 'react-router-dom';
import { usePortfolio } from './hooks/usePortfolio';
import { KPICard } from './components/KPICard';
import { PortfolioTable } from './components/PortfolioTable';
import { PortfolioSkeleton } from './components/PortfolioSkeleton';
import { LiquidityPieChart } from './components/LiquidityPieChart';
import { PensionPieChart } from './components/PensionPieChart';
import { AllocationPieChart } from './components/AllocationPieChart';
import { WhatIfPanel } from './components/WhatIfPanel';
import { GrowthChart } from './components/GrowthChart';
import { NavBar } from './components/NavBar';
import { RealEstatePage } from './pages/RealEstatePage';
import { StockOptionsPage } from './pages/StockOptionsPage';
import { InvestmentsPage } from './pages/InvestmentsPage';

function PortfolioPage() {
  const { data, isLoading, isFetching, error, refetch } = usePortfolio();
  const [includeRealEstate, setIncludeRealEstate] = useState(false);
  const [includeStockOptions, setIncludeStockOptions] = useState(true);
  const [applyStockTax, setApplyStockTax] = useState(false);

  const filteredTotal = data
    ? data.holdings
        .filter((h) => includeRealEstate || h.category !== 'Real Estate')
        .filter((h) => includeStockOptions || !h.isStockOption)
        .reduce((sum, h) => {
          if (h.isStockOption && applyStockTax) {
            return sum + h.gbpValue * (1 - data.stockTaxRate / 100);
          }
          return sum + h.gbpValue;
        }, 0)
    : 0;

  const stockOptionsGross = data
    ? data.holdings
        .filter((h) => h.isStockOption)
        .reduce((sum, h) => sum + h.gbpValue, 0)
    : 0;

  const stockOptionsTotal = applyStockTax && data
    ? stockOptionsGross * (1 - data.stockTaxRate / 100)
    : stockOptionsGross;

  return (
    <div className="max-w-7xl mx-auto px-6 py-10 space-y-6">
      <header className="animate-fade-slide flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight" style={{ color: 'hsl(var(--foreground))' }}>
            Portfolio Overview
          </h1>
          <p className="mt-1 text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>
            Live view of your investments and savings
          </p>
        </div>
        <button
          onClick={() => refetch()}
          disabled={isFetching}
          className="flex items-center gap-2 px-4 py-2 rounded-lg border text-sm font-medium transition-opacity hover:opacity-70 disabled:opacity-40"
          style={{
            background: 'hsl(var(--card))',
            borderColor: 'hsl(var(--border))',
            color: 'hsl(var(--foreground))',
          }}
        >
          <span className={isFetching ? 'animate-spin inline-block' : 'inline-block'}>↻</span>
          {isFetching ? 'Refreshing…' : 'Refresh'}
        </button>
      </header>

      {isLoading && <PortfolioSkeleton />}

      {error && (
        <div className="rounded-xl border p-5 text-sm" style={{ borderColor: 'hsl(var(--destructive))', color: 'hsl(var(--destructive))' }}>
          Failed to load portfolio data. Please check your server connection.
        </div>
      )}

      {data && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="md:col-span-2">
              <KPICard
                totalGbp={filteredTotal}
                lastFetched={data.lastFetched}
                includeRealEstate={includeRealEstate}
                includeStockOptions={includeStockOptions}
                onToggleRealEstate={setIncludeRealEstate}
                onToggleStockOptions={setIncludeStockOptions}
              />
            </div>
            <div className="animate-fade-slide delay-200 rounded-xl border card-shadow p-6 flex flex-col justify-between"
              style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}>
              <div>
                <p className="text-xs font-medium uppercase tracking-widest mb-2" style={{ color: 'hsl(var(--muted-foreground))' }}>
                  Stock Options Value
                </p>
                <p className="text-3xl font-bold tracking-tight" style={{ color: 'hsl(var(--foreground))' }}>
                  {new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP', maximumFractionDigits: 0 }).format(stockOptionsTotal)}
                </p>
                <p className="text-xs mt-2" style={{ color: 'hsl(var(--muted-foreground))' }}>
                  {applyStockTax && data ? `After ${data.stockTaxRate}% tax` : 'Gross market value'}
                </p>
              </div>
              <label className="flex items-center gap-3 mt-5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={applyStockTax}
                  onChange={(e) => setApplyStockTax(e.target.checked)}
                  className="w-4 h-4 rounded cursor-pointer"
                  style={{ accentColor: 'hsl(var(--accent))' }}
                />
                <span className="text-sm" style={{ color: 'hsl(var(--foreground))' }}>
                  Apply tax rate
                </span>
              </label>
            </div>
          </div>

          <WhatIfPanel holdings={data.holdings} />

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <AllocationPieChart holdings={data.holdings} />
            <LiquidityPieChart holdings={data.holdings} />
            <PensionPieChart holdings={data.holdings} />
          </div>

          <GrowthChart holdings={data.holdings} />

          <PortfolioTable holdings={data.holdings} />
        </>
      )}
    </div>
  );
}

export default function App() {
  return (
    <div className="min-h-screen" style={{ background: 'hsl(var(--background))' }}>
      <NavBar />
      <Routes>
        <Route path="/" element={<PortfolioPage />} />
        <Route path="/real-estate" element={<RealEstatePage />} />
        <Route path="/stock-options" element={<StockOptionsPage />} />
        <Route path="/investments" element={<InvestmentsPage />} />
      </Routes>
    </div>
  );
}
