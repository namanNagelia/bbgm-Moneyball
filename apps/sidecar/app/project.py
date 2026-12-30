from __future__ import annotations

import json
import sqlite3
from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from .composites import compute_composites
from .config import load_weights
from .db import connect
from .models import RatingsRow, WeightConfig
from .value import compute_value, formula_version

router = APIRouter(prefix="/project", tags=["project"])

PROJECTION_END_AGE = 38
RATING_NAMES = [
    "hgt", "stre", "spd", "jmp", "endu",
    "ins", "dnk", "ft", "fg", "tp",
    "oiq", "diq", "drb", "pss", "reb",
]


def base_change_for_age(age: int) -> float:
    if age <= 21:
        return 2.0
    if age <= 25:
        return 1.0
    if age <= 27:
        return 0.0
    if age <= 29:
        return -1.0
    if age <= 31:
        return -2.0
    if age <= 34:
        return -3.0
    if age <= 40:
        return -4.0
    if age <= 43:
        return -5.0
    return -6.0


def per_rating_age_modifier(rating_name: str, age: int) -> float:
    if rating_name == "hgt":
        return 0.0

    if rating_name == "stre":
        return 0.0

    if rating_name == "spd":
        if age <= 27:
            return 0.0
        if age <= 30:
            return -2.0
        if age <= 35:
            return -3.0
        if age <= 40:
            return -4.0
        return -8.0

    if rating_name == "jmp":
        if age <= 26:
            return 0.0
        if age <= 30:
            return -3.0
        if age <= 35:
            return -4.0
        if age <= 40:
            return -5.0
        return -10.0

    if rating_name == "endu":
        if age <= 23:
            return 4.5
        if age <= 30:
            return 0.0
        if age <= 35:
            return -2.0
        if age <= 40:
            return -4.0
        return -8.0

    if rating_name == "dnk":
        if age <= 27:
            return 0.0
        return 0.5

    if rating_name in ("ins", "ft", "fg", "tp"):
        if age <= 27:
            return 0.0
        if age <= 29:
            return 0.5
        if age <= 31:
            return 1.5
        return 2.0

    if rating_name in ("oiq", "diq"):
        if age <= 21:
            return 4.0
        if age <= 23:
            return 3.0
        if age <= 27:
            return 0.0
        if age <= 29:
            return 0.5
        if age <= 31:
            return 1.5
        return 2.0

    if rating_name in ("drb", "pss", "reb"):
        if age <= 27:
            return 0.0
        if age <= 29:
            return 0.5
        if age <= 31:
            return 1.5
        return 2.0

    return 0.0


_CHANGE_LIMITS: dict[str, tuple[float, float]] = {
    "hgt":  (-float("inf"), float("inf")),
    "stre": (-float("inf"), float("inf")),
    "spd":  (-12.0, 2.0),
    "jmp":  (-12.0, 2.0),
    "endu": (-11.0, 19.0),
    "dnk":  (-3.0, 13.0),
    "ins":  (-3.0, 13.0),
    "ft":   (-3.0, 13.0),
    "fg":   (-3.0, 13.0),
    "tp":   (-3.0, 13.0),
    "oiq":  (-3.0, 9.0),
    "diq":  (-3.0, 9.0),
    "drb":  (-2.0, 5.0),
    "pss":  (-2.0, 5.0),
    "reb":  (-2.0, 5.0),
}

def _iq_upper_limit(age: int) -> float:
    if age >= 24:
        return 9.0
    return 7.0 + 5.0 * (24 - age)


def clip_rating(value: float, rating_name: str | None = None) -> float:
    return max(0.0, min(100.0, value))


def project_one_year(
    ratings_dict: dict[str, int | float],
    age: int,
    coaching_effect: float = 0.0,
) -> dict[str, float]:
    base = base_change_for_age(age)
    if base > 0:
        coached_base = base * (1.0 + coaching_effect)
    elif base < 0:
        coached_base = base * (1.0 - coaching_effect)
    else:
        coached_base = 0.0

    result: dict[str, float] = {}
    for name in RATING_NAMES:
        age_mod = per_rating_age_modifier(name, age)
        raw_change = coached_base + age_mod

        lo, hi = _CHANGE_LIMITS.get(name, (-float("inf"), float("inf")))
        if name in ("oiq", "diq") and age < 24:
            hi = _iq_upper_limit(age)
        clamped_change = max(lo, min(hi, raw_change))

        if name == "stre":
            clamped_change = max(0.0, clamped_change)

        new_val = float(ratings_dict[name]) + clamped_change
        result[name] = clip_rating(new_val, name)

    return result


class ProjectionResult(BaseModel):
    player_id: int
    peak_age: int
    projected_ratings: dict[str, float]
    projected_true_value: float
    current_true_value: float


def project_player(
    ratings: RatingsRow,
    current_age: int,
    weights: WeightConfig,
    coaching_effect: float = 0.0,
) -> ProjectionResult:
    current_dict = {name: float(getattr(ratings, name)) for name in RATING_NAMES}

    current_comp = compute_composites(ratings)
    current_value = compute_value(current_comp, ratings, current_age, weights)

    best: dict = {
        "age": current_age,
        "ratings": dict(current_dict),
        "true_value": current_value.true_value,
    }

    sim_ratings = dict(current_dict)
    for age in range(current_age, PROJECTION_END_AGE + 1):
        sim_ratings = project_one_year(sim_ratings, age, coaching_effect)
        sim_ratings_row = RatingsRow(
            player_id=ratings.player_id,
            ovr=ratings.ovr,
            pot=ratings.pot,
            fuzz=ratings.fuzz,
            **{k: int(round(v)) for k, v in sim_ratings.items()},
        )
        comp = compute_composites(sim_ratings_row)
        v = compute_value(comp, sim_ratings_row, age, weights)
        if v.true_value > best["true_value"]:
            best = {
                "age": age,
                "ratings": dict(sim_ratings),
                "true_value": v.true_value,
            }

    return ProjectionResult(
        player_id=ratings.player_id,
        peak_age=best["age"],
        projected_ratings=best["ratings"],
        projected_true_value=best["true_value"],
        current_true_value=current_value.true_value,
    )


YOUNG_PLAYER_AGE_CUTOFF = 24


@router.post("/draft")
def project_draft_endpoint(snapshot_id: int) -> dict:
    conn = connect()
    try:
        weights = load_weights(conn)
        version = formula_version(weights)

        rows = conn.execute(
            """
            SELECT p.id AS player_id, p.age,
                   r.hgt, r.stre, r.spd, r.jmp, r.endu, r.ins, r.dnk, r.ft, r.fg, r.tp,
                   r.oiq, r.diq, r.drb, r.pss, r.reb, r.ovr, r.pot, r.fuzz
            FROM players p JOIN player_ratings r ON r.player_id = p.id
            WHERE p.snapshot_id = ? AND p.age < ?
            """,
            (snapshot_id, YOUNG_PLAYER_AGE_CUTOFF),
        ).fetchall()

        if not rows:
            return {
                "ok": True,
                "snapshot_id": snapshot_id,
                "count": 0,
                "formula_version": version,
            }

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
            proj = project_player(ratings, row["age"], weights, coaching_effect=0.0)
            conn.execute(
                """
                INSERT INTO draft_projection(
                    player_id, peak_age, projected_ratings_json,
                    projected_true_value, formula_version
                ) VALUES(?, ?, ?, ?, ?)
                ON CONFLICT(player_id) DO UPDATE SET
                    peak_age               = excluded.peak_age,
                    projected_ratings_json = excluded.projected_ratings_json,
                    projected_true_value   = excluded.projected_true_value,
                    formula_version        = excluded.formula_version
                """,
                (
                    proj.player_id,
                    proj.peak_age,
                    json.dumps(proj.projected_ratings),
                    proj.projected_true_value,
                    version,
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
