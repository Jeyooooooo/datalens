"""Tests for the rule-based insights."""

import numpy as np
import pandas as pd

from app.services.formatting import format_number, format_pct
from app.services.insights import MAX_INSIGHTS, generate_insights
from app.services.loader import load_csv
from app.services.profiler import detect_column_types, prepare_dataframe
from tests.conftest import read_fixture


def run(df: pd.DataFrame) -> list[dict]:
    """Detect types, convert columns and generate insights, like the API does."""
    types = detect_column_types(df)
    return generate_insights(prepare_dataframe(df, types), types)


def run_fixture(name: str) -> list[dict]:
    return run(load_csv(read_fixture(name), name, 5 * 1024 * 1024))


def texts(insights: list[dict], category: str | None = None) -> list[str]:
    return [i["text"] for i in insights if category is None or i["category"] == category]


def daily(values: list[float], start: str = "2024-01-01") -> pd.DataFrame:
    """A frame with one row per day."""
    dates = pd.date_range(start, periods=len(values), freq="D").strftime("%Y-%m-%d")
    return pd.DataFrame({"Date": dates, "Value": values})


# --- Data quality -----------------------------------------------------------


def test_high_missing_column():
    insights = run_fixture("insights_demo.csv")
    missing = [i for i in insights if "is missing" in i["text"]]
    assert missing[0]["text"] == "Notes is missing 70% of its values (7 of 10 rows)."
    assert missing[0]["importance"] == "high"
    assert missing[0]["columns"] == ["Notes"]


def test_no_missing_insight_below_threshold():
    assert not [t for t in texts(run_fixture("messy.csv")) if "is missing" in t]


def test_duplicate_rows():
    assert "2 rows are exact duplicates of another row (20% of the data)." in texts(
        run_fixture("messy.csv")
    )


def test_constant_column():
    assert any(
        t.startswith('Country has the same value ("PH")')
        for t in texts(run_fixture("insights_demo.csv"), "data_quality")
    )


def test_clean_data_has_no_quality_issues():
    assert texts(run_fixture("clean.csv"), "data_quality") == []


# --- Distribution -----------------------------------------------------------


def test_right_skew():
    df = pd.DataFrame({"Amount": [1] * 20 + [2, 3, 100]})
    skew_texts = [t for t in texts(run(df), "distribution") if "skewed" in t]
    assert skew_texts and "right-skewed" in skew_texts[0]


def test_left_skew():
    df = pd.DataFrame({"Score": [100] * 20 + [99, 98, 1]})
    assert any("left-skewed" in t for t in texts(run(df), "distribution"))


def test_symmetric_data_has_no_skew_insight():
    df = pd.DataFrame({"Height": list(range(1, 41))})
    assert texts(run(df), "distribution") == []


def test_outliers():
    df = pd.DataFrame({"Price": list(range(1, 51)) + [500, 600]})
    outliers = [t for t in texts(run(df)) if "outliers" in t]
    assert outliers == [
        # Q1 = 13.75, Q3 = 39.25 -> upper fence 39.25 + 1.5 * 25.5 = 77.5
        "Price has 2 outliers (3.8% of rows) outside the typical range of 1 to 77.5."
    ]


# --- Categories and relationships -------------------------------------------


def test_dominant_category():
    assert '"North" makes up 70% of Region.' in texts(run_fixture("insights_demo.csv"))


def test_strong_correlations_mention_no_causation():
    relationships = [
        i for i in run_fixture("insights_demo.csv") if i["category"] == "relationship"
    ]
    by_columns = {tuple(i["columns"]): i["text"] for i in relationships}
    assert "strong positive correlation" in by_columns[("Sales", "Ad_Spend")]
    assert "strong negative correlation" in by_columns[("Sales", "Returns")]
    assert all("doesn't mean one causes the other" in i["text"] for i in relationships)


def test_unrelated_columns_have_no_correlation_insight():
    rng = np.random.default_rng(0)
    df = pd.DataFrame({"A": rng.normal(size=200), "B": rng.normal(size=200)})
    assert texts(run(df), "relationship") == []


# --- Time -------------------------------------------------------------------


def test_best_day_of_week():
    # 2024-01-01 is a Monday, so every 6th of 7 days is a Saturday.
    values = [20 if day % 7 == 5 else 10 for day in range(28)]
    trend = [i for i in run(daily(values)) if "highest average" in i["text"]]
    assert trend[0]["text"] == (
        "Saturday has the highest average Value (20), "
        "100% above the average of the other days."
    )
    assert trend[0]["importance"] == "high"
    assert trend[0]["columns"] == ["Date", "Value"]


def test_upward_trend():
    rng = np.random.default_rng(1)
    values = [10 + day * 0.5 + rng.normal(0, 0.5) for day in range(30)]
    trend = [t for t in texts(run(daily(values)), "trend") if "trend over time" in t]
    assert len(trend) == 1
    assert trend[0].startswith("Value shows an upward trend over time: the daily average")


def test_downward_monthly_trend():
    dates = pd.date_range("2023-01-01", periods=12, freq="MS").strftime("%Y-%m-%d")
    df = pd.DataFrame({"Date": dates, "Value": [100 - 5 * i for i in range(12)]})
    trend = [t for t in texts(run(df), "trend") if "trend over time" in t]
    assert trend == [
        "Value shows a downward trend over time: the monthly average moves "
        "from about 100 to 45 (-5 per month)."
    ]


def test_no_trend_for_flat_data():
    df = daily([10, 12] * 15)
    assert not [t for t in texts(run(df)) if "trend over time" in t]


def test_no_trend_with_fewer_than_8_time_points():
    df = daily([1, 2, 3, 4, 5, 6, 7])
    assert not [t for t in texts(run(df)) if "trend over time" in t]


def test_no_time_insights_without_dates():
    assert texts(run_fixture("clean.csv"), "trend") == []


# --- Sorting and limits -----------------------------------------------------


def test_sorted_by_importance_and_limited():
    rng = np.random.default_rng(2)
    base = rng.normal(size=100)
    # 10 nearly identical columns -> 45 correlated pairs, far more than the limit.
    df = pd.DataFrame({f"c{i}": base + rng.normal(0, 0.01, 100) for i in range(10)})
    df["mostly_empty"] = [None] * 90 + list(range(10))
    insights = run(df)
    assert len(insights) == MAX_INSIGHTS
    order = {"high": 0, "medium": 1, "low": 2}
    ranks = [order[i["importance"]] for i in insights]
    assert ranks == sorted(ranks)


def test_sample_dataset_finds_the_built_in_patterns():
    content = read_fixture("../../app/sample_data/screentime_sample.csv")
    insights = run(load_csv(content, "screentime_sample.csv", len(content)))
    all_text = " ".join(texts(insights))
    assert "Saturday has the highest average Usage_Minutes" in all_text
    assert "Usage_Minutes shows an upward trend" in all_text
    assert "Usage_Minutes and Times_Opened have a strong positive correlation" in all_text


# --- Number formatting ------------------------------------------------------


def test_format_number():
    assert format_number(1234.567) == "1,235"
    assert format_number(52.34) == "52.3"
    assert format_number(20.0) == "20"
    assert format_number(0.4212) == "0.42"
    assert format_number(-0.001) == "0"


def test_format_pct():
    assert format_pct(0.333) == "0.3%"
    assert format_pct(5.0) == "5%"
    assert format_pct(21.4) == "21%"


# --- Guards against misleading insights -------------------------------------


def test_id_columns_are_not_treated_as_measures():
    values = [20 if day % 7 == 5 else 10 for day in range(28)]
    df = daily(values)
    df["order_id"] = range(len(df))  # perfectly trending, but meaningless
    all_text = " ".join(texts(run(df)))
    assert "order_id" not in all_text
    assert "Value" in all_text


def test_no_weekday_insight_with_fewer_than_14_dates():
    df = daily([20 if day % 7 == 5 else 10 for day in range(10)])
    assert not [t for t in texts(run(df)) if "highest average" in t]


def test_looks_like_id():
    from app.services.insights import looks_like_id

    for name in ("id", "ID", "user_id", "Order ID", "customerId", "row-id"):
        assert looks_like_id(name), name
    for name in ("Paid", "Valid", "idle_minutes", "Width"):
        assert not looks_like_id(name), name
