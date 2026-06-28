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

const COLORS = {
  accent: '#4f8ef7',
  textSecondary: '#9090a8',
  border: '#2a2a35',
} as const;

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
      <RadarChart data={data}>
        <PolarGrid stroke={`${COLORS.border}66`} />
        <PolarAngleAxis
          dataKey="label"
          tick={{ fill: COLORS.textSecondary, fontSize: 11 }}
        />
        <PolarRadiusAxis
          angle={90}
          domain={[0, 1]}
          tick={{ fill: COLORS.textSecondary, fontSize: 10 }}
        />
        <Radar
          name="League avg"
          dataKey="leagueAvg"
          stroke={COLORS.textSecondary}
          fill={COLORS.textSecondary}
          fillOpacity={0.15}
        />
        <Radar
          name={playerName}
          dataKey="player"
          stroke={COLORS.accent}
          fill={COLORS.accent}
          fillOpacity={0.35}
        />
        <Legend
          wrapperStyle={{ fontSize: 11, color: COLORS.textSecondary }}
        />
        <Tooltip />
      </RadarChart>
    </ResponsiveContainer>
  );
}
