export const runtime = 'nodejs';

import { saveLineup } from '@/lib/db/queries/lineups';

export async function POST(request: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: 'Invalid JSON body' }, { status: 400 });
  }

  const b = body as Record<string, unknown>;

  if (
    typeof b.snapshotId !== 'number' ||
    typeof b.name !== 'string' ||
    typeof b.pgPid !== 'number' ||
    typeof b.sgPid !== 'number' ||
    typeof b.sfPid !== 'number' ||
    typeof b.pfPid !== 'number' ||
    typeof b.cPid !== 'number'
  ) {
    return Response.json(
      { ok: false, error: 'Missing required fields: snapshotId, name, pgPid, sgPid, sfPid, pfPid, cPid' },
      { status: 400 }
    );
  }

  try {
    const id = await saveLineup({
      snapshotId: b.snapshotId as number,
      teamTid: (b.teamTid as number | null) ?? null,
      name: b.name as string,
      pgPid: b.pgPid as number,
      sgPid: b.sgPid as number,
      sfPid: b.sfPid as number,
      pfPid: b.pfPid as number,
      cPid: b.cPid as number,
      notes: (b.notes as string) ?? '',
      synergyOff: (b.synergyOff as number) ?? 0,
      synergyDef: (b.synergyDef as number) ?? 0,
      synergyReb: (b.synergyReb as number) ?? 0,
    });
    return Response.json({ ok: true, id });
  } catch (err) {
    console.error('[lineups] save failed', err);
    return Response.json(
      { ok: false, error: (err as Error).message },
      { status: 500 }
    );
  }
}
