# Phase 5: Supabase Schema Design & Migration — TODO

## Goal
Create SQL files to define the Supabase schema and seed existing Google Sheets data into it.
Schema must support both SELECT (viewing) and INSERT/UPDATE (web app writes) from day one.

## Deliverables
1. `server/supabase/schema.sql` — creates all 5 tables, trigger, indexes, and RLS policies
2. `server/supabase/migration_seed.sql` — seeds holdings from Google Sheets data + real_estate_details placeholders

---

## Key Design Decision: `face_value` vs `amount`

`holdings.amount` (from Google Sheets) has been renamed to `holdings.face_value`.

**Why:** current value cannot always be read directly from a single column — for some types it must
be computed from detail table data at query time. Calling it `amount` was ambiguous.
`face_value` is the stable, user-entered anchor. Current value is always derived by the app layer.

### Semantics of `face_value` per category

| Category | What `face_value` stores | How current value is computed |
|---|---|---|
| Cash | Current balance (entered/synced) | = face_value directly |
| Investment | Last known market value | = face_value (or via annual_growth projection) |
| Pension | Last known pot value | Derived from `investment_breakdown` allocations + return rates |
| Stock Options | Total grant value at strike | Derived from vested tranches in `stock_option_tranches` (vesting_date ≤ today) |
| Real Estate | Property value | = face_value (rental income is separate in `real_estate_details`) |
| Gilt | Face value at maturity | Derived from `gilt_details` (discount_rate, coupon_rate, maturation_date) |

**App-layer responsibility:** `portfolioProcessor.ts` must compute current value per category using
the detail tables. `face_value` is never the current value for Gilts or Stock Options.

---

## Plan

### Step 1: Create `schema.sql`

#### 1a. `updated_at` trigger function
Define once, reuse on every table:
```sql
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
```

#### 1b. Tables (in dependency order)

1. `holdings` — core table, `amount` renamed to `face_value`
   - `updated_at` trigger attached
2. `stock_option_tranches` — vesting schedule per holding (FK → holdings, CASCADE)
   - `updated_at` + trigger
   - Index on `holding_id`
3. `real_estate_details` — rental income per Real Estate holding (FK → holdings, UNIQUE, CASCADE)
   - `updated_at` + trigger
   - Index on `holding_id`
4. `investment_breakdown` — stock/bond allocation per Pension/Investment holding (FK → holdings, CASCADE)
   - `updated_at` + trigger
   - Index on `holding_id`
   - NOTE: no DB-level constraint that allocations sum to 100% — app layer must validate on INSERT/UPDATE
5. `gilt_details` — gilt-specific data per Gilt holding (FK → holdings, UNIQUE, CASCADE)
   - `updated_at` + trigger
   - Index on `holding_id`

#### 1c. CHECK constraints
- `stock_option_tranches.vesting_month BETWEEN 1 AND 12`
- `investment_breakdown.asset_type IN ('stocks', 'bonds')`
- `investment_breakdown.allocation_pct BETWEEN 0 AND 100`
- `gilt_details.coupon_frequency IN ('annual', 'semi-annual', 'quarterly')`

#### 1d. RLS policies (single-user)
Single-user app: enable RLS on all tables but allow full access for authenticated users only.
Unauthenticated requests are blocked by default.

```sql
ALTER TABLE holdings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "authenticated full access" ON holdings
  FOR ALL USING (auth.role() = 'authenticated');
-- repeat for all 5 tables
```

---

### Step 2: Create `migration_seed.sql`
- INSERT template with commented example rows using `face_value` column name
- Auto-insert `real_estate_details` placeholder rows (monthly_rent_income = NULL) via SELECT for all Real Estate holdings

---

## Security Considerations
- CHECK constraints enforce valid enum values at DB level
- FK + ON DELETE CASCADE prevents orphaned child records
- UUID PKs avoid sequential ID enumeration
- RLS blocks unauthenticated access to all tables
- Single-user: no user_id column needed — auth.role() check is sufficient
- `allocation_pct` sum-to-100 is NOT enforced at DB level → app layer must validate

---

## What is NOT in scope for this phase
- Supabase JS client integration in Node.js server (future phase)
- TypeScript type updates to reflect new schema (future phase)
- App-layer current value computation logic per category (future phase — portfolioProcessor.ts)
- App-layer validation of allocation_pct sum (future phase)

---

## Files to Create
- [x] `server/supabase/schema.sql`
- [x] `server/supabase/migration_seed.sql`
