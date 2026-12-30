from fastapi.testclient import TestClient
from api.main import app
from api.ingest import read
from api.analysis import dispatch

client = TestClient(app)


def test_lifecycle():
    h = {"x-dataset": "new", "x-name": "shop.csv"}
    raw = b"product,revenue,profit\n=SUM(B2),120,12\nPen,30,-4"
    res = client.post("/api/upload", headers=h, content=raw)
    token = res.json()["token"]

    def call(action):
        return client.post("/api/" + action, headers={"x-dataset": token}, json={})

    assert call("analyze").json()["total"]["revenue"] == 150
    assert call("report").content.startswith(b"%PDF")
    assert "'=SUM" in call("clean").text and ",-4" in call("clean").text
    for a in ["summary", "products"]:
        assert "attachment" in call(a).headers["content-disposition"]
    assert call("delete").is_success
    assert call("preview").status_code == 404


def test_large():
    d = read("large.csv", b"sales,Order ID\n" + b"1,1\n" * 50000)[0]
    r = dispatch("analyze", d, {})
    assert r["total"]["revenue"] == 50000 and r["total"]["orders"] == 1


def test_demo_endpoints():
    for a in ["forecast", "report", "segments", "analyze", "review"]:
        res = client.post(
            "/api/" + a, headers={"x-dataset": "demo"}, json={"rules": ["case", "trim"]}
        )
        assert res.is_success, (a, res.text[:80])


def test_invalid():
    assert (
        client.post(
            "/api/upload",
            headers={"x-dataset": "new", "x-name": "bad.xls"},
            content=b"bad",
        ).status_code
        == 400
    )
    assert (
        client.post(
            "/api/preview",
            headers={"x-dataset": "demo", "sec-fetch-site": "cross-site"},
        ).status_code
        == 403
    )
