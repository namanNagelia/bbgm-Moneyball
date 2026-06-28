export const runtime = 'nodejs';

import { getWeights, saveWeights } from '@/lib/db/queries/settings';
import { DEFAULT_WEIGHTS, type WeightConfig } from '@/lib/db/queries/settings-shared';
import { getLatestSnapshotId } from '@/lib/db/queries/players';
import { recomputeAll, SidecarError } from '@/lib/sidecar';

export async function GET(): Promise<Response> {
  const weights = getWeights();
  return Response.json({ ok: true, weights });
}

export async function POST(request: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: 'Invalid JSON body' }, { status: 400 });
  }

  const keys = Object.keys(DEFAULT_WEIGHTS) as (keyof WeightConfig)[];
  const w = body as Record<string, unknown>;
  for (const key of keys) {
    if (typeof w[key] !== 'number' || !isFinite(w[key] as number)) {
      return Response.json(
        { ok: false, error: `Field "${key}" must be a finite number` },
        { status: 400 }
      );
    }
  }

  const weights = body as WeightConfig;
  saveWeights(weights);

  const snapshotId = getLatestSnapshotId();
  if (snapshotId == null) {
    return Response.json({ ok: true, derived: 'skipped', count: 0 });
  }

  let derived: 'ready' | 'failed' | 'skipped' = 'skipped';
  let count = 0;
  let derivedError: string | undefined;

  try {
    const result = await recomputeAll(snapshotId);
    derived = 'ready';
    count = result.value.count;
  } catch (e) {
    derived = 'failed';
    derivedError =
      e instanceof SidecarError
        ? `${e.endpoint} → ${e.status}`
        : (e as Error).message;
    console.error('[settings] sidecar recompute failed', e);
  }

  return Response.json({ ok: true, derived, count, derivedError });
}
