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
import { CHART_COLORS, CHART_GRID } from './colors';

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
      <ScatterChart margin={{ top: 16, right: 24, left: 32, bottom: 36 }}>
        <CartesianGrid stroke={CHART_GRID} strokeDasharray="2 4" />
        <XAxis
          type="number"
          dataKey="x"
          name={xLabel}
          tick={{ fill: CHART_COLORS.textTertiary, fontSize: 10 }}
          axisLine={{ stroke: CHART_COLORS.border }}
          tickLine={false}
        >
          <Label
            value={xLabel}
            position="insideBottom"
            offset={-24}
            style={{
              fill: CHART_COLORS.textSecondary,
              fontSize: 10,
              textTransform: 'uppercase',
              letterSpacing: '0.18em',
            }}
          />
        </XAxis>
        <YAxis
          type="number"
          dataKey="y"
          name={yLabel}
          tick={{ fill: CHART_COLORS.textTertiary, fontSize: 10 }}
          axisLine={{ stroke: CHART_COLORS.border }}
          tickLine={false}
        >
          <Label
            value={yLabel}
            angle={-90}
            position="insideLeft"
            offset={-2}
            style={{
              fill: CHART_COLORS.textSecondary,
              fontSize: 10,
              textTransform: 'uppercase',
              letterSpacing: '0.18em',
            }}
          />
        </YAxis>
        <Tooltip
          cursor={{ strokeDasharray: '2 4', stroke: CHART_COLORS.borderBright }}
          contentStyle={{
            backgroundColor: CHART_COLORS.surface2,
            border: `1px solid ${CHART_COLORS.borderBright}`,
            color: CHART_COLORS.textPrimary,
            fontSize: 11,
          }}
          labelStyle={{ color: CHART_COLORS.cyan }}
        />
        <Scatter
          data={data}
          fill={CHART_COLORS.cyan}
          fillOpacity={0.7}
          stroke={CHART_COLORS.cyanBright}
          strokeWidth={1}
          shape="circle"
        />
      </ScatterChart>
    </ResponsiveContainer>
  );
}
