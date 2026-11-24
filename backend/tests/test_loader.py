"""Tests for reading and validating uploaded CSV files."""

import pytest

from app.services.loader import CSVValidationError, load_csv
from tests.conftest import read_fixture

MAX_BYTES = 5 * 1024 * 1024


def test_loads_clean_csv():
    df = load_csv(read_fixture("clean.csv"), "clean.csv", MAX_BYTES)
    assert df.shape == (6, 5)
    assert list(df.columns) == ["product", "category", "price", "quantity", "in_stock"]


def test_loads_messy_csv_with_missing_values():
    df = load_csv(read_fixture("messy.csv"), "messy.csv", MAX_BYTES)
    assert df.shape == (10, 7)
    assert df.isna().sum().sum() == 10


def test_extension_check_is_case_insensitive():
    df = load_csv(b"a,b\n1,2\n", "DATA.CSV", MAX_BYTES)
    assert df.shape == (1, 2)


def test_falls_back_to_latin1():
    content = "city,count\nBogotá,3\n".encode("latin-1")
    df = load_csv(content, "latin.csv", MAX_BYTES)
    assert df.loc[0, "city"] == "Bogotá"


def test_strips_utf8_bom():
    content = "﻿name,value\nx,1\n".encode("utf-8")
    df = load_csv(content, "bom.csv", MAX_BYTES)
    assert list(df.columns) == ["name", "value"]


@pytest.mark.parametrize("filename", ["data.xlsx", "data.txt", "csv", "", None])
def test_rejects_wrong_file_type(filename):
    with pytest.raises(CSVValidationError, match="CSV file"):
        load_csv(b"a,b\n1,2\n", filename, MAX_BYTES)


def test_rejects_empty_file():
    with pytest.raises(CSVValidationError, match="empty"):
        load_csv(b"", "empty.csv", MAX_BYTES)


def test_rejects_file_too_large():
    content = b"a,b\n" + b"1,2\n" * 100
    with pytest.raises(CSVValidationError, match="too large"):
        load_csv(content, "big.csv", max_bytes=50)


def test_rejects_whitespace_only_file_as_no_columns():
    with pytest.raises(CSVValidationError, match="no columns"):
        load_csv(b"\n\n  \n", "blank.csv", MAX_BYTES)


def test_rejects_headers_without_rows():
    with pytest.raises(CSVValidationError, match="no data rows"):
        load_csv(b"a,b,c\n", "headers.csv", MAX_BYTES)


def test_rejects_rows_with_too_many_fields():
    with pytest.raises(CSVValidationError, match="couldn't be read"):
        load_csv(b"a,b\n1,2\n3,4,5,6\n", "broken.csv", MAX_BYTES)


def test_rejects_binary_file():
    with pytest.raises(CSVValidationError, match="text CSV"):
        load_csv(b"PK\x03\x04\x00\x00binary", "renamed.csv", MAX_BYTES)
