from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, HTTPException

from .composites import compute_composites
from .db import connect
from .models import Composites, RatingsRow

router = APIRouter(prefix="/archetype", tags=["archetype"])

RULES_VERSION = "v3-leading-composite"


COMPOSITE_TO_ARCHETYPE: dict[str, str] = {
    "shootingThreePointer": "Sharpshooter",
    "shootingAtRim": "Rim Finisher",
    "shootingLowPost": "Post Scorer",
    "shootingMidRange": "Mid-Range Maven",
    "usage": "Bucket Getter",
    "passing": "Floor General",
    "dribbling": "Ball-Handler",
    "drawingFouls": "Foul Drawer",
    "defense": "Two-Way Stopper",
    "defenseInterior": "Rim Protector",
    "defensePerimeter": "Lockdown Perimeter",
    "stealing": "Pickpocket",
    "blocking": "Shot Blocker",
    "rebounding": "Glass Cleaner",
    "athleticism": "Athletic Wing",
}

ARCHETYPE_COMPOSITES: tuple[str, ...] = tuple(COMPOSITE_TO_ARCHETYPE.keys())


def compute_league_averages(
    composites_by_player: list[Composites],
) -> dict[str, float]:
    n = max(1, len(composites_by_player))
    return {
        name: sum(getattr(c, name) for c in composites_by_player) / n
        for name in ARCHETYPE_COMPOSITES
    }


def assign_by_leading_composite(
    comp: Composites, league_avg: dict[str, float]
) -> tuple[str, Optional[str], float]:
    scores: list[tuple[float, str]] = []
    for name in ARCHETYPE_COMPOSITES:
        value = getattr(comp, name)
        avg = league_avg[name]
        denom = max(0.01, 1.0 - avg)
        excess = max(0.0, value - avg) / denom
        scores.append((excess, name))

    scores.sort(reverse=True)

    if scores[0][0] == 0:
        proximity = sorted(
            ((avg := league_avg[name]) - getattr(comp, name), name)
            for name in ARCHETYPE_COMPOSITES
        )
        primary = COMPOSITE_TO_ARCHETYPE[proximity[0][1]]
        return primary, None, 0.0

    primary_excess, primary_comp = scores[0]
    secondary_excess, secondary_comp = scores[1]

    primary = COMPOSITE_TO_ARCHETYPE[primary_comp]
    secondary = (
        COMPOSITE_TO_ARCHETYPE[secondary_comp] if secondary_excess > 0 else None
    )
    return primary, secondary, primary_excess


def assign(
    ratings: RatingsRow, comp: Composites, pos: str
) -> tuple[str, Optional[str], float]:
    baseline = {name: 0.5 for name in ARCHETYPE_COMPOSITES}
    return assign_by_leading_composite(comp, baseline)


@router.post("/assign")
def assign_endpoint(snapshot_id: int) -> dict:
    conn = connect()
    try:
        rows = conn.execute(
            """
            SELECT p.id AS player_id, p.tid, p.pos,
                   r.hgt, r.stre, r.spd, r.jmp, r.endu,
                   r.ins, r.dnk, r.ft, r.fg, r.tp,
                   r.oiq, r.diq, r.drb, r.pss, r.reb,
                   r.ovr, r.pot, r.fuzz
            FROM players p
            JOIN player_ratings r ON r.player_id = p.id
            WHERE p.snapshot_id = ?
            """,
            (snapshot_id,),
        ).fetchall()

        if not rows:
            raise HTTPException(
                status_code=404,
                detail=f"snapshot {snapshot_id} not found or has no players",
            )

        per_row: list[tuple[int, Composites]] = []
        active_composites: list[Composites] = []
        for row in rows:
            ratings = RatingsRow(
                player_id=row["player_id"],
                hgt=row["hgt"], stre=row["stre"], spd=row["spd"], jmp=row["jmp"],
                endu=row["endu"], ins=row["ins"], dnk=row["dnk"], ft=row["ft"],
                fg=row["fg"], tp=row["tp"], oiq=row["oiq"], diq=row["diq"],
                drb=row["drb"], pss=row["pss"], reb=row["reb"],
                ovr=row["ovr"], pot=row["pot"], fuzz=row["fuzz"],
            )
            comp = compute_composites(ratings)
            per_row.append((row["player_id"], comp))
            if row["tid"] >= 0:
                active_composites.append(comp)

        league_avg = compute_league_averages(
            active_composites if active_composites else [c for _, c in per_row]
        )

        count = 0
        for player_id, comp in per_row:
            primary, secondary, conf = assign_by_leading_composite(comp, league_avg)
            conn.execute(
                """
                INSERT INTO player_archetype(player_id, "primary", secondary, confidence, rules_version)
                VALUES(?, ?, ?, ?, ?)
                ON CONFLICT(player_id) DO UPDATE SET
                    "primary" = excluded."primary",
                    secondary = excluded.secondary,
                    confidence = excluded.confidence,
                    rules_version = excluded.rules_version
                """,
                (player_id, primary, secondary, conf, RULES_VERSION),
            )
            count += 1

        conn.commit()
        return {
            "ok": True,
            "snapshot_id": snapshot_id,
            "count": count,
            "rules_version": RULES_VERSION,
        }
    finally:
        conn.close()
