# Backlog

| # | Feature | Status | Phase | Notes |
|---|---------|--------|-------|-------|
| 1 | Supabase schema design & migration SQL | Done | 5 | `server/supabase/schema.sql` + `migration_seed.sql`. 5 tables: holdings, stock_option_tranches, real_estate_details, investment_breakdown, gilt_details. RLS enabled (authenticated only). FK indexes on all child tables. `updated_at` trigger on all tables. |
| 9 | Real Estate page | Done | 6 | `/real-estate` route. Reads from Supabase via service role key. Table with inline rent editing, annual rent KPI. Top nav bar added. |
| 2 | Supabase JS client integration in server | To Do | 6 | Replace/augment sheetsService.ts to read from Supabase |
| 3 | TypeScript types for new schema | To Do | 6 | Update types.ts to reflect new tables |
| 4 | Web app INSERT forms | To Do | 6 | Forms for stock option tranches, pension breakdown, gilt details, real estate rent |
| 5 | App-layer validation: allocation_pct sums to 100 | To Do | 6 | DB cannot enforce this — must validate in app on INSERT/UPDATE to investment_breakdown |
| 6 | Live stock price integration | To Do | 6 | Fetch current price via external API (Alpha Vantage / Finnhub) using holdings.name as ticker — for Stock Options current value computation |
| 7 | Replace Google Sheets FX rates with live API | To Do | TBD | Currently FX rates and stock prices come from the metadata worksheet. Replace with live APIs: Frankfurter (FX, free/no key) and Finnhub or Alpha Vantage (stock prices, using holdings.name as ticker). Affects portfolioProcessor.ts and the real-estate endpoint. |
| 8 | Per-category current value computation | To Do | 6 | portfolioProcessor.ts must derive current value per category: Stock Options from vested tranches + live price, Gilts from gilt_details math, Pension from breakdown allocations |
