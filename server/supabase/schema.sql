-- ============================================================
-- Phase 5: Supabase Schema
-- ============================================================

-- ------------------------------------------------------------
-- Trigger function: auto-update updated_at on row changes
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;


-- ------------------------------------------------------------
-- Table: holdings
-- Core table — mirrors existing Google Sheets rows
-- ------------------------------------------------------------
CREATE TABLE holdings (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  institute    TEXT        NOT NULL,
  name         TEXT        NOT NULL,
  category     TEXT        NOT NULL,  -- 'Cash', 'Stock Options', 'Real Estate', 'Pension', 'Investment', 'Gilt', etc.
  type         TEXT,
  liquidity    BOOLEAN,
  face_value   NUMERIC     NOT NULL DEFAULT 0,  -- see TODO.md for per-category semantics; current value is computed by app layer
  currency     TEXT        NOT NULL DEFAULT 'GBP',
  annual_growth NUMERIC,              -- null if not applicable
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TRIGGER holdings_set_updated_at
  BEFORE UPDATE ON holdings
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

ALTER TABLE holdings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "authenticated full access" ON holdings
  FOR ALL USING (auth.role() = 'authenticated');


-- ------------------------------------------------------------
-- Table: stock_option_tranches
-- Individual vesting chunks for a Stock Options holding
-- ------------------------------------------------------------
CREATE TABLE stock_option_tranches (
  id           UUID    PRIMARY KEY DEFAULT gen_random_uuid(),
  holding_id   UUID    NOT NULL REFERENCES holdings(id) ON DELETE CASCADE,
  num_shares   INTEGER NOT NULL,
  vesting_month INTEGER NOT NULL CHECK (vesting_month BETWEEN 1 AND 12),
  vesting_year  INTEGER NOT NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_stock_option_tranches_holding_id ON stock_option_tranches(holding_id);

CREATE TRIGGER stock_option_tranches_set_updated_at
  BEFORE UPDATE ON stock_option_tranches
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

ALTER TABLE stock_option_tranches ENABLE ROW LEVEL SECURITY;
CREATE POLICY "authenticated full access" ON stock_option_tranches
  FOR ALL USING (auth.role() = 'authenticated');


-- ------------------------------------------------------------
-- Table: real_estate_details
-- Rental income data for Real Estate holdings
-- ------------------------------------------------------------
CREATE TABLE real_estate_details (
  id                   UUID    PRIMARY KEY DEFAULT gen_random_uuid(),
  holding_id           UUID    NOT NULL UNIQUE REFERENCES holdings(id) ON DELETE CASCADE,
  monthly_rent_income  NUMERIC,            -- null until populated
  rent_currency        TEXT    NOT NULL DEFAULT 'GBP',
  created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_real_estate_details_holding_id ON real_estate_details(holding_id);

CREATE TRIGGER real_estate_details_set_updated_at
  BEFORE UPDATE ON real_estate_details
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

ALTER TABLE real_estate_details ENABLE ROW LEVEL SECURITY;
CREATE POLICY "authenticated full access" ON real_estate_details
  FOR ALL USING (auth.role() = 'authenticated');


-- ------------------------------------------------------------
-- Table: investment_breakdown
-- Stock/bond allocation breakdown for Pension/Investment holdings.
-- NOTE: allocation_pct values per holding_id should sum to 100.
--       This is NOT enforced at DB level — validate in the app layer.
-- Annual growth rate is stored on the parent holdings.annual_growth,
-- not here — query holdings to get it.
-- ------------------------------------------------------------
CREATE TABLE investment_breakdown (
  id             UUID    PRIMARY KEY DEFAULT gen_random_uuid(),
  holding_id     UUID    NOT NULL REFERENCES holdings(id) ON DELETE CASCADE,
  asset_type     TEXT    NOT NULL CHECK (asset_type IN ('stocks', 'bonds')),
  allocation_pct NUMERIC NOT NULL CHECK (allocation_pct BETWEEN 0 AND 100),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_investment_breakdown_holding_id ON investment_breakdown(holding_id);

CREATE TRIGGER investment_breakdown_set_updated_at
  BEFORE UPDATE ON investment_breakdown
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

ALTER TABLE investment_breakdown ENABLE ROW LEVEL SECURITY;
CREATE POLICY "authenticated full access" ON investment_breakdown
  FOR ALL USING (auth.role() = 'authenticated');


-- ------------------------------------------------------------
-- Table: gilt_details
-- Government bond (gilt) specific data
-- ------------------------------------------------------------
CREATE TABLE gilt_details (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  holding_id       UUID NOT NULL UNIQUE REFERENCES holdings(id) ON DELETE CASCADE,
  maturation_date  DATE NOT NULL,
  discount_rate    NUMERIC,      -- purchase discount as a percentage
  coupon_rate      NUMERIC,      -- annual coupon rate as a percentage
  coupon_frequency TEXT NOT NULL DEFAULT 'semi-annual'
                       CHECK (coupon_frequency IN ('annual', 'semi-annual', 'quarterly')),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_gilt_details_holding_id ON gilt_details(holding_id);

CREATE TRIGGER gilt_details_set_updated_at
  BEFORE UPDATE ON gilt_details
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

ALTER TABLE gilt_details ENABLE ROW LEVEL SECURITY;
CREATE POLICY "authenticated full access" ON gilt_details
  FOR ALL USING (auth.role() = 'authenticated');
