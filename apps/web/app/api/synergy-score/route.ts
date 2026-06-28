export const runtime = 'nodejs';

import { scoreSynergy } from '@/lib/sidecar';
import type { SynergyResult } from '@/lib/sidecar';

export async function POST(request: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: 'Invalid JSON body' }, { status: 400 });
  }

  const b = body as Record<string, unknown>;
  const playerIds = b.player_ids;
  const playoffs = b.playoffs === true;

  if (!Array.isArray(playerIds) || playerIds.some((id) => typeof id !== 'number')) {
    return Response.json(
      { ok: false, error: 'player_ids must be an array of numbers' },
      { status: 400 }
    );
  }

  if (playerIds.length !== 5) {
    return Response.json(
      { ok: false, error: 'Exactly 5 player_ids required' },
      { status: 400 }
    );
  }

  try {
    const result: SynergyResult = await scoreSynergy(playerIds as number[], { playoffs });
    return Response.json(result);
  } catch (err) {
    console.error('[synergy-score] sidecar error', err);
    return Response.json(
      { ok: false, error: (err as Error).message },
      { status: 502 }
    );
  }
}
