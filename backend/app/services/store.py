"""In-memory store for uploaded datasets, with automatic expiry.

There is no database: each dataset lives in this process's memory for a limited
time (DATASET_TTL_MINUTES) so follow-up requests like /api/explore can reuse it.
"""

import threading
import time
import uuid
from collections.abc import Callable
from dataclasses import dataclass

import pandas as pd

from app.config import get_settings


@dataclass
class StoredDataset:
    """A dataset kept in memory, plus when it expires."""

    df: pd.DataFrame  # typed copy (numbers and dates converted), used for analysis
    filename: str
    column_types: dict[str, str]
    expires_at: float
    raw: pd.DataFrame  # the rows exactly as read from the file, used for previews


class DatasetStore:
    """Keeps datasets by ID and forgets them after a time-to-live."""

    def __init__(
        self, ttl_minutes: float, clock: Callable[[], float] = time.monotonic
    ) -> None:
        self._ttl_seconds = ttl_minutes * 60
        self._clock = clock  # injectable so tests can control time
        self._datasets: dict[str, StoredDataset] = {}
        self._lock = threading.Lock()  # requests can run on multiple threads

    def add(
        self,
        df: pd.DataFrame,
        filename: str,
        column_types: dict[str, str],
        raw: pd.DataFrame | None = None,
    ) -> str:
        """Store a dataset and return its new ID. `raw` defaults to `df`."""
        dataset_id = str(uuid.uuid4())
        expires_at = self._clock() + self._ttl_seconds
        original = raw if raw is not None else df
        dataset = StoredDataset(df, filename, column_types, expires_at, original)
        with self._lock:
            self._datasets[dataset_id] = dataset
        return dataset_id

    def get(self, dataset_id: str) -> StoredDataset | None:
        """Return the dataset, or None if it doesn't exist or has expired."""
        with self._lock:
            dataset = self._datasets.get(dataset_id)
        if dataset is None or dataset.expires_at <= self._clock():
            return None
        return dataset

    def cleanup(self) -> int:
        """Remove expired datasets and return how many were removed."""
        now = self._clock()
        with self._lock:
            expired = [key for key, d in self._datasets.items() if d.expires_at <= now]
            for key in expired:
                del self._datasets[key]
        return len(expired)

    def __len__(self) -> int:
        with self._lock:
            return len(self._datasets)


dataset_store = DatasetStore(ttl_minutes=get_settings().dataset_ttl_minutes)


def get_store() -> DatasetStore:
    """FastAPI dependency: clean up old datasets, then return the shared store."""
    dataset_store.cleanup()
    return dataset_store
