from __future__ import annotations

from dataclasses import dataclass, field
from typing import Optional

from fastapi import APIRouter, HTTPException

from .composites import compute_composites
from .db import connect
from .models import Composites, RatingsRow

router = APIRouter(prefix="/archetype", tags=["archetype"])

RULES_VERSION = "v1"


@dataclass
class Rule:
    name: str
    raw_thresholds: dict[str, int]
    composite_thresholds: dict[str, float]
    range_thresholds: dict[str, tuple[int, int]] = field(default_factory=dict)
    avg_threshold: Optional[tuple[str, str, float]] = None
    pos_filter: Optional[tuple[str, ...]] = None


RULES: list[Rule] = [
    Rule(
        "3&D Wing",
        raw_thresholds={"tp": 70, "diq": 65},
        composite_thresholds={},
        range_thresholds={"hgt": (60, 80)},
    ),
    Rule(
        "Stretch 4",
        raw_thresholds={"tp": 65, "hgt": 75, "reb": 55},
        composite_thresholds={},
    ),
    Rule(
        "Rim Protector",
        raw_thresholds={"hgt": 85, "diq": 70},
        composite_thresholds={"blocking": 0.65},
    ),
    Rule(
        "Glass Cleaner",
        raw_thresholds={"reb": 80, "hgt": 75},
        composite_thresholds={},
    ),
    Rule(
        "Floor General",
        raw_thresholds={"pss": 75, "oiq": 70, "drb": 70},
        composite_thresholds={},
    ),
    Rule(
        "Slasher",
        raw_thresholds={"dnk": 75, "spd": 70, "drb": 65},
        composite_thresholds={},
    ),
    Rule(
        "Bucket Getter",
        raw_thresholds={},
        composite_thresholds={"usage": 0.65},
        avg_threshold=("tp", "fg", 70.0),
    ),
    Rule(
        "Lockdown Perimeter",
        raw_thresholds={"diq": 80, "spd": 75},
        composite_thresholds={},
    ),
    Rule(
        "Connector",
        raw_thresholds={"pss": 65, "oiq": 65},
        composite_thresholds={"defense": 0.55},
    ),
    Rule(
        "3rd Big",
        raw_thresholds={"hgt": 80},
        composite_thresholds={},
    ),
]

POS_FALLBACKS: dict[str, str] = {
    "PG": "Backup Guard",
    "SG": "Backup Guard",
    "G": "Backup Guard",
    "SF": "Backup Wing",
    "GF": "Backup Wing",
    "PF": "Bench Big",
    "F": "Bench Big",
    "FC": "Bench Big",
    "C": "Bench Big",
}
_DEFAULT_FALLBACK = "Bench Big"


def _raw_excess(value: int, threshold: int) -> float:
    return max(0.0, value - threshold) / max(1.0, 100.0 - threshold)


def _composite_excess(value: float, threshold: float) -> float:
    return max(0.0, value - threshold) / max(0.01, 1.0 - threshold)


def _avg_excess(a: int, b: int, threshold: float) -> float:
    avg = (a + b) / 2.0
    return max(0.0, avg - threshold) / max(1.0, 100.0 - threshold)


def evaluate_rule(
    rule: Rule, ratings: RatingsRow, comp: Composites, pos: str
) -> tuple[bool, float]:
    excesses: list[float] = []

    for attr, threshold in rule.raw_thresholds.items():
        value: int = getattr(ratings, attr)
        if value < threshold:
            return False, 0.0
        excesses.append(_raw_excess(value, threshold))

    for attr, threshold in rule.composite_thresholds.items():
        value_f: float = getattr(comp, attr)
        if value_f < threshold:
            return False, 0.0
        excesses.append(_composite_excess(value_f, threshold))

    for attr, (lo, hi) in (rule.range_thresholds or {}).items():
        value_i: int = getattr(ratings, attr)
        if not (lo <= value_i <= hi):
            return False, 0.0
        half_range = max(1, (hi - lo) / 2)
        mid = (lo + hi) / 2.0
        excess = max(0.0, half_range - abs(value_i - mid)) / half_range
        excesses.append(excess)

    if rule.avg_threshold is not None:
        a_attr, b_attr, threshold_f = rule.avg_threshold
        a_val: int = getattr(ratings, a_attr)
        b_val: int = getattr(ratings, b_attr)
        avg = (a_val + b_val) / 2.0
        if avg < threshold_f:
            return False, 0.0
        excesses.append(_avg_excess(a_val, b_val, threshold_f))

    if rule.pos_filter is not None and pos not in rule.pos_filter:
        return False, 0.0

    if not excesses:
        return True, 0.0

    confidence = sum(excesses) / len(excesses)
    return True, confidence


def assign(
    ratings: RatingsRow, comp: Composites, pos: str
) -> tuple[str, str | None, float]:
    matches: list[tuple[float, str]] = []
    for rule in RULES:
        matched, conf = evaluate_rule(rule, ratings, comp, pos)
        if matched:
            matches.append((conf, rule.name))

    if not matches:
        fallback = POS_FALLBACKS.get(pos, _DEFAULT_FALLBACK)
        return fallback, None, 0.0

    matches.sort(key=lambda x: x[0], reverse=True)

    primary_conf, primary_name = matches[0]
    secondary_name: str | None = matches[1][1] if len(matches) >= 2 else None
    return primary_name, secondary_name, primary_conf


@router.post("/assign")
def assign_endpoint(snapshot_id: int) -> dict:
    conn = connect()
    try:
        rows = conn.execute(
            """
            SELECT p.id AS player_id, p.pos,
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
            primary, secondary, conf = assign(ratings, comp, row["pos"])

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
                (row["player_id"], primary, secondary, conf, RULES_VERSION),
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
