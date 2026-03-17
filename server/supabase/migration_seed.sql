-- ============================================================
-- Phase 5: Migration Seed
-- Seeds holdings from existing Google Sheets data.
-- Instructions:
--   1. Replace the example rows below with your actual sheet data.
--   2. Run this file in the Supabase SQL editor AFTER schema.sql.
-- ============================================================

-- ------------------------------------------------------------
-- Step 1: Seed all existing holdings from Google Sheets
-- Each row in your sheet becomes one row here.
-- Columns: institute, name, category, type, liquidity, face_value, currency, annual_growth
-- face_value: stable user-entered anchor — NOT necessarily the current value.
--   Cash/Investment/Real Estate: current balance or market value.
--   Stock Options: total grant value (current value derived from vested tranches in app layer).
--   Gilt: face value at maturity (current value derived from gilt_details in app layer).
--   Pension: last known pot value (current value derived from pension_investment_breakdown in app layer).
-- annual_growth: decimal (e.g. 0.07 = 7%), or NULL if not applicable
-- ------------------------------------------------------------
INSERT INTO holdings (institute, name, category, type, liquidity, face_value, currency, annual_growth)
VALUES
  -- liquidity: true = liquid, false = illiquid
  -- Cash accounts
  -- ('Monzo',    'Current Account',  'Cash', 'Cash',                  true,  5000,   'GBP', NULL),
  -- ('Barclays', 'Savings Account',  'Cash', 'Cash',                  true,  12000,  'GBP', 0.045),

  -- Investments
  -- ('Vanguard', 'S&P 500 ISA',      'Investment', 'Index Fund',      true,  20000,  'GBP', 0.07),

  -- Stock Options (face_value = total grant value; current value computed from vested tranches)
  -- ('Employer', 'ACME Corp Options','Stock Options', 'ACME',         false, 10000,  'USD', NULL),

  -- Real Estate (face_value = property value; will get a real_estate_details placeholder in Step 2)
  -- ('Property', 'London Flat',      'Real Estate', 'Property',       false, 300000, 'GBP', 0.03),

  -- Pensions (face_value = last known pot value; current value computed from pension_investment_breakdown)
  -- ('Employer', 'Workplace Pension','Pension', 'Defined Contribution', false, 45000, 'GBP', NULL),

  -- Gilts (face_value = face value at maturity; current value computed from gilt_details)
  -- ('UK Gov',   'Treasury Gilt',    'Gilt', 'Government Bond',       true,  5000,   'GBP', NULL)
  ;


-- ------------------------------------------------------------
-- Step 2: Create placeholder real_estate_details for all Real Estate holdings
-- monthly_rent_income is left NULL — fill it in via the web app or a subsequent UPDATE.
-- ------------------------------------------------------------
INSERT INTO real_estate_details (holding_id, monthly_rent_income)
SELECT id, NULL
FROM holdings
WHERE category = 'Real Estate';
