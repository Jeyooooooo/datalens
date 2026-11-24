"""Tests for column type detection, the overview and the preview."""

import json
import math

import numpy as np
import pandas as pd
import pytest

from app.services.loader import load_csv
from app.services.profiler import (
    build_overview,
    build_preview,
    detect_column_type,
    detect_column_types,
    histogram,
    parse_datetimes,
    prepare_dataframe,
    profile_column,
    profile_columns,
    rows_slice,
    time_frequency,
)
from app.services.serialize import to_json_safe
from tests.conftest import read_fixture

MAX_BYTES = 5 * 1024 * 1024


def load_fixture(name: str) -> pd.DataFrame:
    return load_csv(read_fixture(name), name, MAX_BYTES)


# --- Type detection ---------------------------------------------------------


def test_types_for_clean_fixture():
    assert detect_column_types(load_fixture("clean.csv")) == {
        "product": "categorical",
        "category": "categorical",
        "price": "numeric",
        "quantity": "numeric",
        "in_stock": "boolean",
    }


def test_types_for_messy_fixture():
    assert detect_column_types(load_fixture("messy.csv")) == {
        "id": "numeric",
        "name": "categorical",
        "age": "categorical",  # "unknown" makes only 89% of values numeric
        "city": "categorical",
        "signup_date": "datetime",  # mixed date formats still parse
        "score": "numeric",
        "active": "boolean",  # yes/no with a missing value
    }


def test_types_for_dates_fixture():
    types = detect_column_types(load_fixture("with_dates.csv"))
    assert types["Date"] == "datetime"
    assert types["Usage_Minutes"] == "numeric"


@pytest.mark.parametrize(
    "values",
    [[0, 1, 1, 0], ["Y", "n", "y"], [True, False, True], ["Yes", "No", None]],
)
def test_boolean_detection(values):
    assert detect_column_type(pd.Series(values)) == "boolean"


def test_numeric_text_is_numeric():
    values = [str(i) for i in range(40)]
    assert detect_column_type(pd.Series(values)) == "numeric"


def test_many_unique_strings_are_text():
    values = [f"Customer comment number {i}" for i in range(40)]
    assert detect_column_type(pd.Series(values)) == "text"


def test_repeated_strings_in_large_column_are_categorical():
    # 30 unique values (> 20) but only 3% of 1,000 rows.
    values = [f"store_{i % 30}" for i in range(1000)]
    assert detect_column_type(pd.Series(values)) == "categorical"


def test_all_missing_column_is_text():
    assert detect_column_type(pd.Series([None, None, np.nan])) == "text"


# --- Overview ---------------------------------------------------------------


def test_overview_for_messy_fixture():
    df = load_fixture("messy.csv")
    overview = build_overview(df, detect_column_types(df))
    assert overview == {
        "rows": 10,
        "columns": 7,
        "missing_cells": 10,
        "missing_pct": 14.29,  # 10 of 70 cells
        "duplicate_rows": 2,
        "column_types": {
            "numeric": 2,
            "categorical": 3,
            "datetime": 1,
            "text": 0,
            "boolean": 1,
        },
    }


def test_overview_for_clean_fixture():
    df = load_fixture("clean.csv")
    overview = build_overview(df, detect_column_types(df))
    assert overview["missing_cells"] == 0
    assert overview["missing_pct"] == 0.0
    assert overview["duplicate_rows"] == 0


# --- Preview and JSON safety ------------------------------------------------


def test_preview_has_at_most_ten_rows():
    df = pd.DataFrame({"n": range(25)})
    assert len(build_preview(df)) == 10
    assert len(build_preview(load_fixture("clean.csv"))) == 6


def test_preview_is_json_safe():
    preview = build_preview(load_fixture("messy.csv"))
    json.dumps(preview, allow_nan=False)  # raises if NaN slipped through
    assert preview[1]["age"] is None
    assert preview[0]["score"] == 88.5


def test_to_json_safe_converts_special_values():
    data = {
        "nan": float("nan"),
        "inf": math.inf,
        "np_int": np.int64(3),
        "np_float": np.float64(1.5),
        "np_bool": np.bool_(True),
        "na": pd.NA,
        "nat": pd.NaT,
        "ts": pd.Timestamp("2024-05-01"),
    }
    assert to_json_safe(data) == {
        "nan": None,
        "inf": None,
        "np_int": 3,
        "np_float": 1.5,
        "np_bool": True,
        "na": None,
        "nat": None,
        "ts": "2024-05-01T00:00:00",
    }


# --- Converting values ------------------------------------------------------


def test_parse_datetimes_handles_mixed_formats_and_missing():
    parsed = parse_datetimes(pd.Series(["2024-01-05", "01/07/2024", None, "nonsense"]))
    assert parsed.iloc[0] == pd.Timestamp("2024-01-05")
    assert parsed.iloc[1] == pd.Timestamp("2024-01-07")
    assert pd.isna(parsed.iloc[2]) and pd.isna(parsed.iloc[3])


def test_prepare_dataframe_converts_numeric_text_and_dates():
    df = load_fixture("messy.csv")
    typed = prepare_dataframe(df, detect_column_types(df))
    assert pd.api.types.is_datetime64_any_dtype(typed["signup_date"])
    assert pd.api.types.is_numeric_dtype(typed["score"])
    assert df["signup_date"].iloc[0] == "2024-01-05"  # the original is untouched


# --- Column profiles --------------------------------------------------------


def profiles_by_name(name: str) -> dict[str, dict]:
    df = load_fixture(name)
    types = detect_column_types(df)
    return {p["name"]: p for p in profile_columns(prepare_dataframe(df, types), types)}


def test_numeric_profile():
    profile = profiles_by_name("clean.csv")["quantity"]
    assert profile["type"] == "numeric"
    assert profile["missing"] == 0
    assert profile["unique"] == 6
    stats = profile["stats"]
    assert stats["min"] == 5 and stats["max"] == 300
    assert stats["median"] == 15.0
    assert stats["outliers"] == 1  # 300 is far above the rest
    assert set(stats) == {"mean", "median", "std", "min", "max", "q1", "q3", "skew", "outliers"}
    assert profile["chart"]["kind"] == "histogram"
    assert sum(point["value"] for point in profile["chart"]["data"]) == 6


def test_categorical_profile_top_values():
    profile = profiles_by_name("clean.csv")["category"]
    top = profile["stats"]["top_values"]
    assert top[0] == {"value": "Electronics", "count": 3, "pct": 50.0}
    assert profile["chart"]["kind"] == "bar"
    assert profile["chart"]["data"][0] == {"label": "Electronics", "value": 3}


def test_boolean_profile_uses_bar_chart():
    profile = profiles_by_name("messy.csv")["active"]
    assert profile["missing"] == 2
    assert profile["missing_pct"] == 20.0
    assert profile["chart"]["kind"] == "bar"


def test_datetime_profile():
    profile = profiles_by_name("with_dates.csv")["Date"]
    assert profile["stats"] == {
        "min_date": "2024-05-01",
        "max_date": "2024-05-10",
        "range_days": 9,
    }
    assert profile["chart"]["kind"] == "line"
    assert len(profile["chart"]["data"]) == 10  # one point per day
    assert profile["chart"]["data"][0] == {"label": "2024-05-01", "value": 1}


def test_profile_flags_id_columns():
    profiles = profiles_by_name("messy.csv")
    assert profiles["id"]["is_id"] is True
    assert profiles["score"]["is_id"] is False


def test_text_profile_has_no_chart():
    values = pd.Series([f"comment {i:02d}" for i in range(40)])
    profile = profile_column("Notes", values, "text")
    assert profile["stats"] == {"avg_length": 10.0}
    assert profile["chart"] is None


def test_profiles_are_json_safe():
    for name in ("clean.csv", "messy.csv", "with_dates.csv"):
        json.dumps(list(profiles_by_name(name).values()), allow_nan=False)


def test_histogram_of_a_single_value():
    assert histogram(pd.Series([7, 7, 7])) == [{"label": "7", "value": 3}]


@pytest.mark.parametrize(
    "range_days, unit", [(30, "day"), (90, "day"), (200, "week"), (1000, "month")]
)
def test_time_frequency(range_days, unit):
    assert time_frequency(range_days)[1] == unit


# --- Row ranges -------------------------------------------------------------


def test_rows_slice_custom_range():
    df = pd.DataFrame({"n": range(1, 26)})
    result = rows_slice(df, start=5, count=3)
    assert result == {"start": 5, "end": 7, "total_rows": 25, "rows": [{"n": 5}, {"n": 6}, {"n": 7}]}


def test_rows_slice_is_cut_off_at_the_end():
    df = pd.DataFrame({"n": range(1, 26)})
    result = rows_slice(df, start=20, count=10)
    assert (result["start"], result["end"]) == (20, 25)
    assert len(result["rows"]) == 6


def test_rows_slice_past_the_end():
    with pytest.raises(ValueError, match="only 25 rows"):
        rows_slice(pd.DataFrame({"n": range(25)}), start=26, count=10)
