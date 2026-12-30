import pandas as pd
from api.decisions import simulate
from api.analysis import dispatch


def test_cost_and_break_even():
    base = dict(revenue=200, cost=100, quantity=20)
    assert simulate(base, {"cost": -10})["profit"] == 110
    assert simulate(base, {"expense": 61})["breakeven"] == 13
    assert simulate(base, {"discount": 100})["margin"] is None
    assert base["cost"] == 100


def test_coverage():
    a = dispatch("analyze", pd.DataFrame({"Revenue": ["100"], "Profit": ["20"]}), {})
    assert a["health"]["coverage"] == 20 and a["health"]["score"] == 80


def test_loss():
    a = dispatch("analyze", pd.DataFrame({"Product": ["Pen"], "Profit": ["-5"]}), {})
    assert a["notes"][0]["impact"] == 5
