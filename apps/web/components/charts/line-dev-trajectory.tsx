'use client';

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import { CHART_COLORS, CHART_GRID } from './colors';

export interface DevTrajectoryPoint {
  season: number;
  ovr?: number;
  trueValue?: number;
}

export interface DevTrajectoryProps {
  data: DevTrajectoryPoint[];
  height?: number;
}

export function DevTrajectory({ data, height = 320 }: DevTrajectoryProps) {
  const hasOvr = data.some((d) => d.ovr !== undefined);
  const hasTrueValue = data.some((d) => d.trueValue !== undefined);

  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 8, right: 24, left: 8, bottom: 4 }}>
        <CartesianGrid stroke={CHART_GRID} strokeDasharray="2 4" />
        <XAxis
          dataKey="season"
          type="number"
          domain={['dataMin', 'dataMax']}
          tick={{ fill: CHART_COLORS.textTertiary, fontSize: 10 }}
          axisLine={{ stroke: CHART_COLORS.border }}
          tickLine={false}
          allowDecimals={false}
        />
        <YAxis
          tick={{ fill: CHART_COLORS.textTertiary, fontSize: 10 }}
          axisLine={{ stroke: CHART_COLORS.border }}
          tickLine={false}
        />
        <Tooltip
          contentStyle={{
            backgroundColor: CHART_COLORS.surface2,
            border: `1px solid ${CHART_COLORS.borderBright}`,
            color: CHART_COLORS.textPrimary,
            fontSize: 11,
          }}
          labelStyle={{
            color: CHART_COLORS.cyan,
            textTransform: 'uppercase',
            letterSpacing: '0.12em',
          }}
        />
        <Legend
          wrapperStyle={{
            fontSize: 10,
            color: CHART_COLORS.textSecondary,
            textTransform: 'uppercase',
            letterSpacing: '0.16em',
          }}
        />
        {hasOvr && (
          <Line
            type="monotone"
            dataKey="ovr"
            name="OVR"
            stroke={CHART_COLORS.textSecondary}
            strokeWidth={2}
            dot={{ r: 3, fill: CHART_COLORS.textSecondary }}
            activeDot={{ r: 5 }}
            connectNulls={false}
          />
        )}
        {hasTrueValue && (
          <Line
            type="monotone"
            dataKey="trueValue"
            name="True Value"
            stroke={CHART_COLORS.cyan}
            strokeWidth={2}
            dot={{ r: 4, fill: CHART_COLORS.cyan, stroke: CHART_COLORS.cyanBright }}
            activeDot={{ r: 6 }}
            connectNulls={false}
          />
        )}
      </LineChart>
    </ResponsiveContainer>
  );
}

export { DevTrajectory as LineDevTrajectory };
