import pandas as pd, pytest
from api.analysis import dispatch
from api.ingest import read, fetch


def table():
    return pd.DataFrame(
        {
            "Order ID": ["001", "001", "002"],
            "Date": ["2025-01-01", "2025-01-01", "2025-02-01"],
            "Product": ["Pen", "Pad", "Pen"],
            "Qty": ["2", "1", "-1"],
            "Price": ["10", "20", "10"],
            "Discount": ["10%", "0", "0"],
            "Unit cost": ["5", "10", "5"],
        }
    )


def test_kpis():
    t = dispatch("analyze", table(), {})["total"]
    assert (
        t["orders"] == 2
        and t["aov"] == 14
        and t["revenue"] == 28
        and t["profit"] == 13
        and t["cost"] == 15
    )
    assert t["margin"] == pytest.approx(100 * 13 / 28)
    assert t["quantity"] == 2 and t["best"] == "Pad"
    t = dispatch("analyze", table(), {"filters": {"start": "2025-02-01"}})["total"]
    assert t["revenue"] == -10 and t["orders"] == 1


def test_review():
    a = table()
    a.loc[1, "Date"] = "bad"
    a.loc[0, "Price"] = "oops"
    d = pd.concat([a, a], ignore_index=True)
    assert dispatch("analyze", d, {})["rows"] == 6
    r = dispatch("review", d, {"rules": ["dedupe", "invalid"]})
    assert r["remaining"] == 3 and r["after"]["score"] > r["before"]["score"]
    assert d.loc[1, "Date"] == "bad"


def test_missing():
    t = dispatch(
        "analyze", pd.DataFrame({"Revenue": ["0", ""], "Profit": ["-5", ""]}), {}
    )["total"]
    assert t["margin"] is None and t["orders"] is None and t["profit"] == -5
    assert dispatch("analyze", table(), {"filters": {"product": "no"}})["rows"] == 0


def test_demo_kpis():
    r = dispatch("analyze", read(*fetch("demo"))[0], {"rules": ["trim", "case"]})
    assert len(r["groups"]["month"]) == 24 and r["total"]["orders"] < r["rows"]
    print(r["total"], r["quality"])
