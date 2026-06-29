'use client';

import {
  Radar,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Legend,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import { CHART_COLORS, CHART_GRID, CHART_TICK } from './colors';

export interface RadarPoint {
  label: string;
  player: number;
  leagueAvg: number;
}

export interface RadarCompositesProps {
  data: RadarPoint[];
  height?: number;
  playerName?: string;
}

export function RadarComposites({
  data,
  height = 360,
  playerName = 'Player',
}: RadarCompositesProps) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <RadarChart data={data} outerRadius="78%">
        <PolarGrid stroke={CHART_GRID} />
        <PolarAngleAxis
          dataKey="label"
          tick={{ fill: CHART_COLORS.textSecondary, fontSize: 10 }}
        />
        <PolarRadiusAxis angle={90} domain={[0, 1]} tick={false} axisLine={false} />
        <Radar
          name="League avg"
          dataKey="leagueAvg"
          stroke={CHART_COLORS.textTertiary}
          fill={CHART_COLORS.textTertiary}
          fillOpacity={0.12}
          strokeWidth={1}
        />
        <Radar
          name={playerName}
          dataKey="player"
          stroke={CHART_COLORS.cyan}
          fill={CHART_COLORS.cyan}
          fillOpacity={0.28}
          strokeWidth={2}
        />
        <Legend
          wrapperStyle={{
            fontSize: 10,
            color: CHART_COLORS.textSecondary,
            textTransform: 'uppercase',
            letterSpacing: '0.16em',
          }}
        />
        <Tooltip
          contentStyle={{
            background: CHART_COLORS.surface2,
            border: `1px solid ${CHART_COLORS.borderBright}`,
            color: CHART_COLORS.textPrimary,
            fontSize: 11,
          }}
          labelStyle={{ color: CHART_COLORS.cyan, textTransform: 'uppercase', letterSpacing: '0.12em' }}
          cursor={false}
        />
      </RadarChart>
    </ResponsiveContainer>
  );
}
