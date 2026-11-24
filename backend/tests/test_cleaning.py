"""Tests for the cleaning suggestions."""

import pandas as pd

from app.services.cleaning import suggest_cleaning
from app.services.loader import load_csv
from app.services.profiler import detect_column_types, prepare_dataframe
from tests.conftest import read_fixture


def run(df: pd.DataFrame) -> list[dict]:
    types = detect_column_types(df)
    return suggest_cleaning(df, prepare_dataframe(df, types), types)


def run_fixture(name: str) -> list[dict]:
    return run(load_csv(read_fixture(name), name, 5 * 1024 * 1024))


def of_type(suggestions: list[dict], kind: str) -> list[dict]:
    return [s for s in suggestions if s["type"] == kind]


def apply_code(df: pd.DataFrame, suggestions: list[dict]) -> pd.DataFrame:
    """Run the suggested pandas snippets, as a user would."""
    namespace = {"pd": pd, "df": df.copy()}
    for item in suggestions:
        exec(item["code"], namespace)  # noqa: S102 - our own generated code, in a test
    return namespace["df"]


def test_messy_fixture_suggestions():
    suggestions = run_fixture("messy.csv")
    assert of_type(suggestions, "duplicates")[0]["code"] == "df = df.drop_duplicates()"
    convert = of_type(suggestions, "convert_numeric")
    assert convert[0]["columns"] == ["age"]
    assert '"unknown"' in convert[0]["issue"]
    assert of_type(suggestions, "standardize_dates")[0]["columns"] == ["signup_date"]


def test_mostly_numeric_text_column_is_filled_like_a_number():
    fills = {s["columns"][0]: s for s in of_type(run_fixture("messy.csv"), "fill_missing")}
    assert "mean()" in fills["age"]["code"]  # not "Unknown"
    assert '"Unknown"' in fills["city"]["code"]
    assert "dropna" in fills["signup_date"]["code"]  # dates aren't guessed


def test_skewed_numeric_column_is_filled_with_median():
    df = pd.DataFrame({"amount": [1.0] * 30 + [2, 3, 500, None]})
    fill = of_type(run(df), "fill_missing")[0]
    assert "median()" in fill["code"]


def test_sorted_by_priority():
    order = {"high": 0, "medium": 1, "low": 2}
    ranks = [order[s["priority"]] for s in run_fixture("messy.csv")]
    assert ranks == sorted(ranks)


def test_clean_fixture_needs_no_fixes():
    # Its $999.99 laptop is a genuine outlier, so "review" is the only suggestion.
    assert {s["type"] for s in run_fixture("clean.csv")} == {"review_outliers"}


def test_mostly_empty_column_should_be_dropped():
    df = pd.DataFrame({"a": range(10), "notes": ["x", "y", "z"] + [None] * 7})
    drop = of_type(run(df), "drop_column")
    assert drop[0]["columns"] == ["notes"]
    assert drop[0]["priority"] == "high"
    assert not of_type(run(df), "fill_missing")  # dropping, not filling


def test_constant_column():
    df = pd.DataFrame({"a": range(10), "country": ["PH"] * 10})
    assert of_type(run(df), "drop_column")[0]["columns"] == ["country"]


def test_inconsistent_capitalization_and_spaces():
    df = pd.DataFrame({"city": ["Manila", "manila", "Cebu ", "Cebu", "Davao"] * 4})
    item = of_type(run(df), "standardize_text")[0]
    assert item["columns"] == ["city"]
    cleaned = apply_code(df, [item])
    assert sorted(cleaned["city"].unique()) == ["Cebu", "Davao", "Manila"]


def test_outlier_clip_skips_a_limit_beyond_the_data():
    df = pd.DataFrame({"minutes": list(range(1, 51)) + [500, 600]})
    item = of_type(run(df), "review_outliers")[0]
    assert item["code"] == 'df["minutes"] = df["minutes"].clip(upper=77.5)'


def test_suggested_code_runs():
    raw = load_csv(read_fixture("messy.csv"), "messy.csv", 5 * 1024 * 1024)
    cleaned = apply_code(raw, run(raw))
    assert cleaned.duplicated().sum() == 0
    assert pd.api.types.is_numeric_dtype(cleaned["age"])
    assert cleaned["age"].isna().sum() == 0
