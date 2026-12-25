#!/usr/bin/env tsx
/**
 * Incrementally computes and persists skill embeddings in Postgres.
 * Only new or changed skills are embedded; unchanged skills are left untouched.
 *
 * Usage:
 *   DATABASE_URL=... npx tsx scripts/embed-skills.ts [--force] [--dry-run] [--model Xenova/multilingual-e5-small]
 */
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { loadScriptEnv } from "./_env";
import {
  catalogEmbeddingHash,
  embeddingMetadataHash,
  getEmbeddingModelId,
  skillEmbeddingText,
  type EmbeddingSkillInput,
} from "../src/lib/embedding-text";

loadScriptEnv();

function arg(name: string, fallback?: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1] : fallback;
}

function flag(name: string): boolean {
  return process.argv.includes(`--${name}`);
}

function modelSlug(modelId: string): string {
  return modelId.replace(/[^a-zA-Z0-9._-]+/g, "-");
}

interface DbSkill extends EmbeddingSkillInput {
  slug: string;
  when_to_use: string | null;
  tags: string[] | null;
  tools: string[] | null;
  triggers: string[] | null;
  category: string | null;
  domain: string | null;
}

interface CachedEmbeddings {
  model: string;
  catalogHash: string;
  dim: number;
  slugs: string[];
  vectors: number[][];
}

async function main(): Promise<void> {
  const modelArg = arg("model");
  if (modelArg) process.env.EMBEDDING_MODEL = modelArg;
  const force = flag("force");
  const dryRun = flag("dry-run");
  const model = getEmbeddingModelId();
  const { client } = await import("../src/lib/db");

  try {
    const rows = await client<DbSkill[]>`
      SELECT slug, name, summary, when_to_use, tags, tools, triggers, category, domain
      FROM skills WHERE status = 'active' ORDER BY slug
    `;
    if (rows.length === 0) {
      console.log("No active skills found; nothing to embed.");
      return;
    }
    const docs: EmbeddingSkillInput[] = rows.map((row) => ({
      slug: row.slug,
      name: row.name,
      summary: row.summary,
      whenToUse: row.when_to_use,
      tags: row.tags,
      tools: row.tools,
      triggers: row.triggers,
      category: row.category,
      domain: row.domain,
    }));
    const activeSlugs = docs.map((doc) => doc.slug!);
    const catalogHash = catalogEmbeddingHash(docs);
    const textBySlug = new Map(docs.map((doc) => [doc.slug!, skillEmbeddingText(doc)]));
    const hashBySlug = new Map(docs.map((doc) => [doc.slug!, embeddingMetadataHash(model, doc)]));

    const existingRows = await client<Array<{ slug: string; model: string; metadata_hash: string; dim: number }>>`
      SELECT slug, model, metadata_hash, dim FROM skill_embeddings
    `;
    const existing = new Map(existingRows.map((row) => [row.slug, row]));
    const staleSlugs = existingRows
      .filter((row) => row.model !== model || !activeSlugs.includes(row.slug))
      .map((row) => row.slug);

    let toEmbed = docs.filter((doc) => {
      if (force) return true;
      const row = existing.get(doc.slug!);
      return !row || row.model !== model || row.metadata_hash !== hashBySlug.get(doc.slug!);
    });

    if (toEmbed.length === 0 && staleSlugs.length === 0) {
      console.log(`Skill embeddings up to date: ${docs.length} skills (${model}).`);
      return;
    }

    // Fast path for bootstrapping: reuse the benchmark's vector cache when it
    // matches the complete active catalog exactly.
    const vectors = new Map<string, Float32Array>();
    const cachePath = resolve(
      process.env.EMBEDDING_CACHE_DIR ?? ".cache/embeddings",
      `${modelSlug(model)}-${catalogHash}.json`,
    );
    if (!force && existsSync(cachePath)) {
      try {
        const cached = JSON.parse(readFileSync(cachePath, "utf8")) as CachedEmbeddings;
        const cacheValid =
          cached.model === model &&
          cached.catalogHash === catalogHash &&
          cached.slugs.length === docs.length &&
          cached.vectors.length === docs.length &&
          cached.slugs.every((slug, index) => slug === docs[index].slug && cached.vectors[index]?.length === cached.dim);
        if (cacheValid) {
          docs.forEach((doc, index) => vectors.set(doc.slug!, Float32Array.from(cached.vectors[index])));
          toEmbed = toEmbed.filter((doc) => !vectors.has(doc.slug!));
          console.log(`Loaded ${vectors.size} cached embeddings from ${cachePath}.`);
        }
      } catch (error) {
        console.log(`Ignoring unreadable embedding cache ${cachePath}: ${error instanceof Error ? error.message : error}`);
      }
    }

    let embeddedWithModel = 0;
    if (toEmbed.length > 0) {
      if (dryRun) {
        console.log(`Would embed ${toEmbed.length} skills with ${model}.`);
      } else {
        const started = performance.now();
        const { embedTexts } = await import("../src/lib/embeddings");
        const batchSize = Number(process.env.EMBEDDING_BATCH_SIZE ?? 16);
        const embedded = await embedTexts(
          toEmbed.map((doc) => textBySlug.get(doc.slug!)!),
          Number.isFinite(batchSize) ? batchSize : 16,
        );
        toEmbed.forEach((doc, index) => {
          const vector = embedded[index];
          if (vector && vector.length > 0) vectors.set(doc.slug!, vector);
        });
        embeddedWithModel = toEmbed.length;
        console.log(`Embedded ${toEmbed.length} skills with ${model} in ${Math.round(performance.now() - started)} ms.`);
      }
    }

    if (dryRun) {
      console.log(
        `Dry run: active=${docs.length}, embed=${toEmbed.length}, stale=${staleSlugs.length}, cachedVectors=${vectors.size}.`,
      );
      return;
    }

    let written = 0;
    await client.begin(async (tx) => {
      for (const doc of docs) {
        const slug = doc.slug!;
        const needsWrite =
          force ||
          !existing.has(slug) ||
          existing.get(slug)?.model !== model ||
          existing.get(slug)?.metadata_hash !== hashBySlug.get(slug);
        if (!needsWrite) continue;
        const vector = vectors.get(slug);
        if (!vector) continue;
        const bytes = Buffer.from(vector.buffer, vector.byteOffset, vector.byteLength);
        await tx`
          INSERT INTO skill_embeddings (slug, model, dim, metadata_hash, vector, updated_at)
          VALUES (${slug}, ${model}, ${vector.length}, ${hashBySlug.get(slug)!}, ${bytes}, now())
          ON CONFLICT (slug) DO UPDATE SET
            model = EXCLUDED.model,
            dim = EXCLUDED.dim,
            metadata_hash = EXCLUDED.metadata_hash,
            vector = EXCLUDED.vector,
            updated_at = now()
        `;
        written += 1;
      }
      await tx`DELETE FROM skill_embeddings WHERE model <> ${model} OR NOT (slug = ANY(${activeSlugs}::text[]))`;
    });

    console.log(
      `Skill embeddings synced: ${docs.length} active, ${written} written (${embeddedWithModel} from model, ${Math.max(0, written - embeddedWithModel)} from cache/skip), ${staleSlugs.length} stale removed, model=${model}.`,
    );
  } finally {
    await client.end({ timeout: 5 });
  }
}

main().catch((error) => {
  console.error("Embedding sync failed:", error instanceof Error ? error.message : error);
  process.exit(1);
});
