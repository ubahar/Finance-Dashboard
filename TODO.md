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
