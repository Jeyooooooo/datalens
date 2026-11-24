# DataLens: Project Context

## What this project is
DataLens is a web app where a user uploads a CSV file and gets an automatic analysis:
an overview of the data, a profile of each column, charts, and plain-language insights
(e.g., "Saturday has the highest average Usage_Minutes, 21% above weekdays").

It is a portfolio project for an aspiring data analyst (BS Computer Science, Intelligent
Systems). The code should be clean and readable. Prefer simple, well-explained solutions
over clever ones.

## Working directory
Paths in this file are relative to the project root (`datalens/`). If Claude Code is
started inside `datalens/backend/`, treat that folder as `backend/`: create `app/`,
`tests/`, and `requirements.txt` directly in it. Never create a nested `backend/backend/`.
Only work on the frontend when asked (Phase 3).

## Tech stack
**Backend** (`/backend`)
- Python 3.12, FastAPI, Uvicorn (Gunicorn with Uvicorn workers in production)
- pandas, numpy, scipy
- python-multipart (file uploads), pydantic (request/response models)
- pytest (tests)
- Later (phase 4 only): scikit-learn

**Frontend** (`/frontend`)
- React (Vite, JavaScript), Tailwind CSS, React Router
- react-dropzone (upload), PapaParse (preview in the browser before upload)
- Recharts (charts)
- fetch for API calls

**Hosting**
- Backend: Azure App Service (Linux, Python 3.12)
- Frontend: Vercel
- No database. Uploaded data is kept in memory for a short time.

## Folder structure
```
datalens/
├── CLAUDE.md
├── README.md
├── backend/
│   ├── requirements.txt
│   ├── app/
│   │   ├── main.py            # FastAPI app, CORS, router registration
│   │   ├── config.py          # settings from environment variables
│   │   ├── schemas.py         # pydantic response/request models
│   │   ├── routers/
│   │   │   └── analyze.py     # /api endpoints
│   │   ├── services/
│   │   │   ├── loader.py      # read and validate the CSV
│   │   │   ├── profiler.py    # overview + per-column profiles
│   │   │   ├── insights.py    # rule-based insight generation
│   │   │   ├── explore.py     # custom chart data (group/aggregate)
│   │   │   └── store.py       # in-memory dataset store with expiry
│   │   └── sample_data/
│   │       └── screentime_sample.csv
│   └── tests/
│       ├── fixtures/          # small test CSVs (clean, messy, with dates)
│       └── test_*.py
└── frontend/
    ├── .env.example           # VITE_API_URL=http://localhost:8000
    └── src/
        ├── api/client.js      # all fetch calls live here
        ├── context/DatasetContext.jsx
        ├── pages/             # Landing, Upload, Analysis, About
        └── components/        # Dropzone, DataPreview, StatCard, ColumnCard,
                               # InsightList, charts/, Loader, ErrorMessage
```

## Backend details

### Limits and validation
- CSV files only, max 5 MB (configurable via `MAX_UPLOAD_MB`).
- Try UTF-8 first, then fall back to latin-1.
- Return clear errors (HTTP 400) for: wrong file type, empty file, file too large,
  unreadable CSV, no columns.
- Uploaded datasets are stored in memory by `dataset_id` (UUID) and expire after
  30 minutes (`DATASET_TTL_MINUTES`). Old datasets are cleaned up on each request.

### Environment variables (`config.py`)
- `ALLOWED_ORIGINS`: comma-separated list for CORS (default `http://localhost:5173`)
- `MAX_UPLOAD_MB`: default 5
- `DATASET_TTL_MINUTES`: default 30

### API endpoints
| Method | Path | Purpose |
|---|---|---|
| GET | `/api/health` | Returns `{"status": "ok"}`. Used to wake the server. |
| POST | `/api/analyze` | Form-data field `file` (CSV). Returns the full analysis. |
| GET | `/api/sample` | Runs the same analysis on the built-in sample dataset. |
| POST | `/api/explore` | Returns chart data for user-chosen columns. |

### `/api/analyze` response shape
```json
{
  "dataset_id": "uuid",
  "filename": "sales.csv",
  "overview": {
    "rows": 1200, "columns": 8,
    "missing_cells": 35, "missing_pct": 0.36,
    "duplicate_rows": 4,
    "column_types": {"numeric": 3, "categorical": 3, "datetime": 1, "text": 1, "boolean": 0}
  },
  "columns": [
    {
      "name": "Usage_Minutes",
      "type": "numeric",
      "missing": 2, "missing_pct": 0.17,
      "unique": 310,
      "stats": {"mean": 48.2, "median": 41, "std": 30.1, "min": 1, "max": 840,
                "q1": 22, "q3": 66, "skew": 1.8, "outliers": 14},
      "chart": {"kind": "histogram", "data": [{"label": "0-50", "value": 640}]}
    }
  ],
  "insights": [
    {"category": "trend", "importance": "high",
     "text": "Saturday has the highest average Usage_Minutes (21% above weekdays).",
     "columns": ["Date", "Usage_Minutes"]}
  ],
  "has_datetime": true,
  "preview": [{"col": "value"}]
}
```
- `stats` depends on type. Categorical: `top_values` (top 10 with counts and %).
  Datetime: `min_date`, `max_date`, `range_days`. Text: `avg_length`.
- `chart.kind`: `histogram` (numeric), `bar` (categorical, top 10), `line` (datetime,
  count per day/week/month depending on range).
- `preview`: first 10 rows.
- All values must be JSON-safe: convert NaN/inf to `null` and numpy types to plain
  Python types.

### Column type detection (`profiler.py`)
Apply in this order:
1. **boolean**: exactly 2 unique non-null values like true/false, yes/no, 0/1, y/n.
2. **numeric**: pandas numeric dtype, or text that converts to numbers for ≥ 95% of
   non-null values.
3. **datetime**: text that parses as dates for ≥ 90% of non-null values.
4. **categorical**: unique values ≤ 20, or unique ratio < 5% of rows.
5. **text**: everything else.

### Insight rules (`insights.py`), v1
Each rule is its own small function that returns zero or more insights. Rules:
- **Data quality**: a column with > 20% missing; duplicate rows exist; a constant column
  (one unique value).
- **Distribution**: numeric column with |skew| > 1 (say which direction); outliers
  (IQR method) in > 1% of rows.
- **Categories**: one category holds > 50% of a column's rows.
- **Relationships**: numeric pairs with |Pearson r| ≥ 0.7 (say strong positive/negative).
  Only mention correlation, never causation.
- **Time** (if a datetime column exists): day of week with the highest average for each
  numeric column; overall trend up/down (linear regression slope on a monthly or daily
  aggregate, only if there are at least 8 time points).
- Sort by importance (high → medium → low) and return at most 15 insights.
- Write insights in short, plain English with real numbers, rounded sensibly.

### `/api/explore` request
```json
{"dataset_id": "uuid", "x": "Category", "y": "Usage_Minutes",
 "agg": "mean", "chart": "bar", "limit": 20}
```
- `agg`: `sum`, `mean`, `median`, `count` (`y` optional when `count`).
- `chart`: `bar`, `line`, `scatter`. For scatter, return up to 1,000 sampled points.
- Response: `{"chart": "bar", "data": [{"x": "...", "y": 12.3}]}`.
- Return 404 if the `dataset_id` expired, with a message telling the user to re-upload.

## Frontend details

### Pages and flow
`Landing → Upload → (loading) → Analysis`, plus a "Try sample data" shortcut from Landing.
1. **Landing (`/`)**: headline, short 3-step explainer, buttons "Upload your data" and
   "Try sample data". Calls `/api/health` quietly on load to wake the server.
2. **Upload (`/upload`)**: drag-and-drop (CSV only, 5 MB), preview the first 10 rows with
   PapaParse, show row/column count, "Analyze" button.
3. **Loading state**: first show "Waking up the server…", then "Analyzing your data…".
   Show friendly error messages from the API.
4. **Analysis (`/analysis`)**: tabs:
   - Overview: stat cards + column type summary
   - Columns: one card per column with stats and its chart
   - Insights: list grouped by category, highest importance first
   - Trends: only if `has_datetime`
   - Explore: pick X, Y, aggregation, chart type → calls `/api/explore`
   If there's no analysis in state, redirect to `/upload`.
5. **About (`/about`)**: what the tool does, tech stack, limitations, GitHub link.

### Frontend conventions
- Store the analysis result in `DatasetContext`, and also in `sessionStorage` so a page
  refresh doesn't lose it.
- All API calls go through `src/api/client.js`, using `import.meta.env.VITE_API_URL`.
- Clean, minimal design with Tailwind. Responsive (works on mobile). One accent color.
- Every chart has a title and axis labels.

## General rules for Claude Code
- Work in phases. Finish and test one phase before starting the next.
- Don't add libraries beyond the stack above without asking first.
- No authentication, no database, no paid services.
- Keep functions small, with type hints (Python) and short docstrings.
- Write pytest tests for the loader, profiler, and insight rules, using small fixture CSVs
  (include one messy file with missing values, mixed types, and duplicates).
- After each phase, summarize what was built and how to run it.

## Phases
1. **Backend core**: project setup, `/api/health`, loader with validation, store,
   `/api/analyze` returning `overview` + `preview`. Tests. ← **start here**
2. **Backend analysis**: column profiling + charts, insight rules, `/api/sample`,
   `/api/explore`. Tests.
3. **Frontend**: Landing, Upload, Analysis (Overview, Columns, Insights), then Trends and
   Explore. Connect to the local backend.
4. **Extras**: anomaly detection and simple forecasting (scikit-learn), export insights,
   cleaning suggestions.
5. **Deploy**: backend to Azure App Service (startup command:
   `gunicorn -w 2 -k uvicorn.workers.UvicornWorker app.main:app`), frontend to Vercel,
   update `ALLOWED_ORIGINS` and `VITE_API_URL`.

## How to run (fill in as the project grows)
- Backend: `cd backend && python -m venv .venv && source .venv/bin/activate`
  (Windows: `.venv\Scripts\activate`) → `pip install -r requirements.txt` →
  `uvicorn app.main:app --reload` → open `http://localhost:8000/docs`
- Backend tests: `cd backend` (venv active) → `pytest` (config in `backend/pytest.ini`)
- Frontend: `cd frontend && npm install && npm run dev` → `http://localhost:5173`
