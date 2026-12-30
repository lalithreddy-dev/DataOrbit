import { useEffect, useRef, useState } from "react";
import {
  Download,
  TrendingUp,
  TrendingDown,
  Wallet,
  ShoppingBag,
  Users,
  ChartNoAxesCombined,
  CalendarDays,
  ChevronDown,
  Maximize2,
  Table2,
  ChartSpline,
} from "lucide-react";
import { Table, labels } from "./common";
export type Row = Record<string, any>;
export function fmt(v: any, key = "", currency = "USD") {
  if (v == null) return "—";
  if (typeof v != "number") return v;
  if (["growth", "margin", "yoy", "share"].includes(key))
    return v.toFixed(1) + "%";
  const money = ["profit", "revenue", "cost", "aov", "monetary"].includes(key);
  return new Intl.NumberFormat("en-US", {
    style: money ? "currency" : "decimal",
    currency,
    maximumFractionDigits: money ? 2 : 1,
    minimumFractionDigits: money && currency !== "JPY" ? 2 : 0,
  }).format(v);
}
// Start at the baseline when a graph enters the viewport. Geometry and data stay intact.
function revealLines(root: Element, traces: Element[]) {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  if (!traces.length || !("IntersectionObserver" in window)) return () => {};
  const motions = traces.map((trace, i) => {
    const motion = trace.animate(
      [
        {
          clipPath: "inset(-12% 100% -12% -12%)",
          transform: "scaleY(.02)",
          transformOrigin: "center bottom",
          transformBox: "fill-box",
        },
        {
          clipPath: "inset(-12% -12% -12% -12%)",
          transform: "scaleY(1)",
          transformOrigin: "center bottom",
          transformBox: "fill-box",
        },
      ],
      {
        duration: 1250,
        delay: i * 90,
        fill: "backwards",
        easing: "cubic-bezier(.19,.64,.32,1)",
      },
    );
    motion.pause();
    return motion;
  });
  let entered = false;
  function sync() {
    for (const m of motions) {
      if (reduced.matches) {
        m.finish();
        continue;
      }
      if (entered) {
        m.play();
      } else {
        m.pause();
        m.currentTime = 0;
      }
    }
  }
  const observer = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) entered = false;
      else if (entry.intersectionRatio >= 0.14) entered = true;
      else return;
      sync();
    },
    { threshold: [0, 0.14] },
  );
  observer.observe(root);
  reduced.addEventListener("change", sync);
  sync();
  return () => {
    observer.disconnect();
    reduced.removeEventListener("change", sync);
    motions.forEach((m) => m.cancel());
  };
}
let plotter: any;
export function Chart({
  title,
  data,
  keys = ["revenue"],
  type = "bar",
  currency = "USD",
  height = 275,
}: {
  title: string;
  data: Row[];
  keys?: string[];
  type?: string;
  currency?: string;
  height?: number;
}) {
  const ref = useRef<HTMLDivElement>(null),
    [table, show] = useState(false),
    [ready, set] = useState(false);
  const valid = keys.filter((k) => data.some((r) => r[k] != null));
  const json = JSON.stringify([data, keys, type, currency]);
  useEffect(() => {
    const el = ref.current;
    if (!el || !valid.length || table) return;
    let live = true;
    let stopMotion = () => {};
    set(false);
    async function render() {
      const Plotly = (plotter = (await import("plotly.js-basic-dist-min"))
        .default);
      if (!live || !el) return;
      const styles = getComputedStyle(el);
      const traces = valid.map((k, i) => {
        const color =
          k === "margin"
            ? styles.getPropertyValue("--margin").trim()
            : ["#296cde", "#00ad90", "#9175dc", "#d59243"][i];
        return {
          type: type === "bar" ? "bar" : "scatter",
          mode: "lines+markers",
          x: data.map((r) => String(r.name).replaceAll("<", "&lt;")),
          y: data.map((r) => r[k]),
          name: labels[k] || k,
          fill: i === 0 && type === "area" ? "tozeroy" : "none",
          fillcolor:
            k === "margin" ? "rgba(196,150,75,0.11)" : "rgba(41,125,255,0.08)",
          marker: { color, size: 5 },
          line: { width: 2.8, color },
          hovertemplate:
            "%{y:,.2f}" +
            (k === "margin" ? "%" : "") +
            "<extra>" +
            (labels[k] || k) +
            "</extra>",
        };
      });
      await Plotly.react(
        el,
        traces,
        {
          height,
          paper_bgcolor: "transparent",
          plot_bgcolor: "transparent",
          hovermode: "x unified",
          dragmode: false,
          margin: { t: 10, l: 45, r: 16, b: 40 },
          font: {
            family: "Inter Variable, sans-serif",
            color: styles.getPropertyValue("--muted"),
            size: 11,
          },
          showlegend: valid.length > 1,
          legend: { orientation: "h", y: -0.25 },
          xaxis: {
            type: "category",
            automargin: true,
            nticks: 9,
            showgrid: false,
          },
          yaxis: {
            gridcolor: styles.getPropertyValue("--line"),
            zerolinecolor: styles.getPropertyValue("--line"),
            automargin: true,
            ticksuffix: valid[0] === "margin" ? "%" : "",
            tickprefix: ["revenue", "cost", "profit"].includes(valid[0])
              ? ({ USD: "$", INR: "₹", EUR: "€", GBP: "£" } as Row)[currency] ||
                ""
              : "",
          },
        },
        { displayModeBar: false, responsive: true, scrollZoom: false },
      );
      if (live) {
        stopMotion();
        if (type !== "bar")
          stopMotion = revealLines(
            el,
            Array.from(el.querySelectorAll(".scatterlayer .trace")),
          );
        set(true);
      }
    }
    render();
    const ro = new ResizeObserver(() => {
      if (live && plotter && el.clientWidth && el.querySelector("svg"))
        plotter.Plots.resize(el).catch(() => {});
    });
    ro.observe(el);
    const mo = new MutationObserver(render);
    mo.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });
    return () => {
      live = false;
      stopMotion();
      ro.disconnect();
      mo.disconnect();
      if (plotter && el.querySelector("svg")) plotter.purge(el);
    };
  }, [json, table]);
  return (
    <section className="panel chart">
      <div className="row">
        <h3>{title}</h3>
        {!!valid.length && (
          <div className="flex">
            <button
              aria-label={table ? "Show chart" : "Show data table"}
              className="icon"
              onClick={() => show(!table)}
            >
              {table ? <ChartSpline /> : <Table2 />}
            </button>
            {!table && (
              <button
                className="icon"
                aria-label="Download chart PNG"
                disabled={!ready}
                onClick={() =>
                  plotter.downloadImage(ref.current, {
                    format: "png",
                    filename: title,
                    width: 1150,
                    height: 600,
                  })
                }
              >
                <Download />
              </button>
            )}
          </div>
        )}
      </div>
      {!valid.length ? (
        <p>
          Map the relevant columns and include matching rows to see this chart.
        </p>
      ) : table ? (
        <Table
          headers={["Group", ...valid.map((k) => labels[k] || k)]}
          rows={data.map((r) => [
            r.name,
            ...valid.map((k) => fmt(r[k], k, currency)),
          ])}
        />
      ) : (
        <div
          ref={ref}
          role="img"
          aria-label={title}
          style={{ minHeight: height }}
        />
      )}
    </section>
  );
}
function Spark({
  values,
  color,
  id,
}: {
  values: number[];
  color: string;
  id: string;
}) {
  const graphic = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const el = graphic.current;
    if (el) return revealLines(el.parentElement!, [el]);
  }, [values.join(",")]);
  if (values.length < 2) return null;
  const low = Math.min(...values),
    range = Math.max(...values) - low || 1;
  const line = values.map((v, i) => [
    (i * 115) / (values.length - 1),
    38 - (32 * (v - low)) / range,
  ]);
  let d = "M" + line[0].join(",");
  line.slice(1).forEach(([x, y], i) => {
    const [u, v] = line[i],
      a = (u + x) / 2;
    d += " C" + [a, v, a, y, x, y].join(" ");
  });
  return (
    <svg ref={graphic} viewBox="-2 0 120 50" className="spark">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop stopColor={color} stopOpacity=".24" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={d + " V50 H0 Z"} fill={"url(#" + id + ")"} />
      <path
        d={d}
        stroke={color}
        fill="none"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </svg>
  );
}
export function Dashboard({
  result,
  currency,
  preview = false,
  expand,
  onRange,
}: {
  onRange?: (n: number) => void;
  result: Row;
  currency: string;
  preview?: boolean;
  expand?: () => void;
}) {
  const [focus, set] = useState("revenue"),
    [range, select] = useState(24);
  const { total, groups, period, coverage, rows } = result;
  const months: Row[] = groups.month,
    shown = preview ? months.slice(-range) : months;
  const metrics = ["revenue", "profit", "orders", "customers"];
  const icons = [Wallet, ChartNoAxesCombined, ShoppingBag, Users];
  const colors = ["#286cde", "#009e85", "#7466cc", "#b8833c"];
  const money = (k: string) => fmt(total[k], k, currency);
  const [detail, toggle] = useState(false);
  return (
    <div className={preview ? "preview" : "dashboard"}>
      {preview && (
        <div className="row previewHead">
          <div className="flex items-center gap-3 flex-wrap">
            <h2>Business overview</h2>
            <span className="badge">
              <i />
              Synthetic demo
            </span>
          </div>
          <div className="flex gap-2">
            <label className="select">
              <CalendarDays />
              <select
                aria-label="Preview period"
                value={range}
                onChange={(e) => {
                  select(+e.target.value);
                  onRange?.(+e.target.value);
                }}
              >
                {[6, 12, 24].map((n) => (
                  <option key={n} value={n}>
                    {n === 24 ? "All dates" : "Last " + n + " months"}
                  </option>
                ))}
              </select>
              <ChevronDown />
            </label>
            <button
              className="btn square"
              aria-label="Open full dashboard"
              onClick={expand}
            >
              <Maximize2 />
            </button>
          </div>
        </div>
      )}
      <div className="metrics">
        {metrics.map((k, i) => {
          const Icon = icons[i],
            color = colors[i],
            latest = months.at(-1)?.[k],
            prev = months.at(-2)?.[k],
            change =
              prev > 0 && latest != null && months.at(-1)?.growth != null
                ? (latest / prev - 1) * 100
                : null;
          return (
            <button
              key={k}
              style={{ "--accent": color } as React.CSSProperties}
              className={"metric " + (detail && focus === k ? "active" : "")}
              onClick={() => {
                set(k);
                toggle(true);
              }}
            >
              <span className="metriclabel">
                <span>
                  <Icon />
                </span>
                {
                  [
                    "Total revenue",
                    "Total profit",
                    "Total orders",
                    "Customers",
                  ][i]
                }
              </span>
              <strong>{money(k)}</strong>
              <div className="tiny">
                {change != null ? (
                  <>
                    <b className={change >= 0 ? "up" : "down"}>
                      {change >= 0 ? <TrendingUp /> : <TrendingDown />}
                      {Math.abs(change).toFixed(1)}%
                    </b>{" "}
                    MoM
                  </>
                ) : total[k] == null ? (
                  "Field unavailable"
                ) : (
                  "Selected period"
                )}
              </div>
              <Spark
                values={shown.map((r) => r[k]).filter((x) => x != null)}
                color={color}
                id={"spark" + k}
              />
            </button>
          );
        })}
      </div>
      {detail && (
        <div className="panel row">
          <b>
            {labels[focus]} · {money(focus)}
          </b>
          <span>
            {
              (
                {
                  revenue: "Sum of net line revenue",
                  profit: "Reported profit or revenue minus cost",
                  orders: "Distinct nonblank order IDs",
                  customers: "Distinct nonblank customer IDs",
                } as Row
              )[focus]
            }
          </span>
          <button onClick={() => toggle(false)}>Close</button>
        </div>
      )}
      {!preview && (
        <details className="panel" open>
          <summary>
            Performance details · {currency} · {rows.toLocaleString()} rows
          </summary>
          <div className="stats">
            {[
              "cost",
              "quantity",
              "aov",
              "margin",
              "growth",
              "yoy",
              "best",
              "worst",
            ].map((k) => (
              <div key={k}>
                {labels[k]}
                <strong>{money(k)}</strong>
              </div>
            ))}
          </div>
          <details>
            <summary>How these metrics are calculated</summary>
            <p>
              Growth compares the last visible calendar month with the previous
              month and the same month a year earlier. Partial periods may
              distort changes. Products rank by revenue.
            </p>
            <p>
              Rows with usable values out of {rows} ·{" "}
              {Object.keys(coverage)
                .map((k) => labels[k] + " " + coverage[k])
                .join(" · ")}
              . Missing values are excluded per metric. A dash means
              unavailable.
            </p>
          </details>
        </details>
      )}
      <div className="charts">
        <Chart
          title={labels[focus] + " trend"}
          data={shown}
          keys={focus === "revenue" ? ["revenue", "profit"] : [focus]}
          currency={currency}
          type="area"
        />
        <Chart
          title="Profit margin"
          data={shown}
          keys={["margin"]}
          type="area"
          currency={currency}
        />
      </div>
      {!preview && (
        <div className="charts even">
          <Chart
            title="Top products by revenue"
            data={groups.product.slice(0, 10)}
            keys={["revenue", "profit"]}
            currency={currency}
          />
          <Chart
            title="Sales by region"
            data={groups.region.slice(0, 12)}
            currency={currency}
          />
          <Chart
            title="Discount and profit"
            data={groups.discount}
            keys={["profit"]}
            currency={currency}
          />
          <Chart
            title="Monthly purchasing activity"
            data={months}
            keys={["customers", "orders"]}
            type="line"
          />
          <Chart
            title="Revenue change (%)"
            data={months}
            keys={["growth", "yoy"]}
            type="line"
          />
          <Chart
            title="Sales by category"
            data={groups.category.slice(0, 10)}
            currency={currency}
          />
        </div>
      )}
    </div>
  );
}
