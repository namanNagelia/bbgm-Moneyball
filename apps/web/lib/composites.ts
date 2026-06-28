export interface RawRatings {
  hgt: number;
  stre: number;
  spd: number;
  jmp: number;
  endu: number;
  ins: number;
  dnk: number;
  ft: number;
  fg: number;
  tp: number;
  oiq: number;
  diq: number;
  drb: number;
  pss: number;
  reb: number;
}

export interface Composites {
  pace: number;
  usage: number;
  dribbling: number;
  passing: number;
  turnovers: number;
  shootingAtRim: number;
  shootingLowPost: number;
  shootingMidRange: number;
  shootingThreePointer: number;
  shootingFT: number;
  rebounding: number;
  stealing: number;
  blocking: number;
  fouling: number;
  drawingFouls: number;
  defense: number;
  defenseInterior: number;
  defensePerimeter: number;
  endurance: number;
  athleticism: number;
  jumpBall: number;
}

type Component = keyof RawRatings | number;

interface CompositeSpec {
  components: Component[];
  weights: number[] | null;
}

const COMPOSITE_WEIGHTS: Record<keyof Composites, CompositeSpec> = {
  pace: {
    components: ["spd", "jmp", "dnk", "tp", "drb", "pss"],
    weights: null,
  },
  usage: {
    components: ["ins", "dnk", "fg", "tp", "spd", "hgt", "drb", "oiq"],
    weights: [1.5, 1, 1, 1, 0.5, 0.5, 0.5, 0.5],
  },
  dribbling: {
    components: ["drb", "spd"],
    weights: [1, 1],
  },
  passing: {
    components: ["drb", "pss", "oiq"],
    weights: [0.4, 1, 0.5],
  },
  turnovers: {
    components: [50, "ins", "pss", "oiq"],
    weights: [0.5, 1, 1, -1],
  },
  shootingAtRim: {
    components: ["hgt", "stre", "dnk", "oiq"],
    weights: [2, 0.3, 0.3, 0.2],
  },
  shootingLowPost: {
    components: ["hgt", "stre", "spd", "ins", "oiq"],
    weights: [1, 0.6, 0.2, 1, 0.4],
  },
  shootingMidRange: {
    components: ["oiq", "fg", "stre"],
    weights: [-0.5, 1, 0.2],
  },
  shootingThreePointer: {
    components: ["oiq", "tp"],
    weights: [0.1, 1],
  },
  shootingFT: {
    components: ["ft"],
    weights: null,
  },
  rebounding: {
    components: ["hgt", "stre", "jmp", "reb", "oiq", "diq"],
    weights: [2, 0.1, 0.1, 2, 0.5, 0.5],
  },
  stealing: {
    components: [50, "spd", "diq"],
    weights: [1, 1, 2],
  },
  blocking: {
    components: ["hgt", "jmp", "diq"],
    weights: [2.5, 1.5, 0.5],
  },
  fouling: {
    components: [50, "hgt", "diq", "spd"],
    weights: [3, 1, -1, -1],
  },
  drawingFouls: {
    components: ["hgt", "spd", "drb", "dnk", "oiq"],
    weights: [1, 1, 1, 1, 1],
  },
  defense: {
    components: ["hgt", "stre", "spd", "jmp", "diq"],
    weights: [1, 1, 1, 0.5, 2],
  },
  defenseInterior: {
    components: ["hgt", "stre", "spd", "jmp", "diq"],
    weights: [2.5, 1, 0.5, 0.5, 2],
  },
  defensePerimeter: {
    components: ["hgt", "stre", "spd", "jmp", "diq"],
    weights: [0.5, 0.5, 2, 0.5, 1],
  },
  endurance: {
    components: [50, "endu"],
    weights: [1, 1],
  },
  athleticism: {
    components: ["stre", "spd", "jmp", "hgt"],
    weights: [1, 1, 1, 0.75],
  },
  jumpBall: {
    components: ["hgt", "jmp"],
    weights: [1, 0.25],
  },
};

function computeOne(ratings: RawRatings, spec: CompositeSpec): number {
  const weights = spec.weights ?? spec.components.map(() => 1);
  let numerator = 0;
  let denominator = 0;
  for (let i = 0; i < spec.components.length; i++) {
    const component = spec.components[i];
    const weight = weights[i];
    const factor =
      typeof component === "number"
        ? component
        : (ratings[component] as number);
    numerator += factor * weight;
    denominator += 100 * weight;
  }
  const raw = numerator / denominator;
  return Math.max(0, Math.min(1, raw));
}

export function computeComposites(ratings: RawRatings): Composites {
  const result = {} as Composites;
  for (const key of Object.keys(COMPOSITE_WEIGHTS) as (keyof Composites)[]) {
    result[key] = computeOne(ratings, COMPOSITE_WEIGHTS[key]);
  }
  return result;
}

export const LEAGUE_AVG_COMPOSITES: Composites = computeComposites({
  hgt: 50,
  stre: 50,
  spd: 50,
  jmp: 50,
  endu: 50,
  ins: 50,
  dnk: 50,
  ft: 50,
  fg: 50,
  tp: 50,
  oiq: 50,
  diq: 50,
  drb: 50,
  pss: 50,
  reb: 50,
});
