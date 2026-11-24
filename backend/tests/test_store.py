"""Tests for the in-memory dataset store."""

import pandas as pd

from app.services.store import DatasetStore

TYPES = {"a": "numeric"}


class FakeClock:
    """A clock we can move forward by hand."""

    def __init__(self) -> None:
        self.now = 0.0

    def __call__(self) -> float:
        return self.now

    def advance_minutes(self, minutes: float) -> None:
        self.now += minutes * 60


def make_store(ttl_minutes: float = 30) -> tuple[DatasetStore, FakeClock]:
    clock = FakeClock()
    return DatasetStore(ttl_minutes=ttl_minutes, clock=clock), clock


def test_add_and_get():
    store, _ = make_store()
    df = pd.DataFrame({"a": [1, 2]})
    dataset_id = store.add(df, "a.csv", TYPES)

    stored = store.get(dataset_id)
    assert stored is not None
    assert stored.filename == "a.csv"
    assert stored.df.equals(df)
    assert stored.column_types == TYPES


def test_each_dataset_gets_a_unique_id():
    store, _ = make_store()
    df = pd.DataFrame({"a": [1]})
    assert store.add(df, "x.csv", TYPES) != store.add(df, "x.csv", TYPES)


def test_unknown_id_returns_none():
    store, _ = make_store()
    assert store.get("does-not-exist") is None


def test_dataset_expires_after_ttl():
    store, clock = make_store(ttl_minutes=30)
    dataset_id = store.add(pd.DataFrame({"a": [1]}), "a.csv", TYPES)

    clock.advance_minutes(29)
    assert store.get(dataset_id) is not None

    clock.advance_minutes(1)
    assert store.get(dataset_id) is None


def test_cleanup_removes_only_expired_datasets():
    store, clock = make_store(ttl_minutes=30)
    old_id = store.add(pd.DataFrame({"a": [1]}), "old.csv", TYPES)
    clock.advance_minutes(20)
    new_id = store.add(pd.DataFrame({"a": [2]}), "new.csv", TYPES)
    clock.advance_minutes(15)  # old is 35 min old, new is 15 min old

    assert store.cleanup() == 1
    assert len(store) == 1
    assert store.get(old_id) is None
    assert store.get(new_id) is not None
