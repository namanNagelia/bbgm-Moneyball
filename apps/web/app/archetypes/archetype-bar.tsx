'use client';

import { BarRatings, type BarRatingItem } from '@/components/charts/bar-ratings';

const RATING_LABELS: Record<string, string> = {
  hgt: 'Height',
  stre: 'Strength',
  spd: 'Speed',
  jmp: 'Jumping',
  endu: 'Endurance',
  ins: 'Inside Scoring',
  dnk: 'Dunking',
  ft: 'Free Throw',
  fg: 'Mid-Range',
  tp: '3-Point',
  oiq: 'Off. IQ',
  diq: 'Def. IQ',
  drb: 'Dribbling',
  pss: 'Passing',
  reb: 'Rebounding',
};

interface ArchetypeBarProps {
  avgRatings: Record<string, number>;
}

export function ArchetypeBar({ avgRatings }: ArchetypeBarProps) {
  const data: BarRatingItem[] = Object.entries(avgRatings).map(([key, value]) => ({
    label: RATING_LABELS[key] ?? key,
    value: Math.round(value),
  }));

  return <BarRatings data={data} height={280} max={100} />;
}
