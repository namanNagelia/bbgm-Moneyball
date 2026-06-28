import { getDb } from '../client';
import { settings } from '../../ingest/schema';
import { eq } from 'drizzle-orm';
import { DEFAULT_WEIGHTS } from './settings-shared';

export type { WeightConfig } from './settings-shared';
export { DEFAULT_WEIGHTS } from './settings-shared';

const WEIGHTS_KEY = 'value_weights';

export function getWeights() {
  const db = getDb();
  const row = db
    .select({ value: settings.value })
    .from(settings)
    .where(eq(settings.key, WEIGHTS_KEY))
    .get();
  if (!row) return { ...DEFAULT_WEIGHTS };
  return { ...DEFAULT_WEIGHTS, ...(row.value as Partial<typeof DEFAULT_WEIGHTS>) };
}

export function saveWeights(w: typeof DEFAULT_WEIGHTS): void {
  const db = getDb();
  db.insert(settings)
    .values({ key: WEIGHTS_KEY, value: w })
    .onConflictDoUpdate({ target: settings.key, set: { value: w } })
    .run();
}
