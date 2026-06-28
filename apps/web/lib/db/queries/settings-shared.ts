export interface WeightConfig {
  shots_per_100: number;
  assist_weight: number;
  ft_weight: number;
  to_weight: number;
  opp_shots_per_100: number;
  opp_avg_pts_per_shot: number;
  pts_per_steal: number;
  pts_per_block: number;
  pts_per_drb: number;
  pts_per_orb: number;
  foul_penalty_weight: number;
  durability_floor: number;
}

export const DEFAULT_WEIGHTS: WeightConfig = {
  shots_per_100: 45.0,
  assist_weight: 1.4,
  ft_weight: 1.0,
  to_weight: 1.0,
  opp_shots_per_100: 45.0,
  opp_avg_pts_per_shot: 1.05,
  pts_per_steal: 1.1,
  pts_per_block: 1.0,
  pts_per_drb: 0.85,
  pts_per_orb: 1.2,
  foul_penalty_weight: 0.6,
  durability_floor: 0.6,
};
