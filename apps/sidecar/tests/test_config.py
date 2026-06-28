import sqlite3

import pytest

from app.config import load_weights, save_weights
from app.models import WeightConfig


@pytest.fixture
def conn():
    c = sqlite3.connect(":memory:")
    c.row_factory = sqlite3.Row
    c.execute("CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)")
    yield c
    c.close()


def test_load_returns_defaults_when_missing(conn):
    w = load_weights(conn)
    assert isinstance(w, WeightConfig)
    assert w.shots_per_100 == 45.0


def test_save_then_load_roundtrip(conn):
    custom = WeightConfig(shots_per_100=50.0, assist_weight=2.0)
    save_weights(conn, custom)
    loaded = load_weights(conn)
    assert loaded.shots_per_100 == 50.0
    assert loaded.assist_weight == 2.0


def test_save_overwrites_existing(conn):
    save_weights(conn, WeightConfig(shots_per_100=60.0))
    save_weights(conn, WeightConfig(shots_per_100=70.0))
    loaded = load_weights(conn)
    assert loaded.shots_per_100 == 70.0
