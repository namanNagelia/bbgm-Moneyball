from app.models import Composites, RatingsRow, ValueBreakdown, WeightConfig, PlayerRow


def test_composites_all_fields():
    expected = {
        "shootingThreePointer",
        "shootingAtRim",
        "shootingLowPost",
        "shootingMidRange",
        "shootingFT",
        "usage",
        "passing",
        "dribbling",
        "pace",
        "drawingFouls",
        "defense",
        "defenseInterior",
        "defensePerimeter",
        "stealing",
        "blocking",
        "rebounding",
        "fouling",
        "jumpBall",
        "athleticism",
        "endurance",
        "turnovers",
    }
    assert set(Composites.model_fields) == expected
    assert len(expected) == 21


def test_ratings_row_has_15_raw_plus_ovr_pot_fuzz():
    raw = {
        "hgt", "stre", "spd", "jmp", "endu", "ins", "dnk", "ft", "fg", "tp",
        "oiq", "diq", "drb", "pss", "reb",
    }
    fields = set(RatingsRow.model_fields)
    assert raw.issubset(fields)
    assert {"ovr", "pot", "fuzz", "player_id"}.issubset(fields)


def test_weight_config_extra_allowed():
    w = WeightConfig.model_validate({"shots_per_100": 50.0, "future_weight": 1.0})
    assert w.shots_per_100 == 50.0
