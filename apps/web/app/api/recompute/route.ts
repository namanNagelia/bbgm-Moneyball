import { NextResponse } from 'next/server';
import { desc } from 'drizzle-orm';
import { getDb } from '@/lib/db/client';
import { snapshots } from '@/lib/ingest/schema';
import { recomputeAll, SidecarError } from '@/lib/sidecar';

export const runtime = 'nodejs';

export async function POST(): Promise<Response> {
  const db = getDb();
  const latest = db
    .select({ id: snapshots.id })
    .from(snapshots)
    .orderBy(desc(snapshots.importedAt))
    .limit(1)
    .get();
  if (!latest) {
    return NextResponse.json(
      { ok: false, error: 'No snapshot to recompute. Import a league first.' },
      { status: 400 },
    );
  }
  try {
    const result = await recomputeAll(latest.id);
    return NextResponse.json({ ok: true, snapshotId: latest.id, result });
  } catch (err) {
    console.error('[recompute] sidecar failed', err);
    const message =
      err instanceof SidecarError
        ? `${err.endpoint} → ${err.status}`
        : (err as Error).message;
    return NextResponse.json(
      {
        ok: false,
        error: `Sidecar failed: ${message}. Make sure it's running (\`make dev\`).`,
      },
      { status: 502 },
    );
  }
}
