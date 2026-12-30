import sqlite3, json, math
import numpy as np
import pandas as pd
from .clean import prepare
from .ingest import require


def safe(x):
    if isinstance(x, dict):
        return {k: safe(v) for k, v in x.items()}
    if isinstance(x, (list, tuple)):
        return [safe(v) for v in x]
    if isinstance(x, np.integer):
        return int(x)
    if isinstance(x, (float, np.floating)):
        return round(float(x), 6) if math.isfinite(x) else None
    return x


def change(x, y):
    return 100 * (x / y - 1) if x is not None and y and y > 0 else None


def metrics(d):
    # Only fixed expressions from this module are interpolated.
    con = sqlite3.connect(":memory:")
    try:
        d.to_sql("sales", con, index=False)
        con.row_factory = sqlite3.Row
        columns = """SUM(revenue) revenue,SUM(profit) profit,SUM(cost) cost,SUM(quantity) quantity,
        NULLIF(count(distinct "order"),0) orders,NULLIF(count(distinct customer),0) customers,
        100.0*SUM(CASE WHEN revenue IS NOT NULL THEN profit END)/
        NULLIF(SUM(CASE WHEN profit IS NOT NULL THEN revenue END),0) margin,
        SUM(CASE WHEN "order" IS NOT NULL THEN revenue END)/
        NULLIF(count(distinct CASE WHEN revenue IS NOT NULL THEN "order" END),0) aov"""

        def groups(expr, sort="revenue DESC"):
            return [
                dict(r)
                for r in con.execute(f"""SELECT {expr} AS name,{columns} FROM sales
              WHERE ({expr}) IS NOT NULL GROUP BY 1 ORDER BY {sort},1""")
            ]

        total = dict(con.execute("SELECT " + columns + " FROM sales").fetchone())
        g = {k: groups(k) for k in ["product", "category", "region"]}
        g["month"] = groups("substr(date,1,7)", "1")
        g["discount"] = groups(
            """CASE WHEN discount=0 THEN 'None' WHEN discount<=0.1 THEN 'Up to 10%'
            WHEN discount<=0.2 THEN '10–20%' WHEN discount>0.2 THEN 'Over 20%' END""",
            "1",
        )
        products = [r for r in g["product"] if r["revenue"] is not None]
        total.update(
            best=products[0]["name"] if products else None,
            worst=products[-1]["name"] if products else None,
        )
        months = {r["name"]: r for r in g["month"]}
        for r in g["month"]:
            for k, n in [("growth", 1), ("yoy", 12)]:
                prev = months.get(str(pd.Period(r["name"], "M") - n), {})
                r[k] = change(r["revenue"], prev.get("revenue"))
        last = (g["month"] or [{}])[-1]
        total.update(growth=last.get("growth"), yoy=last.get("yoy"))
        return total, g
    finally:
        con.close()


def dispatch(action, raw, p, demo=False):
    if action == "review":
        return prepare(raw, p, True)
    clean, d, q = prepare(raw, p)
    filters = p.get("filters", {})
    opts = {
        k: sorted(d[k].dropna().unique().tolist())
        for k in ("product", "category", "region")
    }
    for k in opts:
        if filters.get(k):
            d = d[d[k] == filters[k]]
    if filters.get("start"):
        d = d[d.date.fillna("") >= filters["start"]]
    if filters.get("end"):
        d = d[d.date.fillna("9999") <= filters["end"]]
    dates = d.date.dropna()
    period = [dates.min(), dates.max()] if len(dates) else []
    if action == "clean":
        from .export import csv_file

        return csv_file("clean", clean)
    if action == "forecast":
        from .advanced import forecast

        return safe(forecast(d, p))
    total, g = metrics(d)
    coverage = {
        k: int(d[k].count())
        for k in ("revenue", "profit", "cost", "date", "order", "customer", "quantity")
    }
    result = dict(
        total=total,
        groups=g,
        options=opts,
        period=period,
        rows=len(d),
        quality=q,
        coverage=coverage,
    )
    from .decisions import health, findings, simulate

    if action == "simulate":
        require(
            all(coverage[k] == len(d) for k in ("cost", "revenue")) and len(d),
            "Complete revenue and cost values are required.",
        )
        return safe(simulate(total, p.get("scenario", {})))
    result.update(health=health(total, g, d), notes=findings(total, g, d))
    from .advanced import segments, ask, QUESTIONS

    result["segments"] = segments(d)
    for row in result["segments"]:
        if row["name"] in ("Inactive", "At risk"):
            result["notes"].append(
                dict(
                    title=row["name"] + " customers",
                    evidence=f'{row["customers"]} customers, mean {row["recency"]:.0f} days since purchase.',
                    why="Longer gaps may indicate fewer repeat purchases.",
                    action="Test a reminder with opted-in customers.",
                    limit="Purchase cycles vary. This is a historical group.",
                    values={"Customers": row["customers"]},
                    severity="Review",
                    impact=None,
                )
            )
    result["questions"] = [q for q, _ in QUESTIONS]

    if action == "ask":
        return safe(ask(g, p["question"]))
    from .export import csv_file, report

    if action == "report":
        return report(safe(result), p, demo)
    if action in ("summary", "products", "segments"):
        data = {
            "summary": [total],
            "products": g["product"],
            "segments": result["segments"],
        }[action]
        df = pd.DataFrame(data)
        df["period"] = " to ".join(period)
        df["currency"] = p.get("currency", "USD")
        df["generated"] = pd.Timestamp.now().date()
        df["source_quality"] = q["score"]
        return csv_file(action, df)
    require(action == "analyze", "Choose a supported analysis.")
    return safe(result)
