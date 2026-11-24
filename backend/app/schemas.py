"""Pydantic models describing the API's requests and responses."""

from typing import Any, Literal

from pydantic import BaseModel, Field


class HealthResponse(BaseModel):
    status: str


class ColumnTypeCounts(BaseModel):
    numeric: int
    categorical: int
    datetime: int
    text: int
    boolean: int


class Overview(BaseModel):
    rows: int
    columns: int
    missing_cells: int
    missing_pct: float  # percentage, e.g. 0.36 means 0.36%
    duplicate_rows: int
    column_types: ColumnTypeCounts


class ChartPoint(BaseModel):
    label: Any
    value: int | float


class ColumnChart(BaseModel):
    kind: Literal["histogram", "bar", "line"]
    data: list[ChartPoint]


class ColumnProfile(BaseModel):
    name: str
    type: Literal["numeric", "categorical", "datetime", "text", "boolean"]
    is_id: bool = False  # looks like an ID column (e.g. "user_id"); skipped by trend charts
    missing: int
    missing_pct: float
    unique: int
    # Depends on the type: numeric -> mean, median, ...; categorical/boolean ->
    # top_values; datetime -> min_date, max_date, range_days; text -> avg_length.
    stats: dict[str, Any]
    chart: ColumnChart | None  # None for text columns


class Insight(BaseModel):
    category: Literal["data_quality", "distribution", "categories", "relationship", "trend"]
    importance: Literal["high", "medium", "low"]
    text: str
    columns: list[str]


class CleaningSuggestion(BaseModel):
    type: str  # e.g. "duplicates", "fill_missing", "convert_numeric"
    priority: Literal["high", "medium", "low"]
    columns: list[str]
    issue: str
    suggestion: str
    code: str  # a pandas snippet that applies the fix


class AnalyzeResponse(BaseModel):
    dataset_id: str
    filename: str
    overview: Overview
    columns: list[ColumnProfile]
    insights: list[Insight]
    cleaning: list[CleaningSuggestion]
    has_datetime: bool
    preview: list[dict[str, Any]]


ChartType = Literal["bar", "line", "area", "scatter", "histogram", "box", "heatmap"]


class ExploreRequest(BaseModel):
    dataset_id: str
    x: str
    y: str | None = None
    agg: Literal["sum", "mean", "median", "count"] = "count"
    chart: ChartType = "bar"
    limit: int = Field(default=20, ge=1, le=100)  # groups, bins or categories to show


class ExploreResponse(BaseModel):
    chart: ChartType
    # Most charts: [{"x": ..., "y": ...}]. Box plots add min/q1/median/q3/max/count/outliers
    # per group; heatmaps return cells as {"x", "y", "value"}. See services/explore.py.
    data: list[dict[str, Any]]


class DatasetRequest(BaseModel):
    dataset_id: str


class RowsRequest(BaseModel):
    dataset_id: str
    start: int = Field(ge=1)  # 1-based row number
    count: int = Field(default=10, ge=1, le=100)


class RowsResponse(BaseModel):
    start: int
    end: int
    total_rows: int
    rows: list[dict[str, Any]]


class AnomalyReason(BaseModel):
    column: str
    value: float
    typical_low: float
    typical_high: float
    direction: Literal["low", "high"]


class Anomaly(BaseModel):
    row: int  # 1-based row number in the uploaded file (header not counted)
    score: float  # 0-1, higher = more unusual
    explanation: str
    reasons: list[AnomalyReason]
    values: dict[str, Any]  # the full row


class AnomalyResponse(BaseModel):
    columns: list[str]
    rows_checked: int
    rows_skipped: int
    anomaly_count: int
    anomalies: list[Anomaly]
    summary: str


class ForecastRequest(BaseModel):
    dataset_id: str
    value_column: str
    date_column: str | None = None  # defaults to the first date column
    agg: Literal["mean", "sum"] = "mean"


class HistoryPoint(BaseModel):
    date: str
    value: float


class ForecastPoint(BaseModel):
    date: str
    value: float
    low: float
    high: float


class ForecastResponse(BaseModel):
    date_column: str
    value_column: str
    agg: Literal["mean", "sum"]
    unit: Literal["day", "week", "month"]
    history: list[HistoryPoint]
    forecast: list[ForecastPoint]
    slope_per_period: float
    r2: float
    summary: str
