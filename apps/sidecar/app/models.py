from pydantic import BaseModel, ConfigDict


class RatingsRow(BaseModel):

    player_id: int
    hgt: int
    stre: int
    spd: int
    jmp: int
    endu: int
    ins: int
    dnk: int
    ft: int
    fg: int
    tp: int
    oiq: int
    diq: int
    drb: int
    pss: int
    reb: int
    ovr: int
    pot: int
    fuzz: float


class PlayerRow(BaseModel):

    id: int
    snapshot_id: int
    bbgm_pid: int
    name: str
    pos: str
    tid: int
    age: int
    contract_amount: float | None = None
    contract_exp: int | None = None
    draft_year: int | None = None


class Composites(BaseModel):

    shootingThreePointer: float
    shootingAtRim: float
    shootingLowPost: float
    shootingMidRange: float
    shootingFT: float
    usage: float
    passing: float
    dribbling: float
    pace: float
    drawingFouls: float
    defense: float
    defenseInterior: float
    defensePerimeter: float
    stealing: float
    blocking: float
    rebounding: float
    fouling: float
    jumpBall: float
    athleticism: float
    endurance: float
    turnovers: float


class ValueBreakdown(BaseModel):

    offense_score: float
    defense_score: float
    rebound_score: float
    durability_score: float
    foul_risk: float
    true_value: float


class WeightConfig(BaseModel):

    model_config = ConfigDict(extra="allow")

    shots_per_100: float = 45.0
    assist_weight: float = 1.4
    ft_weight: float = 1.0
    to_weight: float = 1.0

    opp_shots_per_100: float = 45.0
    opp_avg_pts_per_shot: float = 1.05
    pts_per_steal: float = 1.1
    pts_per_block: float = 1.0

    pts_per_drb: float = 0.85
    pts_per_orb: float = 1.2

    foul_penalty_weight: float = 0.6
    durability_floor: float = 0.6
