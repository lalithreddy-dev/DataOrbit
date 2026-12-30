import csv, io, re, secrets, sqlite3, time, zipfile, threading
from pathlib import Path
import pandas as pd
from fastapi import HTTPException

ROOT = Path(__file__).resolve().parents[1]
LIMIT = 8 * 1024**2
db = sqlite3.connect(":memory:", check_same_thread=False, isolation_level=None)
db.executescript((ROOT / "api/schema.sql").read_text())
lock = threading.RLock()


def require(condition, message):
    if not condition:
        raise HTTPException(400, message)


def purge():
    with lock:
        db.execute("DELETE FROM uploads WHERE touched<?", (time.time() - 3600,))


def store(name, data):
    token = secrets.token_urlsafe(32)
    with lock:
        purge()
        size, n = db.execute(
            "SELECT coalesce(sum(length(original)),0),count(*) FROM uploads"
        ).fetchone()
        require(
            size + len(data) <= 64 * 1024**2 and n < 50,
            "Local storage is full. Delete a dataset or retry later.",
        )
        db.execute(
            "INSERT INTO uploads VALUES(?,?,?,?)", (token, name, data, time.time())
        )
    return token


def fetch(token):
    if token == "demo":
        return (
            "Synthetic retail.csv",
            (ROOT / "public/synthetic-retail.csv").read_bytes(),
        )
    with lock:
        purge()
        row = db.execute(
            "SELECT filename,original FROM uploads WHERE token=?", (token,)
        ).fetchone()
        if row is None:
            raise HTTPException(404, "Dataset expired or removed. Upload it again.")
        db.execute("UPDATE uploads SET touched=? WHERE token=?", (time.time(), token))
        return row


def delete(token):
    with lock:
        db.execute("DELETE FROM uploads WHERE token=?", (token,))


def read(name, data, sheet=0):
    ext = name.lower().rsplit(".", 1)[-1]
    require(
        ext in ("csv", "xlsx", "xls") and data and len(data) <= LIMIT,
        "Select a non-empty CSV, XLS or XLSX file up to 8 MB.",
    )
    sheets = []
    try:
        if ext == "csv":
            text = data.decode("utf-8-sig")
            require("\0" not in text, "Use a UTF-8 CSV file.")
            head = text.splitlines()[0]
            delim = max(",;\t|", key=head.count)
            rows = csv.reader(io.StringIO(text), delimiter=delim, strict=True)
            width = len(next(rows))
            require(width <= 100, "Use up to 100 columns.")
            for i, row in enumerate(rows):
                require(
                    i < 50000 and width * (i + 1) <= 600000 and len(row) <= width,
                    "Check row lengths, column headers and the 600,000 cell limit.",
                )
            frame = pd.read_csv(
                io.StringIO(text),
                sep=delim,
                dtype=str,
                keep_default_na=False,
                nrows=50001,
                index_col=False,
            )
        else:
            if ext == "xlsx":
                with zipfile.ZipFile(io.BytesIO(data)) as z:
                    require(
                        len(z.infolist()) < 500
                        and sum(x.file_size for x in z.infolist()) < 40000000
                        and "xl/workbook.xml" in z.namelist(),
                        "Workbook is too large or invalid.",
                    )
                    for x in z.namelist():
                        if x.startswith("xl/worksheets/sheet") and x.endswith(".xml"):
                            positions = re.findall(rb'\br="([A-Z]+)(\d+)"', z.read(x))
                            require(
                                len(positions) <= 600000
                                and all(
                                    (len(c) == 1 or len(c) == 2 and c <= b"CV")
                                    and int(i) <= 50001
                                    for c, i in positions
                                ),
                                "Reduce the sheet to 50,000 rows and 100 columns.",
                            )
            else:
                require(
                    data.startswith(bytes.fromhex("D0CF11E0A1B11AE1")),
                    "Invalid XLS file.",
                )
            with pd.ExcelFile(
                io.BytesIO(data), engine="openpyxl" if ext == "xlsx" else "xlrd"
            ) as book:
                sheets = book.sheet_names
                require(0 <= sheet < len(sheets), "Choose an available sheet.")
                if sheet == 0 and len(sheets) > 1:
                    for candidate in range(min(len(sheets), 50)):
                        if len(book.parse(candidate, nrows=1)):
                            sheet = candidate
                            break
                frame = book.parse(sheet, dtype=str, keep_default_na=False, nrows=50001)
                frame.attrs["sheet"] = sheet
        require(
            0 < len(frame) <= 50000
            and len(frame.columns) <= 100
            and frame.size <= 600000,
            "Use 1–50,000 rows, up to 100 columns and 600,000 cells.",
        )
        frame.columns = frame.columns.map(str)
        require(
            frame.columns.is_unique and all(len(s) < 180 for s in frame.columns),
            "Use short, unique column names.",
        )
        return frame.fillna(""), sheets
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(
            400, "Could not read the table. Check the file type, headers and encoding."
        ) from None


ALIASES = {
    "order": "order id|order|invoice no|invoice|invoice number|order number|transaction id|bill no|order no|sale id|receipt id",
    "date": "order date|date|transaction date|sales date|sale date|invoice date|timestamp|purchase date|datetime|order datetime",
    "product": "product name|product|item name|item|sku|description|stock code|product id",
    "category": "category|product category|department|segment|item category",
    "customer": "customer id|client id|customer|customer name|buyer id|user id|client",
    "region": "region|territory|area|country|state|city|location|market|sales region",
    "quantity": "quantity|qty|units sold|units|sales quantity|quantity sold",
    "price": "selling price|unit price|price|price per unit|unit selling price|rate",
    "revenue": "revenue|sales|net sales|total sales|amount|total amount|sales amount|net revenue|total revenue|line total|total",
    "cost": "total cost|cost|cogs|cost of goods sold|costs|line cost",
    "unitCost": "unit cost|cost price|purchase price|cost per unit",
    "profit": "profit|gross profit|net profit|total profit|profit amount",
    "discount": "discount|discount rate|discount percent|discount percentage|discount pct",
    "inventory": "inventory|stock|stock level|stock quantity|on hand|units in stock",
}


def detect(df):
    norm = lambda s: re.sub("[^a-z0-9]", "", s.lower())
    lookup = {norm(c): c for c in df}
    return {
        k: next((lookup[norm(a)] for a in names.split("|") if norm(a) in lookup), "")
        for k, names in ALIASES.items()
    }


def preview(name, data, sheet=0):
    df, sheets = read(name, data, sheet)
    return dict(
        name=name,
        sheet=df.attrs.get("sheet", sheet),
        size=len(data),
        sheets=sheets,
        columns=list(df),
        rows=len(df),
        sample=df.head(8).values.tolist(),
        mapping=detect(df),
    )
