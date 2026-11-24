"""Tests for the /api/explore chart data."""

import pandas as pd
import pytest

from app.services.explore import MAX_POINTS, ExploreError, build_chart_data
from app.services.profiler import detect_column_types, prepare_dataframe


@pytest.fixture
def sales() -> tuple[pd.DataFrame, dict[str, str]]:
    df = pd.DataFrame({
        "Date": ["2024-05-01", "2024-05-01", "2024-05-02", "2024-05-04"],
        "Region": ["North", "South", "North", None],
        "Units": [10, 30, 20, 5],
        "Price": [2.0, 4.0, 3.0, 1.0],
    })
    types = detect_column_types(df)
    return prepare_dataframe(df, types), types


def chart(data, x, y=None, agg="count", kind="bar", limit=20):
    df, types = data
    return build_chart_data(df, types, x=x, y=y, agg=agg, chart=kind, limit=limit)


def test_bar_mean_sorted_by_value(sales):
    assert chart(sales, "Region", "Units", "mean") == [
        {"x": "South", "y": 30.0},
        {"x": "North", "y": 15.0},
    ]


def test_bar_respects_limit(sales):
    assert chart(sales, "Region", "Price", "sum", limit=1) == [{"x": "North", "y": 5.0}]


def test_count_without_y(sales):
    assert chart(sales, "Region") == [{"x": "North", "y": 2.0}, {"x": "South", "y": 1.0}]


def test_line_sorted_by_x(sales):
    assert chart(sales, "Region", "Units", "median", kind="line") == [
        {"x": "North", "y": 15.0},
        {"x": "South", "y": 30.0},
    ]


def test_dates_are_grouped_by_day_in_time_order(sales):
    # 2024-05-03 has no rows: it's still included, with a count of 0.
    assert chart(sales, "Date", kind="line") == [
        {"x": "2024-05-01", "y": 2.0},
        {"x": "2024-05-02", "y": 1.0},
        {"x": "2024-05-03", "y": 0.0},
        {"x": "2024-05-04", "y": 1.0},
    ]


def test_scatter_returns_raw_pairs(sales):
    points = chart(sales, "Units", "Price", kind="scatter")
    assert {"x": 10, "y": 2.0} in points
    assert len(points) == 4


def test_scatter_is_sampled_to_max_points():
    df = pd.DataFrame({"a": range(5000), "b": range(5000)})
    data = (df, {"a": "numeric", "b": "numeric"})
    assert len(chart(data, "a", "b", kind="scatter")) == MAX_POINTS


@pytest.mark.parametrize(
    "kwargs, message",
    [
        ({"x": "Nope"}, "not found"),
        ({"x": "Region", "agg": "mean"}, "Choose a Y column"),
        ({"x": "Units", "y": "Region", "agg": "sum"}, "numeric Y column"),
        ({"x": "Region", "y": "Units", "kind": "scatter"}, "numeric X and Y"),
        ({"x": "Units", "kind": "scatter"}, "needs both"),
    ],
)
def test_invalid_requests(sales, kwargs, message):
    with pytest.raises(ExploreError, match=message):
        chart(sales, **kwargs)
