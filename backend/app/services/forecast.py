"""A simple forecast: fit a straight-line trend over time and extend it.

1. Aggregate the value per day, week or month (chosen from the date range).
2. Fit a linear regression (scikit-learn) of the value on the period number.
3. Predict the next few periods. The range around each prediction is
   +/- 1.96 times the spread of the past errors: roughly a 95% range,
   assuming the past errors are typical of future ones.

This only captures an overall upward or downward trend, not seasonality, so
the result is a rough estimate and is labeled as one.
"""

from typing import Any

import numpy as np
import pandas as pd
from pandas.tseries.frequencies import to_offset
from sklearn.linear_model import LinearRegression

from app.services.formatting import format_number, format_pct
from app.services.profiler import resample_by_period, time_frequency
from app.services.serialize import to_json_safe

MIN_PERIODS = 8
MAX_AHEAD = {"day": 30, "week": 12, "month": 6}
INTERVAL_Z = 1.96
PERIOD_ADJECTIVE = {"day": "daily", "week": "weekly", "month": "monthly"}
AGG_LABEL = {"mean": "average", "sum": "total"}


class ForecastError(ValueError):
    """Raised when a forecast can't be made. The message is shown to the user."""


def drop_partial_last_period(series: pd.Series, last_date: pd.Timestamp, freq: str) -> pd.Series:
    """Remove the last period if the data stops before it ends.

    A total for a half-finished month would look like a sudden drop.
    """
    period_end = series.index[-1] + to_offset(freq) - pd.Timedelta(days=1)
    return series.iloc[:-1] if last_date.normalize() < period_end else series


def aggregate(df: pd.DataFrame, date_col: str, value_col: str, agg: str) -> tuple[pd.Series, str, str]:
    """Value per period, plus the pandas frequency and its unit name."""
    frame = df[[date_col, value_col]].dropna()
    if frame.empty:
        raise ForecastError(f"There are no rows with both {date_col} and {value_col}.")
    range_days = (frame[date_col].max() - frame[date_col].min()).days
    freq, unit = time_frequency(range_days)
    series = resample_by_period(frame[date_col], frame[value_col], agg)
    if agg == "sum":
        series = drop_partial_last_period(series, frame[date_col].max(), freq)
    return series.dropna(), freq, unit


def periods_ahead(history_length: int, unit: str) -> int:
    """Forecast about a quarter as far ahead as the history goes back (capped)."""
    return min(max(3, history_length // 4), MAX_AHEAD[unit])


def fit_trend(series: pd.Series) -> tuple[LinearRegression, float, float]:
    """Fit value ~ period number. Returns the model, R² and the error spread."""
    x = np.arange(len(series)).reshape(-1, 1)
    y = series.to_numpy(dtype=float)
    model = LinearRegression().fit(x, y)
    residuals = y - model.predict(x)
    spread = float(np.std(residuals, ddof=2)) if len(y) > 2 else 0.0
    return model, float(model.score(x, y)), spread


def make_summary(value_col: str, agg: str, unit: str, forecast: list[dict], r2: float) -> str:
    """Plain-English description of the forecast and how much to trust it."""
    last = forecast[-1]
    day = pd.Timestamp(last["date"])
    date = f"{day:%b} {day.day}, {day.year}"  # e.g. "Sep 23, 2024"
    text = (
        f"If the trend continues, the {PERIOD_ADJECTIVE[unit]} {AGG_LABEL[agg]} {value_col} "
        f"would be about {format_number(last['value'])} by {date} "
        f"(likely between {format_number(last['low'])} and {format_number(last['high'])}). "
        f"The trend explains {format_pct(max(r2, 0) * 100)} of the variation in the past data"
    )
    if r2 < 0.3:
        return text + ", which is weak, so treat this forecast with caution."
    return text + ". This is a rough estimate that ignores seasonal patterns."


def build_forecast(
    df: pd.DataFrame,
    column_types: dict[str, str],
    value_col: str,
    date_col: str | None = None,
    agg: str = "mean",
) -> dict[str, Any]:
    """Validate the request, fit the trend and return history plus forecast points."""
    if date_col is None:
        date_col = next((n for n, k in column_types.items() if k == "datetime"), None)
    if date_col is None or column_types.get(date_col) != "datetime":
        raise ForecastError("A forecast needs a date column.")
    if column_types.get(value_col) != "numeric":
        raise ForecastError(f'"{value_col}" is not a numeric column.')

    series, freq, unit = aggregate(df, date_col, value_col, agg)
    if len(series) < MIN_PERIODS:
        raise ForecastError(
            f"A forecast needs at least {MIN_PERIODS} {unit}s of data (found {len(series)})."
        )

    model, r2, spread = fit_trend(series)
    ahead = periods_ahead(len(series), unit)
    future_x = np.arange(len(series), len(series) + ahead).reshape(-1, 1)
    predictions = model.predict(future_x)
    future_dates = pd.date_range(series.index[-1] + to_offset(freq), periods=ahead, freq=freq)
    floor = 0.0 if (series >= 0).all() else -np.inf  # e.g. sales can't go negative

    forecast = [
        {
            "date": date.date().isoformat(),
            "value": round(float(max(value, floor)), 2),
            "low": round(float(max(value - INTERVAL_Z * spread, floor)), 2),
            "high": round(float(max(value + INTERVAL_Z * spread, floor)), 2),
        }
        for date, value in zip(future_dates, predictions)
    ]
    history = [
        {"date": date.date().isoformat(), "value": round(float(value), 2)}
        for date, value in series.items()
    ]
    return to_json_safe({
        "date_column": date_col,
        "value_column": value_col,
        "agg": agg,
        "unit": unit,
        "history": history,
        "forecast": forecast,
        "slope_per_period": round(float(model.coef_[0]), 4),
        "r2": round(r2, 3),
        "summary": make_summary(value_col, agg, unit, forecast, r2),
    })
