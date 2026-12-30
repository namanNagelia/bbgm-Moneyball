import { getLatestSnapshotId } from '@/lib/db/queries/players';
import { getDraftProspects, getDraftYears } from '@/lib/db/queries/draft';
import {
  PageHeading,
  EmptyState,
  Button,
} from '@/components/ui';
import { DraftBoard } from './draft-board';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface Props {
  searchParams: Promise<{ year?: string }>;
}

export default async function DraftPage({ searchParams }: Props) {
  const params = await searchParams;
  const sid = getLatestSnapshotId();

  if (sid == null) {
    return (
      <>
        <PageHeading overline="Scouting" title="Draft Board" />
        <EmptyState
          title="No snapshot loaded"
          description="Import a BBGM league export to see draft prospects."
          cta={{ href: '/import', label: 'Import league export' }}
        />
      </>
    );
  }

  const draftYears = await getDraftYears(sid);
  const defaultYear = draftYears[0];
  const requestedYear = params.year ? parseInt(params.year, 10) : undefined;
  const selectedYear =
    requestedYear === 0
      ? undefined
      : (requestedYear ?? defaultYear);
  const prospects = await getDraftProspects(sid, selectedYear);

  const yearLabel = selectedYear ? `Class of ${selectedYear}` : 'All prospects';

  return (
    <>
      <PageHeading
        overline="Scouting"
        title="Draft Board"
        subtitle={`${yearLabel} · ${prospects.length} prospect${prospects.length !== 1 ? 's' : ''}`}
        actions={
          draftYears.length > 0 ? (
            <form method="get" className="flex items-center gap-2">
              <label
                htmlFor="year-select"
                className="text-xs text-text-secondary"
              >
                Year
              </label>
              <select
                id="year-select"
                name="year"
                defaultValue={selectedYear ?? '0'}
                className="rounded-md border border-border bg-bg-deep px-3 py-1.5 text-sm text-text-primary focus:border-accent focus:outline-none"
              >
                {draftYears.map((y) => (
                  <option key={y} value={String(y)}>
                    {y}
                    {y === defaultYear ? ' (this year)' : ''}
                  </option>
                ))}
                <option value="0">All years</option>
              </select>
              <Button type="submit" variant="secondary" size="sm">
                Apply
              </Button>
            </form>
          ) : undefined
        }
      />

      {prospects.length === 0 ? (
        <EmptyState
          title="No draft prospects"
          description={
            draftYears.length === 0
              ? 'Run the sidecar /project/draft script to populate projections.'
              : 'No prospects found for the selected draft year.'
          }
        />
      ) : (
        <DraftBoard snapshotId={sid} prospects={prospects} />
      )}
    </>
  );
}
