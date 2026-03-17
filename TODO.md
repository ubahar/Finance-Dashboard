# Phase 8 TODO

## Goal
Create a dedicated Investments page that:
- Lists all holdings where `type = 'Investment'` (from Supabase `holdings` table)
- Shows GBP-converted value per holding
- Allows inline editing of `annual_growth` per holding with optimistic UI + save feedback
- Shows a stocks vs bonds pie chart aggregated across all holdings (from `investment_breakdown`)
- Shows a projection line chart — one line per holding, data points at year 0, 2, 4 … 20

---

## Architecture

### Data Flow
```
Supabase: holdings (type='Investment') + investment_breakdown
    +
Google Sheets metadata: FX rates (for GBP conversion)
    ↓ (GET /api/investments)
Client: useInvestments hook (TanStack Query)
    ↓
InvestmentsPage (KPI + EditableHoldingsList + StocksBondsPie + ProjectionChart)

PATCH /api/investments/:id/annual-growth
    → Supabase holdings.annual_growth update
    → Optimistic UI: local state update → success/error toast
```

---

## New Types (`server/src/types.ts`)

```ts
interface InvestmentBreakdown {
  asset_type: 'stocks' | 'bonds';
  allocation_pct: number;
}

interface InvestmentHolding {
  id: string;
  institute: string;
  name: string;
  face_value: number;
  currency: string;
  gbp_value: number;
  annual_growth: number | null;   // decimal, e.g. 0.07 = 7%
  breakdown: InvestmentBreakdown[];
}

interface InvestmentsResponse {
  holdings: InvestmentHolding[];
  lastFetched: string;
}
```

---

## Backend Changes

### `server/src/supabaseService.ts` — new function
```ts
getInvestmentHoldings(fxRates: Map<string, number>): Promise<InvestmentHolding[]>
```
- Query: `holdings WHERE type = 'Investment'`, selecting `id, institute, name, face_value, currency, annual_growth`
- For each holding: fetch `investment_breakdown WHERE holding_id = holding.id`, selecting `asset_type, allocation_pct`
- GBP conversion: `gbp_value = face_value * (currency === 'GBP' ? 1 : fxRates.get(currency) ?? 0)`
- Returns `InvestmentHolding[]`

### `server/src/supabaseService.ts` — new function
```ts
updateAnnualGrowth(holdingId: string, annualGrowth: number): Promise<void>
```
- `UPDATE holdings SET annual_growth = $annualGrowth WHERE id = $holdingId`
- Throws on Supabase error

### `server/src/index.ts` — new endpoints

**`GET /api/investments`**
1. Call `getMetadata()` for FX rates
2. Call `getInvestmentHoldings(fxRates)`
3. Return `InvestmentsResponse`

**`PATCH /api/investments/:id/annual-growth`**
- Body: `{ annualGrowth: number }`
- Validate: must be a finite number, reasonable range (-1 to 1 i.e. -100% to 100%)
- Call `updateAnnualGrowth(id, annualGrowth)`
- Return `{ success: true }` or 400/500

---

## Frontend Changes

### New files
| File | Purpose |
|---|---|
| `client/src/api/investments.ts` | `fetchInvestments()` + `patchAnnualGrowth()` |
| `client/src/hooks/useInvestments.ts` | TanStack Query wrapper for GET |
| `client/src/pages/InvestmentsPage.tsx` | Main page component |

### Updated files
| File | Change |
|---|---|
| `client/src/App.tsx` | Add route `/investments` |
| `client/src/components/NavBar.tsx` | Add "Investments" nav link |

---

## Page Layout
```
┌────────────────────────────────────────────────────────────┐
│ Investments                                                 │
│ ┌────────────────┐ ┌─────────────────────────────────────┐ │
│ │ Total Value    │ │ Wtd. Avg. Return                    │ │
│ │ £X,XXX,XXX    │ │ X.X%                                │ │
│ └────────────────┘ └─────────────────────────────────────┘ │
├────────────────────────────────────────────────────────────┤
│ Holdings (editable annual growth)                           │
│ Name | Institute | Value | Annual Growth | Status          │
│  … rows with inline number input for annual growth         │
├────────────────────────────────────────────────────────────┤
│ ┌───────────────────────┐ ┌───────────────────────────────┐│
│ │ Stocks vs Bonds       │ │ Projection (20yr, 2yr steps)  ││
│ │ Pie chart             │ │ Line chart, 1 line/holding    ││
│ └───────────────────────┘ └───────────────────────────────┘│
└────────────────────────────────────────────────────────────┘
```

---

## Detailed Component Specs

### KPI Cards
- **Total Investment Value**: sum of `gbp_value` across all holdings
- **Weighted Avg. Return**: `sum(gbp_value * annual_growth) / sum(gbp_value)`, formatted as `X.X%`; holdings with `null` annual_growth excluded from both numerator and denominator

### Editable Holdings List
- Table columns: Name, Institute, Allocation Bar, Value (GBP), Annual Growth (%), Status
- **Allocation Bar** column: always-visible thin horizontal stacked bar showing stocks (accent colour) vs bonds (muted colour) split by `allocation_pct`; holdings with no breakdown show a neutral "Unallocated" bar
- **Expand/collapse**: chevron `›` / `∨` at start of each row; click toggles sub-rows
  - Sub-row for stocks: asset type label, allocation %, GBP value
  - Sub-row for bonds: same
  - Sub-rows styled slightly inset with muted background
- **Annual Growth** column: number input (step 0.1, min -100, max 100), value shown as percentage (e.g. `7.0`)
- On input blur (or Enter): trigger save
- **Optimistic UI flow**:
  1. Update local state immediately
  2. PATCH `/api/investments/:id/annual-growth` with `{ annualGrowth: value / 100 }` (convert % to decimal)
  3. Success → show brief "Saved" indicator in Status cell, auto-clear after 2s
  4. Failure → revert local value to previous, show "Failed" indicator in Status cell
- Status cell: idle = empty, saving = spinner, success = "✓ Saved" (accent colour), error = "✗ Failed" (destructive colour)

### Stocks vs Bonds Pie Chart
- For each holding: distribute `gbp_value` across breakdown rows
  - e.g. holding worth £10k, 60% stocks → £6k stocks; 40% bonds → £4k bonds
- Sum across all holdings → total stocks GBP, total bonds GBP
- Holdings with no `breakdown` rows contribute entirely to an "Unallocated" slice
- Recharts `PieChart` with `Pie`, `Tooltip`, `Legend`
- Colors: accent for stocks, muted for bonds, neutral for unallocated

### Projection Line Chart
- X-axis: year 0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20
- Y-axis: GBP, compact format (£Xk / £Xm)
- One `Line` per holding: `value_t = gbp_value * (1 + annual_growth)^t`
- Holdings with `annual_growth = null` shown as a flat line (0% growth)
- Color palette: cycle through `CHART_COLORS` array (same as used in StockOptionsPage)
- Legend shows holding name per line
- Tooltip shows all holdings' values at the hovered year

---

## Implementation Steps

### Step 1 — Types (`server/src/types.ts`)
- Add `InvestmentBreakdown`, `InvestmentHolding`, `InvestmentsResponse`

### Step 2 — Supabase service (`server/src/supabaseService.ts`)
- Add `getInvestmentHoldings(fxRates)`
- Add `updateAnnualGrowth(holdingId, annualGrowth)`

### Step 3 — Backend endpoints (`server/src/index.ts`)
- Add `GET /api/investments`
- Add `PATCH /api/investments/:id/annual-growth` with input validation

### Step 4 — API client (`client/src/api/investments.ts`)
- `fetchInvestments(): Promise<InvestmentsResponse>`
- `patchAnnualGrowth(id, annualGrowth): Promise<void>`

### Step 5 — Hook (`client/src/hooks/useInvestments.ts`)
- `useInvestments()` using TanStack Query

### Step 6 — Page (`client/src/pages/InvestmentsPage.tsx`)
- KPI cards (total value, weighted avg return)
- Editable holdings list with optimistic UI + status indicators
- Stocks/bonds pie chart
- Projection line chart (20yr, 2yr steps, one line per holding)

### Step 7 — Navigation
- Add "Investments" to `NavBar.tsx`
- Add route to `App.tsx`

---

## Unit Tests

### Test file: `server/src/investmentsProcessor.test.ts`

| Test | What it covers |
|---|---|
| GBP conversion for non-GBP holding | `face_value × fxRate` is correct |
| GBP holding passes through unchanged | rate = 1 |
| Missing FX rate → gbp_value = 0, no crash | Graceful fallback |
| Weighted avg return excludes null growth holdings | Numerator and denominator both skip nulls |
| Projection at year 0 equals gbp_value | `(1+r)^0 = 1` |
| Projection compounds correctly | `value * (1+r)^t` matches manual calc |
| Null annual_growth treated as 0 in projection | Flat line |
| Stocks/bonds split sums allocation_pct correctly | £10k at 60% stocks → £6k |
| Holdings with no breakdown → "Unallocated" | No crash, bucket assigned |
| PATCH validates annual_growth is finite | Non-number body → 400 |
| PATCH rejects values outside -1 to 1 | Out-of-range → 400 |

### Security Risks
| Risk | Mitigation |
|---|---|
| **Mass assignment via PATCH body** | Only accept `annualGrowth` field; ignore other body keys |
| **UUID path parameter injection** | Supabase uses parameterised queries; UUID format validation |
| **annual_growth range abuse** | Server validates `-1 ≤ value ≤ 1`; DB has no constraint |
| **Projection overflow** | Cap year range at 20; `isFinite()` check on computed values |
| **XSS via holding names** | React JSX escaping; no `dangerouslySetInnerHTML` |

---

## Awaiting Approval
> Phase 8 plan complete. Waiting for approval before writing any code.

---

# Phase 7 TODO

## Goal
Create a dedicated Stock Options page that:
- Shows vesting schedule (from Supabase `stock_option_tranches`)
- Shows a cumulative value line chart over time based on the vesting schedule
- Allows user to adjust stock price and see the impact in real time
- Uses Supabase as the primary datasource (tranches + holdings), with Google Sheets metadata for current stock prices
- Shows tax-adjusted values using the existing `stockTaxRate` from the portfolio API
- Shows an annual vesting summary grouped by calendar year
- Shows "time to vest" per tranche in the schedule table
- Highlights large vesting events (cliff batches)

---

## Architecture

### Data Flow
```
Supabase: holdings (category='Stock Options') + stock_option_tranches
    +
Google Sheets: metadata (for current stock price per symbol)
    ↓ (GET /api/stock-options)
Client: useStockOptions hook (TanStack Query)
    ↓
StockOptionsPage (VestingTable + CumulativeChart + PriceEditor)
```

### Why Google Sheets for price?
Current stock prices are dynamic and already fetched from metadata in Google Sheets. Supabase holds the structural data (tranches). The backend endpoint combines both sources.

---

## New Types (`server/src/types.ts`)

```ts
interface StockOptionTranche {
  id: string;
  num_shares: number;
  vesting_month: number; // 1–12
  vesting_year: number;
}

interface StockOptionHolding {
  id: string;
  institute: string;
  name: string;       // display name (holdings.name)
  symbol: string;     // stock symbol (holdings.type)
  currency: string;
  currentPriceGbp: number;  // price per share, converted to GBP
  totalShares: number;      // sum of all tranches' num_shares
  totalValueGbp: number;    // totalShares × currentPriceGbp
  tranches: StockOptionTranche[];
}

interface StockOptionsResponse {
  holdings: StockOptionHolding[];
  lastFetched: string;
}
```

---

## Backend Changes

### `server/src/supabaseService.ts` — new function
```ts
getStockOptionHoldings(): Promise<{ holding, tranches[] }[]>
```
- Query: `holdings WHERE category ILIKE 'stock options'`
- For each holding: fetch all rows from `stock_option_tranches WHERE holding_id = holding.id`
- Returns raw data; price attachment done in the endpoint handler

### `server/src/index.ts` — new endpoint
```
GET /api/stock-options
```
1. Call `getMetadata()` from `sheetsService` (reuses existing function — gets FX rates + stock prices)
2. Call `getStockOptionHoldings()` from `supabaseService`
3. For each holding:
   - Look up `metadata.get(holding.type)` → current price
   - Convert to GBP if currency is not GBP (apply FX rate)
   - Compute `totalShares = sum(tranche.num_shares)`
   - Compute `totalValueGbp = totalShares × currentPriceGbp`
4. Return `StockOptionsResponse`

---

## Frontend Changes

### New files
| File | Purpose |
|---|---|
| `client/src/api/stockOptions.ts` | HTTP fetch for `/api/stock-options` |
| `client/src/hooks/useStockOptions.ts` | TanStack Query wrapper |
| `client/src/pages/StockOptionsPage.tsx` | Main page component |

### `client/src/components/NavBar.tsx` — update
- Add "Stock Options" nav link pointing to `/stock-options`

### `client/src/App.tsx` — update
- Add route: `<Route path="/stock-options" element={<StockOptionsPage />} />`

---

## `StockOptionsPage.tsx` — Layout

```
┌─────────────────────────────────────────────────────────────┐
│  Stock Options                                               │
│  ┌──────────────┐ ┌──────────────┐ ┌──────────────────────┐ │
│  │ Total Vested │ │ Future Value │ │ After-Tax Toggle      │ │
│  │ £X,XXX       │ │ £X,XXX       │ │ [switch] Apply Tax    │ │
│  └──────────────┘ └──────────────┘ └──────────────────────┘ │
├─────────────────────────────────────────────────────────────┤
│  Price Adjustment (per symbol)                               │
│  SYMB | Current £X.XX | Adjusted [  input  ] | Reset        │
├─────────────────────────────────────────────────────────────┤
│  Cumulative Vesting Chart (line chart)                       │
│  X: months | Y: cumulative GBP value (gross + after-tax)    │
│  Vertical "today" line | Cliff events highlighted            │
├─────────────────────────────────────────────────────────────┤
│  Annual Vesting Summary                                      │
│  Year | Shares | Gross Value | After-Tax Value              │
├─────────────────────────────────────────────────────────────┤
│  Vesting Schedule Table                                      │
│  Symbol | Date | Time to Vest | Shares | Value | After-Tax  │
│  Past tranches muted | Cliff rows highlighted                │
└─────────────────────────────────────────────────────────────┘
```

---

## Detailed Component Specs

### Tax Toggle
- State: `applyTax: boolean` (default: `false`) at page level
- Fetches `stockTaxRate` by calling `GET /api/portfolio` (already exists) or passes it via the stock-options endpoint
  - **Preferred**: include `stockTaxRate` in `StockOptionsResponse` so only one API call is needed
- After-tax value = `grossValue × (1 - stockTaxRate / 100)`
- Toggle drives KPIs, chart second line, annual summary, and vesting table

### Price Editor (inline in page, above chart)
- One row per unique stock symbol
- Columns: Symbol | Current Price | Adjusted Price (number input)
- Reset button to restore all adjusted prices to current
- State: `adjustedPrices: Record<string, number>` (keyed by symbol, init from `currentPriceGbp`)
- Drives chart, annual summary, and vesting table

### Cumulative Vesting Chart
- Data: all tranches across all holdings, sorted by `(vesting_year, vesting_month)`
- For each unique vesting date point:
  ```ts
  cumulativeGross = sum over all symbols of (
    sum(num_shares for tranches with vestingDate <= point) × adjustedPrices[symbol]
  )
  cumulativeAfterTax = cumulativeGross × (1 - stockTaxRate / 100)
  ```
- When `applyTax` is on: show two lines (Gross + After-Tax); otherwise show one line
- Chart type: `LineChart` (Recharts) — values only change at vesting events
- X-axis: "MMM YYYY" for each unique vesting month
- Y-axis: compact GBP format (£Xk / £Xm)
- Tooltip: gross and after-tax value + tranches vesting on that date
- Vertical `ReferenceLine` at today's date
- Cliff events (tranches where a date has unusually high share count — top 25% by shares in that date) shown with a distinct dot

### Annual Vesting Summary
- Group all tranches by `vesting_year`
- Columns: Year | Total Shares | Gross Value | After-Tax Value
- "After-Tax Value" column hidden when `applyTax` is off
- Current year row highlighted
- Subtotals use `adjustedPrices` so updates live with price editor

### Vesting Schedule Table
- Grouped by symbol (one sub-section per holding)
- Columns: Vesting Date | **Time to Vest** | Shares | Value at Adjusted Price | After-Tax Value
- **Time to Vest**:
  - Future: "in X months" (use `differenceInMonths` or manual calc — no date-fns dependency needed)
  - Past: "Vested" with muted styling
  - This month: "This month" with accent colour
- **Cliff highlighting**: if a tranche's `num_shares` is ≥ 2× the average tranche size for that holding, mark it with a visual indicator (e.g. bold or accent border)
- "After-Tax Value" column shown only when `applyTax` is on
- Subtotal row per holding (total shares + total value)
- Grand total row at bottom

### KPI Cards
- **Total Vested**: sum of tranches where `(vesting_year, vesting_month) ≤ today` × adjustedPrice — gross or after-tax based on toggle
- **Total Future**: sum of tranches where `(vesting_year, vesting_month) > today` × adjustedPrice — gross or after-tax based on toggle
- Both cards update live with price editor and tax toggle

### KPI (top of page)
- "Total Vested Value" = sum of all tranches where vesting date ≤ today × adjustedPrice
- "Total Future Value" = sum of all tranches where vesting date > today × adjustedPrice
- Two KPI cards side by side

---

## Implementation Steps

### Step 1 — Types (`server/src/types.ts`)
- Add `StockOptionTranche`, `StockOptionHolding`, `StockOptionsResponse` interfaces
- Add `stockTaxRate: number` to `StockOptionsResponse`

### Step 2 — Supabase service (`server/src/supabaseService.ts`)
- Add `getStockOptionHoldings()` function

### Step 3 — Backend endpoint (`server/src/index.ts`)
- Add `GET /api/stock-options` combining Sheets metadata + Supabase tranches
- Include `stockTaxRate` from env/metadata in the response

### Step 4 — API client (`client/src/api/stockOptions.ts`)
- `fetchStockOptions(): Promise<StockOptionsResponse>`

### Step 5 — Hook (`client/src/hooks/useStockOptions.ts`)
- `useStockOptions()` using TanStack Query

### Step 6 — Page + components (`client/src/pages/StockOptionsPage.tsx`)
- `applyTax` toggle state (boolean, default false)
- `adjustedPrices` state (Record<string, number>)
- KPI cards (vested / future, gross or after-tax)
- Price editor
- Cumulative vesting chart (with optional second after-tax line, today reference line, cliff dots)
- Annual vesting summary table
- Vesting schedule table (with time-to-vest, cliff highlighting, after-tax column)

### Step 7 — Navigation
- Add "Stock Options" to `NavBar.tsx`
- Add route to `App.tsx`

---

## Unit Tests

### Test file: `server/src/stockOptionsProcessor.test.ts`

| Test | What it covers |
|---|---|
| Cumulative value at a given date | Sum only tranches ≤ that date |
| Future tranches excluded from "vested" KPI | Tranches with future date not counted in vested total |
| Adjusted price overrides current price | GBP value uses adjusted price when provided |
| Missing symbol in metadata → value = 0 | No crash, graceful fallback |
| `num_shares = 0` tranche → no contribution | Edge case |
| Past/future classification uses current date correctly | Correct boundary handling |
| After-tax value calculation | `gross × (1 - rate/100)` is correct; rate=0 returns gross unchanged |
| Tax rate of 100% → after-tax value is 0 | Boundary check |
| Annual grouping groups tranches by year correctly | All tranches in same year summed together |
| Cliff detection: tranche ≥ 2× avg share count flagged | Large batch identified correctly |
| Cliff detection: single-tranche holding never flags cliff | No false positive when only one tranche |
| Time-to-vest: past date returns "past" | Correct classification |
| Time-to-vest: same month returns "this month" | Boundary at current month |
| Time-to-vest: future date returns correct month count | Month arithmetic |

### Security Risks to Cover
| Risk | Mitigation |
|---|---|
| **Adjusted price injection** | Validate adjusted price is a finite positive number before using in calculations |
| **UUID enumeration** | Supabase UUIDs prevent sequential guessing; RLS policy enforces auth |
| **Negative num_shares in DB** | Add app-layer check — DB lacks a `CHECK` constraint for this |
| **Malformed vesting_year** | Sanity-check year is in reasonable range (e.g. 2000–2100) |
| **XSS via symbol name** | React's JSX escapes strings automatically; no `dangerouslySetInnerHTML` |
| **Tax rate out of range** | Validate `stockTaxRate` is between 0 and 100 before applying |

---

## Awaiting Approval
> Phase 7 plan complete. Waiting for approval before writing any code.

---

# Phase 4 TODO

## Goal
- Refresh button that re-fetches data from the Google Sheet
- Full visual redesign: light theme, clean sans-serif font, minimal fintech aesthetic

---

## Part 1 — Refresh Button

### Approach
TanStack Query already manages the data — we just need to call `refetch()` from `usePortfolio`. No backend changes needed.

### Changes to App.tsx
- Destructure `refetch` and `isFetching` from `usePortfolio()`
- Add Refresh button top-right of the header
- `isFetching` drives a spinning icon + disabled state on the button (distinct from initial `isLoading`)
- After refetch: all KPIs, charts, and table update automatically via TanStack Query

---

## Part 2 — Visual Redesign

### Theme: Light, minimal fintech (inspired by reference image)

#### index.css — CSS variables
| Variable | Old (dark) | New (light) |
|---|---|---|
| `--background` | `222 20% 8%` | `0 0% 97%` (off-white) |
| `--foreground` | `210 20% 92%` | `220 15% 12%` (near black) |
| `--card` | `222 18% 11%` | `0 0% 100%` (white) |
| `--border` | `222 15% 18%` | `220 13% 91%` (light grey) |
| `--accent` | `152 70% 48%` | `152 40% 45%` (muted sage green) |
| `--muted` | `222 15% 16%` | `220 13% 95%` |
| `--muted-foreground` | `210 15% 55%` | `220 10% 50%` |
| `--primary` | `152 70% 48%` | `152 40% 45%` |
| `--input` | `222 15% 30%` | `220 13% 88%` |

#### Fonts
- Remove DM Serif Display (too editorial for this aesthetic)
- Switch both display and body to **Geist** (or Inter as fallback) — clean, modern, numbers-first
- Install: `npm install @fontsource/geist` or use `@fontsource/inter`
- Update `index.css` body font and remove `h1/h2/h3` serif override

#### Cards
- Add `box-shadow: 0 1px 3px rgba(0,0,0,0.06), 0 1px 2px rgba(0,0,0,0.04)` to cards
- Remove heavy border in favour of shadow + very light border

#### Hardcoded colour fixes
- Replace all `hsl(152, 70%, 48%)` occurrences in chart/component files with `hsl(var(--accent))`
- Chart grid lines, tooltips, legend text to use CSS variables
- Switch thumb stays white (already set)

---

## Awaiting Approval
> Phase 4 plan complete. Waiting for approval before writing any code.

---

# Phase 3 TODO

## Goal
- **What-if analysis**: adjust stock prices per symbol and see the impact on stock options value and total portfolio
- **YoY growth projection**: project the portfolio's value over time using each holding's Annual Growth (%) column, shown as a line chart

---

## Approach
All logic is **client-side**. No new API endpoints needed.

---

## Feature 1 — What-If Stock Price Analysis

### Data
- Stock option holdings have `isStockOption = true` and a stock symbol in the `type` field
- Current GBP value = `amount × currentPrice` (already computed server-side)
- For what-if: `adjustedValue = amount × adjustedPrice`

### UI
- A collapsible/expandable panel titled "What-If: Stock Price Scenarios"
- One row per unique stock symbol with:
  - Symbol name
  - Current price (derived: `gbpValue / amount`)
  - Number input for adjusted price (pre-filled with current price)
  - Delta shown as `£X,XXX` and `+X.X%` vs current
- Summary row at the bottom: total adjusted stock options value vs current, and impact on overall portfolio total
- Reset button to restore all prices to current values

### State
```ts
// Map of symbol → adjusted price, initialised from current prices
adjustedPrices: Record<string, number>
```

### Calculation
```ts
// Per symbol
adjustedValue = holding.amount × adjustedPrices[holding.type]
delta = adjustedValue - holding.gbpValue

// Portfolio impact
adjustedStockTotal = sum of adjustedValues for all stock option holdings
portfolioDelta = adjustedStockTotal - stockOptionsGross
```

---

## Feature 2 — YoY Portfolio Growth Projection

### Data
- Each holding has `annualGrowth: number | null`
- Holdings with `null` growth are excluded from projection (or shown as flat)
- Future value per holding: `gbpValue × (1 + annualGrowth/100)^year`
- Aggregate by year across all included holdings

### UI
- Line chart (Recharts `LineChart`) showing total portfolio value over time
- X-axis: years (1 through N, user-selectable horizon: 5 / 10 / 20 / 30 years)
- Y-axis: GBP value, formatted as £X,XXXk or £X.XXm
- Single line for total projected value
- Tooltip showing exact value at each year
- Toggle to include/exclude Stock Options and Real Estate from projection (reuse existing state from App.tsx)
- Holdings with no Annual Growth are treated as flat (0% growth)

### Calculation
```ts
// For each year Y from 1 to horizon:
projectedTotal[Y] = holdings
  .filter(/* same real estate / stock options filters */)
  .reduce((sum, h) => {
    const growth = h.annualGrowth ?? 0;
    return sum + h.gbpValue * Math.pow(1 + growth / 100, Y);
  }, 0)
```

---

## Implementation Steps

### Step 1 — WhatIfPanel component (`client/src/components/WhatIfPanel.tsx`)
- Accept `holdings: Holding[]` as prop
- Derive unique stock symbols + current prices on mount
- Manage `adjustedPrices` state locally
- Render table of symbols with number inputs
- Show per-symbol delta and total impact
- "Reset" button restores current prices
- Collapsible using a `<details>` element or Shadcn Collapsible

### Step 2 — GrowthChart component (`client/src/components/GrowthChart.tsx`)
- Accept `holdings`, `includeRealEstate`, `includeStockOptions` as props
- Accept `horizon` (5 | 10 | 20 | 30) as state, with selector buttons
- Compute `projectedData` array: `{ year: number, value: number }[]`
- Render Recharts `LineChart` with `Line`, `XAxis`, `YAxis`, `Tooltip`, `CartesianGrid`
- Y-axis formatter: `£Xk` / `£X.Xm`
- Tooltip shows formatted GBP value per year

### Step 3 — App.tsx updates
- Add `<WhatIfPanel>` below the KPI row
- Add `<GrowthChart>` below the pie charts, above the table
- Pass `includeRealEstate` and `includeStockOptions` to `GrowthChart` so it respects existing filters

---

## Awaiting Approval
> Phase 3 plan complete. Waiting for approval before writing any code.

---

# Phase 2 TODO

## Goal
- KPI toggles to include/exclude Real Estate and Stock Options from the total
- Pie chart: Liquid vs non-liquid assets
- Pie chart: Pension investment types breakdown

---

## Approach

All logic is **client-side** — no new API endpoints needed. The full `holdings` array is already returned by `GET /api/portfolio`. Phase 2 adds filtering state and two chart components.

The server's `totalGbp` (which only excludes Stock Options) is no longer used directly — the client recomputes the total based on active toggles.

---

## Data Logic (client-side)

### KPI total recomputation
```ts
total = holdings
  .filter(h => includeRealEstate  || h.category.toLowerCase() !== 'real estate')
  .filter(h => includeStockOptions || !h.isStockOption)
  .reduce((sum, h) => sum + h.gbpValue, 0)
```

### Liquidity pie chart
```ts
// Group non-StockOption holdings by Liquidity value, sum gbpValue
{ Liquid: £X, 'Non-Liquid': £Y, ... }
```

### Pension pie chart
```ts
// Filter holdings where category.toLowerCase().startsWith('pension')
// Group by category, sum gbpValue
{ 'Pension A': £X, 'Pension B': £Y, ... }
```

---

## Implementation Steps

### Step 1 — Install Recharts
```bash
cd client && npm install recharts
```

### Step 2 — Lift toggle state to App.tsx
- Add `includeRealEstate: boolean` (default: `false`) state
- Add `includeStockOptions: boolean` (default: `true`) state
- Compute `filteredTotal` from `holdings` using the logic above
- Pass `filteredTotal` + toggle state + setters down to components

### Step 3 — Update KPICard
- Accept `totalGbp`, `includeRealEstate`, `includeStockOptions`, and their setters as props
- Add two toggle switches (Shadcn `Switch` + `Label`) inside the card:
  - "Include Real Estate" (default: off)
  - "Include Stock Options" (default: on)
- Update subtitle to reflect active filters

### Step 4 — LiquidityPieChart component
- Filter out Stock Options rows (consistent with table)
- Group remaining holdings by `liquidity` value, sum `gbpValue`
- Render Recharts `PieChart` with `Pie` + `Tooltip` + `Legend`
- Custom tooltip showing formatted GBP value + percentage
- Color palette: accent green for liquid, muted for non-liquid, others get additional palette colors

### Step 5 — PensionPieChart component
- Filter holdings where `category.toLowerCase().startsWith('pension')`
- Group by `category`, sum `gbpValue`
- Render Recharts `PieChart` with `Pie` + `Tooltip` + `Legend`
- Show "No pension data" state if no matching rows
- Same styling approach as LiquidityPieChart

### Step 6 — Layout update in App.tsx
- Add a two-column grid below the KPI for the two pie charts
- Both charts in equal-width cards with consistent styling
- Skeleton loaders for charts during fetch

---

## Awaiting Approval
> Phase 2 plan complete. Waiting for approval before writing any code.

---

# Phase 1 TODO

## Goal
Sortable table of portfolio data (excluding Stock Options) + KPI showing total GBP value (excluding Stock Options).

---

## Architecture

### Why a backend is needed
The Google Sheets API requires a service account JSON key — this cannot be exposed in a browser-side app. A lightweight Node/Express server will handle all Sheets API calls and expose a single REST endpoint consumed by the React frontend via TanStack Query.

```
/
├── client/        # React 19 + Vite + TypeScript frontend
└── server/        # Node.js + Express backend (Google Sheets API)
```

### Environment Variables (server/.env)
| Variable | Description |
|---|---|
| `GOOGLE_SERVICE_ACCOUNT_FILE` | Path to service account JSON file |
| `GOOGLE_SHEET_KEY` | Google Sheet ID |
| `DATA_WORKSHEET_NAME` | Name of the data worksheet |
| `METADATA_WORKSHEET_NAME` | Name of the metadata worksheet |
| `PORT` | Server port (default: 3001) |

---

## Data Processing Logic (server-side)

### Metadata worksheet (Symbol, Value)
- Build a lookup map: `{ [symbol: string]: number }`
- Used for both currency rates (e.g. `USD → 0.79`) and stock prices (e.g. `AAPL → 210.5`)
- GBP rate is implicitly 1 (no lookup needed)

### Data worksheet (Institute, Type, Category, Liquidity, Amount, Currency, Annual Growth (%))
For each row:
- If `Category === "Stock Options"`:
  - `gbpValue = Amount × metadata[Type]` (Type = stock symbol)
- Else:
  - `gbpValue = Amount × (Currency === "GBP" ? 1 : metadata[Currency])`

### API response shape
```ts
type Holding = {
  institute: string;
  type: string;
  category: string;
  liquidity: string;
  amount: number;
  currency: string;
  annualGrowth: number | null;
  gbpValue: number;
  isStockOption: boolean;
};

type PortfolioResponse = {
  holdings: Holding[];       // all rows, including Stock Options
  totalGbp: number;          // sum excluding Stock Options
  lastFetched: string;       // ISO timestamp
};
```

### Table display
- Show all rows where `isStockOption === false`
- Columns: Institute, Type, Category, Liquidity, Amount, Currency, GBP Value, Annual Growth (%)
- All columns sortable (asc/desc)

---

## Implementation Steps

### Step 1 — Project scaffold
- [ ] Init Vite + React 19 + TypeScript (strict) in `client/`
- [ ] Init Node + Express + TypeScript in `server/`
- [ ] Configure root `package.json` with scripts to run both concurrently

### Step 2 — Tailwind + Shadcn UI
- [ ] Install and configure Tailwind CSS in `client/`
- [ ] Install Shadcn UI, configure theme
- [ ] Select typography: display font (e.g. DM Serif Display) + body font (e.g. DM Sans)
- [ ] Define CSS variables for color palette (dark finance aesthetic with sharp accent)

### Step 3 — Backend: Google Sheets service
- [ ] Install `googleapis` package
- [ ] Create `SheetsService` class:
  - `getMetadata()` → returns `Map<string, number>`
  - `getData()` → returns raw rows
- [ ] Create `portfolioProcessor.ts`:
  - Applies GBP conversion logic
  - Computes `gbpValue` per row
  - Flags `isStockOption`
  - Computes `totalGbp` (excluding Stock Options)
- [ ] `GET /api/portfolio` route — calls service + processor, returns `PortfolioResponse`
- [ ] CORS configured for Vite dev server

### Step 4 — Frontend: TanStack Query setup
- [ ] Install and configure `@tanstack/react-query`
- [ ] Create `usePortfolio` hook that fetches `GET /api/portfolio`

### Step 5 — Frontend: Components
- [ ] `KPICard` — displays total GBP value with formatted number
- [ ] `PortfolioTable` — sortable table using Shadcn `Table` component
  - Sort state managed locally (column + direction)
  - GBP Value formatted as `£X,XXX.XX`
  - Annual Growth shown as `X.X%` or `—` if null

### Step 6 — Frontend: Layout & Aesthetics
- [ ] Page layout: full-width header with KPI, table below
- [ ] Loading skeleton states (Shadcn Skeleton)
- [ ] Error state for failed API calls
- [ ] Animations: staggered reveal on load (CSS animation-delay)

---

## Unit Tests (Phase 1)

### What to test
- `portfolioProcessor.ts` — core conversion logic:
  - Correct GBP value for non-GBP currency row
  - Correct GBP value for Stock Options row (Amount × stock price)
  - GBP rows pass through unchanged (rate = 1)
  - `totalGbp` excludes Stock Options rows
  - Rows with missing metadata symbol → handled gracefully (value = 0, no crash)

### Security risks to cover
| Risk | Test |
|---|---|
| **Sheets API key exposure** | Confirm no credentials appear in client bundle (check env var usage is server-only) |
| **Formula injection via sheet data** | Test that cell values starting with `=`, `+`, `-`, `@` are treated as strings, not evaluated |
| **Prototype pollution** | Test metadata lookup map handles symbols like `__proto__`, `constructor` safely |
| **NaN propagation** | Test that non-numeric Amount or metadata values don't silently corrupt totals |

---

## Awaiting Approval
> Phase 1 plan complete. Waiting for approval before writing any code.
