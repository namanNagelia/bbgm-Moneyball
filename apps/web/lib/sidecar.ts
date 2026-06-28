export interface SidecarConfig {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
}

export interface RecomputeResult {
  ok: boolean;
  snapshot_id: number;
  count: number;
  formula_version?: string;
  rules_version?: string;
}

export interface SynergyResult {
  off: number;
  def: number;
  reb: number;
  estimated_net_rating_impact: number;
}

export interface RecomputeAllResult {
  value: RecomputeResult;
  archetype: RecomputeResult;
  projection: RecomputeResult;
}

function sidecarBase(cfg?: SidecarConfig): string {
  return cfg?.baseUrl ?? process.env.SIDECAR_URL ?? 'http://localhost:8787';
}

function sidecarFetch(cfg?: SidecarConfig): typeof globalThis.fetch {
  return cfg?.fetch ?? globalThis.fetch;
}

export class SidecarError extends Error {
  constructor(
    public endpoint: string,
    public status: number,
    public body: string,
  ) {
    super(`sidecar ${endpoint} → ${status}: ${body}`);
  }
}

async function postJson<T>(url: string, body: unknown, fetcher: typeof globalThis.fetch): Promise<T> {
  const res = await fetcher(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new SidecarError(url, res.status, await res.text().catch(() => ''));
  return res.json() as Promise<T>;
}

export async function healthCheck(cfg?: SidecarConfig): Promise<boolean> {
  try {
    const res = await sidecarFetch(cfg)(`${sidecarBase(cfg)}/healthz`);
    if (!res.ok) return false;
    const json = (await res.json()) as { ok?: boolean };
    return json.ok === true;
  } catch {
    return false;
  }
}

export async function recomputeValue(snapshotId: number, cfg?: SidecarConfig): Promise<RecomputeResult> {
  return postJson(`${sidecarBase(cfg)}/value/recompute?snapshot_id=${snapshotId}`, undefined, sidecarFetch(cfg));
}

export async function assignArchetypes(snapshotId: number, cfg?: SidecarConfig): Promise<RecomputeResult> {
  return postJson(`${sidecarBase(cfg)}/archetype/assign?snapshot_id=${snapshotId}`, undefined, sidecarFetch(cfg));
}

export async function projectDraft(snapshotId: number, cfg?: SidecarConfig): Promise<RecomputeResult> {
  return postJson(`${sidecarBase(cfg)}/project/draft?snapshot_id=${snapshotId}`, undefined, sidecarFetch(cfg));
}

export async function scoreSynergy(
  playerIds: number[],
  options?: { playoffs?: boolean } & SidecarConfig,
): Promise<SynergyResult> {
  return postJson<SynergyResult>(
    `${sidecarBase(options)}/synergy/score`,
    { player_ids: playerIds, playoffs: options?.playoffs ?? false },
    sidecarFetch(options),
  );
}

export async function recomputeAll(snapshotId: number, cfg?: SidecarConfig): Promise<RecomputeAllResult> {
  const value = await recomputeValue(snapshotId, cfg);
  const archetype = await assignArchetypes(snapshotId, cfg);
  const projection = await projectDraft(snapshotId, cfg);
  return { value, archetype, projection };
}
