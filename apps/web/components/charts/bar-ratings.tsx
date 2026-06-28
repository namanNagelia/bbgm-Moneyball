'use client';

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';

const COLORS = {
  accent: '#4f8ef7',
  textSecondary: '#9090a8',
  border: '#2a2a35',
  surface: '#18181f',
} as const;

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
        <CartesianGrid
          horizontal={false}
          stroke={`${COLORS.border}66`}
        />
        <XAxis
          type="number"
          domain={[0, max]}
          tick={{ fill: COLORS.textSecondary, fontSize: 11 }}
          axisLine={{ stroke: COLORS.border }}
          tickLine={false}
        />
        <YAxis
          type="category"
          dataKey="label"
          width={120}
          tick={{ fill: COLORS.textSecondary, fontSize: 11 }}
          axisLine={false}
          tickLine={false}
        />
        <Tooltip
          cursor={{ fill: `${COLORS.surface}cc` }}
          contentStyle={{
            backgroundColor: COLORS.surface,
            border: `1px solid ${COLORS.border}`,
            borderRadius: 6,
            color: COLORS.textSecondary,
            fontSize: 12,
          }}
        />
        <Bar dataKey="value" radius={[0, 3, 3, 0]}>
          {sorted.map((entry, index) => (
            <Cell key={`cell-${index}`} fill={COLORS.accent} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
