# Phase 6: Real Estate Page — TODO

## Goal
Add a Real Estate page that reads from and writes to Supabase.
Main portfolio page is unchanged (still reads from Google Sheets).

---

## Plan

### Step 1: Server — Supabase client + new endpoints

#### 1a. Install dependency
```
npm install @supabase/supabase-js
```

#### 1b. Create `server/src/supabaseService.ts`
- Initialise Supabase client using `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` from `.env`
- Export two functions:
  - `getRealEstateHoldings()` — SELECT from `holdings` WHERE `category = 'Real Estate'`, LEFT JOIN `real_estate_details` on `holding_id`
  - `updateMonthlyRent(holdingId: string, monthlyRent: number)` — UPSERT into `real_estate_details`

#### 1c. Add endpoints to `server/src/index.ts`
- `GET /api/real-estate` → calls `getRealEstateHoldings()`, returns array
- `PATCH /api/real-estate/:id/rent` → body: `{ monthlyRent: number }`, calls `updateMonthlyRent()`, returns updated row

---

### Step 2: Server — types

Add to `server/src/types.ts`:
```ts
export interface RealEstateHolding {
  id: string;
  institute: string;
  name: string;
  face_value: number;
  currency: string;
  monthly_rent_income: number | null;
}
```

---

### Step 3: Client — routing

#### 3a. Install dependency
```
npm install react-router-dom
```

#### 3b. Update `client/src/main.tsx`
Wrap `<App>` in `<BrowserRouter>`.

#### 3c. Update `client/src/App.tsx`
Replace single-page render with `<Routes>`:
- `/` → existing portfolio content (extracted into `<PortfolioPage>` component)
- `/real-estate` → `<RealEstatePage>`

---

### Step 4: Client — NavBar

Create `client/src/components/NavBar.tsx`:
- Top nav bar, persistent across all pages
- Links: "Portfolio" (`/`) and "Real Estate" (`/real-estate`)
- Active link styled distinctly
- Rendered once in `App.tsx` above `<Routes>`

---

### Step 5: Client — Real Estate page

Create `client/src/pages/RealEstatePage.tsx`:

**KPI card:**
- Annual Rent Income = `SUM(monthly_rent_income) × 12`
- Shows `£0` / placeholder if no rent values are set yet

**Table columns:** Institute | Property | Value (face_value) | Monthly Rent | Annual Rent
- Monthly Rent cell: inline edit
  - Display mode: formatted value (or "—" if null)
  - Edit mode: number input, confirmed on blur or Enter, cancelled on Escape
  - On confirm: calls `PATCH /api/real-estate/:id/rent`, optimistically updates UI

#### 5a. Supporting files
- `client/src/api/realEstate.ts` — fetch + patch functions
- `client/src/hooks/useRealEstate.ts` — data fetching + mutation state
- Add `RealEstateHolding` type to `client/src/types.ts`

---

## Security Considerations
- `PATCH` endpoint validates that `monthlyRent` is a finite non-negative number before writing to Supabase
- Service role key stays server-side only — never exposed to the client
- No user input is interpolated into raw SQL (Supabase JS client uses parameterised queries)

---

## Files to Create
- [x] `server/src/supabaseService.ts`
- [x] `client/src/pages/RealEstatePage.tsx`
- [x] `client/src/components/NavBar.tsx`
- [x] `client/src/api/realEstate.ts`
- [x] `client/src/hooks/useRealEstate.ts`

## Files to Modify
- [x] `server/src/index.ts` — add 2 new endpoints
- [x] `server/src/types.ts` — add RealEstateHolding
- [x] `client/src/main.tsx` — add BrowserRouter
- [x] `client/src/App.tsx` — add Routes, NavBar, extract PortfolioPage
- [x] `client/src/types.ts` — add RealEstateHolding
