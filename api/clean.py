"""Mapped views never overwrite the input frame."""

import re
import numpy as np
import pandas as pd
from .ingest import require, ALIASES, detect

NUM = [
    "quantity",
    "price",
    "revenue",
    "cost",
    "unitCost",
    "profit",
    "discount",
    "inventory",
]
TEXT = ["order", "product", "category", "customer", "region"]


def numbers(s, key):
    t = s.str.strip().str.replace(r"^\((.*)\)$", r"-\1", regex=True)
    t = t.str.replace(r"[$£€₹¥]", "", regex=True).str.strip()
    t = t.where(
        ~t.str.contains(",") | t.str.fullmatch(r"[+-]?\d{1,3}(,\d{3})+(\.\d+)?")
    ).str.replace(",", "")
    if key == "discount":
        value = pd.to_numeric(t.str.removesuffix("%"), errors="coerce").astype(float)
        value = value.where(~(t.str.endswith("%") | (value > 1)), value / 100)
        return value.where(value.between(0, 1))
    v = pd.to_numeric(t, errors="coerce").astype(float)
    return v.where(v.abs() < 1e15)


def unusual(s):
    if s.count() < 8:
        return pd.Series(False, index=s.index)
    a, b = s.quantile([0.25, 0.75])
    return (s < a - 3 * (b - a)) | (s > b + 3 * (b - a))


def inspect(raw, mapping, dayfirst):
    norm = raw.apply(lambda c: c.str.strip())
    missing = norm.eq("")
    space = raw.ne(norm)
    dup = raw.duplicated()
    bad = missing | space
    flags = {
        "Missing cells": int(missing.sum().sum()),
        "Extra whitespace": int(space.sum().sum()),
        "Possible duplicate rows": int(dup.sum()),
    }
    typed = {}
    for k, c in mapping.items():
        if not c:
            continue
        s = norm[c]
        if k in NUM or k == "date":
            if k == "date":
                iso = s.str.match(r"^\d{4}[-/]")
                d = pd.to_datetime(
                    s.where(~iso),
                    errors="coerce",
                    format="mixed",
                    dayfirst=dayfirst,
                    utc=True,
                )
                d = d.where(
                    ~iso,
                    pd.to_datetime(
                        s.where(iso), errors="coerce", format="mixed", utc=True
                    ),
                )
                v = d.where(d.dt.year.between(1900, 2200)).dt.strftime("%Y-%m-%d")
                fmt = s.ne(v) & v.notna()
            else:
                v = numbers(s, k)
                fmt = (
                    pd.to_numeric(s, errors="coerce").isna()
                    | s.str.contains(r"[$£€₹¥%,()]")
                ) & v.notna()
                if k == "discount":
                    fmt |= pd.to_numeric(s, errors="coerce").gt(1) & v.notna()
                u = unusual(v)
                flags[c + " · unusual"] = int(u.sum())
                bad[c] |= u
            typed[c] = v
            invalid = v.isna() & ~missing[c]
            flags[c + (" · invalid dates" if k == "date" else " · invalid numbers")] = (
                int(invalid.sum())
            )
            flags[c + " · nonstandard format"] = int(fmt.sum())
            bad[c] |= invalid | fmt
        if k in ["category", "region", "product"]:
            inconsistent = s.groupby(s.str.casefold()).transform("nunique") > 1
            flags[c + " · inconsistent case"] = int(inconsistent.sum())
            bad[c] |= inconsistent
    bad.loc[dup, :] = True
    return (
        dict(
            score=round(100 * (1 - bad.sum().sum() / raw.size), 2),
            flags={k: n for k, n in flags.items() if n},
            affected=int(bad.any(axis=1).sum()),
        ),
        typed,
        bad.any(axis=1),
    )


def prepare(raw, p, review=False):
    m = p.get("mapping") or detect(raw)
    m = {k: c for k, c in m.items() if c}
    require(m, "Map at least one field to continue.")
    require(
        all(k in ALIASES and c in raw for k, c in m.items())
        and len(m) == len(set(m.values())),
        "Each column can have only one role.",
    )
    day = bool(p.get("dayfirst"))
    rules = p.get("rules", [])
    before, typed, flag = inspect(raw, m, day)
    clean = raw.copy()
    if "trim" in rules:
        clean = clean.apply(lambda c: c.str.strip())
    if "case" in rules:
        for k in ["product", "category", "region"]:
            if k in m:
                c = m[k]
                clean[c] = clean[c].groupby(clean[c].str.casefold()).transform("first")
    if "format" in rules:
        for c, v in typed.items():
            clean[c] = v.astype("str").where(v.notna(), clean[c])
    if "invalid" in rules:
        for c, v in typed.items():
            clean.loc[v.isna(), c] = ""
    if "dedupe" in rules:
        clean = clean.loc[~clean.duplicated()]
    if rules:
        after, typed, _ = inspect(clean, m, day)
    else:
        after = before
    if review:
        idx = raw.index[flag].tolist()[:6] or raw.index[:6].tolist()
        return dict(
            before=before,
            after=after,
            remaining=len(clean),
            original=raw.loc[idx].values.tolist(),
            changed=clean.reindex(idx, fill_value="Removed").values.tolist(),
            lines=[i + 2 for i in idx],
        )
    d = pd.DataFrame(index=clean.index)
    for k in TEXT + ["date"] + NUM:
        if k in TEXT:
            d[k] = clean[m[k]].replace(r"^\s*$", None, regex=True) if k in m else None
        else:
            d[k] = typed[m[k]] if k in m else (None if k == "date" else np.nan)
    rate = d.discount if "discount" in m else 0
    d["revenue"] = d.revenue.fillna(d.price * d.quantity * (1 - rate))
    d["cost"] = d.cost.fillna(d.unitCost * d.quantity)
    d["profit"] = d.profit.fillna(d.revenue - d.cost)
    d["cost"] = d.cost.fillna(d.revenue - d.profit)
    return clean, d, after
