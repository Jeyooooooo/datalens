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


# --- Area, histogram, box plot, heatmap ---------------------------------------


@pytest.fixture
def shop() -> tuple[pd.DataFrame, dict[str, str]]:
    """40 orders: two categorical columns and two numbers."""
    df = pd.DataFrame({
        "Region": ["North"] * 20 + ["South"] * 15 + ["East"] * 5,
        "Channel": (["Web", "Store"] * 20),
        "Amount": [10.0 * (i % 10 + 1) for i in range(40)],
        "Items": [i % 5 + 1 for i in range(40)],
    })
    df.loc[0, "Amount"] = 1000.0  # an outlier in North
    types = detect_column_types(df)
    return prepare_dataframe(df, types), types


def test_area_works_like_line(sales):
    assert chart(sales, "Region", "Units", "median", kind="area") == chart(
        sales, "Region", "Units", "median", kind="line"
    )


def test_histogram_counts_every_row_in_bins(shop):
    points = chart(shop, "Amount", kind="histogram", limit=5)
    assert len(points) == 5
    assert sum(p["y"] for p in points) == 40
    assert points[0]["x"].startswith("10-")


def test_box_plot_numbers(shop):
    rows = {row["x"]: row for row in chart(shop, "Region", "Amount", kind="box")}
    north = rows["North"]
    assert north["count"] == 20
    assert north["outliers"] == 1  # the 1,000 order is beyond the whiskers
    assert north["max"] < 1000  # whiskers stop at the furthest typical value
    assert north["min"] <= north["q1"] <= north["median"] <= north["q3"] <= north["max"]


def test_box_plot_keeps_largest_groups_sorted_by_median(shop):
    rows = chart(shop, "Region", "Amount", kind="box", limit=2)
    assert {row["x"] for row in rows} == {"North", "South"}  # East (5 rows) dropped
    medians = [row["median"] for row in rows]
    assert medians == sorted(medians, reverse=True)


def test_heatmap_counts_every_combination(shop):
    cells = chart(shop, "Region", "Channel", kind="heatmap")
    assert len(cells) == 3 * 2  # 3 regions x 2 channels, zeros included
    assert sum(c["value"] for c in cells) == 40
    assert cells[0] == {"x": "North", "y": "Web", "value": 10}


def test_heatmap_limits_categories_per_axis():
    df = pd.DataFrame({"a": [f"a{i % 30}" for i in range(600)], "b": ["x", "y"] * 300})
    data = (df, {"a": "categorical", "b": "categorical"})
    cells = chart(data, "a", "b", kind="heatmap", limit=50)
    assert len({c["x"] for c in cells}) == 12


@pytest.mark.parametrize(
    "kwargs, message",
    [
        ({"x": "Region", "kind": "histogram"}, "histogram needs a numeric X"),
        ({"x": "Amount", "y": "Items", "kind": "box"}, "categorical X"),
        ({"x": "Region", "y": "Channel", "kind": "box"}, "numeric Y"),
        ({"x": "Region", "y": "Amount", "kind": "heatmap"}, "categorical X and Y"),
        ({"x": "Region", "y": "Region", "kind": "heatmap"}, "two different columns"),
    ],
)
def test_invalid_new_chart_requests(shop, kwargs, message):
    with pytest.raises(ExploreError, match=message):
        chart(shop, **kwargs)
