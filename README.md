# DataOrbit

**[Open DataOrbit — Live Demo](https://dataorbit-qaty.onrender.com/)**
**Turn Your Data Into Better Business Decisions.**

DataOrbit is a free retail analytics application. It turns sales lines into a dashboard, checks profitability and shows how assumptions change the result. Run it locally for private data. No accounts, paid keys or external analytics services are needed.

![Landing page](docs/home.png)

## Start on Windows
Use Python 3.12 and Node.js 22.12 or newer. From the extracted project directory, run these PowerShell commands.

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
npm.cmd ci
npm.cmd run build
.\.venv\Scripts\python.exe -m uvicorn api.main:app --host 127.0.0.1 --port 8021 --no-access-log
```

After starting the local server, open `http://127.0.0.1:8021` on that computer. On later starts only the last command is needed. Stop with Ctrl+C. If the Python launcher is unavailable, substitute the full path to a working Python 3.12 interpreter. On macOS or Linux use `python3.12`, `.venv/bin/python` and `npm` respectively. The ZIP also includes the production dist folder, so you may skip both npm commands unless changing the UI. For live editing start Uvicorn on port 8000 and run `npm run dev` in a second shell.

## Navigation
Open **Menu** to the left of the DataOrbit logo on the homepage or in the workspace. The navigation slides in from the left and includes Home, every tool, and the site sections. The top bar stays visible while you scroll. With no active dataset, opening a tool that needs data starts the synthetic demo. Select a link, click outside the panel, or press Escape to close it.

![DataOrbit navigation](docs/menu.png)

## Try it
1. Choose **Explore demo** for a synthetic two-year retail store. Change a region and select a metric to change the trend. Chart controls reveal tables and PNG downloads.
2. Open **Profit leaks** and check the travel mug. Compare a 10% unit cost reduction in **What-if simulator**. Saved comparisons reset on navigation or filter changes.
3. Choose **Forecasts** to compare predictions and daily errors. In **Data explorer** try “Top 5 products”. Use **Reports & exports** for the PDF.
4. To analyze real data choose **Upload data**, review the sheet and mappings, approve cleaning steps, then confirm. The first row must contain column names. Map total cost or unit cost correctly. Treat rates as fractions or use explicit percentage signs. Keep each dataset in one currency.
5. Use **Delete dataset** to end the session. The original file on your computer is unchanged.

The **Upload data** page shows the synthetic retail sample below the drop zone automatically. Preview the first eight rows, adjust column mappings and cleaning settings, or download the sample CSV. **Analyze sample** opens its dashboard. Previewing alone leaves your active dataset unchanged.

## Enter products without a spreadsheet
Choose **Add products** on the home page or **Product entries** in the workspace. Choose one currency for the list. Enter one line per product sale, using the same order ID for products sold together. Add an optional JPEG, PNG or WebP photo up to 5 MB. The form shows estimated line totals where the inputs permit them. A discount of 10 means 10%. Entering a line total overrides the computed amount.

**Add product** saves a line. The gallery opens full details and the table shows all columns. Use the pencil to edit a line or the bin to remove it. **Analyze products** takes a snapshot through the usual column review and cleaning steps. After edits, run it again to refresh the dashboard.

Product drafts and reduced-size photos use tab session storage, subject to browser quotas. Photos stay in the browser. Refreshing keeps saved entries. Closing the tab can lose the list. **Clear list** removes the local entries. **Delete dataset** separately removes the server-side analysis copy. Use cleaned CSV to keep a copy of the fields without images.

![Product entry form](docs/products.png)
![Animated sales and margin charts after scrolling](docs/margins.png)

## Implemented features
- [x] Manual product entry, optional photos, gallery and table with edit and delete controls
- [x] Rotating 3D globe, pause control and scroll-triggered profit margin chart with reduced-motion support
- [x] Responsive landing page, light and dark themes, synthetic demo and three supplied brand images
- [x] Drag-and-drop UTF-8 CSV, XLS and XLSX, worksheet preview and column mapping
- [x] Quality audit, side-by-side values by source line in before and after tables, optional cleaning, undo, reset and history during editing
- [x] SQL aggregates, unique orders, filters, monthly comparisons and interactive charts
- [x] Health components and coverage, loss detection and evidence-based recommendations
- [x] RFM groups, scenario comparisons, five question types, daily forecasts and baseline comparisons
- [x] PDF report, CSV summaries, cleaned CSV, segment, product, scenario and forecast downloads, PNG charts

![Business overview](docs/overview.png)
![Dark forecast view](docs/forecast.png)
<img src="docs/mobile.png" width="320" alt="Phone layout">

## Project map
```text
api/
  main.py         FastAPI request limits, routes, cleanup and static files
  schema.sql      SQLite session schema
  ingest.py       upload isolation, validation, aliases and parsing
  clean.py        Pandas transformations and quality scoring
  analysis.py     SQL and filter pipeline
  decisions.py    health, findings and simulation
  advanced.py     RFM, question templates and forecasting
  export.py       ReportLab PDF and CSV
  demo.py         seeded generator
src/              React, TypeScript, Tailwind, Plotly, CSS and globe rendering
public/           supplied branding and synthetic-retail.csv
tests/            pytest and Playwright
docs/             screenshots and internship notes
dist/             production browser build, generated by Vite
```

## Reproduce the checks
```powershell
.\.venv\Scripts\python.exe -m api.demo
.\.venv\Scripts\python.exe -m pytest -q
npm.cmd run build
# With the server on port 8021 and Microsoft Edge installed
npm.cmd run e2e
```
The browser test uses an isolated profile and refreshes the screenshots. To use bundled Chromium instead, run `npx playwright install chromium` and set `$env:BROWSER_CHANNEL="chromium"`. The Playwright script also accepts APP_URL. See [the internship guide](docs/Portfolio.md) for methods and verified results.

## Hosting and privacy
- Local loopback is the simplest free option. It runs while your process is active. No uploaded file is saved to disk by the application. The tab stores the access key and analysis settings. Only share exported files deliberately.
- For a portfolio demo, [Render Free web services](https://render.com/docs/free) support an application server. Use the Dockerfile, one instance and one worker. Free instances sleep after 15 idle minutes, can start slowly, have quotas and lose in-memory uploads when stopped. Only use synthetic data for a public demo. Static hosting alone cannot run FastAPI.
- The server holds at most 50 uploads totaling 64 MiB. Each file is limited to 8 MiB, 50,000 data rows, 100 columns and 600,000 cells. Access expires after one hour of inactivity or a restart. Deletion immediately revokes lookup. Requests already processing may finish. Local downloads remain on your computer.
- This is a single-process portfolio application. Before accepting confidential files over the internet add HTTPS, authentication, request throttling, resource-isolated parsers, monitoring and an independent security review. No public deployment was performed.

The brand artwork was supplied by the project owner. The globe uses bundled world-atlas Natural Earth geometry. Inter and Newsreader are self-hosted through Fontsource. All demo transaction data is generated locally.
