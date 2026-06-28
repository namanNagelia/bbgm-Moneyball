from __future__ import annotations

import sqlite3

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.composites import compute_composites
from app.models import RatingsRow, WeightConfig
from app.value import _age_modifier, compute_value, router


MIGRATION_SQL_PATH = (
    "apps/web/drizzle/0000_chilly_jean_grey.sql"
)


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
    import pathlib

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


def _seed_db(conn: sqlite3.Connection, snapshot_id: int = 1, n_players: int = 3) -> None:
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


def test_age_modifier_curve():
    assert _age_modifier(19) == pytest.approx(0.7)
    assert _age_modifier(25) == pytest.approx(1.0)
    assert _age_modifier(38) == pytest.approx(0.6)
    assert _age_modifier(19) < _age_modifier(25)
    assert _age_modifier(25) > _age_modifier(38)
    assert _age_modifier(20) > _age_modifier(19)
    assert _age_modifier(22) == pytest.approx(1.0)
    assert _age_modifier(35) < _age_modifier(30)
    assert _age_modifier(40) == pytest.approx(0.6)


def test_compute_value_components_in_range():
    r = _ratings()
    comp = compute_composites(r)
    w = WeightConfig()
    v = compute_value(comp, r, 25, w)

    assert -50.0 < v.offense_score < 200.0
    assert 0.0 <= v.defense_score < 200.0
    assert 0.0 <= v.rebound_score < 100.0
    assert 0.0 < v.durability_score <= 1.0
    assert v.foul_risk <= 0.0
    assert -100.0 < v.true_value < 300.0

    import math
    for field in (v.offense_score, v.defense_score, v.rebound_score,
                  v.durability_score, v.foul_risk, v.true_value):
        assert math.isfinite(field)


def test_three_and_d_wing_has_higher_off_than_scrub():
    wing = _ratings(player_id=1, tp=90, oiq=80, diq=75, fg=70, ft=75)
    wing_comp = compute_composites(wing)

    scrub = _ratings(player_id=2, tp=30, oiq=30, diq=30, fg=30, ft=30,
                     spd=30, dnk=30, ins=30)
    scrub_comp = compute_composites(scrub)

    w = WeightConfig()
    wing_val = compute_value(wing_comp, wing, 26, w)
    scrub_val = compute_value(scrub_comp, scrub, 26, w)

    assert wing_val.offense_score > scrub_val.offense_score


def test_rim_protector_higher_def_than_slasher():
    rim_prot = _ratings(player_id=1, hgt=90, stre=80, diq=85, jmp=80, spd=45, dnk=60)
    rim_comp = compute_composites(rim_prot)

    slasher = _ratings(player_id=2, hgt=45, stre=50, diq=30, jmp=75, spd=85, dnk=85)
    slasher_comp = compute_composites(slasher)

    w = WeightConfig()
    rim_val = compute_value(rim_comp, rim_prot, 28, w)
    slasher_val = compute_value(slasher_comp, slasher, 24, w)

    assert rim_val.defense_score > slasher_val.defense_score


def test_true_value_ordering():
    w = WeightConfig()

    star_r = _ratings(player_id=1,
                      hgt=80, stre=75, spd=80, jmp=80, endu=85,
                      ins=75, dnk=80, ft=80, fg=80, tp=80,
                      oiq=85, diq=80, drb=80, pss=80, reb=75,
                      ovr=90, pot=85)
    star_comp = compute_composites(star_r)
    star_val = compute_value(star_comp, star_r, 27, w)

    wing_r = _ratings(player_id=2, tp=80, oiq=70, diq=70, fg=65, ft=70,
                      hgt=65, stre=60, spd=65, jmp=65, endu=65,
                      ins=40, dnk=60, drb=60, pss=55, reb=55,
                      ovr=72, pot=70)
    wing_comp = compute_composites(wing_r)
    wing_val = compute_value(wing_comp, wing_r, 26, w)

    scrub_r = _ratings(player_id=3, hgt=40, stre=40, spd=40, jmp=40, endu=40,
                       ins=30, dnk=35, ft=35, fg=35, tp=30,
                       oiq=35, diq=35, drb=35, pss=35, reb=35,
                       ovr=40, pot=38)
    scrub_comp = compute_composites(scrub_r)
    scrub_val = compute_value(scrub_comp, scrub_r, 24, w)

    values = [star_val.true_value, wing_val.true_value, scrub_val.true_value]
    assert values[0] > values[1] > values[2], (
        f"Expected star > wing > scrub but got {values}"
    )


def _make_test_app() -> FastAPI:
    app = FastAPI()
    app.include_router(router)
    return app


def _make_test_db(tmp_path, n_players: int = 3) -> str:
    db_path = str(tmp_path / "test.db")
    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row
    _apply_migration(conn)
    _seed_db(conn, snapshot_id=1, n_players=n_players)
    conn.close()
    return db_path


def test_recompute_endpoint_populates_player_value(tmp_path, monkeypatch):
    db_path = _make_test_db(tmp_path, n_players=3)
    monkeypatch.setenv("BBGM_DB_PATH", db_path)

    app = _make_test_app()
    client = TestClient(app)
    resp = client.post("/value/recompute?snapshot_id=1")
    assert resp.status_code == 200
    body = resp.json()
    assert body["ok"] is True
    assert body["count"] == 3
    fv = body["formula_version"]
    assert isinstance(fv, str) and len(fv) == 12

    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row
    rows = conn.execute("SELECT * FROM player_value").fetchall()
    conn.close()
    assert len(rows) == 3
    for row in rows:
        assert row["formula_version"] == fv


def test_recompute_404_on_missing_snapshot(tmp_path, monkeypatch):
    db_path = _make_test_db(tmp_path, n_players=1)
    monkeypatch.setenv("BBGM_DB_PATH", db_path)

    app = _make_test_app()
    client = TestClient(app, raise_server_exceptions=False)
    resp = client.post("/value/recompute?snapshot_id=999")
    assert resp.status_code == 404


def test_recompute_upserts_on_second_call(tmp_path, monkeypatch):
    db_path = _make_test_db(tmp_path, n_players=3)
    monkeypatch.setenv("BBGM_DB_PATH", db_path)

    app = _make_test_app()
    client = TestClient(app)

    resp1 = client.post("/value/recompute?snapshot_id=1")
    assert resp1.status_code == 200
    assert resp1.json()["count"] == 3

    resp2 = client.post("/value/recompute?snapshot_id=1")
    assert resp2.status_code == 200
    assert resp2.json()["count"] == 3

    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row
    count = conn.execute("SELECT COUNT(*) AS n FROM player_value").fetchone()["n"]
    conn.close()
    assert count == 3
