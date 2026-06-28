from __future__ import annotations

import hashlib
import sqlite3
from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException

from .composites import compute_composites
from .config import load_weights
from .db import connect
from .models import Composites, RatingsRow, ValueBreakdown, WeightConfig

router = APIRouter(prefix="/value", tags=["value"])


def _age_modifier(age: int) -> float:
    if age <= 19:
        return 0.7
    if age <= 22:
        return 0.7 + (age - 19) / 3.0 * 0.3
    if age <= 30:
        return 1.0
    if age <= 38:
        return 1.0 - (age - 30) / 8.0 * 0.4
    return 0.6


def compute_value(
    comp: Composites,
    ratings: RatingsRow,
    age: int,
    w: WeightConfig,
) -> ValueBreakdown:
    sTP = comp.shootingThreePointer
    sMid = comp.shootingMidRange
    sRim = comp.shootingAtRim
    sPost = comp.shootingLowPost

    _denom = sTP + sMid + sRim + sPost
    if _denom <= 0.0:
        p3 = p_mid = p_rim = p_post = 0.25
    else:
        p3 = sTP / _denom
        p_mid = sMid / _denom
        p_rim = sRim / _denom
        p_post = sPost / _denom

    ev_per_shot = (
        p3 * (3 * (sTP * 0.30 + 0.36))
        + p_mid * (2 * (sMid * 0.32 + 0.42))
        + p_rim * (2 * (sRim * 0.41 + 0.54))
        + p_post * (2 * (sPost * 0.32 + 0.34))
    )

    usage_share = comp.usage

    shots = w.shots_per_100 * usage_share

    off = (
        ev_per_shot * shots
        + comp.passing * w.assist_weight
        + comp.drawingFouls ** 2 * (ratings.ft / 100.0) * w.ft_weight
        - comp.turnovers * w.to_weight
    )

    shot_reduction = 0.25 * comp.defense * w.opp_shots_per_100 * w.opp_avg_pts_per_shot
    steal_val = comp.stealing ** 4 / 5.0 * w.pts_per_steal
    block_val = comp.blocking ** 10 / 5.0 * w.pts_per_block

    def_ = shot_reduction + steal_val + block_val

    drb_val = comp.rebounding ** 3 / 5.0 * w.pts_per_drb
    orb_val = comp.rebounding ** 5 / 5.0 * w.pts_per_orb

    reb = drb_val + orb_val

    age_mod = _age_modifier(age)
    endurance_composite = comp.endurance
    injury_risk = 0.0

    dur_raw = endurance_composite * (1.0 - injury_risk) * age_mod
    dur = max(w.durability_floor, dur_raw)

    foul = -(comp.fouling ** 2 * w.foul_penalty_weight)

    true_value = (off + def_ + reb) * dur + foul

    return ValueBreakdown(
        offense_score=off,
        defense_score=def_,
        rebound_score=reb,
        durability_score=dur,
        foul_risk=foul,
        true_value=true_value,
    )


def formula_version(w: WeightConfig) -> str:
    payload = w.model_dump_json()
    return hashlib.sha256(payload.encode()).hexdigest()[:12]


@router.post("/recompute")
def recompute(snapshot_id: int) -> dict:
    conn = connect()
    try:
        w = load_weights(conn)
        version = formula_version(w)

        cur = conn.execute(
            """
            SELECT p.id AS player_id, p.age,
                   r.hgt, r.stre, r.spd, r.jmp, r.endu, r.ins, r.dnk, r.ft, r.fg, r.tp,
                   r.oiq, r.diq, r.drb, r.pss, r.reb, r.ovr, r.pot, r.fuzz
            FROM players p
            JOIN player_ratings r ON r.player_id = p.id
            WHERE p.snapshot_id = ?
            """,
            (snapshot_id,),
        )
        rows = cur.fetchall()
        if not rows:
            raise HTTPException(
                status_code=404,
                detail=f"snapshot {snapshot_id} has no players or doesn't exist",
            )

        now = datetime.now(timezone.utc).isoformat()
        count = 0
        for row in rows:
            ratings = RatingsRow(
                player_id=row["player_id"],
                hgt=row["hgt"],
                stre=row["stre"],
                spd=row["spd"],
                jmp=row["jmp"],
                endu=row["endu"],
                ins=row["ins"],
                dnk=row["dnk"],
                ft=row["ft"],
                fg=row["fg"],
                tp=row["tp"],
                oiq=row["oiq"],
                diq=row["diq"],
                drb=row["drb"],
                pss=row["pss"],
                reb=row["reb"],
                ovr=row["ovr"],
                pot=row["pot"],
                fuzz=row["fuzz"],
            )
            comp = compute_composites(ratings)
            v = compute_value(comp, ratings, row["age"], w)
            conn.execute(
                """
                INSERT INTO player_value(player_id, formula_version, true_value,
                    offense_score, defense_score, rebound_score, durability_score, foul_risk, computed_at)
                VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(player_id) DO UPDATE SET
                    formula_version = excluded.formula_version,
                    true_value = excluded.true_value,
                    offense_score = excluded.offense_score,
                    defense_score = excluded.defense_score,
                    rebound_score = excluded.rebound_score,
                    durability_score = excluded.durability_score,
                    foul_risk = excluded.foul_risk,
                    computed_at = excluded.computed_at
                """,
                (
                    row["player_id"],
                    version,
                    v.true_value,
                    v.offense_score,
                    v.defense_score,
                    v.rebound_score,
                    v.durability_score,
                    v.foul_risk,
                    now,
                ),
            )
            count += 1
        conn.commit()
        return {
            "ok": True,
            "snapshot_id": snapshot_id,
            "count": count,
            "formula_version": version,
        }
    finally:
        conn.close()
