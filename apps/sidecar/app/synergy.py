from __future__ import annotations

import math
import sqlite3
from typing import Any

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, ConfigDict, Field

from .composites import compute_composites
from .db import connect
from .models import Composites, RatingsRow

router = APIRouter(prefix="/synergy", tags=["synergy"])


def _sigmoid(x: float, a: float, b: float) -> float:
    return 1.0 / (1.0 + math.exp(-(a * (x - b))))


def _bound(x: float, lo: float, hi: float) -> float:
    return max(lo, min(hi, x))


def detect_skills(comp: Composites) -> dict[str, float]:
    return {
        "3":  _sigmoid(comp.shootingThreePointer, 15, 0.59),
        "A":  _sigmoid(comp.athleticism,          15, 0.63),
        "B":  _sigmoid(comp.dribbling,            15, 0.68),
        "Di": _sigmoid(comp.defenseInterior,      15, 0.57),
        "Dp": _sigmoid(comp.defensePerimeter,     15, 0.61),
        "Po": _sigmoid(comp.shootingLowPost,      15, 0.61),
        "Ps": _sigmoid(comp.passing,              15, 0.63),
        "R":  _sigmoid(comp.rebounding,           15, 0.61),
    }


class LineupSynergy(BaseModel):

    model_config = ConfigDict(populate_by_name=True)

    off: float
    def_: float = Field(alias="def")
    reb: float
    estimated_net_rating_impact: float


def score_lineup(
    player_skills: list[dict[str, float]],
    playoffs: bool = False,
) -> LineupSynergy:
    if len(player_skills) != 5:
        raise ValueError(
            f"score_lineup needs exactly 5 players, got {len(player_skills)}"
        )

    sc: dict[str, float] = {k: 0.0 for k in ("3", "A", "B", "Di", "Dp", "Po", "Ps", "R")}
    for skills in player_skills:
        for k in sc:
            sc[k] += skills.get(k, 0.0)

    off = 5 * _sigmoid(sc["3"], 3, 2)

    off += 3 * _sigmoid(sc["B"], 15, 0.75) + _sigmoid(sc["B"], 5, 1.75)

    off += (
        3 * _sigmoid(sc["Ps"], 15, 0.75)
        + _sigmoid(sc["Ps"], 5, 1.75)
        + _sigmoid(sc["Ps"], 5, 2.75)
    )

    off += _sigmoid(sc["Po"], 15, 0.75)

    off += _sigmoid(sc["A"], 15, 1.75) + _sigmoid(sc["A"], 5, 2.75)

    off /= 17.0

    perim_raw = math.sqrt(1.0 + sc["B"] + sc["Ps"] + sc["3"]) - 1.0
    perim_factor = _bound(perim_raw, 0.0, 2.0) / 2.0

    off *= 0.5 + 0.5 * perim_factor

    def_ = _sigmoid(sc["Dp"], 15, 0.75)
    def_ += 2 * _sigmoid(sc["Di"], 15, 0.75)
    def_ += _sigmoid(sc["A"], 5, 2) + _sigmoid(sc["A"], 5, 3.25)
    def_ /= 6.0

    reb = _sigmoid(sc["R"], 15, 0.75) + _sigmoid(sc["R"], 5, 1.75)
    reb /= 4.0

    synergy_factor = 0.25 if playoffs else 0.1
    est = (off - def_) * synergy_factor * 100.0

    return LineupSynergy(off=off, **{"def": def_}, reb=reb, estimated_net_rating_impact=est)


class ScoreLineupRequest(BaseModel):
    player_ids: list[int]
    playoffs: bool = False


@router.post("/score")
def score_endpoint(req: ScoreLineupRequest) -> LineupSynergy:
    if len(req.player_ids) != 5:
        raise HTTPException(400, detail="lineup must contain exactly 5 player_ids")

    conn = connect()
    try:
        placeholders = ",".join("?" * len(req.player_ids))
        rows = conn.execute(
            f"""
            SELECT r.player_id, r.hgt, r.stre, r.spd, r.jmp, r.endu,
                   r.ins, r.dnk, r.ft, r.fg, r.tp, r.oiq, r.diq,
                   r.drb, r.pss, r.reb, r.ovr, r.pot, r.fuzz
            FROM player_ratings r
            WHERE r.player_id IN ({placeholders})
            """,
            req.player_ids,
        ).fetchall()

        if len(rows) != 5:
            found = {row["player_id"] for row in rows}
            missing = [pid for pid in req.player_ids if pid not in found]
            raise HTTPException(404, detail=f"player IDs not found: {missing}")

        skills_list: list[dict[str, float]] = []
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
            skills_list.append(detect_skills(comp))

        return score_lineup(skills_list, playoffs=req.playoffs)
    finally:
        conn.close()
