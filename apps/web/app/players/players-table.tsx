'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';
import type { PlayerRow } from '@/lib/db/queries/players';

type SortKey = 'name' | 'age' | 'pos' | 'teamAbbr' | 'archetype' | 'ovr' | 'trueValue' | 'delta';
type SortDir = 'asc' | 'desc';

interface Props {
  rows: PlayerRow[];
}

function fmt(val: number | null, decimals = 1): string {
  if (val == null) return '—';
  return val.toFixed(decimals);
}

function fmtStr(val: string | null): string {
  return val ?? '—';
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
      if (nameSearch && !r.name.toLowerCase().includes(nameSearch.toLowerCase())) return false;
      if (teamFilter && r.teamAbbr !== teamFilter) return false;
      if (posFilter && r.pos !== posFilter) return false;
      if (archetypeFilter && r.archetype !== archetypeFilter) return false;
      if (faOnly && r.tid !== -1) return false;
      return true;
    });
  }, [rows, nameSearch, teamFilter, posFilter, archetypeFilter, faOnly]);

  const sorted = useMemo(() => {
    return [...filtered].sort((a, b) => {
      let av: string | number | null;
      let bv: string | number | null;
      switch (sortKey) {
        case 'name':
          av = a.name;
          bv = b.name;
          break;
        case 'age':
          av = a.age;
          bv = b.age;
          break;
        case 'pos':
          av = a.pos;
          bv = b.pos;
          break;
        case 'teamAbbr':
          av = a.teamAbbr;
          bv = b.teamAbbr;
          break;
        case 'archetype':
          av = a.archetype;
          bv = b.archetype;
          break;
        case 'ovr':
          av = a.ovr;
          bv = b.ovr;
          break;
        case 'trueValue':
          av = a.trueValue;
          bv = b.trueValue;
          break;
        case 'delta':
          av = a.delta;
          bv = b.delta;
          break;
        default:
          return 0;
      }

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

  const SortIndicator = ({ col }: { col: SortKey }) => {
    if (sortKey !== col) return <span className="ml-1 opacity-30">↕</span>;
    return <span className="ml-1">{sortDir === 'asc' ? '↑' : '↓'}</span>;
  };

  const thClass =
    'px-3 py-2 text-left text-xs font-medium uppercase tracking-wider text-text-secondary cursor-pointer select-none whitespace-nowrap hover:text-text-primary transition-colors';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <input
          type="text"
          placeholder="Search name…"
          value={nameSearch}
          onChange={(e) => setNameSearch(e.target.value)}
          className="rounded border border-border bg-surface px-3 py-1.5 text-sm text-text-primary placeholder-text-secondary/50 focus:border-accent focus:outline-none transition-colors"
        />

        <select
          value={teamFilter}
          onChange={(e) => setTeamFilter(e.target.value)}
          className="rounded border border-border bg-surface px-3 py-1.5 text-sm text-text-primary focus:border-accent focus:outline-none transition-colors"
        >
          <option value="">All teams</option>
          {teams.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>

        <select
          value={posFilter}
          onChange={(e) => setPosFilter(e.target.value)}
          className="rounded border border-border bg-surface px-3 py-1.5 text-sm text-text-primary focus:border-accent focus:outline-none transition-colors"
        >
          <option value="">All positions</option>
          {positions.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>

        <select
          value={archetypeFilter}
          onChange={(e) => setArchetypeFilter(e.target.value)}
          className="rounded border border-border bg-surface px-3 py-1.5 text-sm text-text-primary focus:border-accent focus:outline-none transition-colors"
        >
          <option value="">All archetypes</option>
          {archetypes.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>

        <label className="flex items-center gap-2 text-sm text-text-secondary cursor-pointer select-none">
          <input
            type="checkbox"
            checked={faOnly}
            onChange={(e) => setFaOnly(e.target.checked)}
            className="accent-accent"
          />
          FA only
        </label>

        <span className="ml-auto text-xs text-text-secondary">
          {sorted.length} of {rows.length}
        </span>
      </div>

      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full text-sm">
          <thead className="border-b border-border bg-surface">
            <tr>
              <th className={thClass} onClick={() => handleSort('name')}>
                Name <SortIndicator col="name" />
              </th>
              <th className={thClass} onClick={() => handleSort('pos')}>
                Pos <SortIndicator col="pos" />
              </th>
              <th className={thClass} onClick={() => handleSort('age')}>
                Age <SortIndicator col="age" />
              </th>
              <th className={thClass} onClick={() => handleSort('teamAbbr')}>
                Team <SortIndicator col="teamAbbr" />
              </th>
              <th className={thClass} onClick={() => handleSort('archetype')}>
                Archetype <SortIndicator col="archetype" />
              </th>
              <th className={thClass} onClick={() => handleSort('ovr')}>
                OVR <SortIndicator col="ovr" />
              </th>
              <th className={thClass} onClick={() => handleSort('trueValue')}>
                True Value <SortIndicator col="trueValue" />
              </th>
              <th className={thClass} onClick={() => handleSort('delta')}>
                &Delta; <SortIndicator col="delta" />
              </th>
            </tr>
          </thead>
          <tbody>
            {sorted.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-3 py-8 text-center text-text-secondary">
                  No players match the current filters.
                </td>
              </tr>
            ) : (
              sorted.map((row, i) => {
                const deltaPos = row.delta != null && row.delta > 0;
                const deltaNeg = row.delta != null && row.delta < 0;
                return (
                  <tr
                    key={row.id}
                    className={
                      'border-b border-border/50 transition-colors hover:bg-surface/60 ' +
                      (i % 2 === 1 ? 'bg-surface/40' : 'bg-background')
                    }
                  >
                    <td className="px-3 py-2 font-medium text-text-primary">
                      <Link
                        href={`/players/${row.bbgmPid}`}
                        className="hover:text-accent transition-colors"
                      >
                        {row.name}
                      </Link>
                    </td>
                    <td className="px-3 py-2 text-text-secondary">{row.pos}</td>
                    <td className="px-3 py-2 text-text-secondary">{row.age}</td>
                    <td className="px-3 py-2 text-text-secondary">
                      {fmtStr(row.teamAbbr)}
                    </td>
                    <td className="px-3 py-2 text-text-secondary">
                      {fmtStr(row.archetype)}
                    </td>
                    <td className="px-3 py-2 tabular-nums text-text-primary">{row.ovr}</td>
                    <td className="px-3 py-2 tabular-nums text-text-primary">
                      {fmt(row.trueValue)}
                    </td>
                    <td
                      className={
                        'px-3 py-2 tabular-nums font-medium ' +
                        (deltaPos
                          ? 'text-green-400'
                          : deltaNeg
                          ? 'text-red-400'
                          : 'text-text-secondary')
                      }
                    >
                      {row.delta != null
                        ? (row.delta > 0 ? '+' : '') + fmt(row.delta)
                        : '—'}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
