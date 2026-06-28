import { describe, it, expect, vi } from 'vitest';
import {
  healthCheck,
  recomputeValue,
  assignArchetypes,
  projectDraft,
  scoreSynergy,
  recomputeAll,
  SidecarError,
} from '@/lib/sidecar';

function makeResponse(
  status: number,
  body: unknown,
  ok?: boolean,
): Response {
  const bodyText = typeof body === 'string' ? body : JSON.stringify(body);
  const isOk = ok ?? (status >= 200 && status < 300);
  return {
    ok: isOk,
    status,
    json: () => Promise.resolve(typeof body === 'string' ? JSON.parse(body) : body),
    text: () => Promise.resolve(bodyText),
  } as unknown as Response;
}

const BASE = 'http://localhost:8787';

const okResult = {
  ok: true,
  snapshot_id: 1,
  count: 10,
  formula_version: 'v1',
};

describe('healthCheck', () => {
  it('returns true on 200 ok', async () => {
    const mockFetch = vi.fn().mockResolvedValue(makeResponse(200, { ok: true }));
    const result = await healthCheck({ fetch: mockFetch });
    expect(result).toBe(true);
    expect(mockFetch).toHaveBeenCalledWith(`${BASE}/healthz`);
  });

  it('returns false on network error', async () => {
    const mockFetch = vi.fn().mockRejectedValue(new Error('Network error'));
    const result = await healthCheck({ fetch: mockFetch });
    expect(result).toBe(false);
  });

  it('returns false when response is not ok', async () => {
    const mockFetch = vi.fn().mockResolvedValue(makeResponse(503, { ok: false }, false));
    const result = await healthCheck({ fetch: mockFetch });
    expect(result).toBe(false);
  });
});

describe('recomputeValue', () => {
  it('posts to /value/recompute with snapshot_id query', async () => {
    const mockFetch = vi.fn().mockResolvedValue(makeResponse(200, okResult));
    await recomputeValue(42, { fetch: mockFetch });
    const calledUrl = mockFetch.mock.calls[0][0] as string;
    expect(calledUrl.endsWith('/value/recompute?snapshot_id=42')).toBe(true);
    expect(mockFetch.mock.calls[0][1]).toMatchObject({ method: 'POST' });
  });
});

describe('scoreSynergy', () => {
  it('posts JSON body with player_ids', async () => {
    const synergyResult = { off: 1.2, def: -0.5, reb: 0.3, estimated_net_rating_impact: 2.1 };
    const mockFetch = vi.fn().mockResolvedValue(makeResponse(200, synergyResult));
    await scoreSynergy([1, 2, 3, 4, 5], { fetch: mockFetch });
    const callArgs = mockFetch.mock.calls[0][1] as RequestInit;
    const body = JSON.parse(callArgs.body as string);
    expect(body).toEqual({ player_ids: [1, 2, 3, 4, 5], playoffs: false });
  });
});

describe('recomputeAll', () => {
  it('calls all 3 endpoints in correct order', async () => {
    const calls: string[] = [];
    const mockFetch = vi.fn().mockImplementation((url: string) => {
      calls.push(url as string);
      return Promise.resolve(makeResponse(200, okResult));
    });
    await recomputeAll(1, { fetch: mockFetch });
    expect(calls[0]).toMatch(/\/value\/recompute/);
    expect(calls[1]).toMatch(/\/archetype\/assign/);
    expect(calls[2]).toMatch(/\/project\/draft/);
  });
});

describe('SidecarError', () => {
  it('is thrown on non-ok response', async () => {
    const mockFetch = vi.fn().mockResolvedValue(makeResponse(500, 'Internal Server Error', false));
    await expect(recomputeValue(1, { fetch: mockFetch })).rejects.toBeInstanceOf(SidecarError);
    try {
      await recomputeValue(1, { fetch: mockFetch });
    } catch (e) {
      expect(e).toBeInstanceOf(SidecarError);
      expect((e as SidecarError).status).toBe(500);
    }
  });
});

describe('baseUrl injection', () => {
  it('uses injected baseUrl', async () => {
    const mockFetch = vi.fn().mockResolvedValue(makeResponse(200, okResult));
    await recomputeValue(7, { baseUrl: 'http://test:9999', fetch: mockFetch });
    const calledUrl = mockFetch.mock.calls[0][0] as string;
    expect(calledUrl.startsWith('http://test:9999')).toBe(true);
  });
});
