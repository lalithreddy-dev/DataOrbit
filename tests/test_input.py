import pytest, io, xlwt, pandas as pd
from fastapi import HTTPException
from api.ingest import *
from api.demo import generate


def test_demo():
    data = generate()
    assert fetch("demo")[1] == data
    p = preview("a.csv", data)
    assert (
        1000 < len(read("a.csv", data)[0]) <= 5000
        and p["mapping"]["order"] == "Order ID"
    )


@pytest.mark.parametrize(
    "name,data",
    [
        ("x.txt", b"sales\n12"),
        ("a.csv", b""),
        ("a.csv", b"sales\n"),
        ("a.xlsx", b"x"),
        ("x.xls", b"test"),
        ("a.csv", b"0" * (LIMIT + 1)),
    ],
)
def test_invalid(name, data):
    with pytest.raises(HTTPException):
        read(name, data)


def test_sheets():
    f = io.BytesIO()
    with pd.ExcelWriter(f, engine="openpyxl") as w:
        for a in [1, 2]:
            pd.DataFrame({"Qty": [a]}).to_excel(w, sheet_name=str(a), index=False)
    assert preview("a.xlsx", f.getvalue(), 1)["sample"] == [["2"]]
    x = xlwt.Workbook()
    s = x.add_sheet("Shop")
    s.write(0, 0, "Item")
    s.write(1, 0, "Banana")
    b = io.BytesIO()
    x.save(b)
    assert preview("a.xls", b.getvalue())["mapping"]["product"] == "Item"


def test_private():
    a, b = store("a", b"a"), store("b", b"b")
    delete(a)
    with pytest.raises(HTTPException):
        fetch(a)
    assert fetch(b) == ("b", b"b")
    db.execute("UPDATE uploads SET touched=0 WHERE token=?", (b,))
    with pytest.raises(HTTPException):
        fetch(b)
