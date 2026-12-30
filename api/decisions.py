import numpy as np
import pandas as pd
from .clean import unusual


def health(t, g, d):
    parts = []

    def part(name, value, method):
        parts.append(
            dict(
                name=name,
                score=(
                    round(float(np.clip(value, 0, 100)), 1) if pd.notna(value) else None
                ),
                method=method,
            )
        )

    part(
        "Profitability",
        t["margin"] * 4 if t["margin"] is not None and t["revenue"] > 0 else None,
        "4 points per margin percentage point, up to 25% margin.",
    )
    part(
        "Growth",
        50 + 2 * t["growth"] if t["growth"] is not None else None,
        "50 points plus twice the latest month-over-month percentage change.",
    )
    sales = pd.Series([r["revenue"] for r in g["month"]], dtype=float)
    part(
        "Stability",
        (
            100 * (1 - sales.std() / sales.mean())
            if sales.count() >= 3 and sales.mean() > 0
            else None
        ),
        "100 × (1 − monthly sample deviation / mean), at least three observed months.",
    )
    repeats = d.dropna(subset=["order", "customer"]).groupby("customer").order.nunique()
    part(
        "Repeat purchasing",
        100 * (repeats > 1).mean() if len(repeats) else None,
        "Share of identified customers with at least two distinct orders.",
    )
    positive = [max(0, r["revenue"] or 0) for r in g["product"]]
    part(
        "Product diversity",
        100 * (1 - max(positive) / sum(positive)) if sum(positive) else None,
        "100 minus the largest product’s share of positive net product revenues.",
    )
    used = [r["score"] for r in parts if r["score"] is not None]
    for r in parts:
        r["weight"] = round(100 / len(used), 2) if r["score"] is not None else 0
    return dict(
        parts=parts,
        score=round(np.mean(used), 1) if used else None,
        coverage=len(used) * 20,
    )


def findings(t, g, d):
    notes = []

    def add(
        title, evidence, why, action, limit, values, severity="Review", impact=None
    ):
        notes.append(
            dict(
                title=title,
                evidence=evidence,
                why=why,
                action=action,
                limit=limit,
                values=values,
                severity=severity,
                impact=impact,
            )
        )

    for k in ["product", "region", "category"]:
        losses = sorted(
            [r for r in g[k] if (r["profit"] or 0) < 0], key=lambda r: r["profit"]
        )
        for r in losses[:5]:
            add(
                "Loss-making " + k + " · " + r["name"],
                f'Net profit {r["profit"]:,.2f}.',
                "Negative contributions reduce overall profit.",
                "Check returns, supplier prices and selling prices for this " + k + ".",
                "Loss is observed, not a forecast of recoverable savings.",
                {"Profit": r["profit"], "Revenue": r["revenue"]},
                "High",
                -r["profit"],
            )

    def pair(title, a, b, label, why, action, limit):
        add(
            title,
            f"{label} changed from {a:,.2f} to {b:,.2f}.",
            why,
            action,
            limit,
            {"Earlier": a, "Latest": b},
        )

    products = g["product"]
    if t["margin"] is not None and t["margin"] > 0:
        for r in products[:3]:
            if (
                (r["revenue"] or 0) > 0
                and r["margin"] is not None
                and 0 <= r["margin"] < t["margin"] / 2
            ):
                add(
                    "Thin margin · " + r["name"],
                    f'{r["revenue"]:,.2f} revenue at {r["margin"]:.1f}% margin.',
                    "A top-three seller earns less than half the overall margin.",
                    "Review unit economics before promoting it.",
                    "Product mix may explain the difference.",
                    {"Product %": r["margin"], "Overall %": t["margin"]},
                )
    rates = {r["name"]: r["margin"] for r in g["discount"]}
    a, b = rates.get("None"), rates.get("Over 20%")
    if a is not None and b is not None and a > b:
        add(
            "Lower margin on deep discounts",
            f"Margin was {a:.1f}% without a discount and {b:.1f}% above 20% off.",
            "The discounted group contributes less per unit of revenue.",
            "Test a smaller discount on comparable products.",
            "Different product mixes can drive this association.",
            {"Full price %": a, "Over 20% off": b},
        )
    if len(g["month"]) >= 2:
        first, last = g["month"][-2:]
        a, b = first["margin"], last["margin"]
        if a is not None and b is not None and b < a:
            pair(
                "Falling margin",
                a,
                b,
                "Margin (%)",
                "Less profit per sale can constrain reinvestment.",
                "Compare cost and promotion mix.",
                "Last two observed months may be incomplete.",
            )
        months = d.date.astype("str").str[:7]
        for field in ["product", "region"]:
            subsets = [d[months == r["name"]] for r in [first, last]]
            if field == "product":

                def avg(x):
                    x = (
                        x[(x.quantity > 0) & x.cost.notna()]
                        .groupby(field)[["cost", "quantity"]]
                        .sum()
                    )
                    return x.cost / x.quantity

                v, w = map(avg, subsets)
                delta = (w / v.where(v > 0) - 1).dropna()
                for name in delta[delta > 0.05].nlargest(3).index:
                    pair(
                        "Rising cost · " + name,
                        v[name],
                        w[name],
                        "Cost per unit",
                        "Unit cost rose over 5%.",
                        "Check invoices and renegotiate rates.",
                        "Uses positive quantities in the last two observed months.",
                    )
            else:
                v, w = [x.groupby(field).revenue.sum(min_count=1) for x in subsets]
                delta = (w / v.where(v > 0) - 1).dropna()
                for name in delta[delta < -0.1].nsmallest(3).index:
                    pair(
                        "Regional decline · " + name,
                        v[name],
                        w[name],
                        "Revenue",
                        "Sales fell by over 10%.",
                        "Check local availability and traffic.",
                        "Only compares regions present in both months. Periods may be partial.",
                    )
    outs = d[unusual(d.revenue)]
    if len(outs):
        add(
            "Unusual sale amounts",
            f"{len(outs)} lines outside the three-IQR fences.",
            "Large amounts can skew averages.",
            "Verify unusually large invoices and refunds.",
            "Unusual values can be legitimate.",
            {"Minimum": outs.revenue.min(), "Maximum": outs.revenue.max()},
        )
    stock = (
        d.dropna(subset=["product", "inventory", "date"])
        .sort_values("date")
        .groupby("product")
        .inventory.last()
    )
    units = d.groupby("product").quantity.sum(min_count=1).reindex(stock.index)
    for name in stock[(stock > 0) & (units >= 0) & (stock > units * 2)].head(3).index:
        add(
            "Slow stock · " + name,
            f"{stock[name]:g} in stock versus {units[name]:g} net units sold.",
            "Stock exceeds twice the selected period’s demand.",
            "Check the next reorder against expected demand.",
            "Assumes last dated stock is on hand. Short windows can overstate risk.",
            {"Stock": stock[name], "Sold": units[name]},
        )
    eligible = [r for r in products if (r["profit"] or 0) > 0]
    if eligible:
        best = max(eligible, key=lambda r: r["profit"])
        add(
            "Leading profit · " + best["name"],
            f'{best["profit"]:,.2f} in profit.',
            "This item contributes the most product profit.",
            "Check availability before the next campaign.",
            "Historical profit can change with volume and cost.",
            {"Revenue": best["revenue"], "Profit": best["profit"]},
            "Opportunity",
        )
    return notes


def simulate(t, params):
    r, c, q = t["revenue"], t["cost"], t["quantity"]
    if r is None or c is None:
        return None
    price, unit, discount, volume, fixed, monthly = [
        float(params.get(k, 0))
        for k in ["price", "cost", "discount", "quantity", "expense", "monthly"]
    ]
    if (
        any(
            not np.isfinite(x) or abs(x) > 1e12
            for x in [price, unit, discount, volume, fixed, monthly]
        )
        or min(price, unit, volume, monthly) < -100
        or not 0 <= discount <= 100
        or fixed < 0
    ):
        raise ValueError
    sales = r * (1 + price / 100) * (1 - discount / 100) * (1 + monthly / 100)
    cost = c * (1 + unit / 100)
    revenue = sales * (1 + volume / 100)
    profit = revenue - cost * (1 + volume / 100) - fixed
    return dict(
        revenue=revenue,
        profit=profit,
        margin=100 * profit / revenue if revenue else None,
        breakeven=(
            int(np.ceil(fixed * q / (sales - cost)))
            if q and q > 0 and sales > cost
            else None
        ),
    )
