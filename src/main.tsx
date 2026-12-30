import { Products } from "./products";
import "./products.css";
import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Package,
  X,
  FileUp,
  LayoutDashboard,
  Trash2,
  HeartPulse,
  SlidersHorizontal,
  ChartSpline,
  ScanSearch,
  Lightbulb,
  UsersRound,
  Search,
  FileChartColumn,
  BrushCleaning,
  Home as House,
  ChevronRight,
  RotateCcw,
} from "lucide-react";
import "@fontsource-variable/inter/index.css";
import "./styles.css";
import "./brand.css";
import { Navigation } from "./navigation";
import { Theme, api, defaults, Upload, Settings, Info } from "./common";
import { Home, demoSettings } from "./home";
import { Studio, SampleStudio } from "./studio";
import { Dashboard, Row } from "./charts";
import {
  Health,
  Insights,
  Customers,
  Forecast,
  Reports,
  Explorer,
  Simulator,
} from "./tools";
const pages = [
  ["overview", "Business overview", LayoutDashboard],
  ["products", "Product entries", Package],
  ["health", "Business health", HeartPulse],
  ["leaks", "Profit leaks", ScanSearch],
  ["recommendations", "Recommendations", Lightbulb],
  ["forecast", "Forecasts", ChartSpline],
  ["customers", "Customers", UsersRound],
  ["simulator", "What-if simulator", SlidersHorizontal],
  ["explorer", "Data explorer", Search],
  ["reports", "Reports & exports", FileChartColumn],
  ["studio", "Cleaning studio", BrushCleaning],
  ["upload", "Upload data", FileUp],
] as const;
const current = () => location.hash.slice(1) || "home";
const goto = (key: string) => {
  location.hash = key;
};
document.documentElement.classList.toggle(
  "dark",
  localStorage.theme === "dark",
);
function App() {
  const [page, view] = useState(current),
    [busy, wait] = useState(false),
    [error, fail] = useState("");
  const [token, identify] = useState(sessionStorage.active || ""),
    [s, configure] = useState<Settings>(
      () => JSON.parse(sessionStorage.settings || "null") || defaults,
    ),
    [info, describe] = useState<Info>(),
    [r, update] = useState<Row>(),
    [loading, load] = useState(false);
  const title = pages.find(([k]) => page === k)?.[1],
    analysis =
      !!title && page !== "products" && page !== "upload" && page !== "studio";
  useEffect(() => {
    function route() {
      view(current());
      fail("");
      window.scrollTo(0, 0);
      requestAnimationFrame(() =>
        document.getElementById(current())?.scrollIntoView(),
      );
    }
    window.addEventListener("hashchange", route);
    if (!title) route();
    return () => window.removeEventListener("hashchange", route);
  }, []);
  useEffect(() => {
    sessionStorage.active = token;
    sessionStorage.settings = JSON.stringify(s);
  }, [token, s]);
  useEffect(() => {
    document.title = (title ? title + " · " : "") + "DataOrbit";
    if (!title || page === "upload" || page === "products") return;
    if (!token) {
      goto("upload");
      return;
    }
    let live = true;
    if (analysis) {
      load(true);
      fail("");
      update(undefined);
      api("analyze", token, s)
        .then((a) => live && update(a))
        .catch((e) => live && fail(e.message))
        .finally(() => live && load(false));
    } else if (!info)
      run(async () => {
        const v = await api("preview", token, s);
        describe(v);
        if (!Object.keys(s.mapping).length)
          configure({ ...s, mapping: v.mapping });
      });
    return () => {
      live = false;
    };
  }, [analysis, token, s, page === "studio", !!info]);
  async function run(f: () => Promise<any>) {
    wait(true);
    fail("");
    try {
      await f();
    } catch (e) {
      fail((e as Error).message);
    } finally {
      wait(false);
    }
  }
  function startDemo(
    settings: Settings = demoSettings,
    destination = "overview",
  ) {
    if (
      token &&
      token !== "demo" &&
      !confirm("Switching to the demo will delete the active upload. Continue?")
    )
      return;
    run(async () => {
      if (token && token !== "demo") await api("delete", token);
      identify("demo");
      describe(undefined);
      configure(settings);
      goto(destination);
    });
  }
  function upload(file: File, currency = "USD") {
    if (file.size > 8 * 1024 ** 2) {
      fail("Choose a file up to 8 MB.");
      return;
    }
    if (
      token &&
      token !== "demo" &&
      !confirm(
        "Replace and delete the current upload after successful validation?",
      )
    )
      return;
    run(async () => {
      const v = await api("upload", "new", {}, file);
      if (token && token !== "demo") await api("delete", token);
      describe(v);
      identify(v.token);
      configure({
        ...defaults,
        currency,
        sheet: v.sheet || 0,
        mapping: v.mapping,
      });
      goto("studio");
    });
  }
  function remove() {
    if (!confirm("Remove the active dataset and clear your selection?")) return;
    run(async () => {
      await api("delete", token);
      identify("");
      describe(undefined);
      configure(defaults);
      update(undefined);
      goto("upload");
    });
  }
  const navigation = (
    <Navigation
      pages={pages}
      page={page}
      token={token}
      demo={(destination) => startDemo(demoSettings, destination)}
      remove={remove}
    />
  );
  const props = { r: r!, s, token, run };
  const filters = s.filters;
  const filter = (k: string, v: string) =>
    configure({ ...s, filters: { ...filters, [k]: v } });
  return (
    <>
      {!title ? (
        <Home
          active={!!token}
          demo={() => startDemo()}
          navigation={navigation}
        />
      ) : (
        <div className="workspace">
          {navigation}
          <aside>
            <a href="#home">
              <House />
              Home
            </a>
            <small>Workspace</small>
            {pages
              .filter(([k]) => token || k === "upload" || k === "products")
              .map(([k, name, Icon]) => (
                <a key={k} className={k === page ? "here" : ""} href={"#" + k}>
                  <Icon />
                  {name}
                </a>
              ))}
            {!token ? (
              <button onClick={() => startDemo()}>
                <ChartSpline />
                Explore demo
              </button>
            ) : (
              <button className="remove" onClick={remove}>
                <Trash2 />
                {token === "demo" ? "Exit demo" : "Delete dataset"}
              </button>
            )}
          </aside>
          <main>
            <div className="topbar">
              <a href="#home">DataOrbit</a>
              <ChevronRight />
              <b>{title}</b>
              <div className="grow" />
              {token === "demo" && page !== "products" && (
                <span className="badge">
                  <i />
                  Synthetic demo
                </span>
              )}
              <Theme />
            </div>
            <div className="content">
              {page === "products" ? (
                <Products analyze={upload} />
              ) : page === "upload" ? (
                <Upload open={upload}>
                  <SampleStudio
                    settings={demoSettings}
                    apply={startDemo}
                    run={run}
                  />
                </Upload>
              ) : page === "studio" ? (
                info && (
                  <Studio
                    key={token + s.sheet}
                    info={info}
                    settings={s}
                    token={token}
                    run={run}
                    apply={(x) => {
                      configure(x);
                      goto("overview");
                    }}
                    sheet={(i) =>
                      run(async () => {
                        const a = await api("preview", token, { sheet: i });
                        describe(a);
                        configure({
                          ...defaults,
                          sheet: i,
                          mapping: a.mapping,
                        });
                      })
                    }
                  />
                )
              ) : (
                <>
                  <div className="row heading">
                    <div>
                      <h1>{title}</h1>
                      <span>
                        {r?.period?.length
                          ? r.period.join(" — ")
                          : "Selected dataset"}{" "}
                        · {s.currency}
                      </span>
                    </div>
                    {page !== "reports" && (
                      <a className="btn primary" href="#reports">
                        <FileChartColumn />
                        Export report
                      </a>
                    )}
                  </div>
                  {(r || Object.keys(filters).length > 0) && (
                    <div className="filters">
                      {["start", "end"].map((k, i) => (
                        <label key={k}>
                          {i ? "To" : "From"}
                          <input
                            type="date"
                            value={filters[k] || ""}
                            onChange={(e) => filter(k, e.target.value)}
                          />
                        </label>
                      ))}
                      {["product", "category", "region"].map((k) => (
                        <label key={k}>
                          {k}
                          <select
                            value={filters[k] || ""}
                            onChange={(e) => filter(k, e.target.value)}
                          >
                            <option value="">All</option>
                            {(r?.options[k] || [filters[k]])
                              .filter(Boolean)
                              .map((v: string) => (
                                <option key={v}>{v}</option>
                              ))}
                          </select>
                        </label>
                      ))}
                      <button
                        className="btn"
                        onClick={() => configure({ ...s, filters: {} })}
                      >
                        <RotateCcw />
                        Reset
                      </button>
                    </div>
                  )}
                  {loading ? (
                    <div className="loader">Analyzing your data…</div>
                  ) : (
                    r &&
                    (!r.rows ? (
                      <section className="panel">
                        No rows match. Reset filters or check the date range.
                      </section>
                    ) : (
                      <div key={page}>
                        {page === "overview" && (
                          <Dashboard result={r} currency={s.currency} />
                        )}
                        {page === "health" && <Health r={r} />}
                        {["leaks", "recommendations"].includes(page) && (
                          <Insights r={r} s={s} leaks={page === "leaks"} />
                        )}
                        {page === "customers" && <Customers {...props} />}
                        {page === "forecast" && <Forecast {...props} />}
                        {page === "reports" && <Reports {...props} />}
                        {page === "explorer" && <Explorer {...props} />}
                        {page === "simulator" && <Simulator {...props} />}
                      </div>
                    ))
                  )}
                </>
              )}
            </div>
          </main>
        </div>
      )}
      {busy && (
        <div className="loading">
          <div className="panel loader">Processing…</div>
        </div>
      )}
      {error && (
        <div role="alert" className="alert">
          {error}
          <button
            className="icon"
            aria-label="Dismiss"
            onClick={() => fail("")}
          >
            <X />
          </button>
        </div>
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
