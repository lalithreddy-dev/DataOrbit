# DataOrbit | Internship guide

## Problem and objective
A shop owner with order-line exports needs to understand sales, losses and demand without maintaining formulas. The goal is to preserve the original, make assumptions visible and let the owner verify each finding with filtered data.

## Architecture
React sends a file body to FastAPI. The upload endpoint assigns a random access key, kept in session storage and sent in a request header. SQLite holds the raw bytes in memory. Parameterized lookups isolate each key. A timed sweep removes expired rows. Analysis reconstructs the chosen sheet, maps fields, applies approved transformations, filters lines and aggregates a separate in-memory sales table. Responses contain calculated values. Plotly renders the results and ReportLab generates the PDF. No model or training set persists after a forecast request.

## Cleaning and analysis
Pandas is a labeled table library. Column masks mark missing cells, whitespace, conflicting capitalization, invalid dates or numbers, formatting changes and numeric values outside Q1 − 3 × IQR to Q3 + 3 × IQR. IQR is Q3 minus Q1. Repeated complete lines flag every cell after the first occurrence. Quality equals 100 × unflagged cells / all cells. Overlapping flags count once. Suspicious rows are retained by default. Numeric parsing supports decimal points and grouped thousands. Negative quantities and amounts remain signed. Currency selection labels values without exchange conversion.

SQL GROUP BY gives one row per group. SUM ignores missing values. COUNT DISTINCT prevents a split order counting twice. NULLIF avoids an undefined division when the denominator is zero. The following examples use the normalized sales table in analysis.py.

```sql
SELECT product, SUM(revenue), SUM(profit)
FROM sales GROUP BY product ORDER BY SUM(revenue) DESC;

SELECT substr(date,1,7) AS month, COUNT(DISTINCT "order") AS orders,
       SUM(revenue) AS revenue
FROM sales WHERE date BETWEEN ? AND ? GROUP BY month ORDER BY month;

SELECT region, SUM(profit) AS result FROM sales
GROUP BY region HAVING SUM(profit) < 0;
```

Revenue falls back to units × price × (1 − discount). Total cost can come from unit cost × quantity or revenue less reported profit. Margin uses only rows with both profit and revenue. AOV excludes rows without identifiable orders. A hand calculation uses two lines of 18 and 20 and a refund of 10. Two IDs give revenue 28, cost 15, profit 13, margin 46.43% and AOV 14.

## Synthetic case study
The seeded generator produces 4,230 lines in 2025–26 across 15 products, five categories and five regions. The demo trims and normalizes case. It retains three suspected duplicate lines and 49 missing cells. The source quality score after these steps is 99%. Sales total $600,878.80 across 2,814 orders and 959 identified customers. Profit of $175,520.38 implies a 29.21% margin.

Running watch leads revenue. Travel mug generated $12,404 in revenue and lost $2,414. Check supplier cost and promotions before expanding that line. Overlapping product and region losses cannot be added. A cost reduction scenario holds other inputs fixed. On sales of 200 and variable cost of 100 a 10% cost cut raises profit from 100 to 110. Break-even rounds fixed expenses divided by contribution per unit up to the next whole unit.

The internal score is 88.5 with all five components available. Profitability, monthly growth, stability, repeat purchasing and product diversity carry equal weights. Missing dimensions are excluded, with coverage shown separately. The business owners should validate these thresholds for their sector.

RFM measures days since last order, distinct orders and total spend per customer. Apply inactivity over 180 days first, then at risk over 90, new within 30 days with one order, high positive spend at or above the 80th percentile, loyal at three or more orders, then occasional. The 213 at-risk accounts contributed 22.83% of eligible revenue. Compare response to an opt-in reminder against a control group before assigning credit.

## Forecast interpretation
NumPy builds trend and weekday features. Statsmodels fits ordinary least squares, which minimizes squared residuals. A trailing 28-day mean and repeating last week are competing baselines. Withhold the last max(14, horizon) days, compare daily MAE and RMSE using scikit-learn and refit the lowest-MAE method. Only training days enter the fit. The same holdout guides selection and error estimates, so a separate future evaluation would be more independent.

For the 30-day demo forecast the trailing mean wins at MAE 449.21 versus 459.48 for trend with weekday effects and 646.98 for weekly repetition. A flat forecast is appropriate here. The range uses the 90th percentile absolute holdout error and is descriptive. Missing days count as zero. A product with intermittent sales requires explicit confirmation for the lower coverage threshold. No reliable estimate is shown for short histories. The weekday chart helps examine weekly patterns. No annual seasonality, price elasticity or causal response is assumed.

## Manual sales entry
The browser can generate a quoted sales CSV from saved products. Entirely unused columns are omitted. Product photos are displayed from tab storage and excluded from the server request. The same mapping, filters and aggregation code handles both file uploads and manual entries. In the browser test a two-unit order at 100 each less 10% has revenue 180 and profit 80 at unit cost 50. An edited second line for 55 brings total revenue to 235. The UI also checks gallery and table layouts, editing, refresh, deletion, animation controls and scrolling to the margin chart.

## Verification and limits
23 pytest cases passed, including file formats, workbook selection, missing fields, returns, repeated records, zero denominators, date filters, simulated costs, score coverage, RFM, forecast splits, supported questions, export protection, expiry, deletion and 50,000 rows. The test client emitted an HTTPX deprecation warning. Vite reported the size of the lazy Plotly chunk. Edge browser checks covered landing and mobile views, filters, dark mode, forecasts, comparisons, questions, PDF download, upload and deletion. Screenshots are in this directory.

For manual review select a region, compare revenue with its grouped total, reset, inspect the loss evidence, and check that declining a duplicate removal leaves the source count unchanged. Test narrow viewports, theme contrast, keyboard focus and downloaded files before a new release.

Constraints include binary floating-point amounts, incomplete months, line-based cost assumptions, rule-based questions, session-only cleaning history and limited Unicode coverage of the PDF base fonts. Use this for exploratory analysis. Future improvements include rolling forecast validation, explicit holiday effects, multi-currency support, audited access controls, localized PDFs and decimal accounting reconciliation.
