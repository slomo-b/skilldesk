import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { env as transformersEnv, pipeline } from "@huggingface/transformers";

import { client } from "./db";
import { getEmbeddingModelId, queryEmbeddingText } from "./embedding-text";

export interface EmbeddingCandidate {
  slug: string;
  similarity: number;
}

interface FeatureExtractor {
  (texts: string[], options: { pooling: "mean"; normalize: true }): Promise<{ data: Float32Array; dims: number[] }>;
}

interface EmbeddingIndex {
  model: string;
  dim: number;
  slugs: string[];
  vectors: Float32Array[];
  loadedAt: number;
}

interface EmbeddingRuntimeState {
  extractorPromise: Promise<FeatureExtractor | null> | null;
  extractorFailedAt: number;
  indexPromise: Promise<EmbeddingIndex | null> | null;
  index: EmbeddingIndex | null;
  indexFailedAt: number;
  lastErrorLogAt: number;
}

const globalForEmbeddings = globalThis as unknown as {
  __skilldeskEmbeddings?: EmbeddingRuntimeState;
};
const state: EmbeddingRuntimeState =
  globalForEmbeddings.__skilldeskEmbeddings ?? {
    extractorPromise: null,
    extractorFailedAt: 0,
    indexPromise: null,
    index: null,
    indexFailedAt: 0,
    lastErrorLogAt: 0,
  };
globalForEmbeddings.__skilldeskEmbeddings = state;

function logEmbeddingError(message: string, error: unknown): void {
  const now = Date.now();
  if (now - state.lastErrorLogAt < 60_000) return;
  state.lastErrorLogAt = now;
  console.error(message, error instanceof Error ? error.message : error);
}

export function isEmbeddingFallbackEnabled(): boolean {
  const raw = process.env.EMBEDDING_FALLBACK?.trim().toLowerCase();
  return !(raw === "false" || raw === "0" || raw === "off" || raw === "disabled");
}

export function getEmbeddingMinSimilarity(): number {
  const raw = Number(process.env.EMBEDDING_MIN_SIMILARITY ?? "0.75");
  return Number.isFinite(raw) ? Math.min(1, Math.max(0, raw)) : 0.75;
}

export function getEmbeddingMinMargin(): number {
  const raw = Number(process.env.EMBEDDING_MIN_MARGIN ?? "0.02");
  return Number.isFinite(raw) ? Math.min(1, Math.max(0, raw)) : 0.02;
}

export interface EmbeddingMatchResult {
  candidates: EmbeddingCandidate[];
  /** Cosine similarity of the current route-top skill, when it is in the index. */
  anchorSimilarity: number | null;
}

function resolveModelCacheDir(): string {
  if (process.env.EMBEDDING_CACHE_DIR) return resolve(process.env.EMBEDDING_CACHE_DIR);
  const bundled = resolve(process.cwd(), "models/huggingface");
  if (existsSync(bundled)) return bundled;
  const devCache = resolve(process.cwd(), ".cache/huggingface");
  if (existsSync(devCache)) return devCache;
  return bundled;
}

function configureTransformersEnv(): void {
  transformersEnv.cacheDir = resolveModelCacheDir();
  transformersEnv.allowLocalModels = true;
  // Production images bake the model into /app/models; local development may download it.
  transformersEnv.allowRemoteModels =
    process.env.EMBEDDING_ALLOW_REMOTE === "true" || process.env.NODE_ENV !== "production";
}

async function loadExtractor(): Promise<FeatureExtractor | null> {
  configureTransformersEnv();
  const threadsRaw = Number(process.env.EMBEDDING_THREADS ?? "2");
  const threads = Number.isFinite(threadsRaw) ? Math.min(8, Math.max(1, Math.trunc(threadsRaw))) : 2;
  try {
    const extractor = await pipeline("feature-extraction", getEmbeddingModelId(), {
      dtype: "q8",
      session_options: {
        intraOpNumThreads: threads,
        interOpNumThreads: 1,
      },
    } as never);
    return extractor as unknown as FeatureExtractor;
  } catch (error) {
    logEmbeddingError("embedding model load failed", error);
    return null;
  }
}

async function getExtractor(): Promise<FeatureExtractor | null> {
  if (state.extractorPromise) return state.extractorPromise;
  if (state.extractorFailedAt && Date.now() - state.extractorFailedAt < 60_000) return null;
  state.extractorPromise = loadExtractor()
    .then((extractor) => {
      if (!extractor) {
        state.extractorFailedAt = Date.now();
        state.extractorPromise = null;
      }
      return extractor;
    })
    .catch((error) => {
      logEmbeddingError("embedding model init failed", error);
      state.extractorFailedAt = Date.now();
      state.extractorPromise = null;
      return null;
    });
  return state.extractorPromise;
}

/** Embeds already-prefixed texts (query: / passage:) in batches. */
export async function embedTexts(texts: string[], batchSize = 16): Promise<Float32Array[]> {
  const extractor = await getExtractor();
  if (!extractor) throw new Error("Embedding model is unavailable.");
  const vectors: Float32Array[] = [];
  const size = Math.max(1, Math.min(64, Math.trunc(batchSize)));
  for (let i = 0; i < texts.length; i += size) {
    const batch = texts.slice(i, i + size);
    const output = await extractor(batch, { pooling: "mean", normalize: true });
    const dim = output.dims[output.dims.length - 1] ?? 0;
    for (let row = 0; row < batch.length; row += 1) {
      vectors.push(Float32Array.from(output.data.subarray(row * dim, (row + 1) * dim)));
    }
  }
  return vectors;
}

async function embedQuery(text: string): Promise<Float32Array | null> {
  try {
    const vectors = await embedTexts([queryEmbeddingText(text)], 1);
    return vectors[0] ?? null;
  } catch (error) {
    logEmbeddingError("query embedding failed", error);
    return null;
  }
}

function byteaToFloat32(value: unknown): Float32Array | null {
  let source: Uint8Array;
  if (Buffer.isBuffer(value)) source = value;
  else if (value instanceof Uint8Array) source = new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
  else return null;
  if (source.byteLength === 0 || source.byteLength % 4 !== 0) return null;
  const copy = new Uint8Array(source.byteLength);
  copy.set(source);
  return new Float32Array(copy.buffer, 0, source.byteLength / 4);
}

async function loadEmbeddingIndexFromDb(): Promise<EmbeddingIndex> {
  const model = getEmbeddingModelId();
  const rows = await client<Array<{ slug: string; dim: number; vector: unknown }>>`
    SELECT e.slug, e.dim, e.vector
    FROM skill_embeddings e
    JOIN skills s ON s.slug = e.slug AND s.status = 'active'
    WHERE e.model = ${model}
    ORDER BY e.slug
  `;
  const slugs: string[] = [];
  const vectors: Float32Array[] = [];
  for (const row of rows) {
    const vector = byteaToFloat32(row.vector);
    if (!vector || vector.length === 0 || vector.length !== Number(row.dim)) continue;
    slugs.push(row.slug);
    vectors.push(vector);
  }
  return {
    model,
    dim: vectors[0]?.length ?? 0,
    slugs,
    vectors,
    loadedAt: Date.now(),
  };
}

async function getEmbeddingIndex(): Promise<EmbeddingIndex | null> {
  const ttl = state.index && state.index.slugs.length > 0 ? 5 * 60_000 : 30_000;
  if (state.index && Date.now() - state.index.loadedAt < ttl) return state.index;
  if (state.indexPromise) return state.indexPromise;
  if (state.indexFailedAt && Date.now() - state.indexFailedAt < 30_000) return state.index;
  state.indexPromise = loadEmbeddingIndexFromDb()
    .then((index) => {
      state.index = index;
      state.indexFailedAt = 0;
      return index;
    })
    .catch((error) => {
      state.indexFailedAt = Date.now();
      logEmbeddingError("embedding index load failed", error);
      return state.index;
    })
    .finally(() => {
      state.indexPromise = null;
    });
  return state.indexPromise;
}

/**
 * Returns the top-k skills by cosine similarity to the query. Returns null when
 * the feature is disabled, the index is empty or the model is unavailable.
 */
export async function findEmbeddingMatches(
  query: string,
  limit = 3,
  anchorSlug?: string,
): Promise<EmbeddingMatchResult | null> {
  if (!isEmbeddingFallbackEnabled()) return null;
  const [index, queryVector] = await Promise.all([getEmbeddingIndex(), embedQuery(query)]);
  if (!index || !queryVector || index.slugs.length === 0) return null;
  const k = Math.max(1, Math.min(10, Math.trunc(limit)));
  const top: EmbeddingCandidate[] = [];
  let anchorSimilarity: number | null = null;
  for (let i = 0; i < index.slugs.length; i += 1) {
    const vector = index.vectors[i];
    if (vector.length !== queryVector.length) continue;
    let dot = 0;
    for (let j = 0; j < vector.length; j += 1) dot += vector[j] * queryVector[j];
    if (anchorSlug && index.slugs[i] === anchorSlug) anchorSimilarity = dot;
    if (top.length < k || dot > top[top.length - 1].similarity) {
      const candidate = { slug: index.slugs[i], similarity: dot };
      let insertAt = top.length;
      while (insertAt > 0 && top[insertAt - 1].similarity < dot) insertAt -= 1;
      top.splice(insertAt, 0, candidate);
      if (top.length > k) top.pop();
    }
  }
  return top.length > 0 ? { candidates: top, anchorSimilarity } : null;
}

/**
 * Starts loading the index and ONNX session in the background so the first
 * low-confidence route does not pay the cold-start cost. Safe to call often.
 */
export function warmEmbeddingRuntime(): void {
  if (!isEmbeddingFallbackEnabled()) return;
  void Promise.all([getEmbeddingIndex(), getExtractor()]).catch(() => undefined);
}

export function getEmbeddingRuntimeStatus(): { enabled: boolean; model: string; indexSkills: number; indexLoaded: boolean; extractorLoaded: boolean } {
  return {
    enabled: isEmbeddingFallbackEnabled(),
    model: getEmbeddingModelId(),
    indexSkills: state.index?.slugs.length ?? 0,
    indexLoaded: Boolean(state.index),
    extractorLoaded: Boolean(state.extractorPromise),
  };
}
