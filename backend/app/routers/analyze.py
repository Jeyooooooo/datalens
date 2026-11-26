"""The /api endpoints."""

from pathlib import Path

import pandas as pd
from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile

from app.config import Settings, get_settings
from app.schemas import (
    AnalyzeResponse,
    AnomalyResponse,
    DatasetRequest,
    ExploreRequest,
    ExploreResponse,
    ForecastRequest,
    ForecastResponse,
    HealthResponse,
    RowsRequest,
    RowsResponse,
)
from app.services.anomalies import AnomalyError, detect_anomalies
from app.services.cleaning import suggest_cleaning
from app.services.explore import ExploreError, build_chart_data
from app.services.forecast import ForecastError, build_forecast
from app.services.insights import generate_insights
from app.services.loader import CSVValidationError, load_csv
from app.services.profiler import (
    build_overview,
    build_preview,
    detect_column_types,
    prepare_dataframe,
    profile_columns,
    rows_slice,
)
from app.services.store import DatasetStore, StoredDataset, get_store

router = APIRouter(prefix="/api")

SAMPLE_DIR = Path(__file__).parent.parent / "sample_data"
# Built-in sample datasets (all synthetic; see scripts/make_samples.py), by name.
SAMPLES = {
    "screentime": "screentime_sample.csv",
    "sales": "sales_sample.csv",
    "weather": "weather_sample.csv",
    "students": "students_sample.csv",
}
DEFAULT_SAMPLE = "screentime"


def run_analysis(df: pd.DataFrame, filename: str, store: DatasetStore) -> AnalyzeResponse:
    """Profile a loaded dataset, generate insights, and store it for /api/explore."""
    column_types = detect_column_types(df)
    typed = prepare_dataframe(df, column_types)
    dataset_id = store.add(typed, filename, column_types, raw=df)

    return AnalyzeResponse(
        dataset_id=dataset_id,
        filename=filename,
        overview=build_overview(df, column_types),
        columns=profile_columns(typed, column_types),
        insights=generate_insights(typed, column_types),
        cleaning=suggest_cleaning(df, typed, column_types),
        has_datetime="datetime" in column_types.values(),
        preview=build_preview(df),
    )


def get_dataset_or_404(store: DatasetStore, dataset_id: str) -> StoredDataset:
    """Look up a stored dataset, or tell the user to upload it again."""
    dataset = store.get(dataset_id)
    if dataset is None:
        raise HTTPException(
            status_code=404,
            detail="This dataset has expired or doesn't exist. Please upload your file again.",
        )
    return dataset


@router.get("/health", response_model=HealthResponse)
def health() -> HealthResponse:
    """Lightweight check, also used by the frontend to wake the server."""
    return HealthResponse(status="ok")


@router.post("/analyze", response_model=AnalyzeResponse)
def analyze(
    file: UploadFile = File(...),
    store: DatasetStore = Depends(get_store),
    settings: Settings = Depends(get_settings),
) -> AnalyzeResponse:
    """Validate an uploaded CSV, store it, and return its analysis."""
    # Read one byte past the limit: enough to know the file is too large
    # without loading a huge upload into memory.
    content = file.file.read(settings.max_upload_bytes + 1)
    try:
        df = load_csv(content, file.filename, settings.max_upload_bytes)
    except CSVValidationError as error:
        raise HTTPException(status_code=400, detail=str(error)) from None
    return run_analysis(df, file.filename or "upload.csv", store)


@router.get("/sample", response_model=AnalyzeResponse)
def sample(
    name: str = Query(DEFAULT_SAMPLE, description=f"One of: {', '.join(SAMPLES)}"),
    store: DatasetStore = Depends(get_store),
) -> AnalyzeResponse:
    """Run the same analysis on one of the built-in sample datasets."""
    filename = SAMPLES.get(name)
    if filename is None:
        raise HTTPException(
            status_code=404,
            detail=f"There's no sample dataset called '{name}'. Choose one of: {', '.join(SAMPLES)}.",
        )
    content = (SAMPLE_DIR / filename).read_bytes()
    df = load_csv(content, filename, max_bytes=len(content))
    return run_analysis(df, filename, store)


@router.post("/explore", response_model=ExploreResponse)
def explore(
    request: ExploreRequest, store: DatasetStore = Depends(get_store)
) -> ExploreResponse:
    """Chart data for the columns, aggregation and chart type the user picked."""
    dataset = get_dataset_or_404(store, request.dataset_id)
    try:
        data = build_chart_data(
            dataset.df,
            dataset.column_types,
            x=request.x,
            y=request.y,
            agg=request.agg,
            chart=request.chart,
            limit=request.limit,
        )
    except ExploreError as error:
        raise HTTPException(status_code=400, detail=str(error)) from None
    return ExploreResponse(chart=request.chart, data=data)


@router.post("/rows", response_model=RowsResponse)
def rows(request: RowsRequest, store: DatasetStore = Depends(get_store)) -> RowsResponse:
    """A range of rows from a stored dataset, as they appear in the file."""
    dataset = get_dataset_or_404(store, request.dataset_id)
    try:
        result = rows_slice(dataset.raw, request.start, request.count)
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error)) from None
    return RowsResponse(**result)


@router.post("/anomalies", response_model=AnomalyResponse)
def anomalies(
    request: DatasetRequest, store: DatasetStore = Depends(get_store)
) -> AnomalyResponse:
    """Find unusual rows in a stored dataset (Isolation Forest)."""
    dataset = get_dataset_or_404(store, request.dataset_id)
    try:
        result = detect_anomalies(dataset.df, dataset.column_types)
    except AnomalyError as error:
        raise HTTPException(status_code=400, detail=str(error)) from None
    return AnomalyResponse(**result)


@router.post("/forecast", response_model=ForecastResponse)
def forecast(
    request: ForecastRequest, store: DatasetStore = Depends(get_store)
) -> ForecastResponse:
    """Extend a numeric column's trend over time a few periods into the future."""
    dataset = get_dataset_or_404(store, request.dataset_id)
    try:
        result = build_forecast(
            dataset.df,
            dataset.column_types,
            value_col=request.value_column,
            date_col=request.date_column,
            agg=request.agg,
        )
    except ForecastError as error:
        raise HTTPException(status_code=400, detail=str(error)) from None
    return ForecastResponse(**result)
