'use client';

import {
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Label,
} from 'recharts';

const COLORS = {
  accent: '#4f8ef7',
  textSecondary: '#9090a8',
  border: '#2a2a35',
  surface: '#18181f',
} as const;

export interface ScatterPoint {
  x: number;
  y: number;
  label?: string;
}

export interface ScatterValueProps {
  data: ScatterPoint[];
  xLabel: string;
  yLabel: string;
  height?: number;
}

export function ScatterValue({
  data,
  xLabel,
  yLabel,
  height = 360,
}: ScatterValueProps) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <ScatterChart margin={{ top: 16, right: 24, left: 16, bottom: 32 }}>
        <CartesianGrid stroke={`${COLORS.border}66`} strokeDasharray="3 3" />
        <XAxis
          type="number"
          dataKey="x"
          name={xLabel}
          tick={{ fill: COLORS.textSecondary, fontSize: 11 }}
          axisLine={{ stroke: COLORS.border }}
          tickLine={false}
        >
          <Label
            value={xLabel}
            position="insideBottom"
            offset={-20}
            style={{ fill: COLORS.textSecondary, fontSize: 11 }}
          />
        </XAxis>
        <YAxis
          type="number"
          dataKey="y"
          name={yLabel}
          tick={{ fill: COLORS.textSecondary, fontSize: 11 }}
          axisLine={{ stroke: COLORS.border }}
          tickLine={false}
        >
          <Label
            value={yLabel}
            angle={-90}
            position="insideLeft"
            offset={10}
            style={{ fill: COLORS.textSecondary, fontSize: 11 }}
          />
        </YAxis>
        <Tooltip
          cursor={{ strokeDasharray: '3 3', stroke: COLORS.border }}
          contentStyle={{
            backgroundColor: COLORS.surface,
            border: `1px solid ${COLORS.border}`,
            borderRadius: 6,
            color: COLORS.textSecondary,
            fontSize: 12,
          }}
        />
        <Scatter
          data={data}
          fill={COLORS.accent}
          fillOpacity={0.8}
          shape="circle"
        />
      </ScatterChart>
    </ResponsiveContainer>
  );
}
