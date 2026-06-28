import pytest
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


EXPECTED_COMPOSITES = {
    "pace",
    "usage",
    "dribbling",
    "passing",
    "turnovers",
    "shootingAtRim",
    "shootingLowPost",
    "shootingMidRange",
    "shootingThreePointer",
    "shootingFT",
    "rebounding",
    "stealing",
    "blocking",
    "fouling",
    "drawingFouls",
    "defense",
    "defenseInterior",
    "defensePerimeter",
    "endurance",
    "athleticism",
    "jumpBall",
}


def test_all_21_composites_returned() -> None:
    c = compute_composites(_ratings())
    cd = c.model_dump()
    assert set(cd) == EXPECTED_COMPOSITES
    for k, v in cd.items():
        assert 0.0 <= v <= 1.0, f"{k} = {v} out of [0, 1]"


def test_baseline_player_is_mid() -> None:
    c = compute_composites(_ratings())
    for name, v in c.model_dump().items():
        assert 0.3 < v < 0.7, f"{name} = {v} too far from midpoint"


def test_rim_protector_dominates_interior_defense() -> None:
    rim_protector = compute_composites(
        _ratings(hgt=90, stre=80, diq=85, jmp=85, reb=85)
    )
    scrub = compute_composites(_ratings(hgt=30, stre=30, diq=30, jmp=30, reb=30))
    assert rim_protector.defenseInterior > scrub.defenseInterior
    assert rim_protector.blocking > scrub.blocking
    assert rim_protector.rebounding > scrub.rebounding


def test_three_and_d_wing_dominates_three_point_and_defense() -> None:
    tdwing = compute_composites(_ratings(hgt=75, tp=82, diq=78, spd=72))
    scrub = compute_composites(_ratings(hgt=70, tp=30, diq=35, spd=45))
    assert tdwing.shootingThreePointer > scrub.shootingThreePointer
    assert tdwing.defensePerimeter > scrub.defensePerimeter


def test_floor_general_dominates_passing_dribbling() -> None:
    pg = compute_composites(_ratings(pss=85, drb=80, oiq=78, spd=78))
    scrub = compute_composites(_ratings(pss=35, drb=40, oiq=40, spd=50))
    assert pg.passing > scrub.passing
    assert pg.dribbling > scrub.dribbling


def test_negative_weight_composites_behave_correctly() -> None:
    big_fast = compute_composites(_ratings(hgt=88, spd=85, diq=85))
    small_slow = compute_composites(_ratings(hgt=30, spd=30, diq=30))
    assert small_slow.fouling > big_fast.fouling


def test_shootingmidrange_oiq_negative_weight() -> None:
    high_oiq = compute_composites(_ratings(oiq=90, fg=50, stre=50))
    low_oiq = compute_composites(_ratings(oiq=10, fg=50, stre=50))
    assert low_oiq.shootingMidRange > high_oiq.shootingMidRange


def test_turnovers_negative_oiq_weight() -> None:
    smart = compute_composites(_ratings(oiq=90, ins=50, pss=50))
    dumb = compute_composites(_ratings(oiq=10, ins=50, pss=50))
    assert dumb.turnovers > smart.turnovers


def test_constant_components_anchor_endurance() -> None:
    c = compute_composites(_ratings(endu=50))
    assert abs(c.endurance - 0.5) < 1e-9


def test_max_ratings_clipped_to_one() -> None:
    maxed = _ratings(
        hgt=100, stre=100, spd=100, jmp=100, endu=100,
        ins=100, dnk=100, ft=100, fg=100, tp=100,
        oiq=100, diq=100, drb=100, pss=100, reb=100,
    )
    c = compute_composites(maxed)
    for name, v in c.model_dump().items():
        assert v <= 1.0, f"{name} = {v} exceeds 1.0"


def test_min_ratings_clipped_to_zero() -> None:
    zeroed = _ratings(
        hgt=0, stre=0, spd=0, jmp=0, endu=0,
        ins=0, dnk=0, ft=0, fg=0, tp=0,
        oiq=0, diq=0, drb=0, pss=0, reb=0,
    )
    c = compute_composites(zeroed)
    for name, v in c.model_dump().items():
        assert v >= 0.0, f"{name} = {v} below 0.0"
