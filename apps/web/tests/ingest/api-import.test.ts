import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import * as schema from "../../lib/ingest/schema.js";

const FIXTURE_PATH = path.resolve(
  __dirname,
  "../fixtures/tiny-export.json"
);
const MIGRATIONS_FOLDER = path.resolve(__dirname, "../../drizzle");

function makeDb() {
  const sqlite = new Database(":memory:");
  const db = drizzle(sqlite, { schema });
  migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
  return db;
}

let _currentDb: ReturnType<typeof makeDb> | null = null;

vi.mock("../../lib/db/client.js", () => ({
  getDb: () => {
    if (!_currentDb) {
      _currentDb = makeDb();
    }
    return _currentDb;
  },
  runMigrations: (dbPath: string) => {
    const sqlite = new Database(dbPath);
    const db = drizzle(sqlite, { schema });
    migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
    return db;
  },
}));

const { POST } = await import("../../app/api/import/route.js");

function makeMultipartRequest(bytes: Buffer | Uint8Array, filename = "export.json"): Request {
  const formData = new FormData();
  const ab = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  const blob = new Blob([ab], { type: "application/json" });
  formData.append("file", new File([blob], filename, { type: "application/json" }));
  return new Request("http://localhost/api/import", {
    method: "POST",
    body: formData,
  });
}

function makeJsonRequest(body: Record<string, unknown>): Request {
  return new Request("http://localhost/api/import", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

function makeSidecarOkResponse(snapshotId = 1): Response {
  return new Response(
    JSON.stringify({ ok: true, snapshot_id: snapshotId, count: 10 }),
    { status: 200, headers: { "Content-Type": "application/json" } }
  );
}

function isSidecarUrl(input: RequestInfo | URL): boolean {
  const url = input.toString();
  return (
    url.includes("/value/") ||
    url.includes("/archetype/") ||
    url.includes("/project/")
  );
}

describe("POST /api/import", () => {
  beforeEach(() => {
    _currentDb = makeDb();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("Test 1: multipart file upload returns ok:true with correct summary", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        if (isSidecarUrl(input)) {
          return makeSidecarOkResponse();
        }
        return new Response(null, { status: 404 });
      }
    );

    const fixtureBytes = readFileSync(FIXTURE_PATH);
    const req = makeMultipartRequest(fixtureBytes, "tiny-export.json");
    const res = await POST(req);

    expect(res.status).toBe(200);
    const body = await res.json() as { ok: boolean; summary?: { snapshotId: number; season: number; counts: Record<string, number> } };
    expect(body.ok).toBe(true);
    expect(body.summary).toBeDefined();
    expect(body.summary!.snapshotId).toBeGreaterThan(0);
    expect(body.summary!.season).toBe(2027);
    expect(body.summary!.counts.teams).toBe(3);
    expect(body.summary!.counts.players).toBe(9);
    expect(body.summary!.counts.activePlayers).toBe(6);
    expect(body.summary!.counts.draftProspects).toBe(2);
    expect(body.summary!.counts.freeAgents).toBe(1);
    expect(body.summary!.counts.draftPicks).toBe(5);
  });

  it("Test 2: JSON body with URL fetches file and returns ok:true", async () => {
    const fixtureBytes = readFileSync(FIXTURE_PATH);

    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(
      async (input: RequestInfo | URL, _init?: RequestInit) => {
        if (isSidecarUrl(input)) {
          return makeSidecarOkResponse();
        }
        return new Response(fixtureBytes, {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
    );

    const req = makeJsonRequest({ url: "https://example.com/export/tiny-export.json" });
    const res = await POST(req);

    expect(res.status).toBe(200);
    const body = await res.json() as { ok: boolean; summary?: { snapshotId: number; season: number; counts: Record<string, number> } };
    expect(body.ok).toBe(true);
    expect(body.summary).toBeDefined();
    expect(body.summary!.snapshotId).toBeGreaterThan(0);
    expect(body.summary!.season).toBe(2027);
    expect(body.summary!.counts.teams).toBe(3);
    expect(body.summary!.counts.players).toBe(9);
    expect(body.summary!.counts.activePlayers).toBe(6);
    expect(body.summary!.counts.draftProspects).toBe(2);
    expect(body.summary!.counts.freeAgents).toBe(1);
    expect(body.summary!.counts.draftPicks).toBe(5);

    fetchSpy.mockRestore();
  });

  it("Test 3: invalid bytes return status 400 with kind:parse", async () => {
    const badBytes = Buffer.from("not json at all!");
    const req = makeMultipartRequest(badBytes, "garbage.json");
    const res = await POST(req);

    expect(res.status).toBe(400);
    const body = await res.json() as { ok: boolean; kind: string; error: string };
    expect(body.ok).toBe(false);
    expect(body.kind).toBe("parse");
    expect(typeof body.error).toBe("string");
  });

  it("Test 4: Dropbox URL is normalized from dl=0 to dl=1", async () => {
    const fixtureBytes = readFileSync(FIXTURE_PATH);

    let capturedUrl = "";
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(
      async (input: RequestInfo | URL, _init?: RequestInit) => {
        if (isSidecarUrl(input)) {
          return makeSidecarOkResponse();
        }
        capturedUrl = input.toString();
        return new Response(fixtureBytes, {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
    );

    const dropboxUrl = "https://www.dropbox.com/scl/foo.json?dl=0";
    const req = makeJsonRequest({ url: dropboxUrl });
    const res = await POST(req);

    expect(capturedUrl).toContain("dl=1");
    expect(capturedUrl).not.toContain("dl=0");
    expect(res.status).toBe(200);

    fetchSpy.mockRestore();
  });

  it("Test 5: recompute is called after successful import", async () => {
    const fixtureBytes = readFileSync(FIXTURE_PATH);
    const sidecarCalls: string[] = [];

    vi.spyOn(globalThis, "fetch").mockImplementation(
      async (input: RequestInfo | URL, _init?: RequestInit) => {
        const url = input.toString();
        if (isSidecarUrl(input)) {
          sidecarCalls.push(url);
          return makeSidecarOkResponse(1);
        }
        return new Response(null, { status: 404 });
      }
    );

    const req = makeMultipartRequest(fixtureBytes, "tiny-export.json");
    await POST(req);

    expect(sidecarCalls.length).toBe(3);
    expect(sidecarCalls.some((u) => u.includes("/value/recompute"))).toBe(true);
    expect(sidecarCalls.some((u) => u.includes("/archetype/assign"))).toBe(true);
    expect(sidecarCalls.some((u) => u.includes("/project/draft"))).toBe(true);
    expect(sidecarCalls.every((u) => u.includes("snapshot_id="))).toBe(true);
  });

  it("Test 6: response includes derived:'ready' on success", async () => {
    const fixtureBytes = readFileSync(FIXTURE_PATH);

    vi.spyOn(globalThis, "fetch").mockImplementation(
      async (input: RequestInfo | URL, _init?: RequestInit) => {
        if (isSidecarUrl(input)) return makeSidecarOkResponse();
        return new Response(null, { status: 404 });
      }
    );

    const req = makeMultipartRequest(fixtureBytes, "tiny-export.json");
    const res = await POST(req);
    const body = await res.json() as { ok: boolean; derived: string };

    expect(res.status).toBe(200);
    expect(body.ok).toBe(true);
    expect(body.derived).toBe("ready");
  });

  it("Test 7: response includes derived:'failed' when sidecar returns 500", async () => {
    const fixtureBytes = readFileSync(FIXTURE_PATH);

    vi.spyOn(globalThis, "fetch").mockImplementation(
      async (input: RequestInfo | URL, _init?: RequestInit) => {
        if (isSidecarUrl(input)) {
          return new Response("Internal Server Error", { status: 500 });
        }
        return new Response(null, { status: 404 });
      }
    );

    const req = makeMultipartRequest(fixtureBytes, "tiny-export.json");
    const res = await POST(req);
    const body = await res.json() as { ok: boolean; derived: string; derivedError?: string };

    expect(res.status).toBe(200);
    expect(body.ok).toBe(true);
    expect(body.derived).toBe("failed");
    expect(typeof body.derivedError).toBe("string");
    expect(body.derivedError).toContain("500");
  });

  it("Test 8: response still ok when sidecar is unreachable (network error)", async () => {
    const fixtureBytes = readFileSync(FIXTURE_PATH);

    vi.spyOn(globalThis, "fetch").mockImplementation(
      async (input: RequestInfo | URL, _init?: RequestInit) => {
        if (isSidecarUrl(input)) {
          throw new Error("ECONNREFUSED");
        }
        return new Response(null, { status: 404 });
      }
    );

    const req = makeMultipartRequest(fixtureBytes, "tiny-export.json");
    const res = await POST(req);
    const body = await res.json() as { ok: boolean; derived: string; derivedError?: string };

    expect(res.status).toBe(200);
    expect(body.ok).toBe(true);
    expect(body.derived).toBe("failed");
    expect(typeof body.derivedError).toBe("string");
    expect(body.derivedError).toContain("ECONNREFUSED");
  });
});
