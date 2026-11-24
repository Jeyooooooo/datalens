"""Describe a dataset: column types, overview, per-column profiles, preview."""

import re
import warnings
from typing import Any

import numpy as np
import pandas as pd

from app.services.formatting import format_number
from app.services.serialize import to_json_safe

COLUMN_TYPES = ("numeric", "categorical", "datetime", "text", "boolean")

BOOLEAN_PAIRS = {
    frozenset({"true", "false"}),
    frozenset({"yes", "no"}),
    frozenset({"0", "1"}),
    frozenset({"y", "n"}),
    frozenset({"t", "f"}),
}

NUMERIC_THRESHOLD = 0.95  # share of values that must convert to numbers
DATETIME_THRESHOLD = 0.90  # share of values that must parse as dates
CATEGORICAL_MAX_UNIQUE = 20
CATEGORICAL_MAX_RATIO = 0.05
DATETIME_SAMPLE_SIZE = 1000  # date parsing is slow, so detection checks a sample
PREVIEW_ROWS = 10
TOP_VALUES = 10
HISTOGRAM_MAX_BINS = 10


# --- Converting values ------------------------------------------------------


def parse_datetimes(series: pd.Series) -> pd.Series:
    """Parse values as dates (unparseable ones become NaT).

    Each distinct value is parsed only once, because date columns repeat a lot
    and flexible ("mixed") parsing is slow. Time zones are converted to UTC.
    """
    if pd.api.types.is_datetime64_any_dtype(series):
        return series
    text = series.dropna().astype(str)
    uniques = pd.Series(text.unique())
    with warnings.catch_warnings():
        warnings.simplefilter("ignore")  # dateutil warns about ambiguous formats
        parsed = pd.to_datetime(uniques, errors="coerce", format="mixed", utc=True)
    lookup = pd.Series(parsed.dt.tz_localize(None).to_numpy(), index=uniques.to_numpy())
    return pd.to_datetime(text.map(lookup)).reindex(series.index)


def prepare_dataframe(df: pd.DataFrame, column_types: dict[str, str]) -> pd.DataFrame:
    """Return a copy where numeric and datetime columns have proper dtypes.

    A column of numbers stored as text becomes numeric; values that don't
    convert become missing. The analysis and /api/explore work on this copy.
    """
    typed = df.copy()
    typed.columns = [str(name) for name in typed.columns]
    for name, kind in column_types.items():
        if kind == "numeric":
            typed[name] = pd.to_numeric(typed[name], errors="coerce")
        elif kind == "datetime":
            typed[name] = parse_datetimes(typed[name])
    return typed


# --- Type detection ---------------------------------------------------------


def _normalize_token(value: Any) -> str:
    """Turn a value into lowercase text so True, "TRUE", 1 and 1.0 compare well."""
    if isinstance(value, (bool, np.bool_)):
        return str(bool(value)).lower()
    if isinstance(value, (int, float, np.number)) and float(value).is_integer():
        return str(int(value))
    return str(value).strip().lower()


def is_boolean(non_null: pd.Series) -> bool:
    """Exactly two distinct values that form a known pair (yes/no, 0/1, ...)."""
    tokens = frozenset(_normalize_token(v) for v in non_null.unique())
    return tokens in BOOLEAN_PAIRS


def is_numeric(series: pd.Series, non_null: pd.Series) -> bool:
    """A numeric dtype, or text where at least 95% of values are numbers."""
    if pd.api.types.is_bool_dtype(series):
        return False
    if pd.api.types.is_numeric_dtype(series):
        return True
    converted = pd.to_numeric(non_null, errors="coerce")
    return converted.notna().mean() >= NUMERIC_THRESHOLD


def is_datetime(series: pd.Series, non_null: pd.Series) -> bool:
    """A datetime dtype, or text where at least 90% of a sample parses as dates."""
    if pd.api.types.is_datetime64_any_dtype(series):
        return True
    sample = non_null
    if len(sample) > DATETIME_SAMPLE_SIZE:
        sample = sample.sample(n=DATETIME_SAMPLE_SIZE, random_state=0)
    return parse_datetimes(sample).notna().mean() >= DATETIME_THRESHOLD


def is_categorical(non_null: pd.Series, total_rows: int) -> bool:
    """Few distinct values: at most 20, or under 5% of the rows."""
    unique_count = non_null.nunique()
    return (
        unique_count <= CATEGORICAL_MAX_UNIQUE
        or unique_count / total_rows < CATEGORICAL_MAX_RATIO
    )


def detect_column_type(series: pd.Series) -> str:
    """Classify a column, checking the rules in order (see CLAUDE.md)."""
    non_null = series.dropna()
    if non_null.empty:
        return "text"  # an all-missing column has nothing to analyze
    if is_boolean(non_null):
        return "boolean"
    if is_numeric(series, non_null):
        return "numeric"
    if is_datetime(series, non_null):
        return "datetime"
    if is_categorical(non_null, len(series)):
        return "categorical"
    return "text"


def detect_column_types(df: pd.DataFrame) -> dict[str, str]:
    """Map each column name to its detected type."""
    return {str(name): detect_column_type(df[name]) for name in df.columns}


def looks_like_id(name: str) -> bool:
    """True for names like "id", "user_id", "Order ID" or "customerId"."""
    ends_with_id_word = re.search(r"(^|[_\s-])id$", name, re.IGNORECASE)
    camel_case_id = re.search(r"[a-z](Id|ID)$", name)
    return bool(ends_with_id_word or camel_case_id)


def measure_columns(column_types: dict[str, str]) -> list[str]:
    """Numeric columns that measure something. ID columns are left out, because
    the average, trend or outliers of an ID number aren't meaningful."""
    return [
        name
        for name, kind in column_types.items()
        if kind == "numeric" and not looks_like_id(name)
    ]


# --- Overview and preview ---------------------------------------------------


def build_overview(df: pd.DataFrame, column_types: dict[str, str]) -> dict[str, Any]:
    """Dataset-level summary: size, missing values, duplicates, type counts."""
    rows, columns = df.shape
    missing_cells = int(df.isna().sum().sum())
    total_cells = rows * columns
    type_counts = {kind: 0 for kind in COLUMN_TYPES}
    for kind in column_types.values():
        type_counts[kind] += 1

    return {
        "rows": rows,
        "columns": columns,
        "missing_cells": missing_cells,
        "missing_pct": round(missing_cells / total_cells * 100, 2) if total_cells else 0.0,
        "duplicate_rows": int(df.duplicated().sum()),
        "column_types": type_counts,
    }


def build_preview(df: pd.DataFrame, n_rows: int = PREVIEW_ROWS) -> list[dict[str, Any]]:
    """First rows of the dataset as JSON-safe dictionaries."""
    records = df.head(n_rows).to_dict(orient="records")
    return to_json_safe(records)


def rows_slice(df: pd.DataFrame, start: int, count: int) -> dict[str, Any]:
    """`count` rows starting at row number `start` (1-based, like a spreadsheet).

    The range is cut off at the end of the data. Raises ValueError if `start`
    is past the last row.
    """
    total = len(df)
    if start > total:
        raise ValueError(f"This dataset has only {total:,} rows.")
    rows = df.iloc[start - 1 : start - 1 + count]
    return {
        "start": start,
        "end": start + len(rows) - 1,
        "total_rows": total,
        "rows": to_json_safe(rows.to_dict(orient="records")),
    }


# --- Per-column stats -------------------------------------------------------


def _round(value: Any, digits: int = 2) -> float | None:
    """Round a number, turning NaN into None."""
    if value is None or pd.isna(value):
        return None
    return round(float(value), digits)


def iqr_bounds(values: pd.Series) -> tuple[float, float]:
    """The usual outlier fences: Q1 - 1.5*IQR and Q3 + 1.5*IQR."""
    q1, q3 = values.quantile(0.25), values.quantile(0.75)
    iqr = q3 - q1
    return q1 - 1.5 * iqr, q3 + 1.5 * iqr


def count_outliers(values: pd.Series) -> int:
    """Number of values outside the IQR fences."""
    low, high = iqr_bounds(values)
    return int(((values < low) | (values > high)).sum())


def numeric_stats(values: pd.Series) -> dict[str, Any]:
    """Summary statistics for a numeric column (missing values ignored)."""
    values = values.dropna()
    if values.empty:
        return {}
    return {
        "mean": _round(values.mean()),
        "median": _round(values.median()),
        "std": _round(values.std()),
        "min": _round(values.min()),
        "max": _round(values.max()),
        "q1": _round(values.quantile(0.25)),
        "q3": _round(values.quantile(0.75)),
        "skew": _round(values.skew()),
        "outliers": count_outliers(values),
    }


def top_values(values: pd.Series, n: int = TOP_VALUES) -> list[dict[str, Any]]:
    """The n most common values with their counts and share of non-missing rows."""
    counts = values.value_counts().head(n)
    total = int(values.notna().sum())
    return [
        {"value": value, "count": int(count), "pct": round(count / total * 100, 2)}
        for value, count in counts.items()
    ]


def datetime_stats(values: pd.Series) -> dict[str, Any]:
    """First date, last date and the number of days between them."""
    values = values.dropna()
    if values.empty:
        return {}
    first, last = values.min(), values.max()
    return {
        "min_date": first.date().isoformat(),
        "max_date": last.date().isoformat(),
        "range_days": int((last - first).days),
    }


def text_stats(values: pd.Series) -> dict[str, Any]:
    """Average length of the text values."""
    lengths = values.dropna().astype(str).str.len()
    return {"avg_length": _round(lengths.mean(), 1)}


# --- Per-column charts ------------------------------------------------------


def histogram(values: pd.Series, max_bins: int = HISTOGRAM_MAX_BINS) -> list[dict[str, Any]]:
    """Counts of values in up to `max_bins` equal-width bins, labeled like "0-50"."""
    values = values.dropna()
    if values.empty:
        return []
    bins = min(max_bins, values.nunique())
    counts, edges = np.histogram(values, bins=bins)
    if bins == 1:
        return [{"label": format_number(values.iloc[0]), "value": int(counts[0])}]
    return [
        {"label": f"{format_number(low)}-{format_number(high)}", "value": int(count)}
        for low, high, count in zip(edges[:-1], edges[1:], counts)
    ]


def bar_counts(values: pd.Series) -> list[dict[str, Any]]:
    """Counts of the top 10 values."""
    return [
        {"label": item["value"], "value": item["count"]} for item in top_values(values)
    ]


def time_frequency(range_days: int) -> tuple[str, str]:
    """Pick a time bucket for a date range: (pandas frequency, unit name)."""
    if range_days <= 90:
        return "D", "day"
    if range_days <= 730:
        return "W-MON", "week"
    return "MS", "month"


def resample_by_period(dates: pd.Series, values: pd.Series, how: str) -> pd.Series:
    """Aggregate values per day/week/month (chosen from the date range).

    The result is indexed by each period's start date. Periods with no rows
    get a count of 0 (and NaN for other aggregations).
    """
    frame = pd.DataFrame({"date": dates, "value": values}).dropna(subset=["date"])
    range_days = (frame["date"].max() - frame["date"].min()).days
    freq, _ = time_frequency(range_days)
    grouped = frame.set_index("date")["value"].resample(freq, label="left", closed="left")
    return grouped.count() if how == "count" else grouped.agg(how)


def line_counts(dates: pd.Series) -> list[dict[str, Any]]:
    """Number of rows per day/week/month."""
    dates = dates.dropna()
    if dates.empty:
        return []
    counts = resample_by_period(dates, pd.Series(1, index=dates.index), "count")
    return [
        {"label": period.date().isoformat(), "value": int(count)}
        for period, count in counts.items()
    ]


# --- Putting a column profile together --------------------------------------


def _stats_and_chart(values: pd.Series, kind: str) -> tuple[dict, dict | None]:
    """Type-specific stats and chart for one column."""
    if kind == "numeric":
        return numeric_stats(values), {"kind": "histogram", "data": histogram(values)}
    if kind in ("categorical", "boolean"):
        stats = {"top_values": top_values(values)}
        return stats, {"kind": "bar", "data": bar_counts(values)}
    if kind == "datetime":
        return datetime_stats(values), {"kind": "line", "data": line_counts(values)}
    return text_stats(values), None  # free text has no chart


def profile_column(name: str, values: pd.Series, kind: str) -> dict[str, Any]:
    """Full profile of one column. `values` should come from prepare_dataframe."""
    missing = int(values.isna().sum())
    stats, chart = _stats_and_chart(values, kind)
    return to_json_safe({
        "name": name,
        "type": kind,
        "is_id": looks_like_id(name),
        "missing": missing,
        "missing_pct": round(missing / len(values) * 100, 2) if len(values) else 0.0,
        "unique": int(values.nunique()),
        "stats": stats,
        "chart": chart,
    })


def profile_columns(typed: pd.DataFrame, column_types: dict[str, str]) -> list[dict]:
    """Profiles for every column, in the original order."""
    return [profile_column(name, typed[name], kind) for name, kind in column_types.items()]
