"""Chart data for user-chosen columns (the Explore tab).

Rules, per chart type:
- bar:       group by X, aggregate Y, keep the top `limit` groups by value.
- line/area: group by X, aggregate Y, sorted by X.
- scatter:   raw (X, Y) pairs, both numeric, up to 1,000 sampled points.
- histogram: counts of a numeric X in up to `limit` equal-width bins (Y not used).
- box:       spread of a numeric Y for each category of X (top `limit` groups).
- heatmap:   number of rows for each combination of two categorical columns.
If X is a date column, bar, line and area charts group by day/week/month and
are sorted by time (`limit` is not applied, so no periods are skipped).

Most charts return [{"x": ..., "y": ...}] points. Box plots and heatmaps
return richer rows; their shapes are described in their functions below.
"""

from typing import Any

import pandas as pd

from app.services.profiler import histogram, resample_by_period
from app.services.serialize import to_json_safe

MAX_POINTS = 1000
MAX_HEATMAP_CATEGORIES = 12  # per axis, so the grid stays readable
CATEGORY_TYPES = ("categorical", "boolean")


class ExploreError(ValueError):
    """Raised for a request that can't be charted. The message is shown to the user."""


def validate_request(
    column_types: dict[str, str], x: str, y: str | None, agg: str, chart: str
) -> None:
    """Check that the chosen columns exist and fit the chart and aggregation."""
    for column in (x, y):
        if column is not None and column not in column_types:
            raise ExploreError(f'Column "{column}" was not found in the dataset.')
    x_type = column_types[x]
    y_type = column_types.get(y) if y else None

    if chart == "scatter":
        if y is None:
            raise ExploreError("A scatter chart needs both an X and a Y column.")
        if x_type != "numeric" or y_type != "numeric":
            raise ExploreError("A scatter chart needs numeric X and Y columns.")
    elif chart == "histogram":
        if x_type != "numeric":
            raise ExploreError("A histogram needs a numeric X column.")
    elif chart == "box":
        if x_type not in CATEGORY_TYPES:
            raise ExploreError("A box plot needs a categorical X column (the groups).")
        if y_type != "numeric":
            raise ExploreError("A box plot needs a numeric Y column.")
    elif chart == "heatmap":
        if x_type not in CATEGORY_TYPES or y_type not in CATEGORY_TYPES:
            raise ExploreError("A heatmap needs categorical X and Y columns.")
        if x == y:
            raise ExploreError("Choose two different columns for a heatmap.")
    elif agg != "count":  # bar, line, area
        if y is None:
            raise ExploreError(f'Choose a Y column to calculate the "{agg}".')
        if y_type != "numeric":
            raise ExploreError(f'The "{agg}" needs a numeric Y column.')


def _points(index: pd.Index, values: pd.Series) -> list[dict[str, Any]]:
    """Turn an aggregated series into [{"x": ..., "y": ...}] points (y rounded)."""
    return [{"x": x, "y": round(float(y), 2)} for x, y in zip(index, values)]


def scatter_points(df: pd.DataFrame, x: str, y: str) -> list[dict[str, Any]]:
    """Raw pairs with both values present, sampled down to 1,000 points."""
    pairs = df[[x, y]].dropna()
    if len(pairs) > MAX_POINTS:
        pairs = pairs.sample(n=MAX_POINTS, random_state=0)
    return [{"x": a, "y": b} for a, b in zip(pairs[x], pairs[y])]


def aggregate_over_time(df: pd.DataFrame, x: str, y: str | None, agg: str) -> list[dict]:
    """Aggregate Y per day/week/month of the date column X."""
    values = df[y] if y else pd.Series(1, index=df.index)
    series = resample_by_period(df[x], values, agg)
    labels = [period.date().isoformat() for period in series.index]
    return _points(pd.Index(labels), series)


def aggregate_by_group(df: pd.DataFrame, x: str, y: str | None, agg: str) -> pd.Series:
    """Aggregate Y for each distinct value of X (missing X values are skipped)."""
    groups = df.dropna(subset=[x]).groupby(x)
    if agg == "count":
        return groups[y].count() if y else groups.size()
    return groups[y].agg(agg)


def histogram_points(df: pd.DataFrame, x: str, bins: int) -> list[dict[str, Any]]:
    """Row counts per equal-width bin of X, as [{"x": "0-50", "y": 640}]."""
    return [{"x": b["label"], "y": b["value"]} for b in histogram(df[x], max_bins=bins)]


def box_stats(values: pd.Series) -> dict[str, float | int]:
    """The five numbers of a box plot, using Tukey's rule for the whiskers.

    The whiskers reach the furthest values within 1.5 x IQR of the box; values
    beyond them are counted as outliers.
    """
    q1, median, q3 = values.quantile([0.25, 0.5, 0.75])
    iqr = q3 - q1
    inside = values[(values >= q1 - 1.5 * iqr) & (values <= q3 + 1.5 * iqr)]
    return {
        "min": round(float(inside.min()), 2),
        "q1": round(float(q1), 2),
        "median": round(float(median), 2),
        "q3": round(float(q3), 2),
        "max": round(float(inside.max()), 2),
        "count": int(len(values)),
        "outliers": int(len(values) - len(inside)),
    }


def box_points(df: pd.DataFrame, x: str, y: str, limit: int) -> list[dict[str, Any]]:
    """Box-plot numbers for the `limit` largest groups, highest median first.

    Each row: {"x": group, "min", "q1", "median", "q3", "max", "count", "outliers"}.
    """
    groups = df.dropna(subset=[x, y]).groupby(x)[y]
    largest = groups.size().sort_values(ascending=False).head(limit).index
    rows = [{"x": name, **box_stats(groups.get_group(name))} for name in largest]
    return sorted(rows, key=lambda row: row["median"], reverse=True)


def heatmap_cells(df: pd.DataFrame, x: str, y: str, limit: int) -> list[dict[str, Any]]:
    """Row counts for each (X, Y) combination of the most common categories.

    Each cell: {"x": x category, "y": y category, "value": rows}. Every
    combination is included (zero counts too), most common categories first.
    """
    cap = min(limit, MAX_HEATMAP_CATEGORIES)
    pairs = df[[x, y]].dropna()
    x_top = pairs[x].value_counts().head(cap).index
    y_top = pairs[y].value_counts().head(cap).index
    counts = pd.crosstab(pairs[x], pairs[y]).reindex(index=x_top, columns=y_top, fill_value=0)
    return [
        {"x": x_value, "y": y_value, "value": int(counts.loc[x_value, y_value])}
        for y_value in y_top
        for x_value in x_top
    ]


def build_chart_data(
    df: pd.DataFrame,
    column_types: dict[str, str],
    x: str,
    y: str | None,
    agg: str,
    chart: str,
    limit: int,
) -> list[dict[str, Any]]:
    """Validate the request and return JSON-safe chart data."""
    validate_request(column_types, x, y, agg, chart)

    if chart == "scatter":
        return to_json_safe(scatter_points(df, x, y))
    if chart == "histogram":
        return to_json_safe(histogram_points(df, x, bins=limit))
    if chart == "box":
        return to_json_safe(box_points(df, x, y, limit))
    if chart == "heatmap":
        return to_json_safe(heatmap_cells(df, x, y, limit))
    if column_types[x] == "datetime":
        return to_json_safe(aggregate_over_time(df, x, y, agg))

    series = aggregate_by_group(df, x, y, agg)
    if chart == "bar":
        series = series.sort_values(ascending=False).head(limit)
    else:  # line or area
        if len(series) > MAX_POINTS:
            raise ExploreError(
                f"{x} has too many distinct values for a {chart} chart "
                f"(more than {MAX_POINTS:,}). Try a bar or scatter chart."
            )
        series = series.sort_index()
    return to_json_safe(_points(series.index, series))
