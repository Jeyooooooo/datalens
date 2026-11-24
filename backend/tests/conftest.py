"""Shared test helpers."""

from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.main import app

FIXTURES = Path(__file__).parent / "fixtures"


def read_fixture(name: str) -> bytes:
    """Return the raw bytes of a fixture CSV."""
    return (FIXTURES / name).read_bytes()


@pytest.fixture
def client():
    """A test client; clears any dependency overrides afterwards."""
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()
