import { useState, useEffect } from "react";
import { Undo2, RotateCcw, Download, ArrowRight } from "lucide-react";
import { Settings, Info, labels, Table, api } from "./common";
import type { Row } from "./charts";
const rules: Record<string, string> = {
  trim: "Trim surrounding whitespace",
  case: "Unify category, product and region case using the first spelling",
  format: "Standardize dates, currency and rates",
  invalid: "Clear invalid dates and numbers",
  dedupe: "Remove identical rows after cleaning",
};
export function SampleStudio({
  settings,
  apply,
  run,
}: Pick<React.ComponentProps<typeof Studio>, "settings" | "apply" | "run">) {
  const [info, setInfo] = useState<Info>();
  const [error, setError] = useState("");
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let active = true;
    setError("");
    api("preview", "demo")
      .then((data) => {
        if (active) setInfo(data);
      })
      .catch((err) => {
        if (active) setError(err.message);
      });
    return () => {
      active = false;
    };
  }, [attempt]);
  return (
    <div className="sample-inline" aria-label="Synthetic retail sample">
      {info ? (
        <Studio
          info={info}
          token="demo"
          settings={{ ...settings, mapping: info.mapping }}
          apply={apply}
          run={run}
          inline
        />
      ) : (
        <div className="panel row" role="status">
          {error || "Loading synthetic retail sample…"}
          {error && (
            <button className="btn" onClick={() => retry((n) => n + 1)}>
              Retry
            </button>
          )}
        </div>
      )}
    </div>
  );
}
export function Studio({
  info,
  token,
  settings,
  apply,
  sheet,
  inline = false,
  run,
}: {
  info: Info;
  token: string;
  settings: Settings;
  apply: (s: Settings) => void;
  sheet?: (i: number) => void;
  inline?: boolean;
  run: (f: () => Promise<any>) => void;
}) {
  const [s, set] = useState(settings),
    [history, push] = useState<{ s: Settings; title: string }[]>([]),
    [review, update] = useState<Row>(),
    [error, fail] = useState("");
  function change(next: Partial<Settings>, title: string) {
    push([...history, { s, title }]);
    set({ ...s, ...next });
  }
  useEffect(() => {
    let live = true;
    fail("");
    update(undefined);
    const timer = setTimeout(
      () =>
        api("review", token, s)
          .then((r) => live && update(r))
          .catch((e) => live && fail(e.message)),
      180,
    );
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [s]);
  return (
    <div className="stack">
      <div className="panel">
        <div className="row">
          <h2>{inline ? "Synthetic retail sample" : info.name}</h2>
          <span>
            {info.rows.toLocaleString()} rows · {info.columns.length} columns ·{" "}
            {(info.size / 1024).toFixed(1)} KB
          </span>
          {inline && (
            <a href="/synthetic-retail.csv" download className="btn">
              <Download />
              Download CSV
            </a>
          )}
          {sheet && info.sheets.length > 0 && (
            <label>
              Worksheet
              <select value={s.sheet} onChange={(e) => sheet(+e.target.value)}>
                {info.sheets.map((x, i) => (
                  <option key={x} value={i}>
                    {x}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
        <Table headers={info.columns} rows={info.sample} />
        {inline && (
          <p>
            Showing the first {info.sample.length} rows. The settings below
            apply to the sample only.
          </p>
        )}
      </div>
      <section className="panel">
        <h2>1. Confirm your columns</h2>
        <p>
          Use line totals for revenue, cost and profit. Without revenue, map
          unit price and quantity. Discounts accept fractions, whole percentages
          or % signs. Enter 1% explicitly for one percent. Unmapped discounts
          are assumed zero.
        </p>
        <div className="fields">
          {Object.keys(info.mapping).map((k) => (
            <label key={k}>
              {labels[k]}
              <select
                value={s.mapping[k] || ""}
                onChange={(e) =>
                  change(
                    { mapping: { ...s.mapping, [k]: e.target.value } },
                    "Mapped " + labels[k],
                  )
                }
              >
                <option value="">Unmapped</option>
                {info.columns.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
          ))}
          <label>
            Display currency
            <select
              value={s.currency}
              onChange={(e) => change({ currency: e.target.value }, "Currency")}
            >
              {[
                "USD",
                "INR",
                "EUR",
                "GBP",
                "CAD",
                "AUD",
                "JPY",
                "AED",
                "ZAR",
              ].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label>
            Date order
            <select
              value={+s.dayfirst}
              onChange={(e) =>
                change({ dayfirst: !!+e.target.value }, "Date order")
              }
            >
              <option value={0}>Month first</option>
              <option value={1}>Day first</option>
            </select>
          </label>
        </div>
        <p>
          Unmapped fields limit analysis. Dates enable trends, customer and
          order IDs enable repeat-purchase analysis, and profit or costs enable
          margin analysis. Currency changes labels only.
        </p>
      </section>
      <div className="charts even">
        <section className="panel">
          <h2>2. Review data quality</h2>
          {error ? (
            <p className="down">{error}</p>
          ) : review ? (
            <>
              <h1>
                {review.before.score}% → {review.after.score}%
              </h1>
              <p>
                {review.after.affected} rows flagged after changes ·{" "}
                {review.remaining} rows retained
              </p>
              {Object.entries(review.before.flags).map(([k, n]) => (
                <div className="row rule" key={k}>
                  {k}
                  <b>
                    {String(n)} → {review.after.flags[k] || 0}
                  </b>
                </div>
              ))}
              <p>
                Score = percentage of unflagged cells. All cells in a repeated
                row after its first occurrence are flagged. Unusual values fall
                beyond three interquartile ranges from either quartile. Flags
                are prompts for review.
              </p>
            </>
          ) : (
            <p>Checking values…</p>
          )}
        </section>
        <section className="panel">
          <h2>3. Choose cleaning steps</h2>
          {Object.entries(rules).map(([k, v]) => (
            <label className="check" key={k}>
              <input
                type="checkbox"
                checked={s.rules.includes(k)}
                onChange={(e) =>
                  change(
                    {
                      rules: e.target.checked
                        ? [...s.rules, k]
                        : s.rules.filter((x) => x !== k),
                    },
                    (e.target.checked ? "Enabled " : "Disabled ") + v,
                  )
                }
              />
              {v}
            </label>
          ))}
          <p>
            Repeated transactions may be legitimate. Clearing or removing data
            changes the analysis copy only. Valid negative amounts stay signed.
          </p>
          <div className="flex gap-2">
            <button
              className="btn"
              disabled={!history.length}
              onClick={() => {
                set(history.at(-1)!.s);
                push(history.slice(0, -1));
              }}
            >
              <Undo2 />
              Undo
            </button>
            <button
              className="btn"
              onClick={() =>
                change(
                  { rules: [], mapping: info.mapping, dayfirst: false },
                  "Reset",
                )
              }
            >
              <RotateCcw />
              Reset
            </button>
          </div>
          <details>
            <summary>Change history ({history.length})</summary>
            {history.map((h, i) => (
              <p key={i}>
                {i + 1}. {h.title}
              </p>
            ))}
            <p>Selected steps · {s.rules.join(", ") || "None"}</p>
          </details>
        </section>
      </div>
      {review && (
        <div className="panel">
          <h2>4. Check the result</h2>
          {["original", "changed"].map((k, i) => (
            <div key={k}>
              <p>{i ? "After" : "Before"} · sample of source rows</p>
              <Table
                headers={["Line", ...info.columns]}
                rows={review[k].map((r: any[], j: number) => [
                  review.lines[j],
                  ...r,
                ])}
              />
            </div>
          ))}
          <div className="row mt-5">
            <button
              className="btn"
              onClick={() => run(() => api("clean", token, s))}
            >
              <Download />
              Cleaned CSV
            </button>
            <button
              className="btn primary"
              onClick={() => {
                if (
                  !s.rules.some((k) => ["dedupe", "invalid"].includes(k)) ||
                  confirm("Apply the selected removals to your analysis copy?")
                )
                  apply({ ...s, filters: {} });
              }}
            >
              {inline ? "Analyze sample" : "Confirm & analyze"} <ArrowRight />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
