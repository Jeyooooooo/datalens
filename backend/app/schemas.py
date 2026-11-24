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


class AnalyzeResponse(BaseModel):
    dataset_id: str
    filename: str
    overview: Overview
    columns: list[ColumnProfile]
    insights: list[Insight]
    has_datetime: bool
    preview: list[dict[str, Any]]


class ExploreRequest(BaseModel):
    dataset_id: str
    x: str
    y: str | None = None
    agg: Literal["sum", "mean", "median", "count"] = "count"
    chart: Literal["bar", "line", "scatter"] = "bar"
    limit: int = Field(default=20, ge=1, le=100)


class ExplorePoint(BaseModel):
    x: Any
    y: int | float | None


class ExploreResponse(BaseModel):
    chart: Literal["bar", "line", "scatter"]
    data: list[ExplorePoint]
