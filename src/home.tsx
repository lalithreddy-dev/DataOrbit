import { useState, useEffect } from "react";
import {
  ArrowRight,
  Upload,
  ShieldCheck,
  Check,
  CirclePlay,
  Sparkle,
  ChartSpline,
  ScanSearch,
  SlidersHorizontal,
  ChevronDown,
  FileChartColumn,
  UsersRound,
  Activity,
} from "lucide-react";
import { Brand, Theme, api, defaults } from "./common";
import Globe from "./globe";
import { Dashboard, Row } from "./charts";
const links = ["Features", "How it works", "Privacy", "FAQ"];
export const demoSettings = { ...defaults, rules: ["trim", "case"] };
const features = [
  [
    ChartSpline,
    "Interactive dashboards",
    "Track sales and margins by month, product, category and region.",
  ],
  [
    ScanSearch,
    "Profit leak detection",
    "Find loss-making products and check the numbers behind a warning.",
  ],
  [
    Activity,
    "Demand forecasting",
    "Compare forecasts with actual sales from a held-out period.",
  ],
  [
    UsersRound,
    "Customer segments",
    "See how often customers return and how much they spend.",
  ],
  [
    SlidersHorizontal,
    "What-if simulator",
    "Compare a new price, lower costs or a different sales volume.",
  ],
  [
    FileChartColumn,
    "Shareable reports",
    "Download a PDF summary, a clean spreadsheet or individual charts.",
  ],
] as const;
export function Home({
  demo,
  active,
  navigation,
}: {
  demo: () => void;
  active: boolean;
  navigation: React.ReactNode;
}) {
  const [result, set] = useState<Row>(),
    [range, select] = useState(24),
    [error, fail] = useState("");
  useEffect(() => {
    let live = true;
    api("analyze", "demo", {
      ...demoSettings,
      filters:
        range === 24
          ? {}
          : { start: range === 6 ? "2026-07-01" : "2026-01-01" },
    })
      .then((r) => live && set(r))
      .catch((e) => live && fail(e.message));
    return () => {
      live = false;
    };
  }, [range]);
  return (
    <div className="home" id="home">
      <header>
        <div className="wrap nav">
          {navigation}
          <nav aria-label="Quick links">
            <a className="products-link" href="#products">
              Add products
            </a>
            {links.map((l) => (
              <a key={l} href={"#" + l.replaceAll(" ", "-")}>
                {l}
              </a>
            ))}
          </nav>
          <div className="actions">
            <Theme />
            <a href={active ? "#overview" : "#upload"} className="btn primary">
              {active ? "Workspace" : "Get started"} <ArrowRight />
            </a>
          </div>
        </div>
      </header>
      <div className="hero">
        <svg
          className="silk"
          viewBox="0 0 1600 740"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="silkInk">
              <stop stopColor="#408ff7" />
              <stop offset=".33" stopColor="#4685ba" stopOpacity=".22" />
              <stop offset=".72" stopColor="#eac281" />
              <stop offset="1" stopColor="#fff3d4" />
            </linearGradient>
          </defs>
          {Array.from({ length: 28 }, (_, i) => (
            <path
              key={i}
              d={`M-40 ${430 + i * 10} C 270 ${770 + i * 3} 610 ${671 - i * 13} 945 ${490 + i * 4} S 1420 ${390 - i * 7} 1640 ${120 + i * 10}`}
              fill="none"
              stroke="url(#silkInk)"
              strokeWidth=".85"
              opacity={0.12 + i * 0.006}
            />
          ))}
        </svg>
        <div className="wrap stage">
          <Globe />
          <div className="pitch">
            <div className="eyebrow">
              <Sparkle />
              Business intelligence
            </div>
            <h1>
              Turn your data into
              <br />
              better business
              <br />
              <span>decisions.</span>
            </h1>
            <p>
              Track sales, profit margins and demand. Upload a spreadsheet or
              enter products with photos.
            </p>
            <div className="actions">
              <a className="btn primary" href="#upload">
                <Upload />
                Upload your data
              </a>
              <button className="btn outline" onClick={demo}>
                <CirclePlay />
                Explore demo
              </button>
            </div>
            <div className="trust">
              <span>
                <Check />
                Free forever
              </span>
              <span>
                <Check />
                No sign-up
              </span>
              <span>
                <ShieldCheck />
                Private by design
              </span>
            </div>
          </div>
        </div>
      </div>
      <div className="wrap overlap">
        {result ? (
          <Dashboard
            preview
            expand={demo}
            onRange={select}
            result={result}
            currency="USD"
          />
        ) : (
          <div className="preview">
            {error || "Preparing the synthetic dashboard…"}
          </div>
        )}
      </div>
      <section className="wrap block" id="Features">
        <small>Features</small>
        <h2>Understand what drives your business</h2>
        <div className="tiles">
          {features.map(([Icon, name, desc]) => (
            <article key={name} className="panel">
              <Icon />
              <h3>{name}</h3>
              <p>{desc}</p>
            </article>
          ))}
        </div>
      </section>
      <section className="wrap block steps" id="How-it-works">
        <div>
          <small>How it works</small>
          <h2>From spreadsheet to action</h2>
          {[
            "Upload a CSV or Excel workbook and choose a sheet.",
            "Review column matches and approve cleaning steps.",
            "Explore findings and download your business report.",
          ].map((s, i) => (
            <p key={i}>
              <b>{i + 1}</b>
              {s}
            </p>
          ))}
          <a className="btn primary" href="#upload">
            Get started <ArrowRight />
          </a>
        </div>
        <div
          className="banner"
          role="img"
          aria-label="DataOrbit brand illustration with a fictional laptop dashboard"
        />
      </section>
      <div id="Privacy" className="wrap panel privacy">
        <ShieldCheck />
        <div>
          <h2>Your data stays private</h2>
          <p>
            Files are processed in memory on the server running DataOrbit. On a
            local installation that’s your own computer. Delete your dataset
            anytime. Inactive files expire after one hour. Manually entered
            products and their photos remain in this tab until cleared or
            closed. No external AI services receive your data.
          </p>
        </div>
      </div>
      <section id="FAQ" className="wrap block faq">
        <small>FAQ</small>
        <h2>Frequently asked questions</h2>
        {[
          [
            "Is DataOrbit really free?",
            "Yes. Every analysis and export is included without registration.",
          ],
          [
            "What should I upload?",
            "Use one record per line in a UTF-8 CSV, XLS or XLSX file. Start with dates and revenue. Add costs, quantities and IDs for deeper analysis.",
          ],
          [
            "Can I explore without a file?",
            "Choose Explore demo for a synthetic retail shop with two years of order history.",
          ],
          [
            "How reliable are the forecasts?",
            "Forecasts compare daily models on unseen recent observations. You can inspect their errors and ranges. Sparse history disables forecasts.",
          ],
        ].map(([q, a]) => (
          <details key={q}>
            <summary>
              {q}
              <ChevronDown />
            </summary>
            <p>{a}</p>
          </details>
        ))}
      </section>
      <footer>
        <div className="wrap row">
          <Brand />
          <a href="#home">Back to top ↑</a>
        </div>
      </footer>
    </div>
  );
}
