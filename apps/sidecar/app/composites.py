from .models import Composites, RatingsRow

_COMPOSITE_WEIGHTS: dict[str, tuple[list[str | float], list[float] | None]] = {
    "pace": (
        ["spd", "jmp", "dnk", "tp", "drb", "pss"],
        None,
    ),
    "usage": (
        ["ins", "dnk", "fg", "tp", "spd", "hgt", "drb", "oiq"],
        [1.5, 1, 1, 1, 0.5, 0.5, 0.5, 0.5],
    ),
    "dribbling": (
        ["drb", "spd"],
        [1, 1],
    ),
    "passing": (
        ["drb", "pss", "oiq"],
        [0.4, 1, 0.5],
    ),
    "turnovers": (
        [50, "ins", "pss", "oiq"],
        [0.5, 1, 1, -1],
    ),
    "shootingAtRim": (
        ["hgt", "stre", "dnk", "oiq"],
        [2, 0.3, 0.3, 0.2],
    ),
    "shootingLowPost": (
        ["hgt", "stre", "spd", "ins", "oiq"],
        [1, 0.6, 0.2, 1, 0.4],
    ),
    "shootingMidRange": (
        ["oiq", "fg", "stre"],
        [-0.5, 1, 0.2],
    ),
    "shootingThreePointer": (
        ["oiq", "tp"],
        [0.1, 1],
    ),
    "shootingFT": (
        ["ft"],
        None,
    ),
    "rebounding": (
        ["hgt", "stre", "jmp", "reb", "oiq", "diq"],
        [2, 0.1, 0.1, 2, 0.5, 0.5],
    ),
    "stealing": (
        [50, "spd", "diq"],
        [1, 1, 2],
    ),
    "blocking": (
        ["hgt", "jmp", "diq"],
        [2.5, 1.5, 0.5],
    ),
    "fouling": (
        [50, "hgt", "diq", "spd"],
        [3, 1, -1, -1],
    ),
    "drawingFouls": (
        ["hgt", "spd", "drb", "dnk", "oiq"],
        [1, 1, 1, 1, 1],
    ),
    "defense": (
        ["hgt", "stre", "spd", "jmp", "diq"],
        [1, 1, 1, 0.5, 2],
    ),
    "defenseInterior": (
        ["hgt", "stre", "spd", "jmp", "diq"],
        [2.5, 1, 0.5, 0.5, 2],
    ),
    "defensePerimeter": (
        ["hgt", "stre", "spd", "jmp", "diq"],
        [0.5, 0.5, 2, 0.5, 1],
    ),
    "endurance": (
        [50, "endu"],
        [1, 1],
    ),
    "athleticism": (
        ["stre", "spd", "jmp", "hgt"],
        [1, 1, 1, 0.75],
    ),
    "jumpBall": (
        ["hgt", "jmp"],
        [1, 0.25],
    ),
}


def _composite(
    ratings: RatingsRow,
    components: list[str | float],
    weights: list[float] | None,
) -> float:
    if weights is None:
        weights = [1.0] * len(components)

    numerator = 0.0
    denominator = 0.0

    for component, weight in zip(components, weights):
        if isinstance(component, (int, float)):
            factor = float(component)
        else:
            factor = float(getattr(ratings, component))

        numerator += factor * weight
        denominator += 100.0 * weight

    raw = numerator / denominator
    return max(0.0, min(1.0, raw))


def compute_composites(ratings: RatingsRow) -> Composites:
    return Composites(
        **{
            name: _composite(ratings, components, weights)
            for name, (components, weights) in _COMPOSITE_WEIGHTS.items()
        }
    )
