export const CHART_COLORS = {
  cyan: '#22d3ee',
  cyanBright: '#67e8f9',
  cyanDim: '#0e7490',
  amber: '#f8b736',
  amberDim: '#b67d0d',

  positive: '#4ade80',
  negative: '#f87171',

  bg: '#050b16',
  surface: '#0c1828',
  surface2: '#142339',
  border: '#1e3658',
  borderBright: '#2e5388',
  textPrimary: '#eef2f8',
  textSecondary: '#8aa0c4',
  textTertiary: '#5a6f93',
} as const;

export const CHART_GRID = `${CHART_COLORS.border}88`;
export const CHART_TICK = { fill: CHART_COLORS.textSecondary, fontSize: 10 };
