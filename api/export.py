import io, re, textwrap, datetime
from fastapi import Response
from reportlab.pdfgen.canvas import Canvas
from reportlab.lib.pagesizes import A4
from .ingest import ROOT
import pandas as pd


def protect(v):
    if (
        isinstance(v, str)
        and re.match(r"^[\s\x00-\x1f]*[=+@\-＝＋－＠]", v)
        and not re.fullmatch(r"[+-]\d+(\.\d+)?", v)
    ):
        return "'" + v
    return v


def attachment(name, data, mime):
    return Response(
        data,
        media_type=mime,
        headers={"Content-Disposition": "attachment; filename=dataorbit-" + name},
    )


def csv_file(name, df):
    df = df.map(protect)
    df.columns = [protect(k) for k in df]
    return attachment(
        name + ".csv",
        df.to_csv(index=False, encoding="utf-8-sig").encode("utf-8-sig"),
        "text/csv",
    )


def report(r, p, demo):
    buf = io.BytesIO()
    pdf = Canvas(buf, pagesize=A4)
    pdf.setTitle("DataOrbit | Performance report")
    page = 0

    def new():
        nonlocal page
        if page:
            pdf.showPage()
        page += 1
        pdf.setFillColorRGB(0.03, 0.09, 0.22)
        pdf.rect(0, 748, 596, 94, fill=1, stroke=0)
        pdf.drawImage(str(ROOT / "public/icon.png"), 38, 773, 46, 46, mask="auto")
        pdf.setFillColorRGB(1, 1, 1)
        pdf.setFont("Helvetica-Bold", 20)
        pdf.drawString(96, 799, "DataOrbit   /   Business performance")
        pdf.setFont("Helvetica", 10)
        pdf.drawString(
            96,
            778,
            ("Synthetic retail demo" if demo else "Private dataset")
            + "     |     "
            + (" to ".join(r["period"]) or "Undated")
            + "     |     "
            + str(p.get("currency", "USD"))[:3],
        )
        pdf.setFillColorRGB(0.33, 0.4, 0.5)
        pdf.drawString(
            40,
            29,
            f"Generated {datetime.date.today()}    /    Internal analysis                                     DataOrbit      {page:02}",
        )
        return 716

    y = new()

    def line(text, bold=False):
        nonlocal y
        for t in textwrap.wrap(text, 72 if bold else 95):
            if y < (90 if bold else 60):
                y = new()
            pdf.setFillColorRGB(*((0.02, 0.32, 0.8) if bold else (0.1, 0.15, 0.25)))
            pdf.setFont("Helvetica-Bold" if bold else "Helvetica", 13 if bold else 10)
            pdf.drawString(40, y, t)
            y -= 20 if bold else 15

    line(
        f'{r["rows"]:,} selected lines    /    Source quality {r["quality"]["score"]}%    /    Health coverage {r["health"]["coverage"]}% ',
        True,
    )
    line(
        "Filters: "
        + (
            ", ".join(f"{k} = {v}" for k, v in p.get("filters", {}).items() if v)
            or "Full dataset"
        )
    )
    for key, val in r["total"].items():
        value = (
            "Unavailable"
            if val is None
            else (f"{val:,.2f}" if isinstance(val, float) else str(val))
        )
        label = {
            "aov": "Average order value",
            "growth": "Latest month vs previous (%)",
            "yoy": "Latest month vs prior year (%)",
            "margin": "Margin (%)",
            "best": "Highest product revenue",
            "worst": "Lowest product revenue",
        }.get(key, key.title())
        line(f"{label}    /    {value}")
    y -= 10
    line("Calculation notes and data quality", True)
    line(
        "Revenue uses line totals or units x price x (1 - discount). Profit uses reported values or revenue less cost. Margin uses paired profit and revenue. Average order value uses revenue with IDs divided by distinct orders with revenue. Missing values are excluded by metric. Growth may include partial months."
    )
    line("Usable rows: " + ", ".join(f"{k} {v}" for k, v in r["coverage"].items()))
    line(
        "Cleaning steps: "
        + (", ".join(p.get("rules", [])) or "None")
        + ". Quality measures unflagged cells across the sheet. Repeated lines flag the full repeated row."
    )
    line(
        "Remaining flags: "
        + (", ".join(f"{k} ({v})" for k, v in r["quality"]["flags"].items()) or "None")
    )
    y -= 10
    line(
        "Health score: "
        + str(
            r["health"]["score"] if r["health"]["score"] is not None else "Unavailable"
        ),
        True,
    )
    line(
        "Internal measure only. Available scores carry equal weights and are clipped to 0-100."
    )
    for item in r["health"]["parts"]:
        line(
            f'{item["name"]}: {item["score"] if item["score"] is not None else "Unavailable"}. {item["method"]}'
        )
    y = new()
    line("Business findings and recommended actions", True)
    if not r["notes"]:
        line("No supported findings for the current selection.")
    for n in r["notes"]:
        y -= 8
        if y < 155:
            y = new()
        line(n["severity"] + "   /   " + n["title"], True)
        line(n["evidence"] + " " + n["why"])
        line(n["action"] + " " + n["limit"])
    pdf.save()
    return attachment("performance.pdf", buf.getvalue(), "application/pdf")
