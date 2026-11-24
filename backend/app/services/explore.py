"""Chart data for user-chosen columns (the Explore tab).

Rules:
- bar:     group by X, aggregate Y, keep the top `limit` groups by value.
- line:    group by X, aggregate Y, sorted by X.
- scatter: raw (X, Y) pairs, both numeric, up to 1,000 sampled points.
If X is a date column, bar and line charts group by day/week/month and are
sorted by time (`limit` is not applied, so no periods are skipped).
"""

from typing import Any

import pandas as pd

from app.services.profiler import resample_by_period
from app.services.serialize import to_json_safe

MAX_POINTS = 1000


class ExploreError(ValueError):
    """Raised for a request that can't be charted. The message is shown to the user."""


def validate_request(
    column_types: dict[str, str], x: str, y: str | None, agg: str, chart: str
) -> None:
    """Check that the chosen columns exist and fit the chart and aggregation."""
    for column in (x, y):
        if column is not None and column not in column_types:
            raise ExploreError(f'Column "{column}" was not found in the dataset.')
    if chart == "scatter":
        if y is None:
            raise ExploreError("A scatter chart needs both an X and a Y column.")
        if column_types[x] != "numeric" or column_types[y] != "numeric":
            raise ExploreError("A scatter chart needs numeric X and Y columns.")
        return
    if agg != "count":
        if y is None:
            raise ExploreError(f'Choose a Y column to calculate the "{agg}".')
        if column_types[y] != "numeric":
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


def build_chart_data(
    df: pd.DataFrame,
    column_types: dict[str, str],
    x: str,
    y: str | None,
    agg: str,
    chart: str,
    limit: int,
) -> list[dict[str, Any]]:
    """Validate the request and return JSON-safe chart points."""
    validate_request(column_types, x, y, agg, chart)

    if chart == "scatter":
        return to_json_safe(scatter_points(df, x, y))
    if column_types[x] == "datetime":
        return to_json_safe(aggregate_over_time(df, x, y, agg))

    series = aggregate_by_group(df, x, y, agg)
    if chart == "bar":
        series = series.sort_values(ascending=False).head(limit)
    else:  # line
        if len(series) > MAX_POINTS:
            raise ExploreError(
                f"{x} has too many distinct values for a line chart "
                f"(more than {MAX_POINTS:,}). Try a bar or scatter chart."
            )
        series = series.sort_index()
    return to_json_safe(_points(series.index, series))
