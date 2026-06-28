import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { readFileSync } from 'node:fs';
import { spawn, type ChildProcess } from 'node:child_process';
import { resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import { parseExport } from '@/lib/ingest/parse';
import { writeSnapshot } from '@/lib/ingest/snapshot';
import { runMigrations } from '@/lib/db/client';
import { recomputeAll } from '@/lib/sidecar';
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import * as schema from '@/lib/ingest/schema';

const E2E = process.env.E2E === '1';

const SIDECAR_DIR = resolve(__dirname, '../../../../sidecar');
const FIXTURE_PATH = resolve(__dirname, '../fixtures/tiny-export.json');

describe.skipIf(!E2E)('full pipeline E2E', () => {
  let sidecar: ChildProcess;
  let dbPath: string;
  const sidecarPort = 8789;
  const sidecarUrl = `http://localhost:${sidecarPort}`;

  beforeAll(async () => {
    const tmpDir = mkdtempSync(join(tmpdir(), 'bbgm-e2e-'));
    dbPath = join(tmpDir, 'league.db');

    runMigrations(dbPath);

    sidecar = spawn(
      'uv',
      ['run', 'uvicorn', 'app.main:app', '--port', String(sidecarPort)],
      {
        cwd: SIDECAR_DIR,
        env: { ...process.env, BBGM_DB_PATH: dbPath },
        stdio: 'inherit',
      },
    );

    const deadline = Date.now() + 15_000;
    while (Date.now() < deadline) {
      try {
        const res = await fetch(`${sidecarUrl}/healthz`);
        if (res.ok) return;
      } catch {
      }
      await new Promise(r => setTimeout(r, 250));
    }
    throw new Error('sidecar did not start within 15s');
  }, 20_000);

  afterAll(() => {
    sidecar?.kill('SIGTERM');
  });

  it(
    'imports fixture → snapshot written → sidecar populates derived tables',
    async () => {
      const bytes = readFileSync(FIXTURE_PATH);
      const parsed = parseExport(bytes);

      const sqlite = new Database(dbPath);
      const dz = drizzle(sqlite, { schema });
      const summary = writeSnapshot(dz, parsed, { sourceFilename: 'tiny-export.json' });

      expect(summary.snapshotId).toBeGreaterThan(0);
      expect(summary.counts.players).toBe(9);
      expect(summary.counts.draftProspects).toBe(2);

      const result = await recomputeAll(summary.snapshotId, { baseUrl: sidecarUrl });

      expect(result.value.count).toBe(9);
      expect(result.archetype.count).toBe(9);
      expect(result.projection.count).toBe(2);

      expect(
        sqlite.prepare('SELECT COUNT(*) as c FROM player_value').get(),
      ).toMatchObject({ c: 9 });
      expect(
        sqlite.prepare('SELECT COUNT(*) as c FROM player_archetype').get(),
      ).toMatchObject({ c: 9 });
      expect(
        sqlite.prepare('SELECT COUNT(*) as c FROM draft_projection').get(),
      ).toMatchObject({ c: 2 });

      sqlite.close();
    },
    30_000,
  );
});
