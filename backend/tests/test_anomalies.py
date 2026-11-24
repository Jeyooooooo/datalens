"""Tests for Isolation Forest anomaly detection."""

import numpy as np
import pandas as pd
import pytest

from app.services.anomalies import AnomalyError, describe, detect_anomalies


def normal_data(rows: int = 200, seed: int = 0) -> pd.DataFrame:
    rng = np.random.default_rng(seed)
    minutes = rng.normal(50, 5, rows)
    return pd.DataFrame({
        "order_id": range(rows),
        "minutes": minutes,
        "opens": minutes / 5 + rng.normal(0, 0.5, rows),
    })


TYPES = {"order_id": "numeric", "minutes": "numeric", "opens": "numeric"}


def test_finds_a_planted_extreme_row():
    df = normal_data()
    df.loc[57, "minutes"] = 400
    result = detect_anomalies(df, TYPES)
    top = result["anomalies"][0]
    assert top["row"] == 58  # 1-based
    assert top["reasons"][0]["column"] == "minutes"
    assert top["reasons"][0]["direction"] == "high"
    assert "minutes is unusually high (400" in top["explanation"]


def test_finds_an_unusual_combination():
    df = normal_data()
    # Both values are ordinary on their own, but opens is far too high for these minutes.
    df.loc[10, ["minutes", "opens"]] = [42.0, 12.5]
    rows = [a["row"] for a in detect_anomalies(df, TYPES)["anomalies"]]
    assert 11 in rows


def test_id_columns_are_ignored():
    result = detect_anomalies(normal_data(), TYPES)
    assert result["columns"] == ["minutes", "opens"]


def test_flags_about_two_percent_and_reports_counts():
    df = normal_data(rows=500)
    df.loc[[1, 2], "minutes"] = None
    result = detect_anomalies(df, TYPES)
    assert result["rows_checked"] == 498
    assert result["rows_skipped"] == 2
    assert 5 <= result["anomaly_count"] <= 15
    scores = [a["score"] for a in result["anomalies"]]
    assert scores == sorted(scores, reverse=True)
    assert all(0 < s <= 1 for s in scores)


def test_results_are_reproducible():
    df = normal_data()
    assert detect_anomalies(df, TYPES) == detect_anomalies(df, TYPES)


def test_needs_numeric_columns():
    df = pd.DataFrame({"city": ["a", "b"] * 20})
    with pytest.raises(AnomalyError, match="numeric column"):
        detect_anomalies(df, {"city": "categorical"})


def test_needs_enough_rows():
    with pytest.raises(AnomalyError, match="at least 20 rows"):
        detect_anomalies(normal_data(rows=10), TYPES)


def test_describe_without_reasons():
    assert "combination" in describe([])
