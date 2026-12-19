import { desc, eq } from "drizzle-orm";

import { db } from "../db";
import { models, type ModelRow } from "../schema";
import { compileModel, type CompiledModel } from "./compiled";

interface ModelCacheEntry {
  compiled: CompiledModel;
  artifactVersion: string;
}

const globalForModel = globalThis as unknown as {
  __skilldeskModelCache?: Map<string, ModelCacheEntry>;
};
const cache = globalForModel.__skilldeskModelCache ?? new Map<string, ModelCacheEntry>();
globalForModel.__skilldeskModelCache = cache;

export interface ActiveModel {
  row: ModelRow;
  compiled: CompiledModel;
}

/**
 * Returns the active model. Only lightweight metadata is read from Postgres on
 * every request; the large JSON artifact is fetched and compiled once per model
 * version and then served from process memory (a ~15 MB JSONB artifact would
 * otherwise cost hundreds of milliseconds per API call).
 */
export async function getActiveModel(): Promise<ActiveModel | null> {
  const rows = await db
    .select({
      id: models.id,
      version: models.version,
      kind: models.kind,
      status: models.status,
      skillCount: models.skillCount,
      classCount: models.classCount,
      feedbackExamples: models.feedbackExamples,
      sizeBytes: models.sizeBytes,
      metrics: models.metrics,
      libraryRevision: models.libraryRevision,
      activatedAt: models.activatedAt,
      createdAt: models.createdAt,
    })
    .from(models)
    .where(eq(models.status, "active"))
    .orderBy(desc(models.activatedAt), desc(models.createdAt))
    .limit(1);
  const meta = rows[0];
  if (!meta) return null;

  let entry = cache.get(meta.id);
  if (!entry || entry.artifactVersion !== meta.version) {
    const full = await db.query.models.findFirst({ where: eq(models.id, meta.id) });
    if (!full) return null;
    entry = { compiled: compileModel(full.artifact), artifactVersion: full.version };
    cache.set(full.id, entry);
    for (const key of cache.keys()) {
      if (cache.size <= 4) break;
      if (key !== full.id) cache.delete(key);
    }
    return { row: full, compiled: entry.compiled };
  }
  const row: ModelRow = { ...meta, artifact: entry.compiled.artifact };
  return { row, compiled: entry.compiled };
}

export function clearModelCache(): void {
  cache.clear();
}
