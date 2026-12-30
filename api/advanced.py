import re
import numpy as np
import pandas as pd
from .ingest import require


def segments(d):
    x = d.dropna(subset=["date", "customer", "order", "revenue"]).copy()
    if not len(x):
        return []
    x["date"] = pd.to_datetime(x.date)
    a = x.groupby("customer").agg(
        last=("date", "max"),
        frequency=("order", "nunique"),
        monetary=("revenue", "sum"),
    )
    a["recency"] = (pd.Timestamp(d.date.dropna().max()) - a["last"]).dt.days
    r, f, m = a.recency, a.frequency, a.monetary
    a["segment"] = np.select(
        [
            r > 180,
            r > 90,
            (f == 1) & (r <= 30),
            (m >= m.quantile(0.8)) & (m > 0),
            f >= 3,
        ],
        ["Inactive", "At risk", "New", "High value", "Loyal"],
        default="Occasional",
    )
    out = a.groupby("segment").agg(
        customers=("frequency", "size"),
        recency=("recency", "mean"),
        frequency=("frequency", "mean"),
        monetary=("monetary", "mean"),
        revenue=("monetary", "sum"),
    )
    out["share"] = 100 * out.revenue / m.sum() if m.sum() > 0 else None
    return out.rename_axis("name").reset_index().to_dict("records")


def forecast(d, p):
    key = p.get("target", "revenue")
    horizon = int(p.get("horizon", 30))
    require(
        key in ("revenue", "quantity") and horizon in (7, 30, 90),
        "Choose revenue or units and a supported period.",
    )
    x = d.dropna(subset=["date", key]).copy()
    if x.empty:
        return {"reason": "Map dates and " + key + " to build a daily history."}
    x["date"] = pd.to_datetime(x.date)
    series = x.groupby("date")[key].sum().sort_index()
    span = (series.index[-1] - series.index[0]).days + 1
    minimum = max(56, 2 * horizon)
    intermittent = p.get("allowGaps") is True and p.get("filters", {}).get("product")
    needed = (
        max(42, int(np.ceil(span * 0.15))) if intermittent else int(np.ceil(span * 0.5))
    )
    if span < minimum or len(series) < needed or span > 7300:
        return {
            "reason": f"Found {len(series)} observed days over {span} calendar days. Use at least {minimum} days, at least {needed} observed days and at most 7,300 days. Try a shorter horizon or broader filters."
        }
    if (
        intermittent
        and (
            series.index
            < pd.Timestamp(series.index[-1]) - pd.Timedelta(days=max(14, horizon) - 1)
        ).sum()
        < 28
    ):
        return {
            "reason": "Need at least 28 observed training days before the evaluation window."
        }
    from statsmodels.regression.linear_model import OLS
    from sklearn.metrics import mean_absolute_error, mean_squared_error

    daily = series.asfreq("D", fill_value=0)

    def predict(y, n):
        def features(ds):
            days = (ds - daily.index[0]).days.to_numpy()
            return np.column_stack(
                [
                    np.ones(len(ds)),
                    days / 365,
                    *[(ds.dayofweek == k).astype(int) for k in range(1, 7)],
                ]
            )

        future = pd.date_range(y.index[-1] + pd.Timedelta(days=1), periods=n)
        fit = OLS(y.to_numpy(), features(y.index)).fit()
        return {
            "Trailing mean": np.repeat(y.iloc[-28:].mean(), n),
            "Weekly repeat": np.resize(y.values[-7:], n),
            "Trend + weekday": fit.predict(features(future)),
        }

    hold = max(14, horizon)
    y, test = daily.iloc[:-hold], daily.iloc[-hold:]
    scores = []
    for name, v in predict(y, hold).items():
        scores.append(
            dict(
                name=name,
                MAE=mean_absolute_error(test, v),
                RMSE=mean_squared_error(test, v) ** 0.5,
                error=np.quantile(np.abs(test.values - v), 0.9),
            )
        )
    winner = min(scores, key=lambda r: r["MAE"])
    expected = predict(daily, horizon)[winner["name"]]
    days = pd.date_range(daily.index[-1] + pd.Timedelta(days=1), periods=horizon)
    bands = [
        dict(
            name=str(day.date()),
            estimate=value,
            low=value - winner["error"],
            high=value + winner["error"],
        )
        for day, value in zip(days, expected)
    ]
    roll = daily.rolling(7).mean()
    history = [
        dict(name=str(day.date()), actual=v, average=roll.loc[day])
        for day, v in daily.tail(90).items()
    ]
    weekday = daily.groupby(daily.index.dayofweek).mean()
    return dict(
        history=history,
        future=bands,
        scores=scores,
        model=winner["name"],
        hold=hold,
        gaps=span - len(series),
        start=str(test.index[0].date()),
        total=expected.sum(),
        week=[
            dict(name=name, mean=v)
            for name, v in zip(
                ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"], weekday
            )
        ],
    )


QUESTIONS = [
    (
        "Which product generated the highest profit?",
        r"(which product (generated|had|has) the highest profit|most profitable product|highest profit product)",
    ),
    (
        "What was my total revenue last month?",
        r"(what was (my |the )?)?(total )?(revenue|sales) last month",
    ),
    (
        "Which category is performing poorly?",
        r"(which category is performing poorly|lowest revenue category|worst category)",
    ),
    (
        "What are my top five products?",
        r"(what are (my |the )?)?top (five|5) products( by revenue)?",
    ),
    (
        "How much revenue did each region generate?",
        r"(how much revenue did each region generate|revenue by region|regional sales)",
    ),
]


def ask(g, text):
    q = " ".join(text.lower().strip(" .?!").split())
    index = next(
        (i for i, (_, pattern) in enumerate(QUESTIONS) if re.fullmatch(pattern, q)),
        None,
    )
    require(
        index is not None,
        "I can answer only the listed question types. Choose one below.",
    )
    key = "profit" if index == 0 else "revenue"
    rows = [
        r
        for r in g[["product", "month", "category", "product", "region"][index]]
        if r[key] is not None
    ]
    if index == 0:
        rows = sorted(rows, key=lambda r: -r[key])[:1]
    if index == 1:
        target = str(pd.Period(g["month"][-1]["name"], "M") - 1) if g["month"] else None
        rows = [r for r in rows if r["name"] == target]
    if index == 2:
        rows = rows[-1:]
    if index == 3:
        rows = rows[:5]
    return dict(key=key, rows=rows)
