from __future__ import annotations

import sqlite3
from pathlib import Path

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.archetype import (
    ARCHETYPE_COMPOSITES,
    COMPOSITE_TO_ARCHETYPE,
    RULES_VERSION,
    assign_by_leading_composite,
    compute_league_averages,
    router,
)
from app.composites import compute_composites
from app.models import Composites, RatingsRow


def _ratings(**overrides) -> RatingsRow:
    defaults = dict(
        player_id=1,
        hgt=50, stre=50, spd=50, jmp=50, endu=50,
        ins=50, dnk=50, ft=50, fg=50, tp=50,
        oiq=50, diq=50, drb=50, pss=50, reb=50,
        ovr=50, pot=50, fuzz=0.0,
    )
    defaults.update(overrides)
    return RatingsRow(**defaults)


def _baseline_avg() -> dict[str, float]:
    return {name: 0.5 for name in ARCHETYPE_COMPOSITES}


def test_rules_version_is_stamped() -> None:
    assert RULES_VERSION.startswith("v")


def test_archetype_composites_are_subset_of_composites_model() -> None:
    composite_fields = set(Composites.model_fields.keys())
    for name in ARCHETYPE_COMPOSITES:
        assert name in composite_fields, f"{name} not in Composites model"


def test_three_point_specialist_gets_sharpshooter() -> None:
    comp = compute_composites(_ratings(tp=90, oiq=70))
    primary, _, conf = assign_by_leading_composite(comp, _baseline_avg())
    assert primary == "Sharpshooter"
    assert conf > 0


def test_big_assignment_lands_on_big_archetype() -> None:
    comp = compute_composites(
        _ratings(hgt=95, stre=85, diq=90, jmp=88, reb=80)
    )
    primary, _, _ = assign_by_leading_composite(comp, _baseline_avg())
    assert primary in {"Rim Protector", "Shot Blocker", "Glass Cleaner"}


def test_floor_general_assignment() -> None:
    comp = compute_composites(
        _ratings(pss=95, oiq=88, drb=85, spd=70)
    )
    primary, _, _ = assign_by_leading_composite(comp, _baseline_avg())
    assert primary == "Floor General"


def test_baseline_player_still_gets_a_label() -> None:
    comp = compute_composites(_ratings())
    primary, _, _ = assign_by_leading_composite(comp, _baseline_avg())
    assert primary != ""
    assert primary in COMPOSITE_TO_ARCHETYPE.values()


def test_league_averages_are_in_range() -> None:
    composites = [compute_composites(_ratings()) for _ in range(5)]
    avgs = compute_league_averages(composites)
    assert set(avgs.keys()) == set(ARCHETYPE_COMPOSITES)
    for v in avgs.values():
        assert 0.0 <= v <= 1.0


@pytest.fixture
def temp_db(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    db_path = tmp_path / "league.db"
    migration_path = (
        Path(__file__).resolve().parents[2]
        / "web"
        / "drizzle"
        / "0000_chilly_jean_grey.sql"
    )
    sql = migration_path.read_text()
    conn = sqlite3.connect(str(db_path))
    try:
        for stmt in sql.split("--> statement-breakpoint"):
            s = stmt.strip()
            if s:
                conn.executescript(s)
        conn.execute(
            "INSERT INTO snapshots(id, season, imported_at, source_filename, raw_meta) "
            "VALUES(1, 2027, '2026-06-27T00:00:00Z', 'test.json', "
            "'{\"cap\":100000000,\"season\":2027,\"phase\":1}')"
        )
        players_data = [
            (1, 101, "Shooter Sam", "SF", 0),
            (2, 102, "Big Bert",    "C",  0),
            (3, 103, "Pass Paul",   "PG", 0),
        ]
        for pid, bbgm_pid, name, pos, tid in players_data:
            conn.execute(
                "INSERT INTO players(id, snapshot_id, bbgm_pid, name, pos, tid, age, "
                "born_year, contract_amount, contract_exp, draft_year, jersey_number, "
                "injury_json, awards_json) "
                "VALUES(?, 1, ?, ?, ?, ?, 25, 2002, 10000000, 2030, 2023, NULL, NULL, '[]')",
                (pid, bbgm_pid, name, pos, tid),
            )
        ratings_data = [
            (1, 70, 60, 70, 65, 60, 50, 60, 80, 75, 90, 75, 60, 60, 50, 50, 75, 75, 0.0),
            (2, 95, 85, 50, 80, 60, 75, 75, 50, 60, 30, 60, 90, 40, 40, 90, 80, 80, 0.0),
            (3, 65, 55, 80, 65, 70, 50, 60, 80, 70, 65, 88, 60, 85, 95, 40, 75, 80, 0.0),
        ]
        for vals in ratings_data:
            conn.execute(
                "INSERT INTO player_ratings(player_id, hgt, stre, spd, jmp, endu, ins, dnk, "
                "ft, fg, tp, oiq, diq, drb, pss, reb, ovr, pot, fuzz) "
                "VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                vals,
            )
        conn.commit()
    finally:
        conn.close()
    monkeypatch.setenv("BBGM_DB_PATH", str(db_path))
    return db_path


def test_endpoint_populates_player_archetype(temp_db: Path) -> None:
    app = FastAPI()
    app.include_router(router)
    client = TestClient(app)

    res = client.post("/archetype/assign?snapshot_id=1")
    assert res.status_code == 200
    body = res.json()
    assert body["ok"] is True
    assert body["count"] == 3
    assert body["rules_version"] == RULES_VERSION

    conn = sqlite3.connect(str(temp_db))
    conn.row_factory = sqlite3.Row
    try:
        rows = conn.execute(
            'SELECT player_id, "primary", secondary, confidence, rules_version '
            "FROM player_archetype ORDER BY player_id"
        ).fetchall()
        assert len(rows) == 3
        labels = {r["player_id"]: r["primary"] for r in rows}
        assert labels[1] == "Sharpshooter"
        assert labels[3] == "Floor General"
        assert labels[2] in {"Rim Protector", "Glass Cleaner", "Shot Blocker"}
    finally:
        conn.close()


def test_endpoint_404_on_missing_snapshot(temp_db: Path) -> None:
    app = FastAPI()
    app.include_router(router)
    client = TestClient(app)
    res = client.post("/archetype/assign?snapshot_id=999")
    assert res.status_code == 404
