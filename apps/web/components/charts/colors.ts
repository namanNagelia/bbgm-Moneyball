export const CHART_COLORS = {
  accent: '#6191fb',
  accentBright: '#87afff',
  accentDim: '#2c4a8a',
  amber: '#d4a05c',
  amberDim: '#6e5028',

  positive: '#4ade80',
  negative: '#f17878',

  bg: '#08090a',
  surface: '#111213',
  surface2: '#17181b',
  border: '#25262b',
  borderBright: '#3a3b41',
  textPrimary: '#ededee',
  textSecondary: '#9395a0',
  textTertiary: '#5a5c66',

  cyan: '#6191fb',
  cyanBright: '#87afff',
  cyanDim: '#2c4a8a',
} as const;

export const CHART_GRID = `${CHART_COLORS.border}`;
export const CHART_TICK = { fill: CHART_COLORS.textSecondary, fontSize: 11 };
