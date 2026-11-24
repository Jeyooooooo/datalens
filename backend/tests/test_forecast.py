"""Tests for the linear-trend forecast."""

import numpy as np
import pandas as pd
import pytest

from app.services.forecast import ForecastError, build_forecast, periods_ahead

TYPES = {"date": "datetime", "sales": "numeric", "region": "categorical"}


def monthly(values: list[float], start: str = "2023-01-01") -> pd.DataFrame:
    dates = pd.date_range(start, periods=len(values), freq="MS")
    return pd.DataFrame({"date": dates, "sales": values, "region": "North"})


def test_perfect_line_is_extended_exactly():
    df = monthly([100 + 10 * i for i in range(30)])  # 30 months -> monthly buckets
    result = build_forecast(df, TYPES, "sales")
    assert result["unit"] == "month"
    assert result["r2"] == 1.0
    assert result["slope_per_period"] == 10.0
    first = result["forecast"][0]
    assert first == {"date": "2025-07-01", "value": 400.0, "low": 400.0, "high": 400.0}


def test_noisy_data_has_a_range_around_the_prediction():
    rng = np.random.default_rng(0)
    df = monthly([100 + 5 * i + rng.normal(0, 10) for i in range(30)])
    for point in build_forecast(df, TYPES, "sales")["forecast"]:
        assert point["low"] < point["value"] < point["high"]


def test_forecast_never_goes_below_zero_for_positive_data():
    df = monthly([300 - 10 * i for i in range(30)])  # falling toward zero
    result = build_forecast(df, TYPES, "sales")
    assert all(p["value"] >= 0 and p["low"] >= 0 for p in result["forecast"])


def test_sum_drops_an_unfinished_last_period():
    # Daily rows over 4.5 months -> weekly buckets (Monday to Sunday). The data
    # stops on Wednesday May 15, so the last week is cut short.
    dates = pd.date_range("2024-01-01", "2024-05-15", freq="D")
    df = pd.DataFrame({"date": dates, "sales": 10.0, "region": "North"})
    result = build_forecast(df, TYPES, "sales", agg="sum")
    assert result["unit"] == "week"
    assert all(p["value"] == 70.0 for p in result["history"])  # only full weeks


def test_summary_mentions_weak_trend():
    rng = np.random.default_rng(1)
    df = monthly(list(100 + rng.normal(0, 20, 30)))
    assert "treat this forecast with caution" in build_forecast(df, TYPES, "sales")["summary"]


@pytest.mark.parametrize(
    "length, unit, expected", [(8, "month", 3), (26, "week", 6), (365, "day", 30), (40, "month", 6)]
)
def test_periods_ahead(length, unit, expected):
    assert periods_ahead(length, unit) == expected


def test_rejects_non_numeric_column():
    with pytest.raises(ForecastError, match="not a numeric column"):
        build_forecast(monthly([1] * 30), TYPES, "region")


def test_rejects_data_without_dates():
    with pytest.raises(ForecastError, match="date column"):
        build_forecast(pd.DataFrame({"sales": [1, 2]}), {"sales": "numeric"}, "sales")


def test_rejects_too_few_periods():
    with pytest.raises(ForecastError, match="at least 8"):
        build_forecast(monthly([1, 2, 3, 4, 5]), TYPES, "sales")
