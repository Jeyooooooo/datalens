"""The /api endpoints."""

from pathlib import Path

import pandas as pd
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile

from app.config import Settings, get_settings
from app.schemas import AnalyzeResponse, ExploreRequest, ExploreResponse, HealthResponse
from app.services.explore import ExploreError, build_chart_data
from app.services.insights import generate_insights
from app.services.loader import CSVValidationError, load_csv
from app.services.profiler import (
    build_overview,
    build_preview,
    detect_column_types,
    prepare_dataframe,
    profile_columns,
)
from app.services.store import DatasetStore, get_store

router = APIRouter(prefix="/api")

SAMPLE_FILE = Path(__file__).parent.parent / "sample_data" / "screentime_sample.csv"


def run_analysis(df: pd.DataFrame, filename: str, store: DatasetStore) -> AnalyzeResponse:
    """Profile a loaded dataset, generate insights, and store it for /api/explore."""
    column_types = detect_column_types(df)
    typed = prepare_dataframe(df, column_types)
    dataset_id = store.add(typed, filename, column_types)

    return AnalyzeResponse(
        dataset_id=dataset_id,
        filename=filename,
        overview=build_overview(df, column_types),
        columns=profile_columns(typed, column_types),
        insights=generate_insights(typed, column_types),
        has_datetime="datetime" in column_types.values(),
        preview=build_preview(df),
    )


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
def sample(store: DatasetStore = Depends(get_store)) -> AnalyzeResponse:
    """Run the same analysis on the built-in screen-time dataset."""
    content = SAMPLE_FILE.read_bytes()
    df = load_csv(content, SAMPLE_FILE.name, max_bytes=len(content))
    return run_analysis(df, SAMPLE_FILE.name, store)


@router.post("/explore", response_model=ExploreResponse)
def explore(
    request: ExploreRequest, store: DatasetStore = Depends(get_store)
) -> ExploreResponse:
    """Chart data for the columns, aggregation and chart type the user picked."""
    dataset = store.get(request.dataset_id)
    if dataset is None:
        raise HTTPException(
            status_code=404,
            detail="This dataset has expired or doesn't exist. Please upload your file again.",
        )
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
