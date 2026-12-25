import { createHash } from "node:crypto";

import { client } from "../db";
import { getEmbeddingModelId, queryEmbeddingText } from "../embedding-text";
import { byteaToFloat32, embedTexts, vectorToBuffer } from "../embeddings";

interface CacheRow {
  text_hash: string;
  dim: number;
  vector: unknown;
}

export function queryTextHash(model: string, text: string): string {
  return createHash("sha256").update(model).update("\0").update(queryEmbeddingText(text)).digest("hex");
}

/**
 * Returns query embeddings for training/evaluation texts, backed by Postgres
 * (`query_embedding_cache`). Only missing texts invoke the ONNX model.
 */
export async function getQueryVectorsForTexts(texts: string[]): Promise<Map<string, Float32Array>> {
  const model = getEmbeddingModelId();
  const uniqueTexts = [...new Set(texts.map((text) => text.trim()).filter(Boolean))];
  const hashByText = new Map(uniqueTexts.map((text) => [text, queryTextHash(model, text)]));
  const vectors = new Map<string, Float32Array>();
  let cacheAvailable = true;
  try {
    const rows = await client<CacheRow[]>`SELECT text_hash, dim, vector FROM query_embedding_cache WHERE model = ${model}`;
    for (const row of rows) {
      const vector = byteaToFloat32(row.vector);
      if (vector && vector.length === Number(row.dim)) vectors.set(row.text_hash, vector);
    }
  } catch (error) {
    cacheAvailable = false;
    console.warn("query embedding cache unavailable; computing without persistence:", error instanceof Error ? error.message : error);
  }

  const missing: Array<{ text: string; hash: string }> = [];
  for (const text of uniqueTexts) {
    const hash = hashByText.get(text)!;
    if (!vectors.has(hash)) missing.push({ text, hash });
  }
  if (missing.length > 0) {
    const batchSize = Math.max(1, Number(process.env.EMBEDDING_TRAIN_BATCH_SIZE ?? 32) || 32);
    const embedded = await embedTexts(missing.map((item) => queryEmbeddingText(item.text)), batchSize);
    missing.forEach((item, index) => {
      const vector = embedded[index];
      if (vector && vector.length > 0) vectors.set(item.hash, vector);
    });
    if (cacheAvailable) {
      try {
        await client.begin(async (tx) => {
          for (let i = 0; i < missing.length; i += 1) {
            const item = missing[i];
            const vector = vectors.get(item.hash);
            if (!vector) continue;
            await tx`
              INSERT INTO query_embedding_cache (model, text_hash, dim, vector, updated_at)
              VALUES (${model}, ${item.hash}, ${vector.length}, ${vectorToBuffer(vector)}, now())
              ON CONFLICT (model, text_hash) DO UPDATE SET dim = EXCLUDED.dim, vector = EXCLUDED.vector, updated_at = now()
            `;
          }
        });
      } catch (error) {
        console.warn("could not persist query embedding cache:", error instanceof Error ? error.message : error);
      }
    }
  }
  const out = new Map<string, Float32Array>();
  for (const text of uniqueTexts) {
    const vector = vectors.get(hashByText.get(text)!);
    if (vector) out.set(text, vector);
  }
  return out;
}
