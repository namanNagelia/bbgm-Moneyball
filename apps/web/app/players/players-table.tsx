'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';
import type { PlayerRow } from '@/lib/db/queries/players';
import {
  DataTable,
  THead,
  TBody,
  TR,
  TH,
  TD,
  PositionPill,
  Pill,
  InfoTooltip,
} from '@/components/ui';

type SortKey =
  | 'name'
  | 'age'
  | 'pos'
  | 'teamAbbr'
  | 'archetype'
  | 'ovr'
  | 'trueValue'
  | 'peakTrueValue';
type SortDir = 'asc' | 'desc';

interface Props {
  rows: PlayerRow[];
}

const FILTER_INPUT =
  'border border-border bg-bg-deep px-3 py-1.5 font-mono text-xs text-text-primary placeholder:text-text-tertiary focus:border-cyan focus:outline-none transition-colors';

function fmt(val: number | null, decimals = 1): string {
  if (val == null) return '—';
  return val.toFixed(decimals);
}

export function PlayersTable({ rows }: Props) {
  const [sortKey, setSortKey] = useState<SortKey>('trueValue');
  const [sortDir, setSortDir] = useState<SortDir>('desc');

  const [nameSearch, setNameSearch] = useState('');
  const [teamFilter, setTeamFilter] = useState('');
  const [posFilter, setPosFilter] = useState('');
  const [archetypeFilter, setArchetypeFilter] = useState('');
  const [faOnly, setFaOnly] = useState(false);

  const teams = useMemo(() => {
    const set = new Set<string>();
    rows.forEach((r) => {
      if (r.teamAbbr) set.add(r.teamAbbr);
    });
    return Array.from(set).sort();
  }, [rows]);

  const positions = useMemo(() => {
    const set = new Set<string>();
    rows.forEach((r) => set.add(r.pos));
    return Array.from(set).sort();
  }, [rows]);

  const archetypes = useMemo(() => {
    const set = new Set<string>();
    rows.forEach((r) => {
      if (r.archetype) set.add(r.archetype);
    });
    return Array.from(set).sort();
  }, [rows]);

  const handleSort = (key: SortKey) => {
    if (key === sortKey) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('desc');
    }
  };

  const filtered = useMemo(() => {
    return rows.filter((r) => {
      if (nameSearch && !r.name.toLowerCase().includes(nameSearch.toLowerCase()))
        return false;
      if (teamFilter && r.teamAbbr !== teamFilter) return false;
      if (posFilter && r.pos !== posFilter) return false;
      if (archetypeFilter && r.archetype !== archetypeFilter) return false;
      if (faOnly && r.tid !== -1) return false;
      return true;
    });
  }, [rows, nameSearch, teamFilter, posFilter, archetypeFilter, faOnly]);

  const sorted = useMemo(() => {
    return [...filtered].sort((a, b) => {
      const map: Record<SortKey, string | number | null> = {
        name: a.name,
        age: a.age,
        pos: a.pos,
        teamAbbr: a.teamAbbr,
        archetype: a.archetype,
        ovr: a.ovr,
        trueValue: a.trueValue,
        peakTrueValue: a.peakTrueValue,
      };
      const mapB: Record<SortKey, string | number | null> = {
        name: b.name,
        age: b.age,
        pos: b.pos,
        teamAbbr: b.teamAbbr,
        archetype: b.archetype,
        ovr: b.ovr,
        trueValue: b.trueValue,
        peakTrueValue: b.peakTrueValue,
      };
      const av = map[sortKey];
      const bv = mapB[sortKey];

      if (av == null && bv == null) return 0;
      if (av == null) return 1;
      if (bv == null) return -1;
      if (typeof av === 'string' && typeof bv === 'string') {
        const cmp = av.localeCompare(bv);
        return sortDir === 'asc' ? cmp : -cmp;
      }
      const cmp = (av as number) - (bv as number);
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [filtered, sortKey, sortDir]);

  const SortIndicator = ({ col }: { col: SortKey }) =>
    sortKey === col ? (
      <span className="ml-1 text-cyan">{sortDir === 'asc' ? '↑' : '↓'}</span>
    ) : (
      <span className="ml-1 text-text-tertiary">↕</span>
    );

  const sortable = (col: SortKey, label: string, align: 'left' | 'right' | 'center' = 'left') => (
    <TH
      align={align}
      onClick={() => handleSort(col)}
      className="cursor-pointer select-none hover:text-cyan"
    >
      {label}
      <SortIndicator col={col} />
    </TH>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3 border border-border bg-surface/60 px-4 py-3">
        <input
          type="text"
          placeholder="Search name…"
          value={nameSearch}
          onChange={(e) => setNameSearch(e.target.value)}
          className={FILTER_INPUT}
        />
        <select
          value={teamFilter}
          onChange={(e) => setTeamFilter(e.target.value)}
          className={FILTER_INPUT}
        >
          <option value="">All teams</option>
          {teams.map((t) => (
            <option key={t} value={t}>{t}</option>
          ))}
        </select>
        <select
          value={posFilter}
          onChange={(e) => setPosFilter(e.target.value)}
          className={FILTER_INPUT}
        >
          <option value="">All positions</option>
          {positions.map((p) => (
            <option key={p} value={p}>{p}</option>
          ))}
        </select>
        <select
          value={archetypeFilter}
          onChange={(e) => setArchetypeFilter(e.target.value)}
          className={FILTER_INPUT}
        >
          <option value="">All archetypes</option>
          {archetypes.map((a) => (
            <option key={a} value={a}>{a}</option>
          ))}
        </select>
        <label className="flex select-none items-center gap-2 font-display text-[11px] font-semibold uppercase tracking-[0.18em] text-text-secondary">
          <input
            type="checkbox"
            checked={faOnly}
            onChange={(e) => setFaOnly(e.target.checked)}
            className="h-3.5 w-3.5 accent-cyan"
          />
          FA only
        </label>
        <span className="ml-auto font-mono text-[11px] uppercase tracking-wider text-text-tertiary">
          <span className="text-cyan">{sorted.length}</span> / {rows.length}
        </span>
      </div>

      <DataTable>
        <THead>
          <TR>
            {sortable('name', 'Player')}
            {sortable('pos', 'Pos', 'center')}
            {sortable('teamAbbr', 'Team', 'center')}
            {sortable('age', 'Age', 'right')}
            {sortable('archetype', 'Archetype')}
            {sortable('ovr', 'OVR', 'right')}
            {sortable('trueValue', 'TV', 'right')}
            <TH
              align="right"
              onClick={() => handleSort('peakTrueValue')}
              className="cursor-pointer select-none hover:text-accent"
            >
              <span className="inline-flex items-center gap-1">
                Peak TV
                <InfoTooltip>
                  Sim-projected peak True Value using BBGM&apos;s dev curves
                  from <code>developSeason.basketball.ts</code>. Only computed
                  for players under age 24 (past that, no meaningful growth
                  window). &mdash; for older players. Deterministic (BBGM&apos;s
                  random noise is dropped); real outcomes vary ±3 TV.
                </InfoTooltip>
              </span>
              <SortIndicator col="peakTrueValue" />
            </TH>
          </TR>
        </THead>
        <TBody>
          {sorted.length === 0 ? (
            <TR>
              <TD colSpan={8} align="center" className="py-10 text-text-secondary">
                No players match the current filters.
              </TD>
            </TR>
          ) : (
            sorted.map((row) => (
              <TR key={row.id}>
                <TD>
                  <Link
                    href={`/players/${row.bbgmPid}`}
                    className="font-medium text-text-primary hover:text-cyan"
                  >
                    {row.name}
                  </Link>
                </TD>
                <TD align="center">
                  <PositionPill pos={row.pos} />
                </TD>
                <TD align="center">
                  {row.teamAbbr ? (
                    <span className="font-mono text-[11px] uppercase tracking-wider text-text-secondary">
                      {row.teamAbbr}
                    </span>
                  ) : (
                    <span className="text-text-tertiary">—</span>
                  )}
                </TD>
                <TD align="right" mono className="text-text-secondary">{row.age}</TD>
                <TD>
                  {row.archetype ? (
                    <Pill variant="outline">{row.archetype}</Pill>
                  ) : (
                    <span className="text-text-tertiary">—</span>
                  )}
                </TD>
                <TD align="right" mono className="text-text-secondary">{row.ovr}</TD>
                <TD align="right" mono className="text-text-primary">
                  {fmt(row.trueValue)}
                </TD>
                <TD align="right" mono>
                  {row.peakTrueValue != null ? (
                    <span className="text-accent">
                      {row.peakTrueValue.toFixed(1)}
                      {row.peakAge != null && (
                        <span className="ml-1 text-[10px] text-text-tertiary">
                          @{row.peakAge}
                        </span>
                      )}
                    </span>
                  ) : (
                    <span className="text-text-tertiary">—</span>
                  )}
                </TD>
              </TR>
            ))
          )}
        </TBody>
      </DataTable>
    </div>
  );
}
