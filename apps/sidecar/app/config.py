import json
import sqlite3

from .models import WeightConfig

SETTINGS_KEY = "value_weights"


def load_weights(conn: sqlite3.Connection) -> WeightConfig:
    row = conn.execute(
        "SELECT value FROM settings WHERE key = ?", (SETTINGS_KEY,)
    ).fetchone()
    if row is None:
        return WeightConfig()
    return WeightConfig.model_validate_json(row["value"])


def save_weights(conn: sqlite3.Connection, weights: WeightConfig) -> None:
    payload = weights.model_dump_json()
    conn.execute(
        "INSERT INTO settings(key, value) VALUES(?, ?) "
        "ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        (SETTINGS_KEY, payload),
    )
    conn.commit()
