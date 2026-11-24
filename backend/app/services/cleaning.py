"""Rule-based cleaning suggestions, each with a pandas code snippet.

Like the insight rules, each rule is a small function returning zero or more
suggestions. Rules look at the original data (`raw`, as read from the CSV) and,
where useful, the typed copy (`typed`, from profiler.prepare_dataframe).
The snippets assume the data was loaded with `df = pd.read_csv(...)`.
"""

import json
import re
from collections.abc import Callable
from dataclasses import dataclass

import pandas as pd

from app.services.formatting import format_number, format_pct
from app.services.profiler import count_outliers, iqr_bounds, measure_columns

PRIORITY_ORDER = {"high": 0, "medium": 1, "low": 2}
DROP_COLUMN_MISSING_PCT = 50.0
MIXED_NUMERIC_MIN_SHARE = 0.5  # a mostly-numeric column with some text values
OUTLIER_PCT = 1.0


@dataclass
class CleaningContext:
    raw: pd.DataFrame
    typed: pd.DataFrame
    column_types: dict[str, str]


def col(name: str) -> str:
    """A column name as Python code, e.g. df["Usage Minutes"]."""
    return f"df[{json.dumps(name)}]"


def plural(count: int, singular: str, plural_form: str) -> str:
    """ "1 value" / "3 values"."""
    return f"{count:,} {singular if count == 1 else plural_form}"


def numeric_share(values: pd.Series) -> float:
    """Share of non-missing values that convert to numbers."""
    values = values.dropna()
    return float(pd.to_numeric(values, errors="coerce").notna().mean()) if len(values) else 0.0


def is_mostly_numeric_text(raw: pd.Series, kind: str) -> bool:
    """A text column that is mostly numbers (and should be converted)."""
    return kind in ("categorical", "text") and MIXED_NUMERIC_MIN_SHARE <= numeric_share(raw) < 1


def suggestion(kind: str, priority: str, columns: list[str], issue: str, fix: str, code: str) -> dict:
    """Build one suggestion in the API's shape."""
    return {
        "type": kind, "priority": priority, "columns": columns,
        "issue": issue, "suggestion": fix, "code": code,
    }


# --- Rules ------------------------------------------------------------------


def duplicates_rule(ctx: CleaningContext) -> list[dict]:
    """Exact duplicate rows."""
    count = int(ctx.raw.duplicated().sum())
    if count == 0:
        return []
    noun = plural(count, "row is an exact duplicate", "rows are exact duplicates")
    return [suggestion(
        "duplicates", "high", [],
        f"{noun} of another row.",
        "Remove the duplicates, unless repeated rows are expected in this data.",
        "df = df.drop_duplicates()",
    )]


def mostly_missing_rule(ctx: CleaningContext) -> list[dict]:
    """Columns that are more than half empty."""
    results = []
    for name in ctx.raw.columns:
        pct = ctx.raw[name].isna().mean() * 100
        if pct > DROP_COLUMN_MISSING_PCT:
            results.append(suggestion(
                "drop_column", "high", [name],
                f"{name} is {format_pct(pct)} empty.",
                "Consider dropping this column: there is too little data to fill it in reliably.",
                f"df = df.drop(columns=[{json.dumps(name)}])",
            ))
    return results


def _fill_missing(name: str, kind: str, values: pd.Series) -> tuple[str, str]:
    """How to fill a column's missing values: (explanation, code)."""
    if kind == "numeric":
        skew = values.skew()
        if pd.notna(skew) and abs(skew) > 1:
            return ("Fill them with the median, which isn't pulled by extreme values "
                    "(this column is skewed).",
                    f"{col(name)} = {col(name)}.fillna({col(name)}.median())")
        return ("Fill them with the mean.",
                f"{col(name)} = {col(name)}.fillna({col(name)}.mean())")
    if kind == "categorical":
        return ('Fill them with "Unknown", so the missing rows stay visible in counts.',
                f'{col(name)} = {col(name)}.fillna("Unknown")')
    if kind == "boolean":
        return ("Fill them with the most common value, or keep them missing if the gap matters.",
                f"{col(name)} = {col(name)}.fillna({col(name)}.mode()[0])")
    if kind == "datetime":
        return ("Dates can't be guessed safely. Drop these rows if the date is needed.",
                f"df = df.dropna(subset=[{json.dumps(name)}])")
    return ("Fill them with an empty string.", f'{col(name)} = {col(name)}.fillna("")')


def missing_values_rule(ctx: CleaningContext) -> list[dict]:
    """Columns with some (but not most) values missing."""
    results = []
    for name, kind in ctx.column_types.items():
        missing = int(ctx.raw[name].isna().sum())
        pct = missing / len(ctx.raw) * 100
        if missing == 0 or pct > DROP_COLUMN_MISSING_PCT:
            continue
        values = ctx.typed[name]
        if is_mostly_numeric_text(ctx.raw[name], kind):
            # numbers_as_text_rule suggests converting it first, so fill it like a number.
            kind, values = "numeric", pd.to_numeric(ctx.raw[name], errors="coerce")
        fix, code = _fill_missing(name, kind, values)
        priority = "medium" if pct >= 5 else "low"
        results.append(suggestion(
            "fill_missing", priority, [name],
            f"{name} has {plural(missing, 'missing value', 'missing values')} ({format_pct(pct)}).",
            fix, code,
        ))
    return results


def constant_column_rule(ctx: CleaningContext) -> list[dict]:
    """Columns with a single value."""
    results = []
    for name in ctx.raw.columns:
        values = ctx.raw[name].dropna()
        if not values.empty and values.nunique() == 1:
            results.append(suggestion(
                "drop_column", "low", [name],
                f'{name} has the same value ("{values.iloc[0]}") in every row.',
                "Drop it: a column that never changes adds no information.",
                f"df = df.drop(columns=[{json.dumps(name)}])",
            ))
    return results


def numbers_as_text_rule(ctx: CleaningContext) -> list[dict]:
    """Mostly-numeric columns that contain some text, such as "unknown" or "N/A"."""
    results = []
    for name, kind in ctx.column_types.items():
        if not is_mostly_numeric_text(ctx.raw[name], kind):
            continue
        values = ctx.raw[name].dropna()
        bad = values[pd.to_numeric(values, errors="coerce").isna()]
        examples = ", ".join(f'"{v}"' for v in bad.unique()[:3])
        results.append(suggestion(
            "convert_numeric", "high", [name],
            f"{name} is mostly numbers, but {plural(len(bad), 'value is', 'values are')} not ({examples}).",
            "Convert it to numbers. The non-numeric values become missing, "
            "which you can then fill or drop.",
            f'{col(name)} = pd.to_numeric({col(name)}, errors="coerce")',
        ))
    return results


def inconsistent_text_rule(ctx: CleaningContext) -> list[dict]:
    """Category values that differ only by capitalization or extra spaces."""
    results = []
    for name, kind in ctx.column_types.items():
        if kind not in ("categorical", "boolean"):
            continue
        values = ctx.raw[name].dropna()
        if values.empty or not all(isinstance(v, str) for v in values.unique()):
            continue
        normalized = values.str.strip().str.lower()
        has_spaces = (values != values.str.strip()).any()
        if normalized.nunique() < values.nunique() or has_spaces:
            groups = values.groupby(normalized).unique()
            variants = next((list(g) for g in groups if len(g) > 1), list(values.unique()[:2]))
            examples = " and ".join(f'"{v}"' for v in variants[:2])
            results.append(suggestion(
                "standardize_text", "medium", [name],
                f"{name} has values that differ only in capitalization or spaces (e.g. {examples}).",
                "Trim spaces and use one capitalization, so these count as the same category.",
                f"{col(name)} = {col(name)}.str.strip().str.title()",
            ))
    return results


def _shape(text: str) -> str:
    """A value's pattern: digits become 9, letters become A ("2024-05-01" -> "9999-99-99")."""
    return re.sub(r"[A-Za-z]+", "A", re.sub(r"\d", "9", text.strip()))


def mixed_date_formats_rule(ctx: CleaningContext) -> list[dict]:
    """Date columns written in more than one format."""
    results = []
    for name, kind in ctx.column_types.items():
        stored_as_text = not pd.api.types.is_numeric_dtype(ctx.raw[name])
        if kind != "datetime" or not stored_as_text:
            continue
        shapes = ctx.raw[name].dropna().astype(str).map(_shape)
        if shapes.nunique() > 1:
            examples = ctx.raw[name].dropna().astype(str).groupby(shapes).first().head(2)
            results.append(suggestion(
                "standardize_dates", "medium", [name],
                f"{name} mixes date formats (e.g. {' and '.join(repr(v) for v in examples)}).",
                "Convert it to real dates so it sorts and groups correctly. "
                "Check a few values: a date like 01/07/2024 could be January 7 or July 1.",
                f'{col(name)} = pd.to_datetime({col(name)}, format="mixed")',
            ))
    return results


def outliers_rule(ctx: CleaningContext) -> list[dict]:
    """Numeric columns with many values far outside the usual range."""
    results = []
    for name in measure_columns(ctx.column_types):
        values = ctx.typed[name].dropna()
        if values.empty:
            continue
        outliers = count_outliers(values)
        if outliers / len(ctx.raw) * 100 <= OUTLIER_PCT:
            continue
        results.append(suggestion(
            "review_outliers", "low", [name],
            f"{name} has {plural(outliers, 'value', 'values')} outside the typical range "
            f"({_typical_range_text(values)}).",
            "Check whether they are real or data-entry errors. If they're errors, "
            "cap them at the range limits (or remove those rows).",
            f"{col(name)} = {col(name)}.clip({_clip_arguments(values)})",
        ))
    return results


def _clip_limits(values: pd.Series) -> tuple[float | None, float | None]:
    """IQR fences, leaving out a fence that lies beyond the data (nothing to cap there)."""
    low, high = iqr_bounds(values)
    return (
        round(float(low), 2) if low > values.min() else None,
        round(float(high), 2) if high < values.max() else None,
    )


def _typical_range_text(values: pd.Series) -> str:
    low, high = iqr_bounds(values)
    return f"{format_number(max(low, values.min()))} to {format_number(min(high, values.max()))}"


def _clip_arguments(values: pd.Series) -> str:
    """Arguments for Series.clip(), e.g. "upper=103.0" or "1.5, 103.0"."""
    low, high = _clip_limits(values)
    if low is not None and high is not None:
        return f"{low}, {high}"
    return f"lower={low}" if low is not None else f"upper={high}"


RULES: list[Callable[[CleaningContext], list[dict]]] = [
    duplicates_rule,
    numbers_as_text_rule,
    mostly_missing_rule,
    inconsistent_text_rule,
    mixed_date_formats_rule,
    missing_values_rule,
    constant_column_rule,
    outliers_rule,
]


def suggest_cleaning(raw: pd.DataFrame, typed: pd.DataFrame, column_types: dict[str, str]) -> list[dict]:
    """Run every rule and return the suggestions, most important first."""
    ctx = CleaningContext(raw=raw, typed=typed, column_types=column_types)
    results = [item for rule in RULES for item in rule(ctx)]
    results.sort(key=lambda item: PRIORITY_ORDER[item["priority"]])
    return results
