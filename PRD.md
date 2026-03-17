## Executive Summary
Web app that shows existing savings and investments with the option to see how the portfolio will change over time. 
## Tech Stack
-  Use the /webapp skill for tech stack
- There is no need for a database
- 
## Data
- The data will be in a Google sheet, the application should have environment variables that define:
	- Name of the service account json file to connect to google sheets
	- Sheet key
	- Data Worksheet name
	- Metadata worksheet name
-  All Amounts should be converted to GBP, if the Currency column is not GBP. Conversion rates are in the Metadata worksheet defined in the environment variable
- If a row has Category "Stock Option", find the stock symbol in the Type row and the current stock price in the Metadata worksheet based on the stock symbol (in Column A)
- The app should be read-only, no changes to the underlying sheet will be done

## Use Cases
The application should present several static and dynamic analytics options
-  Sortable table showing the portfolio. Do not include rows that have "Stock options" category
- Values should be shown in GBP after conversion (as defined in the Data section above)
- Pie chart showing the split between liquid and non-liquid assets
- Pie chart showing types of Pension related investments
- KPI showing total value of portfolio
- Ability to include/exclude the Real Estate assets in the total value KPI
- Ability to include/exclude Stock Options in the total value KPI
- What if analysis - Ability to see the impact of changes to the stock price 
- Ability to see the portfolio's growth YoY based on the Annual Growth column

## Phases
### Phase 1
-  Sortable table showing the data from the Google sheet with added row that shows the value after conversion to GBP
-  KPI showing total value of portfolio, excluding Stock Options
### Phase 2
- Ability to include/exclude the Real Estate assets in the total value KPI
- Ability to include/exclude Stock Options in the total value KPI
### Phase 3
- What if analysis - Ability to see the impact of changes to the stock price 
- Ability to see the portfolio's growth YoY based on the Annual Growth column
### Phase 4
- Refresh button that re-fetches data from the Google sheet
### Phase 5
Design a data model for Supabase that will support the following use cases
- Split the stock options to chunks that represent number of stocks and vesting month/year. The purpose is to be able to later show different metrics based on the vesting schedule
- Real Estate should include the monthly income from rent. The purpose is to be able to later show this as part of overall passive income
- Break down "Pension" - "Investment" line items to stocks and bonds with different return rate
- Add a new category - Gilt (governemt bond) with relevant data points - maturation date and discount and coupons
### Phase 6
Create separate page for Real Estate
- Show current Real Estate assets
- Allow to change the monthly rent
- Show KPI for annual rent income
- All data should come from supabase
- Add menu item to reach this page from the main page. There will be more menu items later
### Phase 7
Create a separate page for the stock options
- Show vesting schedule
- Show line chart showing cumulative value based on months and vesting schedule
- Show option to see impact of stock price changes (allow user to edit)
- Use Supabase as datasource for this page
### Phase 8
Create a separate page for Investments
- show list of investments with ability to modify the annual return
- Ability to save the changes back to supabase
- show split of stocks vs bonds in a pie chart
- show projection of total investment value 