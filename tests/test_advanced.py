from api.advanced import *
from fastapi import HTTPException
import pytest


def test_exact_trend():
    dates = pd.date_range("2025-01-01", periods=200)
    d = pd.DataFrame({"date": dates.strftime("%Y-%m-%d"), "quantity": np.arange(200.0)})
    for n in [7, 30, 90]:
        f = forecast(d, {"target": "quantity", "horizon": n})
        assert f["model"] == "Trend + weekday" and f["scores"][2]["MAE"] < 0.001
        assert f["future"][0]["estimate"] == pytest.approx(200)
        assert f["start"] == str(dates[-max(14, n)].date())
    assert "reason" in forecast(d.head(10), {"target": "quantity"})


def test_segments():
    d = pd.DataFrame(
        {
            "date": ["2024-01-01", "2024-01-02", "2025-01-01"],
            "order": ["A", "A", "B"],
            "customer": ["x", "x", "y"],
            "revenue": [3, 8, 23],
        }
    )
    a, b = segments(d)
    assert (
        a["name"] == "Inactive"
        and a["frequency"] == 1
        and a["monetary"] == 11
        and b["name"] == "New"
    )


def test_ask():
    for q, _ in QUESTIONS:
        ask(dict(product=[], region=[], category=[], month=[]), q)
    with pytest.raises(HTTPException):
        ask({}, "my staff bonus?")
