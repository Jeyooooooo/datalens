"""Rule-based insights: short, plain-English findings about a dataset.

Each rule is a small function that takes an InsightContext and returns a list
of insights (possibly empty). generate_insights() runs them all, sorts the
results by importance and keeps the top 15.
"""

import re
from collections.abc import Callable
from dataclasses import dataclass
from itertools import combinations

import pandas as pd
from scipy import stats

from app.services.formatting import format_number, format_pct
from app.services.profiler import count_outliers, iqr_bounds, resample_by_period

MAX_INSIGHTS = 15
IMPORTANCE_ORDER = {"high": 0, "medium": 1, "low": 2}

MISSING_THRESHOLD = 20.0  # % of rows
SKEW_THRESHOLD = 1.0
OUTLIER_THRESHOLD = 1.0  # % of rows
DOMINANT_THRESHOLD = 50.0  # % of rows
CORRELATION_THRESHOLD = 0.7
MIN_TIME_POINTS = 8
MIN_DATES_FOR_WEEKDAYS = 14  # about two weeks, so each weekday appears more than once
TREND_P_VALUE = 0.05  # only report trends unlikely to be random noise
PERIOD_ADJECTIVE = {"month": "monthly", "day": "daily"}


@dataclass
class InsightContext:
    """Everything a rule needs: the typed data and each column's type."""

    df: pd.DataFrame  # output of profiler.prepare_dataframe
    column_types: dict[str, str]

    def columns_of(self, kind: str) -> list[str]:
        """Names of all columns of one type."""
        return [name for name, k in self.column_types.items() if k == kind]

    def measures(self) -> list[str]:
        """Numeric columns that measure something (ID columns are left out:
        the average or trend of an ID number isn't meaningful)."""
        return [name for name in self.columns_of("numeric") if not looks_like_id(name)]


def looks_like_id(name: str) -> bool:
    """True for names like "id", "user_id", "Order ID" or "customerId"."""
    ends_with_id_word = re.search(r"(^|[_\s-])id$", name, re.IGNORECASE)
    camel_case_id = re.search(r"[a-z](Id|ID)$", name)
    return bool(ends_with_id_word or camel_case_id)


def make_insight(category: str, importance: str, text: str, columns: list[str]) -> dict:
    """Build one insight in the API's shape."""
    return {"category": category, "importance": importance, "text": text, "columns": columns}


# --- Data quality -----------------------------------------------------------


def missing_values_rule(ctx: InsightContext) -> list[dict]:
    """Columns where more than 20% of values are missing."""
    insights = []
    rows = len(ctx.df)
    for name in ctx.df.columns:
        missing = int(ctx.df[name].isna().sum())
        pct = missing / rows * 100
        if pct > MISSING_THRESHOLD:
            importance = "high" if pct > 50 else "medium"
            text = (
                f"{name} is missing {format_pct(pct)} of its values "
                f"({missing:,} of {rows:,} rows)."
            )
            insights.append(make_insight("data_quality", importance, text, [name]))
    return insights


def duplicate_rows_rule(ctx: InsightContext) -> list[dict]:
    """Exact duplicate rows."""
    duplicates = int(ctx.df.duplicated().sum())
    if duplicates == 0:
        return []
    pct = duplicates / len(ctx.df) * 100
    noun = "row is an exact duplicate" if duplicates == 1 else "rows are exact duplicates"
    text = f"{duplicates:,} {noun} of another row ({format_pct(pct)} of the data)."
    return [make_insight("data_quality", "medium", text, [])]


def constant_column_rule(ctx: InsightContext) -> list[dict]:
    """Columns with the same value in every non-missing row."""
    insights = []
    for name in ctx.df.columns:
        values = ctx.df[name].dropna()
        if not values.empty and values.nunique() == 1:
            text = (
                f'{name} has the same value ("{values.iloc[0]}") in every row, '
                "so it adds no information."
            )
            insights.append(make_insight("data_quality", "low", text, [name]))
    return insights


# --- Distribution -----------------------------------------------------------


def skew_rule(ctx: InsightContext) -> list[dict]:
    """Numeric columns with a strongly lopsided distribution."""
    insights = []
    for name in ctx.measures():
        skew = ctx.df[name].skew()
        if pd.isna(skew) or abs(skew) <= SKEW_THRESHOLD:
            continue
        if skew > 0:
            shape = "right-skewed: most values are low, with a few much larger ones"
        else:
            shape = "left-skewed: most values are high, with a few much smaller ones"
        importance = "medium" if abs(skew) > 2 else "low"
        text = f"{name} is {shape} (skew {skew:.1f})."
        insights.append(make_insight("distribution", importance, text, [name]))
    return insights


def outlier_rule(ctx: InsightContext) -> list[dict]:
    """Numeric columns where more than 1% of rows are outliers (IQR method)."""
    insights = []
    for name in ctx.measures():
        values = ctx.df[name].dropna()
        if values.empty:
            continue
        outliers = count_outliers(values)
        pct = outliers / len(ctx.df) * 100
        if pct > OUTLIER_THRESHOLD:
            low, high = iqr_bounds(values)
            low = max(low, values.min())  # don't quote a range beyond the data
            high = min(high, values.max())
            text = (
                f"{name} has {outliers:,} outliers ({format_pct(pct)} of rows) "
                f"outside the typical range of {format_number(low)} to {format_number(high)}."
            )
            insights.append(make_insight("distribution", "medium", text, [name]))
    return insights


# --- Categories -------------------------------------------------------------


def dominant_category_rule(ctx: InsightContext) -> list[dict]:
    """A single category that holds more than half of a column's rows."""
    insights = []
    for name in ctx.columns_of("categorical"):
        counts = ctx.df[name].value_counts()
        if len(counts) < 2:
            continue  # constant columns are reported by constant_column_rule
        pct = counts.iloc[0] / len(ctx.df) * 100
        if pct > DOMINANT_THRESHOLD:
            text = f'"{counts.index[0]}" makes up {format_pct(pct)} of {name}.'
            insights.append(make_insight("categories", "medium", text, [name]))
    return insights


# --- Relationships ----------------------------------------------------------


def correlation_rule(ctx: InsightContext) -> list[dict]:
    """Pairs of numeric columns with a strong linear relationship."""
    insights = []
    for a, b in combinations(ctx.measures(), 2):
        pair = ctx.df[[a, b]].dropna()
        if len(pair) < 3:
            continue
        r = pair[a].corr(pair[b])
        if pd.isna(r) or abs(r) < CORRELATION_THRESHOLD:
            continue
        direction = "positive" if r > 0 else "negative"
        movement = "rise together" if r > 0 else "move in opposite directions"
        text = (
            f"{a} and {b} have a strong {direction} correlation (r = {r:.2f}): "
            f"they tend to {movement}. This doesn't mean one causes the other."
        )
        insights.append(make_insight("relationship", "high", text, [a, b]))
    return insights


# --- Time -------------------------------------------------------------------


def _first_datetime_column(ctx: InsightContext) -> str | None:
    """Time rules use the first date column, to keep the list short."""
    columns = ctx.columns_of("datetime")
    return columns[0] if columns else None


def day_of_week_rule(ctx: InsightContext) -> list[dict]:
    """For each numeric column, the day of the week with the highest average."""
    date_col = _first_datetime_column(ctx)
    if date_col is None:
        return []
    dates = ctx.df[date_col]
    if dates.dt.normalize().nunique() < MIN_DATES_FOR_WEEKDAYS:
        return []
    days = dates.dt.day_name()

    insights = []
    for name in ctx.measures():
        means = ctx.df[name].groupby(days).mean().dropna()
        if len(means) < 2:
            continue
        best_day, best = means.idxmax(), means.max()
        others = means.drop(best_day).mean()
        text = f"{best_day} has the highest average {name} ({format_number(best)})"
        importance = "low"
        if others > 0:
            lift = (best - others) / others * 100
            text += f", {format_pct(lift)} above the average of the other days"
            importance = "high" if lift >= 20 else "medium" if lift >= 10 else "low"
        insights.append(make_insight("trend", importance, text + ".", [date_col, name]))
    return insights


def _time_series(dates: pd.Series, values: pd.Series) -> tuple[pd.Series, str] | None:
    """Average per month if there are 8+ months, else per day if 8+ days."""
    frame = pd.DataFrame({"date": dates, "value": values}).dropna()
    if frame.empty:
        return None
    for freq, unit in (("MS", "month"), ("D", "day")):
        series = frame.set_index("date")["value"].resample(freq).mean().dropna()
        if len(series) >= MIN_TIME_POINTS:
            return series, unit
    return None


def trend_rule(ctx: InsightContext) -> list[dict]:
    """Overall upward or downward trend, using a linear regression over time."""
    date_col = _first_datetime_column(ctx)
    if date_col is None:
        return []

    insights = []
    for name in ctx.measures():
        result = _time_series(ctx.df[date_col], ctx.df[name])
        if result is None:
            continue
        series, unit = result
        positions = range(len(series))
        fit = stats.linregress(positions, series.to_numpy())
        if pd.isna(fit.pvalue) or fit.pvalue >= TREND_P_VALUE or fit.slope == 0:
            continue
        start = fit.intercept
        end = fit.intercept + fit.slope * (len(series) - 1)
        direction = "an upward" if fit.slope > 0 else "a downward"
        text = (
            f"{name} shows {direction} trend over time: the {PERIOD_ADJECTIVE[unit]} "
            f"average moves from about {format_number(start)} to {format_number(end)} "
            f"({format_number(fit.slope)} per {unit})."
        )
        insights.append(make_insight("trend", "medium", text, [date_col, name]))
    return insights


# --- Running all rules ------------------------------------------------------

RULES: list[Callable[[InsightContext], list[dict]]] = [
    missing_values_rule,
    duplicate_rows_rule,
    constant_column_rule,
    skew_rule,
    outlier_rule,
    dominant_category_rule,
    correlation_rule,
    day_of_week_rule,
    trend_rule,
]


def generate_insights(df: pd.DataFrame, column_types: dict[str, str]) -> list[dict]:
    """Run every rule, sort by importance and return at most 15 insights."""
    ctx = InsightContext(df=df, column_types=column_types)
    insights = [insight for rule in RULES for insight in rule(ctx)]
    insights.sort(key=lambda insight: IMPORTANCE_ORDER[insight["importance"]])
    return insights[:MAX_INSIGHTS]
