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

const COLORS = {
  accent: '#4f8ef7',
  accentHover: '#6ba3ff',
  textSecondary: '#9090a8',
  border: '#2a2a35',
  surface: '#18181f',
} as const;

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
      <LineChart
        data={data}
        margin={{ top: 8, right: 24, left: 8, bottom: 4 }}
      >
        <CartesianGrid stroke={`${COLORS.border}66`} strokeDasharray="3 3" />
        <XAxis
          dataKey="season"
          type="number"
          domain={['dataMin', 'dataMax']}
          tick={{ fill: COLORS.textSecondary, fontSize: 11 }}
          axisLine={{ stroke: COLORS.border }}
          tickLine={false}
          allowDecimals={false}
        />
        <YAxis
          tick={{ fill: COLORS.textSecondary, fontSize: 11 }}
          axisLine={{ stroke: COLORS.border }}
          tickLine={false}
        />
        <Tooltip
          contentStyle={{
            backgroundColor: COLORS.surface,
            border: `1px solid ${COLORS.border}`,
            borderRadius: 6,
            color: COLORS.textSecondary,
            fontSize: 12,
          }}
        />
        <Legend
          wrapperStyle={{ fontSize: 11, color: COLORS.textSecondary }}
        />
        {hasOvr && (
          <Line
            type="monotone"
            dataKey="ovr"
            name="OVR"
            stroke={COLORS.accent}
            strokeWidth={2}
            dot={{ r: 3, fill: COLORS.accent }}
            activeDot={{ r: 5 }}
            connectNulls={false}
          />
        )}
        {hasTrueValue && (
          <Line
            type="monotone"
            dataKey="trueValue"
            name="True Value"
            stroke={COLORS.accentHover}
            strokeWidth={2}
            strokeDasharray="5 3"
            dot={{ r: 3, fill: COLORS.accentHover }}
            activeDot={{ r: 5 }}
            connectNulls={false}
          />
        )}
      </LineChart>
    </ResponsiveContainer>
  );
}

export { DevTrajectory as LineDevTrajectory };
