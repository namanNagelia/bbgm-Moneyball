from __future__ import annotations

import math
import pathlib
import sqlite3

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.synergy import LineupSynergy, detect_skills, score_lineup, router
from app.models import RatingsRow
from app.composites import compute_composites


MIGRATION_SQL_PATH = "apps/web/drizzle/0000_chilly_jean_grey.sql"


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


def _seed_db(conn: sqlite3.Connection, snapshot_id: int = 1, n_players: int = 5) -> None:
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
    for i in range(1, n_players + 1):
        conn.execute(
            "INSERT INTO players(id, snapshot_id, bbgm_pid, name, pos, tid, age, "
            "born_year, contract_amount, contract_exp, draft_year) "
            "VALUES(?, ?, ?, ?, 'SF', 0, 25, 2000, 5000000, 2027, 2022)",
            (i, snapshot_id, i, f"Player {i}"),
        )
        conn.execute(
            "INSERT INTO player_ratings(player_id, hgt, stre, spd, jmp, endu, "
            "ins, dnk, ft, fg, tp, oiq, diq, drb, pss, reb, ovr, pot, fuzz) "
            "VALUES(?, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 60, 0.0)",
            (i,),
        )
    conn.commit()


def _make_test_app() -> FastAPI:
    app = FastAPI()
    app.include_router(router)
    return app


def _make_test_db(tmp_path: pathlib.Path, n_players: int = 5) -> str:
    db_path = str(tmp_path / "test.db")
    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row
    _apply_migration(conn)
    _seed_db(conn, snapshot_id=1, n_players=n_players)
    conn.close()
    return db_path


def _ratings(**overrides: object) -> RatingsRow:
    defaults: dict[str, object] = dict(
        player_id=1,
        hgt=50, stre=50, spd=50, jmp=50, endu=50,
        ins=50, dnk=50, ft=50, fg=50, tp=50,
        oiq=50, diq=50, drb=50, pss=50, reb=50,
        ovr=50, pot=50, fuzz=0.0,
    )
    defaults.update(overrides)
    return RatingsRow(**defaults)  # type: ignore[arg-type]


def _all_zeros() -> dict[str, float]:
    return {"3": 0.0, "A": 0.0, "B": 0.0, "Di": 0.0, "Dp": 0.0, "Po": 0.0, "Ps": 0.0, "R": 0.0}


def _all_ones() -> dict[str, float]:
    return {"3": 1.0, "A": 1.0, "B": 1.0, "Di": 1.0, "Dp": 1.0, "Po": 1.0, "Ps": 1.0, "R": 1.0}


def test_lineup_must_have_5_players() -> None:
    with pytest.raises(ValueError):
        score_lineup([_all_zeros()] * 4)
    with pytest.raises(ValueError):
        score_lineup([_all_zeros()] * 6)


def test_all_shooters_high_off_synergy() -> None:
    shooter_skills = [{"3": 1.0, "A": 0.0, "B": 0.0, "Di": 0.0, "Dp": 0.0, "Po": 0.0, "Ps": 0.0, "R": 0.0}] * 5
    result = score_lineup(shooter_skills)
    assert result.off >= 0.2, f"Expected off >= 0.2 for 5 shooters, got {result.off}"
    assert math.isfinite(result.off)


def test_all_bigs_low_spacing_high_rebound() -> None:
    big_skills = [{"3": 0.0, "A": 0.0, "B": 0.0, "Di": 1.0, "Dp": 0.0, "Po": 1.0, "Ps": 0.0, "R": 1.0}] * 5
    result = score_lineup(big_skills)
    assert result.reb >= 0.3, f"Expected reb >= 0.3 for 5 bigs, got {result.reb}"
    assert result.off < 0.3, f"Expected low off for 5 bigs (no spacing), got {result.off}"


def test_balanced_lineup_moderate_off() -> None:
    lineup = [
        {"3": 1.0, "A": 0.0, "B": 0.0, "Di": 0.0, "Dp": 0.0, "Po": 0.0, "Ps": 0.0, "R": 0.0},
        {"3": 0.0, "A": 0.0, "B": 1.0, "Di": 0.0, "Dp": 0.0, "Po": 0.0, "Ps": 0.0, "R": 0.0},
        {"3": 0.0, "A": 0.0, "B": 0.0, "Di": 0.0, "Dp": 0.0, "Po": 0.0, "Ps": 1.0, "R": 0.0},
        {"3": 0.0, "A": 0.0, "B": 0.0, "Di": 1.0, "Dp": 0.0, "Po": 1.0, "Ps": 0.0, "R": 0.0},
        {"3": 0.0, "A": 1.0, "B": 0.0, "Di": 0.0, "Dp": 1.0, "Po": 0.0, "Ps": 0.0, "R": 0.0},
    ]
    result = score_lineup(lineup)
    assert 0.05 < result.off < 0.9, f"Balanced lineup off out of range: {result.off}"
    assert math.isfinite(result.off)
    assert math.isfinite(result.def_)
    assert math.isfinite(result.reb)


def test_playoff_factor_amplifies_net_rating() -> None:
    skills = [{"3": 1.0, "A": 0.5, "B": 0.5, "Di": 0.2, "Dp": 0.8, "Po": 0.1, "Ps": 0.6, "R": 0.3}] * 5
    reg = score_lineup(skills, playoffs=False)
    post = score_lineup(skills, playoffs=True)
    assert abs(post.estimated_net_rating_impact) > abs(reg.estimated_net_rating_impact)
    if abs(reg.estimated_net_rating_impact) > 1e-9:
        ratio = abs(post.estimated_net_rating_impact) / abs(reg.estimated_net_rating_impact)
        assert ratio == pytest.approx(2.5, rel=1e-6)


def test_endpoint_returns_synergy_for_real_players(tmp_path: pathlib.Path, monkeypatch: pytest.MonkeyPatch) -> None:
    db_path = _make_test_db(tmp_path, n_players=5)
    monkeypatch.setenv("BBGM_DB_PATH", db_path)

    app = _make_test_app()
    client = TestClient(app)
    resp = client.post("/synergy/score", json={"player_ids": [1, 2, 3, 4, 5]})
    assert resp.status_code == 200
    body = resp.json()
    assert "off" in body
    assert "def" in body
    assert "reb" in body
    assert "estimated_net_rating_impact" in body
    for key in ("off", "def", "reb", "estimated_net_rating_impact"):
        assert math.isfinite(body[key]), f"Expected finite {key}, got {body[key]}"
    assert 0.0 <= body["off"] <= 1.0
    assert 0.0 <= body["def"] <= 1.0
    assert 0.0 <= body["reb"] <= 1.0


def test_endpoint_404_on_missing_player(tmp_path: pathlib.Path, monkeypatch: pytest.MonkeyPatch) -> None:
    db_path = _make_test_db(tmp_path, n_players=4)
    monkeypatch.setenv("BBGM_DB_PATH", db_path)

    app = _make_test_app()
    client = TestClient(app, raise_server_exceptions=False)
    resp = client.post("/synergy/score", json={"player_ids": [1, 2, 3, 4, 9999]})
    assert resp.status_code == 404


def test_endpoint_400_on_wrong_count(tmp_path: pathlib.Path, monkeypatch: pytest.MonkeyPatch) -> None:
    db_path = _make_test_db(tmp_path, n_players=5)
    monkeypatch.setenv("BBGM_DB_PATH", db_path)

    app = _make_test_app()
    client = TestClient(app, raise_server_exceptions=False)
    resp = client.post("/synergy/score", json={"player_ids": [1, 2, 3, 4]})
    assert resp.status_code == 400
