'use client';

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { CHART_COLORS, CHART_GRID } from './colors';

export interface BarRatingItem {
  label: string;
  value: number;
}

export interface BarRatingsProps {
  data: BarRatingItem[];
  height?: number;
  max?: number;
}

export function BarRatings({ data, height = 400, max = 100 }: BarRatingsProps) {
  const sorted = [...data].sort((a, b) => b.value - a.value);

  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart
        layout="vertical"
        data={sorted}
        margin={{ top: 4, right: 24, left: 8, bottom: 4 }}
      >
        <CartesianGrid horizontal={false} stroke={CHART_GRID} />
        <XAxis
          type="number"
          domain={[0, max]}
          tick={{ fill: CHART_COLORS.textTertiary, fontSize: 10 }}
          axisLine={{ stroke: CHART_COLORS.border }}
          tickLine={false}
        />
        <YAxis
          type="category"
          dataKey="label"
          width={120}
          tick={{
            fill: CHART_COLORS.textSecondary,
            fontSize: 11,
          }}
          axisLine={false}
          tickLine={false}
        />
        <Tooltip
          cursor={{ fill: `${CHART_COLORS.surface2}aa` }}
          contentStyle={{
            backgroundColor: CHART_COLORS.surface2,
            border: `1px solid ${CHART_COLORS.borderBright}`,
            color: CHART_COLORS.textPrimary,
            fontSize: 12,
            borderRadius: 6,
          }}
          labelStyle={{
            color: CHART_COLORS.accent,
          }}
        />
        <Bar
          dataKey="value"
          fill={CHART_COLORS.accent}
          radius={[0, 2, 2, 0]}
          barSize={14}
        />
      </BarChart>
    </ResponsiveContainer>
  );
}
