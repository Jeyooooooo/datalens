"""End-to-end tests for the /api endpoints."""

import uuid

import pytest

from app.config import Settings, get_settings
from app.main import app
from app.services.store import dataset_store
from tests.conftest import read_fixture


def upload(client, content: bytes, filename: str = "data.csv"):
    """POST a file to /api/analyze."""
    return client.post("/api/analyze", files={"file": (filename, content, "text/csv")})


def test_health(client):
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_analyze_clean_csv(client):
    response = upload(client, read_fixture("clean.csv"), "clean.csv")
    assert response.status_code == 200

    body = response.json()
    assert body["filename"] == "clean.csv"
    uuid.UUID(body["dataset_id"])  # raises if not a valid UUID
    assert body["overview"]["rows"] == 6
    assert body["overview"]["columns"] == 5
    assert body["overview"]["column_types"]["boolean"] == 1
    assert body["preview"][0]["product"] == "Laptop"


def test_analyze_stores_the_dataset(client):
    response = upload(client, read_fixture("messy.csv"), "messy.csv")
    stored = dataset_store.get(response.json()["dataset_id"])
    assert stored is not None
    assert stored.filename == "messy.csv"
    assert stored.df.shape == (10, 7)


def test_analyze_messy_csv_returns_nulls_not_nan(client):
    response = upload(client, read_fixture("messy.csv"), "messy.csv")
    body = response.json()
    assert body["overview"]["duplicate_rows"] == 2
    assert body["preview"][1]["age"] is None


def test_wrong_file_type_returns_400(client):
    response = upload(client, b"a,b\n1,2\n", "data.xlsx")
    assert response.status_code == 400
    assert "CSV" in response.json()["detail"]


def test_empty_file_returns_400(client):
    response = upload(client, b"", "empty.csv")
    assert response.status_code == 400
    assert "empty" in response.json()["detail"]


def test_unreadable_csv_returns_400(client):
    response = upload(client, b"a,b\n1,2\n3,4,5,6\n", "broken.csv")
    assert response.status_code == 400


def test_file_too_large_returns_400(client):
    tiny_limit = Settings(
        allowed_origins=("http://localhost:5173",),
        max_upload_mb=0.0001,  # about 100 bytes
        dataset_ttl_minutes=30,
    )
    app.dependency_overrides[get_settings] = lambda: tiny_limit

    response = upload(client, b"a,b\n" + b"1,2\n" * 100, "big.csv")
    assert response.status_code == 400
    assert "too large" in response.json()["detail"]


def test_missing_file_field_is_rejected(client):
    response = client.post("/api/analyze")
    assert response.status_code == 422


# --- Phase 2: full analysis, sample, explore --------------------------------


def test_analyze_returns_columns_insights_and_has_datetime(client):
    body = upload(client, read_fixture("with_dates.csv"), "with_dates.csv").json()
    assert body["has_datetime"] is True
    assert [c["name"] for c in body["columns"]] == ["Date", "Usage_Minutes", "App_Category"]
    assert isinstance(body["insights"], list)


def test_analyze_without_dates(client):
    body = upload(client, read_fixture("clean.csv"), "clean.csv").json()
    assert body["has_datetime"] is False


def test_sample_endpoint(client):
    response = client.get("/api/sample")
    assert response.status_code == 200
    body = response.json()
    assert body["filename"] == "screentime_sample.csv"
    assert body["overview"]["rows"] > 500
    assert body["has_datetime"] is True
    assert 0 < len(body["insights"]) <= 15
    assert dataset_store.get(body["dataset_id"]) is not None


@pytest.mark.parametrize(
    ("name", "filename", "has_datetime"),
    [
        ("screentime", "screentime_sample.csv", True),
        ("sales", "sales_sample.csv", True),
        ("weather", "weather_sample.csv", True),
        ("students", "students_sample.csv", False),
    ],
)
def test_named_sample_datasets(client, name, filename, has_datetime):
    body = client.get("/api/sample", params={"name": name}).json()
    assert body["filename"] == filename
    assert body["has_datetime"] is has_datetime
    assert body["insights"], "each sample should produce at least one insight"
    assert body["cleaning"], "each sample has deliberate problems to clean"


def test_unknown_sample_returns_404(client):
    response = client.get("/api/sample", params={"name": "nope"})
    assert response.status_code == 404
    assert "sales" in response.json()["detail"]


def test_explore_on_uploaded_dataset(client):
    dataset_id = upload(client, read_fixture("clean.csv"), "clean.csv").json()["dataset_id"]
    response = client.post("/api/explore", json={
        "dataset_id": dataset_id, "x": "category", "y": "quantity",
        "agg": "sum", "chart": "bar",
    })
    assert response.status_code == 200
    assert response.json() == {
        "chart": "bar",
        "data": [
            {"x": "Stationery", "y": 300.0},
            {"x": "Electronics", "y": 63.0},
            {"x": "Furniture", "y": 19.0},
        ],
    }


def test_explore_unknown_dataset_returns_404(client):
    response = client.post("/api/explore", json={"dataset_id": "expired", "x": "a"})
    assert response.status_code == 404
    assert "upload your file again" in response.json()["detail"]


def test_explore_bad_column_returns_400(client):
    dataset_id = upload(client, read_fixture("clean.csv"), "clean.csv").json()["dataset_id"]
    response = client.post("/api/explore", json={"dataset_id": dataset_id, "x": "nope"})
    assert response.status_code == 400


def test_explore_rejects_invalid_options(client):
    response = client.post("/api/explore", json={
        "dataset_id": "x", "x": "a", "agg": "max", "chart": "pie",
    })
    assert response.status_code == 422


# --- Phase 4: cleaning, anomalies, forecast ---------------------------------


def test_analyze_includes_cleaning_suggestions(client):
    body = upload(client, read_fixture("messy.csv"), "messy.csv").json()
    types = {item["type"] for item in body["cleaning"]}
    assert {"duplicates", "convert_numeric", "fill_missing"} <= types


def test_anomalies_endpoint(client):
    dataset_id = client.get("/api/sample").json()["dataset_id"]
    response = client.post("/api/anomalies", json={"dataset_id": dataset_id})
    assert response.status_code == 200
    body = response.json()
    assert body["anomaly_count"] > 0
    assert body["anomalies"][0]["explanation"]


def test_anomalies_on_tiny_dataset_returns_400(client):
    dataset_id = upload(client, read_fixture("clean.csv"), "clean.csv").json()["dataset_id"]
    response = client.post("/api/anomalies", json={"dataset_id": dataset_id})
    assert response.status_code == 400
    assert "at least 20 rows" in response.json()["detail"]


def test_forecast_endpoint(client):
    dataset_id = client.get("/api/sample").json()["dataset_id"]
    response = client.post("/api/forecast", json={
        "dataset_id": dataset_id, "value_column": "Usage_Minutes", "agg": "sum",
    })
    assert response.status_code == 200
    body = response.json()
    assert body["unit"] == "week"
    assert len(body["forecast"]) > 0
    assert "If the trend continues" in body["summary"]


def test_forecast_bad_column_returns_400(client):
    dataset_id = client.get("/api/sample").json()["dataset_id"]
    response = client.post("/api/forecast", json={"dataset_id": dataset_id, "value_column": "App"})
    assert response.status_code == 400


def test_new_endpoints_return_404_for_expired_dataset(client):
    assert client.post("/api/anomalies", json={"dataset_id": "gone"}).status_code == 404
    response = client.post("/api/forecast", json={"dataset_id": "gone", "value_column": "x"})
    assert response.status_code == 404


# --- Row ranges for the preview ---------------------------------------------


def test_rows_show_values_as_in_the_file(client):
    dataset_id = upload(client, read_fixture("messy.csv"), "messy.csv").json()["dataset_id"]
    response = client.post("/api/rows", json={"dataset_id": dataset_id, "start": 1, "count": 10})
    body = response.json()
    assert (body["start"], body["end"], body["total_rows"]) == (1, 10, 10)
    # Original values, not the converted ones: text stays text, dates stay as written.
    assert body["rows"][4]["age"] == "unknown"
    assert body["rows"][1]["signup_date"] == "01/07/2024"


def test_rows_custom_range(client):
    dataset_id = client.get("/api/sample").json()["dataset_id"]
    body = client.post("/api/rows", json={"dataset_id": dataset_id, "start": 100, "count": 5}).json()
    assert (body["start"], body["end"]) == (100, 104)
    assert len(body["rows"]) == 5


def test_rows_past_the_end_returns_400(client):
    dataset_id = upload(client, read_fixture("clean.csv"), "clean.csv").json()["dataset_id"]
    response = client.post("/api/rows", json={"dataset_id": dataset_id, "start": 50})
    assert response.status_code == 400
    assert "only 6 rows" in response.json()["detail"]


def test_rows_limits(client):
    dataset_id = upload(client, read_fixture("clean.csv"), "clean.csv").json()["dataset_id"]
    too_many = client.post("/api/rows", json={"dataset_id": dataset_id, "start": 1, "count": 101})
    zero = client.post("/api/rows", json={"dataset_id": dataset_id, "start": 0})
    assert too_many.status_code == 422 and zero.status_code == 422


def test_rows_expired_dataset_returns_404(client):
    assert client.post("/api/rows", json={"dataset_id": "gone", "start": 1}).status_code == 404


def test_explore_new_chart_types(client):
    dataset_id = client.get("/api/sample").json()["dataset_id"]
    for request, check in [
        ({"x": "Usage_Minutes", "chart": "histogram"}, lambda d: sum(p["y"] for p in d) == 913),
        ({"x": "App_Category", "y": "Usage_Minutes", "chart": "box"}, lambda d: "median" in d[0]),
        ({"x": "App_Category", "y": "Device", "chart": "heatmap"}, lambda d: len(d) == 5 * 3),
        ({"x": "Date", "y": "Usage_Minutes", "agg": "mean", "chart": "area"}, lambda d: len(d) > 20),
    ]:
        response = client.post("/api/explore", json={"dataset_id": dataset_id, **request})
        assert response.status_code == 200, response.json()
        assert response.json()["chart"] == request["chart"]
        assert check(response.json()["data"]), request
