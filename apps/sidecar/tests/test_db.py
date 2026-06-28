import sqlite3
from pathlib import Path

from app.db import connect, db_path


def test_db_path_default():
    p = db_path()
    assert p.name == "league.db"
    assert p.parent.name == "data"


def test_db_path_env_override(monkeypatch, tmp_path):
    monkeypatch.setenv("BBGM_DB_PATH", str(tmp_path / "other.db"))
    assert db_path() == tmp_path / "other.db"


def test_connect_sets_pragmas(tmp_path):
    target = tmp_path / "scratch.db"
    conn = connect(target)
    conn.execute("CREATE TABLE t(x INTEGER PRIMARY KEY)")
    conn.execute("INSERT INTO t(x) VALUES(1)")
    row = conn.execute("SELECT x FROM t").fetchone()
    assert row["x"] == 1
    fk_row = conn.execute("PRAGMA foreign_keys").fetchone()
    assert fk_row[0] == 1
    conn.close()
