"""Read an uploaded CSV file into a DataFrame, with clear validation errors."""

import io

import pandas as pd


class CSVValidationError(ValueError):
    """Raised when an upload can't be used. The message is shown to the user."""


def validate_filename(filename: str | None) -> None:
    """Accept only files ending in .csv.

    We check the extension rather than the browser's content type, because
    browsers disagree on it (Windows often sends "application/vnd.ms-excel").
    """
    if not filename or not filename.lower().endswith(".csv"):
        raise CSVValidationError("Please upload a CSV file (ending in .csv).")


def validate_size(content: bytes, max_bytes: int) -> None:
    """Reject empty files and files over the size limit."""
    if len(content) == 0:
        raise CSVValidationError("The file is empty.")
    if len(content) > max_bytes:
        limit_mb = max_bytes / (1024 * 1024)
        raise CSVValidationError(f"The file is too large. The limit is {limit_mb:g} MB.")


def decode_bytes(content: bytes) -> str:
    """Decode as UTF-8 (ignoring a BOM if present), falling back to latin-1."""
    if b"\x00" in content:
        # Null bytes don't appear in real text files: this is likely binary (e.g. Excel).
        raise CSVValidationError("The file doesn't look like a text CSV file.")
    try:
        return content.decode("utf-8-sig")
    except UnicodeDecodeError:
        # latin-1 can decode any byte sequence, so this never fails.
        return content.decode("latin-1")


def parse_csv(text: str) -> pd.DataFrame:
    """Parse CSV text and make sure it has columns and at least one data row."""
    try:
        df = pd.read_csv(io.StringIO(text))
    except pd.errors.EmptyDataError:
        raise CSVValidationError("The file has no columns.") from None
    except (pd.errors.ParserError, ValueError) as error:
        raise CSVValidationError(f"The CSV file couldn't be read: {error}") from None

    if df.shape[1] == 0:
        raise CSVValidationError("The file has no columns.")
    if df.shape[0] == 0:
        raise CSVValidationError("The file has column headers but no data rows.")
    return df


def load_csv(content: bytes, filename: str | None, max_bytes: int) -> pd.DataFrame:
    """Validate an uploaded file and return it as a DataFrame."""
    validate_filename(filename)
    validate_size(content, max_bytes)
    text = decode_bytes(content)
    return parse_csv(text)
