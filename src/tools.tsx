import { useState, useEffect } from "react";
import { ArrowRight, Download, Plus, Trash2, RotateCcw } from "lucide-react";
import { api, Table, labels, Settings, download } from "./common";
import { Row, Chart, fmt } from "./charts";

export type Props = {
  s: Settings;
  token: string;
  r: Row;
  run: (f: () => Promise<any>) => void;
};
export function Health({ r }: { r: Row }) {
  return (
    <div className="stack">
      <div className="panel">
        <div className="row">
          <h1>{r.health.score ?? "—"} / 100</h1>
          <b>{r.health.coverage}% coverage</b>
        </div>
        <p>
          Internal performance guide only. This is not a financial or credit
          rating. We average available scores, each capped between 0 and 100.
          Check partial months and missing values before interpreting your
          result.
        </p>
      </div>
      {r.health.parts.map((p: Row) => (
        <div key={p.name} className="panel">
          <div className="row">
            <h3>{p.name}</h3>
            <b>
              {p.score == null
                ? "Unavailable"
                : p.score + " points · " + p.weight + "% weight"}
            </b>
          </div>
          <progress max={100} value={p.score || 0} />
          <p>{p.method}</p>
        </div>
      ))}
    </div>
  );
}
export function Insights({
  r,
  s,
  leaks,
}: {
  r: Row;
  s: Settings;
  leaks: boolean;
}) {
  const items = r.notes.filter(
    (n: Row) => !leaks || n.severity !== "Opportunity",
  );
  return (
    <div className="stack">
      <p>
        Based on selected rows · {s.currency}. These findings describe
        associations. Losses may overlap across groups and should not be added.
      </p>
      {!items.length && (
        <div className="panel">
          No matching signals. Check data coverage or widen your filters.
        </div>
      )}
      {items.map((n: Row, i: number) => (
        <article key={i} className="panel">
          <div className="row">
            <h2>{n.title}</h2>
            <span className={"chip " + (n.severity === "High" ? "down" : "")}>
              {n.severity}
            </span>
          </div>
          <p>
            {n.evidence} {n.why}
          </p>
          {n.impact != null && (
            <strong>
              Observed loss · {fmt(n.impact, "profit", s.currency)}
            </strong>
          )}
          {Object.entries(n.values)
            .filter(([, v]) => v != null)
            .map(([k, v]) => (
              <div key={k} className="bar">
                <span>{k}</span>
                <div>
                  <i
                    style={{
                      background: +(v as number) < 0 ? "#f36172" : "#3280ff",
                      width:
                        (Math.abs(Number(v)) * 100) /
                          Math.max(
                            0.001,
                            ...Object.values(n.values).map((x) =>
                              Math.abs(Number(x)),
                            ),
                          ) +
                        "%",
                    }}
                  />
                </div>
                <b>{fmt(v)}</b>
              </div>
            ))}
          <h3>{n.action}</h3>
          <p>{n.limit}</p>
        </article>
      ))}
    </div>
  );
}
export function Customers({ r, s }: Props) {
  return r.segments.length ? (
    <div className="stack">
      <Chart
        title="Customers per segment"
        data={r.segments}
        keys={["customers"]}
      />
      <section className="panel">
        <h2>Recency, frequency and monetary value</h2>
        <Table
          headers={[
            "Segment",
            "Customers",
            "Avg. days since order",
            "Avg. orders",
            "Avg. spend",
            "Revenue",
            "Share",
          ]}
          rows={r.segments.map((a: Row) =>
            [
              "name",
              "customers",
              "recency",
              "frequency",
              "monetary",
              "revenue",
              "share",
            ].map((k) => fmt(a[k], k, s.currency)),
          )}
        />
        <p>
          Uses dated rows with a customer, an order ID and revenue. Share is
          relative to those rows. Rules apply in order, measured from the latest
          selected transaction.
        </p>
        <p>
          Inactive · over 180 days. At risk · over 90 days. New · one order
          within 30 days. High value · positive spend at or above the 80th
          percentile. Loyal · at least three distinct orders. Others are
          occasional.
        </p>
        <p>
          Consider a welcome message for new buyers or test reminders for
          inactive customers who opted in. Past activity does not guarantee
          future behavior.
        </p>
      </section>
    </div>
  ) : (
    <div className="panel">
      Map customer ID, order ID, order date and revenue to identify customer
      segments.
    </div>
  );
}
function csv(name: string, rows: Row[]) {
  const cols = Object.keys(rows[0]);
  const lines = [cols, ...rows.map((r) => cols.map((c) => r[c]))].map((row) =>
    row.map((v) => '"' + String(v ?? "").replaceAll('"', '""') + '"').join(","),
  );
  download(
    new Blob([lines.join("\r\n")], { type: "text/csv" }),
    "dataorbit-" + name + ".csv",
  );
}
function meta(r: Row, s: Settings) {
  return {
    period: r.period.join(" to "),
    generated: new Date().toISOString(),
    currency: s.currency,
    sourceQuality: r.quality.score,
  };
}
export function Forecast({ r, s, token }: Props) {
  const [target, choose] = useState("revenue"),
    [allowGaps, allow] = useState(false),
    [horizon, h] = useState(30),
    [f, set] = useState<Row>();
  useEffect(() => {
    let live = true;
    set(undefined);
    api("forecast", token, { ...s, target, horizon, allowGaps })
      .then((a) => live && set(a))
      .catch((e) => live && set({ reason: e.message }));
    return () => {
      live = false;
    };
  }, [s, target, horizon, allowGaps]);
  return (
    <div className="stack">
      <div className="panel row">
        <label>
          Forecast
          <select value={target} onChange={(e) => choose(e.target.value)}>
            <option value="revenue">Revenue</option>
            <option value="quantity">Demand · net units</option>
          </select>
        </label>
        <label>
          Horizon
          <select value={horizon} onChange={(e) => h(+e.target.value)}>
            {[7, 30, 90].map((v) => (
              <option value={v} key={v}>
                Next {v} days
              </option>
            ))}
          </select>
        </label>
        <span>Filter by product above for item demand.</span>
        {s.filters.product && (
          <label className="check">
            <input
              type="checkbox"
              checked={allowGaps}
              onChange={(e) => allow(e.target.checked)}
            />
            I confirm missing days for this product mean zero sales.
          </label>
        )}
      </div>
      {!f ? (
        <p>Backtesting daily models…</p>
      ) : f.reason ? (
        <div className="panel">{f.reason}</div>
      ) : (
        <>
          <section className="panel">
            <div className="row">
              <h2>
                {fmt(f.total, target, s.currency)} projected {target}
              </h2>
              <button
                className="btn"
                onClick={() =>
                  csv(
                    "forecast",
                    f.future.map((v: Row) => ({
                      ...v,
                      target,
                      model: f.model,
                      band: "90th percentile absolute test error",
                      ...meta(r, s),
                    })),
                  )
                }
              >
                <Download />
                Forecast CSV
              </button>
            </div>
            <p>
              At 10% lower or higher totals ·{" "}
              {fmt(f.total * 0.9, target, s.currency)} /{" "}
              {fmt(f.total * 1.1, target, s.currency)}. These are sensitivity
              scenarios.
            </p>
          </section>
          <Chart
            title={"Daily " + target + " · " + f.model}
            type="line"
            data={f.future}
            keys={["estimate", "low", "high"]}
          />
          <div className="charts even">
            <Chart
              title="History and 7-day moving average"
              data={f.history}
              keys={["actual", "average"]}
              type="line"
            />
            <Chart title="Weekday averages" data={f.week} keys={["mean"]} />
          </div>
          <section className="panel">
            <h2>How the forecast was selected</h2>
            <p>
              The lowest daily mean absolute error (MAE) wins. Root mean squared
              error (RMSE) emphasizes larger misses. The final {f.hold} days
              from {f.start} were withheld for comparison, then the selected
              method was refit on all days.
            </p>
            <Table
              headers={["Method", "MAE", "RMSE"]}
              rows={f.scores.map((v: Row) => [v.name, fmt(v.MAE), fmt(v.RMSE)])}
            />
            <p>
              Low and high use the 90th percentile of absolute test errors on
              either side of the estimate. This descriptive range has no
              guaranteed coverage. {f.gaps} missing days count as zero.
              Promotions, returns and calendar changes may alter demand. Daily
              net values can be negative.
            </p>
          </section>
        </>
      )}
    </div>
  );
}
const inputs: Row = {
  price: "Selling price %",
  cost: "Unit cost %",
  discount: "Extra discount %",
  quantity: "Quantity %",
  expense: "Fixed expenses",
  monthly: "Monthly revenue uplift %",
};
export function Simulator({ s, token, r }: Props) {
  const [params, edit] = useState<Record<string, number>>({}),
    [saved, save] = useState<Row[]>([]),
    [current, set] = useState<Row>(),
    [err, fail] = useState("");
  const valid = r.coverage.revenue === r.rows && r.coverage.cost === r.rows;
  useEffect(() => {
    let live = true;
    set(undefined);
    fail("");
    const id = setTimeout(() => {
      if (valid)
        api("simulate", token, { ...s, scenario: params })
          .then((v) => live && set(v))
          .catch((e) => live && fail(e.message));
    }, 120);
    return () => {
      live = false;
      clearTimeout(id);
    };
  }, [params, s]);
  if (!valid)
    return (
      <div className="panel">
        Provide revenue and cost or profit for every selected line. Try
        adjusting your filters.
      </div>
    );
  const data = [
    {
      name: "Baseline",
      ...r.total,
      profit: r.total.revenue - r.total.cost,
      margin: r.total.revenue
        ? (100 * (r.total.revenue - r.total.cost)) / r.total.revenue
        : null,
    },
    ...saved,
    {
      name: "Current",
      ...current,
      ...Object.fromEntries(
        Object.keys(inputs).map((k) => ["input_" + k, params[k] || 0]),
      ),
    },
  ];
  const keys = ["revenue", "profit", "margin", "breakeven"];
  return (
    <div className="stack">
      <div className="panel">
        <div className="row">
          <h2>Model a change</h2>
          <button className="btn" onClick={() => edit({})}>
            <RotateCcw />
            Reset
          </button>
        </div>
        <div className="sliders">
          {Object.entries(inputs).map(([k, v]) => {
            const max =
                k === "expense"
                  ? Math.max(10000, Math.round(r.total.revenue))
                  : 100,
              min = ["expense", "discount"].includes(k) ? 0 : -100;
            return (
              <label key={k}>
                {v}
                <div className="flex items-center gap-3">
                  {["range", "number"].map((type) => (
                    <input
                      key={type}
                      aria-label={v + " " + type}
                      type={type}
                      min={min}
                      max={max}
                      value={params[k] ?? 0}
                      onChange={(e) =>
                        edit({
                          ...params,
                          [k]: Math.max(min, Math.min(max, +e.target.value)),
                        })
                      }
                    />
                  ))}
                </div>
              </label>
            );
          })}
        </div>
        <p>
          Revenue scales with price, an additional discount, monthly uplift
          applied to every month, and quantity. Costs scale with unit cost and
          quantity. Fixed expenses cover the selected period. Product mix and
          other inputs stay constant. Baseline profit uses revenue less variable
          cost. Break-even requires positive units and contribution per unit.
        </p>
        {err && <p>{err}</p>}
      </div>
      <section className="panel">
        <div className="row">
          <h2>Compare scenarios · {s.currency}</h2>
          <button
            className="btn"
            disabled={!current || saved.length >= 4}
            onClick={() =>
              save([
                ...saved,
                {
                  ...data.at(-1),
                  name:
                    "Scenario " +
                    (1 +
                      Math.max(0, ...saved.map((x) => +x.name.split(" ")[1]))),
                },
              ])
            }
          >
            <Plus />
            Save scenario
          </button>
        </div>
        <Table
          headers={[
            "Scenario",
            "Revenue",
            "Profit",
            "Margin",
            "Break-even units",
            "",
          ]}
          rows={data.map((a: Row, i) => [
            a.name,
            ...keys.map((k) => fmt(a[k], k, s.currency)),
            i > 0 && i <= saved.length ? (
              <button
                className="icon"
                aria-label="Remove scenario"
                onClick={() => save(saved.filter((_, j) => j !== i - 1))}
              >
                <Trash2 />
              </button>
            ) : (
              ""
            ),
          ])}
        />
        <button
          className="btn mt-4"
          disabled={!current}
          onClick={() =>
            csv(
              "scenarios",
              data.map((a: Row) => ({
                scenario: a.name,
                ...Object.fromEntries(keys.map((k) => [k, a[k]])),
                ...Object.fromEntries(
                  Object.keys(inputs).map((k) => [
                    "input_" + k,
                    a["input_" + k] || 0,
                  ]),
                ),
                ...meta(r, s),
              })),
            )
          }
        >
          <Download />
          Scenario CSV
        </button>
        <p>
          Up to four saved comparisons. Leaving this view or changing filters
          resets them.
        </p>
      </section>
    </div>
  );
}
export function Explorer({ s, token, r, run }: Props) {
  const [text, edit] = useState(""),
    [a, set] = useState<Row>();
  function ask(question: string) {
    edit(question);
    set(undefined);
    run(async () => set(await api("ask", token, { ...s, question })));
  }
  return (
    <div className="stack">
      <section className="panel">
        <h2>Ask about your sales</h2>
        <p>
          Choose a supported question or type a variation. Last month means the
          calendar month before the latest selected date. Product and category
          rankings use revenue unless profit is specified.
        </p>
        <form
          className="flex gap-2 mb-4"
          onSubmit={(e) => {
            e.preventDefault();
            ask(text);
          }}
        >
          <input
            className="grow min-w-0"
            placeholder="Top 5 products"
            required
            maxLength={200}
            value={text}
            onChange={(e) => edit(e.target.value)}
          />
          <button className="btn primary">
            Ask
            <ArrowRight />
          </button>
        </form>
        {r.questions.map((q: string) => (
          <button className="suggest" key={q} onClick={() => ask(q)}>
            {q}
          </button>
        ))}
      </section>
      {a &&
        (a.rows.length ? (
          <div className="panel">
            <Table
              headers={["Result", labels[a.key]]}
              rows={a.rows.map((v: Row) => [
                v.name,
                fmt(v[a.key], a.key, s.currency),
              ])}
            />
          </div>
        ) : (
          <div className="panel">
            No matching values for this question. Check your mapping and
            filters.
          </div>
        ))}
    </div>
  );
}
export function Reports({ r, s, token, run }: Props) {
  return (
    <div className="stack">
      <p>
        Reports use the current filters. The cleaned CSV includes the full
        selected sheet. Forecasts and scenarios have separate CSV buttons in
        their views. Use the download icon on a chart for PNG.
      </p>
      {Object.entries({
        report: "Business performance · PDF",
        summary: "Analytics summary · CSV",
        clean: "Cleaned dataset · CSV",
        products: "Product performance · CSV",
        segments: "Customer segments · CSV",
      }).map(([k, title]) => {
        const unavailable =
          (k === "segments" && !r.segments.length) ||
          (k === "products" && !r.groups.product.length);
        return (
          <div className="panel row" key={k}>
            <h3>{title}</h3>
            {unavailable ? (
              <span>Missing required data</span>
            ) : (
              <button
                className="btn"
                onClick={() => run(() => api(k, token, s))}
              >
                <Download />
                Download
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
