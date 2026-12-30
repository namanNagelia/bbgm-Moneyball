from __future__ import annotations

import pathlib
import sqlite3

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.composites import compute_composites
from app.models import RatingsRow, WeightConfig
from app.project import (
    PROJECTION_END_AGE,
    base_change_for_age,
    per_rating_age_modifier,
    project_one_year,
    project_player,
    router,
)
from app.value import compute_value


MIGRATION_SQL_PATH = "apps/web/drizzle/0000_chilly_jean_grey.sql"


def _ratings(player_id: int = 1, **overrides) -> RatingsRow:
    defaults = dict(
        player_id=player_id,
        hgt=50, stre=50, spd=50, jmp=50, endu=50,
        ins=50, dnk=50, ft=50, fg=50, tp=50,
        oiq=50, diq=50, drb=50, pss=50, reb=50,
        ovr=50, pot=50, fuzz=0.0,
    )
    defaults.update(overrides)
    return RatingsRow(**defaults)


def _apply_migration(conn: sqlite3.Connection) -> None:
    repo_root = pathlib.Path(__file__).resolve().parents[3]
    sql_path = repo_root / MIGRATION_SQL_PATH
    raw = sql_path.read_text()
    statements = [
        s.strip()
        for s in raw.replace("--> statement-breakpoint", "").split(";")
        if s.strip()
    ]
    for stmt in statements:
        conn.execute(stmt)
    conn.commit()


def _seed_db(
    conn: sqlite3.Connection,
    snapshot_id: int = 1,
    draft_prospects: int = 0,
    active_players: int = 0,
) -> None:
    conn.execute(
        "INSERT INTO snapshots(id, season, imported_at, source_filename, raw_meta) "
        "VALUES(?, 2026, '2026-01-01T00:00:00Z', 'test.json', '{}')",
        (snapshot_id,),
    )
    conn.execute(
        "INSERT INTO teams(snapshot_id, bbgm_tid, abbrev, name, region, "
        "cap_used, cap_max, facilities_lvl, coaching_lvl, scouting_lvl) "
        "VALUES(?, 0, 'TST', 'Test', 'Test', 0.0, 50.0, 1, 1, 1)",
        (snapshot_id,),
    )
    pid = 1
    for _ in range(draft_prospects):
        conn.execute(
            "INSERT INTO players(id, snapshot_id, bbgm_pid, name, pos, tid, age, "
            "born_year, contract_amount, contract_exp, draft_year) "
            "VALUES(?, ?, ?, ?, 'SF', -2, 19, 2007, 0, 2028, 2026)",
            (pid, snapshot_id, pid, f"Prospect {pid}"),
        )
        conn.execute(
            "INSERT INTO player_ratings(player_id, hgt, stre, spd, jmp, endu, "
            "ins, dnk, ft, fg, tp, oiq, diq, drb, pss, reb, ovr, pot, fuzz) "
            "VALUES(?, 55, 50, 60, 60, 55, 50, 55, 55, 55, 55, 55, 55, 55, 55, 55, 55, 65, 0.0)",
            (pid,),
        )
        pid += 1
    for _ in range(active_players):
        conn.execute(
            "INSERT INTO players(id, snapshot_id, bbgm_pid, name, pos, tid, age, "
            "born_year, contract_amount, contract_exp, draft_year) "
            "VALUES(?, ?, ?, ?, 'PG', 0, 25, 2001, 5000000, 2027, 2020)",
            (pid, snapshot_id, pid, f"Active {pid}"),
        )
        conn.execute(
            "INSERT INTO player_ratings(player_id, hgt, stre, spd, jmp, endu, "
            "ins, dnk, ft, fg, tp, oiq, diq, drb, pss, reb, ovr, pot, fuzz) "
            "VALUES(?, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 55, 0.0)",
            (pid,),
        )
        pid += 1
    conn.commit()


def _make_test_db(
    tmp_path: pathlib.Path,
    draft_prospects: int = 2,
    active_players: int = 0,
    snapshot_id: int = 1,
) -> str:
    db_path = str(tmp_path / "test.db")
    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row
    _apply_migration(conn)
    _seed_db(conn, snapshot_id=snapshot_id,
             draft_prospects=draft_prospects, active_players=active_players)
    conn.close()
    return db_path


def _make_app() -> FastAPI:
    app = FastAPI()
    app.include_router(router)
    return app


def test_base_change_curve():
    assert base_change_for_age(19) > base_change_for_age(28) > base_change_for_age(40)
    assert base_change_for_age(19) == 2.0
    assert base_change_for_age(22) == 1.0
    assert base_change_for_age(26) == 0.0
    assert base_change_for_age(28) == -1.0
    assert base_change_for_age(30) == -2.0


def test_strength_never_declines():
    start_stre = 70
    ratings_dict = {
        "hgt": 50, "stre": start_stre, "spd": 70, "jmp": 70, "endu": 60,
        "ins": 50, "dnk": 55, "ft": 55, "fg": 55, "tp": 55,
        "oiq": 50, "diq": 50, "drb": 50, "pss": 50, "reb": 50,
    }
    sim = dict(ratings_dict)
    for age in range(22, 36):
        sim = project_one_year(sim, age, coaching_effect=0.0)
    assert sim["stre"] >= start_stre, (
        f"Strength declined from {start_stre} to {sim['stre']}"
    )


def test_speed_declines_after_27():
    start_spd = 85.0
    ratings_dict = {
        "hgt": 50, "stre": 50, "spd": start_spd, "jmp": 70, "endu": 60,
        "ins": 50, "dnk": 55, "ft": 55, "fg": 55, "tp": 55,
        "oiq": 50, "diq": 50, "drb": 50, "pss": 50, "reb": 50,
    }
    sim = dict(ratings_dict)
    for age in range(26, 33):
        sim = project_one_year(sim, age, coaching_effect=0.0)
    assert sim["spd"] < start_spd, (
        f"Speed did not decline from {start_spd}; ended at {sim['spd']}"
    )


def test_young_prospect_projects_higher_peak():
    w = WeightConfig()
    young = _ratings(player_id=1,
                     hgt=55, stre=50, spd=65, jmp=65, endu=60,
                     ins=55, dnk=60, ft=55, fg=55, tp=55,
                     oiq=55, diq=55, drb=55, pss=55, reb=55,
                     ovr=60, pot=80)
    older = _ratings(player_id=2,
                     hgt=55, stre=50, spd=65, jmp=65, endu=60,
                     ins=55, dnk=60, ft=55, fg=55, tp=55,
                     oiq=55, diq=55, drb=55, pss=55, reb=55,
                     ovr=60, pot=65)

    young_proj = project_player(young, current_age=19, weights=w, coaching_effect=0.0)
    older_proj = project_player(older, current_age=24, weights=w, coaching_effect=0.0)

    assert young_proj.projected_true_value > older_proj.projected_true_value, (
        f"19yo peak {young_proj.projected_true_value:.3f} should exceed "
        f"24yo peak {older_proj.projected_true_value:.3f}"
    )


def test_project_player_returns_peak_year():
    w = WeightConfig()
    prospect = _ratings(player_id=1,
                        hgt=60, stre=55, spd=70, jmp=70, endu=65,
                        ins=60, dnk=65, ft=60, fg=60, tp=60,
                        oiq=60, diq=60, drb=60, pss=60, reb=60,
                        ovr=65, pot=80)
    proj = project_player(prospect, current_age=21, weights=w, coaching_effect=0.0)
    assert 24 <= proj.peak_age <= 32, (
        f"Expected peak_age in [24, 32], got {proj.peak_age}"
    )


def test_coaching_effect_amplifies_growth():
    w = WeightConfig()
    prospect = _ratings(player_id=1,
                        hgt=55, stre=50, spd=65, jmp=65, endu=60,
                        ins=55, dnk=60, ft=55, fg=55, tp=55,
                        oiq=55, diq=55, drb=55, pss=55, reb=55,
                        ovr=60, pot=80)
    good_coaching = project_player(prospect, current_age=19, weights=w, coaching_effect=0.09)
    bad_coaching = project_player(prospect, current_age=19, weights=w, coaching_effect=-0.09)

    assert good_coaching.projected_true_value > bad_coaching.projected_true_value, (
        f"Good coaching peak {good_coaching.projected_true_value:.3f} should exceed "
        f"bad coaching peak {bad_coaching.projected_true_value:.3f}"
    )


def test_endpoint_projects_young_players_regardless_of_tid(tmp_path, monkeypatch):
    db_path = _make_test_db(tmp_path, draft_prospects=2, active_players=2)
    monkeypatch.setenv("BBGM_DB_PATH", db_path)

    app = _make_app()
    client = TestClient(app)
    resp = client.post("/project/draft?snapshot_id=1")
    assert resp.status_code == 200
    body = resp.json()
    assert body["ok"] is True
    assert body["count"] == 2

    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row
    n = conn.execute("SELECT COUNT(*) AS n FROM draft_projection").fetchone()["n"]
    conn.close()
    assert n == 2


def test_endpoint_returns_count_0_on_empty(tmp_path, monkeypatch):
    db_path = _make_test_db(tmp_path, draft_prospects=0, active_players=1)
    monkeypatch.setenv("BBGM_DB_PATH", db_path)

    app = _make_app()
    client = TestClient(app)
    resp = client.post("/project/draft?snapshot_id=1")
    assert resp.status_code == 200
    body = resp.json()
    assert body["ok"] is True
    assert body["count"] == 0


def test_endpoint_upserts_on_recall(tmp_path, monkeypatch):
    n_prospects = 3
    db_path = _make_test_db(tmp_path, draft_prospects=n_prospects, active_players=0)
    monkeypatch.setenv("BBGM_DB_PATH", db_path)

    app = _make_app()
    client = TestClient(app)

    resp1 = client.post("/project/draft?snapshot_id=1")
    assert resp1.status_code == 200
    assert resp1.json()["count"] == n_prospects

    resp2 = client.post("/project/draft?snapshot_id=1")
    assert resp2.status_code == 200
    assert resp2.json()["count"] == n_prospects

    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row
    n = conn.execute("SELECT COUNT(*) AS n FROM draft_projection").fetchone()["n"]
    conn.close()
    assert n == n_prospects

    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row
    rows = conn.execute("SELECT projected_true_value FROM draft_projection").fetchall()
    conn.close()
    for row in rows:
        assert isinstance(row["projected_true_value"], float)
