"""Application settings, read from environment variables."""

import os
from dataclasses import dataclass
from functools import lru_cache


@dataclass(frozen=True)
class Settings:
    """All configurable values for the backend."""

    allowed_origins: tuple[str, ...]
    max_upload_mb: float
    dataset_ttl_minutes: float

    @property
    def max_upload_bytes(self) -> int:
        """Upload size limit in bytes."""
        return int(self.max_upload_mb * 1024 * 1024)


def _parse_origins(raw: str) -> tuple[str, ...]:
    """Split a comma-separated list of origins, ignoring blanks."""
    return tuple(origin.strip() for origin in raw.split(",") if origin.strip())


@lru_cache
def get_settings() -> Settings:
    """Build the settings once and reuse them."""
    return Settings(
        allowed_origins=_parse_origins(
            os.getenv("ALLOWED_ORIGINS", "http://localhost:5173")
        ),
        max_upload_mb=float(os.getenv("MAX_UPLOAD_MB", "5")),
        dataset_ttl_minutes=float(os.getenv("DATASET_TTL_MINUTES", "30")),
    )
