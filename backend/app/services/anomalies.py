"""Find unusual rows with an Isolation Forest (scikit-learn).

An Isolation Forest builds many random decision trees. Rows that can be
separated from the rest with only a few random splits are "easy to isolate",
which means they are unusual. Unlike the per-column outlier rule, this also
catches rows whose *combination* of values is rare.

Each flagged row comes with reasons: the values that fall outside the column's
typical range (the middle 90% of values, from the 5th to the 95th percentile).
"""

from typing import Any

import pandas as pd
from sklearn.ensemble import IsolationForest

from app.services.formatting import format_number
from app.services.profiler import measure_columns
from app.services.serialize import to_json_safe

MIN_ROWS = 20  # fewer rows than this isn't enough to say what's "normal"
CONTAMINATION = 0.02  # flag the most unusual 2% of rows
MAX_RESULTS = 20  # how many flagged rows to return, most unusual first
TYPICAL_LOW, TYPICAL_HIGH = 0.05, 0.95  # percentiles that define "typical"


class AnomalyError(ValueError):
    """Raised when anomaly detection can't run. The message is shown to the user."""


def typical_ranges(data: pd.DataFrame) -> dict[str, tuple[float, float]]:
    """The 5th-95th percentile range of each column."""
    return {
        name: (data[name].quantile(TYPICAL_LOW), data[name].quantile(TYPICAL_HIGH))
        for name in data.columns
    }


def explain_row(row: pd.Series, ranges: dict[str, tuple[float, float]]) -> list[dict[str, Any]]:
    """The values in a row that fall outside their typical range, furthest first."""
    reasons = []
    for name, value in row.items():
        low, high = ranges[name]
        if low <= value <= high:
            continue
        width = (high - low) or 1.0
        distance = (low - value if value < low else value - high) / width
        reasons.append({
            "column": name,
            "value": value,
            "typical_low": low,
            "typical_high": high,
            "direction": "low" if value < low else "high",
            "_distance": distance,
        })
    reasons.sort(key=lambda reason: reason["_distance"], reverse=True)
    for reason in reasons:
        del reason["_distance"]
    return reasons


def describe(reasons: list[dict[str, Any]]) -> str:
    """One plain-English sentence explaining why a row was flagged."""
    if not reasons:
        return "Each value is within its typical range, but this combination of values is rare."
    parts = [
        f"{r['column']} is unusually {r['direction']} ({format_number(r['value'])}; "
        f"typical {format_number(r['typical_low'])} to {format_number(r['typical_high'])})"
        for r in reasons[:3]
    ]
    return "; ".join(parts) + "."


def detect_anomalies(df: pd.DataFrame, column_types: dict[str, str]) -> dict[str, Any]:
    """Run an Isolation Forest on the numeric columns and return the unusual rows.

    Rows with a missing value in any of those columns are skipped.
    """
    columns = measure_columns(column_types)
    if not columns:
        raise AnomalyError("Anomaly detection needs at least one numeric column.")
    data = df[columns].dropna()
    if len(data) < MIN_ROWS:
        raise AnomalyError(
            f"Anomaly detection needs at least {MIN_ROWS} rows with no missing numbers "
            f"(found {len(data)})."
        )

    model = IsolationForest(contamination=CONTAMINATION, random_state=0)
    flags = model.fit_predict(data)  # -1 = anomaly, 1 = normal
    # score_samples is higher for normal rows; flip it so higher = more unusual (0 to 1).
    scores = pd.Series(-model.score_samples(data), index=data.index)
    flagged = scores[flags == -1].sort_values(ascending=False)

    ranges = typical_ranges(data)
    anomalies = []
    for index, score in flagged.head(MAX_RESULTS).items():
        reasons = explain_row(data.loc[index], ranges)
        anomalies.append({
            "row": int(df.index.get_loc(index)) + 1,  # 1-based, as in a spreadsheet
            "score": round(float(score), 3),
            "explanation": describe(reasons),
            "reasons": reasons,
            "values": df.loc[index].to_dict(),
        })

    return to_json_safe({
        "columns": columns,
        "rows_checked": len(data),
        "rows_skipped": len(df) - len(data),
        "anomaly_count": len(flagged),
        "anomalies": anomalies,
        "summary": (
            f"{len(flagged):,} of {len(data):,} rows ({len(flagged) / len(data):.1%}) look unusual "
            f"based on {', '.join(columns)}."
        ),
    })
