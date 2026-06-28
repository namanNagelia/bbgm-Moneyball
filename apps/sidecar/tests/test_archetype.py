from __future__ import annotations

import sqlite3
from pathlib import Path

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.archetype import (
    RULES_VERSION,
    assign,
    evaluate_rule,
)
from app.composites import compute_composites
from app.models import RatingsRow


def _ratings(**overrides: int | float) -> RatingsRow:
    defaults: dict[str, int | float] = dict(
        player_id=1,
        hgt=50,
        stre=50,
        spd=50,
        jmp=50,
        endu=50,
        ins=50,
        dnk=50,
        ft=50,
        fg=50,
        tp=50,
        oiq=50,
        diq=50,
        drb=50,
        pss=50,
        reb=50,
        ovr=50,
        pot=50,
        fuzz=0.0,
    )
    defaults.update(overrides)
    return RatingsRow(**defaults)  # type: ignore[arg-type]


def _load_migration_sql() -> str:
    sql_path = (
        Path(__file__).resolve().parents[3]
        / "apps/web/drizzle/0000_chilly_jean_grey.sql"
    )
    raw = sql_path.read_text()
    return raw.replace("--> statement-breakpoint", "")


def _seed_db(conn: sqlite3.Connection) -> None:
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")

    for stmt in _load_migration_sql().split(";"):
        stmt = stmt.strip()
        if stmt:
            conn.execute(stmt)

    conn.execute(
        "INSERT INTO snapshots(id, season, imported_at, source_filename, raw_meta) "
        "VALUES(1, 2024, '2024-01-01T00:00:00', 'test.json', '{}')"
    )

    players = [
        (1, 101, "Alice Alvarado", "SF", 1, 25, 1999, 5000000.0, 2026, 2021),
        (2, 102, "Bob Barnes", "C", 1, 28, 1996, 8000000.0, 2026, 2018),
        (3, 103, "Carl Chen", "PG", 1, 23, 2001, 3000000.0, 2027, 2023),
    ]
    conn.executemany(
        "INSERT INTO players(id, snapshot_id, bbgm_pid, name, pos, tid, age, "
        "born_year, contract_amount, contract_exp, draft_year) "
        "VALUES(?,1,?,?,?,?,?,?,?,?,?)",
        players,
    )

    ratings = [
        (1, 75, 60, 65, 60, 60, 50, 55, 60, 60, 78, 60, 72, 55, 55, 55, 70, 72, 0.0),
        (2, 90, 80, 50, 75, 60, 70, 60, 55, 55, 55, 60, 80, 50, 50, 80, 75, 78, 0.0),
        (3, 50, 50, 70, 55, 60, 50, 55, 60, 55, 55, 75, 55, 78, 82, 55, 68, 70, 0.0),
    ]
    conn.executemany(
        "INSERT INTO player_ratings(player_id,hgt,stre,spd,jmp,endu,ins,dnk,ft,fg,tp,"
        "oiq,diq,drb,pss,reb,ovr,pot,fuzz) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
        ratings,
    )
    conn.commit()


def test_three_and_d_wing_assignment() -> None:
    r = _ratings(tp=78, diq=72, hgt=75)
    comp = compute_composites(r)
    primary, _secondary, conf = assign(r, comp, "SF")
    assert primary == "3&D Wing"
    assert conf > 0.0


def test_rim_protector_assignment() -> None:
    r = _ratings(hgt=95, jmp=88, diq=95)
    comp = compute_composites(r)
    assert comp.blocking >= 0.65, f"blocking={comp.blocking} below 0.65"
    primary, _secondary, conf = assign(r, comp, "C")
    assert primary == "Rim Protector"
    assert conf > 0.0


def test_floor_general_assignment() -> None:
    r = _ratings(pss=82, oiq=75, drb=78)
    comp = compute_composites(r)
    primary, _secondary, conf = assign(r, comp, "PG")
    assert primary == "Floor General"
    assert conf > 0.0


def test_glass_cleaner_assignment() -> None:
    r = _ratings(reb=85, hgt=78)
    comp = compute_composites(r)
    primary, _secondary, conf = assign(r, comp, "PF")
    assert primary == "Glass Cleaner"
    assert conf > 0.0


def test_dual_match_higher_confidence_wins() -> None:
    r = _ratings(tp=72, diq=95, hgt=70, spd=90)
    comp = compute_composites(r)
    primary, secondary, conf = assign(r, comp, "SG")
    assert primary is not None
    assert secondary is not None
    assert {primary, secondary} == {"3&D Wing", "Lockdown Perimeter"}
    from app.archetype import RULES
    rule_map = {rule.name: rule for rule in RULES}
    _matched_3d, conf_3d = evaluate_rule(rule_map["3&D Wing"], r, comp, "SG")
    _matched_lp, conf_lp = evaluate_rule(rule_map["Lockdown Perimeter"], r, comp, "SG")
    assert _matched_3d and _matched_lp
    if conf_lp > conf_3d:
        assert primary == "Lockdown Perimeter"
        assert secondary == "3&D Wing"
    else:
        assert primary == "3&D Wing"
        assert secondary == "Lockdown Perimeter"


def test_fallback_to_position_when_no_match() -> None:
    r = _ratings(
        hgt=40, stre=40, spd=40, jmp=40, endu=40, ins=40,
        dnk=40, ft=40, fg=40, tp=40, oiq=40, diq=40,
        drb=40, pss=40, reb=40,
    )
    comp = compute_composites(r)
    primary, secondary, conf = assign(r, comp, "SG")
    assert primary == "Backup Guard"
    assert secondary is None
    assert conf == 0.0


def test_rules_version_is_stamped() -> None:
    assert RULES_VERSION == "v1"


@pytest.fixture()
def db_path(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    db_file = tmp_path / "test_league.db"
    conn = sqlite3.connect(str(db_file))
    _seed_db(conn)
    conn.close()
    monkeypatch.setenv("BBGM_DB_PATH", str(db_file))
    return db_file


@pytest.fixture()
def test_client(db_path: Path) -> TestClient:  # noqa: ARG001
    from app.archetype import router

    app = FastAPI()
    app.include_router(router)
    return TestClient(app)


def test_endpoint_populates_player_archetype(
    test_client: TestClient, db_path: Path
) -> None:
    response = test_client.post("/archetype/assign", params={"snapshot_id": 1})
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["ok"] is True
    assert body["snapshot_id"] == 1
    assert body["count"] == 3
    assert body["rules_version"] == RULES_VERSION

    conn = sqlite3.connect(str(db_path))
    conn.row_factory = sqlite3.Row
    rows = conn.execute("SELECT * FROM player_archetype").fetchall()
    conn.close()

    assert len(rows) == 3
    for row in rows:
        assert row["rules_version"] == RULES_VERSION
        assert row["primary"] is not None
        assert 0.0 <= row["confidence"] <= 1.0


def test_endpoint_404_on_missing_snapshot(test_client: TestClient) -> None:
    response = test_client.post("/archetype/assign", params={"snapshot_id": 9999})
    assert response.status_code == 404
