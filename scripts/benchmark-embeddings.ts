#!/usr/bin/env tsx
/**
 * Prototype evaluation for a small multilingual ONNX embedding retriever.
 * It compares direct embedding ranking and hybrid RRF against the fixed
 * benchmark, using the same active catalog as the running SkillDesk database.
 *
 * Usage:
 *   DATABASE_URL=postgres://... npx tsx scripts/benchmark-embeddings.ts \
 *     --model Xenova/multilingual-e5-small \
 *     --out benchmarks/results/embeddings-e5-small.json
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { pipeline, env as transformersEnv } from "@huggingface/transformers";
import { loadScriptEnv } from "./_env";
import {
  aggregate,
  cosine,
  evaluateRanking,
  formatPercent,
  loadBenchmark,
  mean,
  percentile,
  sleep,
  type BenchmarkSplit,
  type RankingMetrics,
} from "./benchmark-utils";

loadScriptEnv();

transformersEnv.cacheDir = process.env.HF_CACHE_DIR ?? resolve(".cache/huggingface");

function arg(name: string, fallback?: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1] : fallback;
}

interface CatalogDoc {
  slug: string;
  name: string;
  summary: string;
  whenToUse: string;
  tags: string[] | null;
  tools: string[] | null;
  triggers: string[] | null;
  category: string;
  domain: string;
}

function skillEmbeddingText(doc: CatalogDoc): string {
  const parts = [
    doc.name,
    doc.summary,
    doc.whenToUse,
    (doc.triggers ?? []).slice(0, 10).join(" "),
    [...(doc.tags ?? []), ...(doc.tools ?? []), doc.category, doc.domain].join(" "),
  ]
    .filter(Boolean)
    .join("\n");
  // E5-small has a 512-token limit; 1800 chars is a safe metadata-focused budget.
  return `passage: ${parts.slice(0, 1800)}`;
}

interface CachedEmbeddings {
  model: string;
  catalogHash: string;
  dim: number;
  slugs: string[];
  vectors: number[][];
}

function hashCatalog(docs: CatalogDoc[]): string {
  const hash = createHash("sha256");
  for (const doc of docs) hash.update(doc.slug).update("\0").update(skillEmbeddingText(doc)).update("\n");
  return hash.digest("hex").slice(0, 16);
}

function modelSlug(modelId: string): string {
  return modelId.replace(/[^a-zA-Z0-9._-]+/g, "-");
}

type Extractor = (texts: string[], options: { pooling: "mean"; normalize: boolean }) => Promise<{ data: Float32Array; dims: number[] }>;

async function embedTexts(extractor: Extractor, texts: string[], batchSize = 16): Promise<Float32Array[]> {
  const out: Float32Array[] = [];
  for (let i = 0; i < texts.length; i += batchSize) {
    const batch = texts.slice(i, i + batchSize);
    const result = await extractor(batch, { pooling: "mean", normalize: true });
    const dim = result.dims[result.dims.length - 1];
    for (let row = 0; row < batch.length; row += 1) {
      out.push(Float32Array.from(result.data.subarray(row * dim, (row + 1) * dim)));
    }
  }
  return out;
}

const RRF_K = 60;

function rrfFuse(
  currentSlugs: string[],
  embeddingSlugs: string[],
  weights: { current: number; embedding: number },
): Array<{ slug: string; score: number }> {
  const scores = new Map<string, number>();
  currentSlugs.forEach((slug, index) => {
    scores.set(slug, (scores.get(slug) ?? 0) + weights.current / (RRF_K + index + 1));
  });
  embeddingSlugs.forEach((slug, index) => {
    scores.set(slug, (scores.get(slug) ?? 0) + weights.embedding / (RRF_K + index + 1));
  });
  return [...scores.entries()].map(([slug, score]) => ({ slug, score })).sort((a, b) => b.score - a.score);
}

async function main(): Promise<void> {
  const modelId = arg("model", "Xenova/multilingual-e5-small")!;
  const outPath = arg("out", `benchmarks/results/embeddings-${modelSlug(modelId)}.json`)!;
  const benchmarkPath = arg("benchmark", "benchmarks/routing-tasks.json")!;
  const splitArg = (arg("split", "all") ?? "all") as BenchmarkSplit;
  const split: BenchmarkSplit = splitArg === "dev" || splitArg === "test" ? splitArg : "all";
  const tasks = loadBenchmark(benchmarkPath, split);
  const { client } = await import("../src/lib/db");
  const { searchLibrary } = await import("../src/lib/search");
  const { routeTask } = await import("../src/lib/routing");

  try {
    const docs = await client<CatalogDoc[]>`
      SELECT slug, name, summary, when_to_use, tags, tools, triggers, category, domain
      FROM skills WHERE status = 'active' ORDER BY slug
    `;
    const catalogHash = hashCatalog(docs);
    const cachePath = resolve(
      process.env.EMBEDDING_CACHE_DIR ?? ".cache/embeddings",
      `${modelSlug(modelId)}-${catalogHash}.json`,
    );

    console.log(`Loading ${modelId} (${docs.length} active skills, cache ${cachePath}) ...`);
    const extractor = (await pipeline("feature-extraction", modelId, { dtype: "q8" })) as unknown as Extractor;

    let slugs: string[];
    let vectors: Float32Array[];
    const cached = existsSync(cachePath) ? (JSON.parse(readFileSync(cachePath, "utf8")) as CachedEmbeddings) : null;
    if (cached && cached.model === modelId && cached.catalogHash === catalogHash && cached.slugs.length === docs.length) {
      slugs = cached.slugs;
      vectors = cached.vectors.map((vector) => Float32Array.from(vector));
      console.log(`Using cached skill embeddings (${cached.dim} dims).`);
    } else {
      const started = performance.now();
      const embedded = await embedTexts(extractor, docs.map(skillEmbeddingText), 16);
      const dim = embedded[0]?.length ?? 0;
      slugs = docs.map((doc) => doc.slug);
      vectors = embedded;
      mkdirSync(dirname(cachePath), { recursive: true });
      const payload: CachedEmbeddings = {
        model: modelId,
        catalogHash,
        dim,
        slugs,
        vectors: embedded.map((vector) => Array.from(vector)),
      };
      writeFileSync(cachePath, JSON.stringify(payload));
      console.log(`Embedded ${docs.length} skills in ${Math.round(performance.now() - started)} ms (${dim} dims).`);
    }

    // Warm the current retrieval cache and query pipeline before measuring latency.
    await searchLibrary({ q: "warm up retrieval cache", limit: 5, mode: "hybrid" });
    await sleep(8000);
    await embedTexts(extractor, ["query: warm up embedding pipeline"], 1);

    const rows: Array<{
      id: string;
      lang: string;
      category: string;
      split?: "dev" | "test";
      expectedSlugs: string[];
      embeddingDirect: RankingMetrics;
      embeddingHybrid: RankingMetrics;
      embeddingHybridWeighted: RankingMetrics;
      embeddingTop1Slug: string;
      embeddingTop20Slugs: string[];
      currentRetrieval: RankingMetrics;
      currentTop1Slug: string | null;
      skillrank: RankingMetrics;
      skillrankTop1Slug: string | null;
      routeDecision: string;
      routeEmbeddingRrf: RankingMetrics;
      confidenceFallback: RankingMetrics;
      queryEmbedMs: number;
      embeddingSearchMs: number;
      currentSearchMs: number;
      error?: string;
    }> = [];

    for (const task of tasks) {
      try {
        const embedStarted = performance.now();
        const queryVector = (await embedTexts(extractor, [`query: ${task.task}`], 1))[0];
        const queryEmbedMs = performance.now() - embedStarted;
        const searchStarted = performance.now();
        const rankedEmbedding = vectors
          .map((vector, index) => ({ slug: slugs[index], score: cosine(queryVector, vector) }))
          .sort((a, b) => b.score - a.score);
        const embeddingSearchMs = performance.now() - searchStarted;
        const embeddingSlugs = rankedEmbedding.map((entry) => entry.slug);

        const searchStartedCurrent = performance.now();
        const current = await searchLibrary({ q: task.task, limit: 50, mode: "hybrid" });
        const currentSearchMs = performance.now() - searchStartedCurrent;
        const currentSlugs = current.hits.map((hit) => hit.doc.slug);

        const hybrid = rrfFuse(currentSlugs, embeddingSlugs.slice(0, 50), { current: 1, embedding: 1 });
        const hybridWeighted = rrfFuse(currentSlugs, embeddingSlugs.slice(0, 50), { current: 0.35, embedding: 0.65 });

        const route = await routeTask({ task: task.task, topK: 10, includeContent: false, persist: false, source: "api" });
        const routeSlugs = route.skill
          ? [route.skill.slug, ...route.alternatives.map((a) => a.slug)]
          : route.alternatives.map((a) => a.slug);
        const routeEmbedding = rrfFuse(routeSlugs, embeddingSlugs.slice(0, 20), { current: 1, embedding: 1 });
        const fallbackSlugs =
          route.decision === "routed" && routeSlugs[0]
            ? routeSlugs
            : [embeddingSlugs[0], ...routeSlugs.filter((slug) => slug !== embeddingSlugs[0])];

        rows.push({
          id: task.id,
          lang: task.lang,
          category: task.category,
          split: task.split,
          expectedSlugs: task.expectedSlugs,
          embeddingDirect: evaluateRanking(embeddingSlugs, task.expectedSlugs),
          embeddingHybrid: evaluateRanking(
            hybrid.map((entry) => entry.slug),
            task.expectedSlugs,
          ),
          embeddingHybridWeighted: evaluateRanking(
            hybridWeighted.map((entry) => entry.slug),
            task.expectedSlugs,
          ),
          embeddingTop1Slug: embeddingSlugs[0] ?? "",
          embeddingTop20Slugs: embeddingSlugs.slice(0, 20),
          currentRetrieval: evaluateRanking(currentSlugs, task.expectedSlugs),
          currentTop1Slug: currentSlugs[0] ?? null,
          skillrank: evaluateRanking(routeSlugs, task.expectedSlugs),
          skillrankTop1Slug: routeSlugs[0] ?? null,
          routeDecision: route.decision,
          routeEmbeddingRrf: evaluateRanking(
            routeEmbedding.map((entry) => entry.slug),
            task.expectedSlugs,
          ),
          confidenceFallback: evaluateRanking(fallbackSlugs, task.expectedSlugs),
          queryEmbedMs,
          embeddingSearchMs,
          currentSearchMs,
        });
      } catch (error) {
        rows.push({
          id: task.id,
          lang: task.lang,
          category: task.category,
          split: task.split,
          expectedSlugs: task.expectedSlugs,
          embeddingDirect: { top1: 0, top3: 0, top5: 0, recall20: 0, mrr: 0 },
          embeddingHybrid: { top1: 0, top3: 0, top5: 0, recall20: 0, mrr: 0 },
          embeddingHybridWeighted: { top1: 0, top3: 0, top5: 0, recall20: 0, mrr: 0 },
          embeddingTop1Slug: "",
          embeddingTop20Slugs: [],
          currentRetrieval: { top1: 0, top3: 0, top5: 0, recall20: 0, mrr: 0 },
          currentTop1Slug: null,
          skillrank: { top1: 0, top3: 0, top5: 0, recall20: 0, mrr: 0 },
          skillrankTop1Slug: null,
          routeDecision: "error",
          routeEmbeddingRrf: { top1: 0, top3: 0, top5: 0, recall20: 0, mrr: 0 },
          confidenceFallback: { top1: 0, top3: 0, top5: 0, recall20: 0, mrr: 0 },
          queryEmbedMs: 0,
          embeddingSearchMs: 0,
          currentSearchMs: 0,
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }

    const ok = rows.filter((row) => !row.error);
    const byCategory = new Map<string, typeof ok>();
    const byLang = new Map<string, typeof ok>();
    const bySplit = new Map<string, typeof ok>();
    for (const row of ok) {
      for (const [map, key] of [
        [byCategory, row.category],
        [byLang, row.lang],
        [bySplit, row.split ?? "all"],
      ] as const) {
        const list = map.get(key) ?? [];
        list.push(row);
        map.set(key, list);
      }
    }
    const summarize = (list: typeof ok) => ({
      embeddingDirect: aggregate(list.map((row) => row.embeddingDirect)),
      embeddingHybrid: aggregate(list.map((row) => row.embeddingHybrid)),
      embeddingHybridWeighted: aggregate(list.map((row) => row.embeddingHybridWeighted)),
      currentRetrieval: aggregate(list.map((row) => row.currentRetrieval)),
      skillrank: aggregate(list.map((row) => row.skillrank)),
      routeEmbeddingRrf: aggregate(list.map((row) => row.routeEmbeddingRrf)),
      confidenceFallback: aggregate(list.map((row) => row.confidenceFallback)),
    });
    const summary = {
      model: modelId,
      dim: vectors[0]?.length ?? 0,
      skills: docs.length,
      tasks: tasks.length,
      split,
      evaluated: ok.length,
      errors: rows.length - ok.length,
      overall: summarize(ok),
      byCategory: Object.fromEntries(
        [...byCategory.entries()].map(([category, list]) => [category, { count: list.length, ...summarize(list) }]),
      ),
      byLang: Object.fromEntries(
        [...byLang.entries()].map(([lang, list]) => [lang, { count: list.length, ...summarize(list) }]),
      ),
      bySplit: Object.fromEntries(
        [...bySplit.entries()].map(([key, list]) => [key, { count: list.length, ...summarize(list) }]),
      ),
      latency: {
        queryEmbedMs: {
          p50: percentile(ok.map((r) => r.queryEmbedMs), 50),
          p95: percentile(ok.map((r) => r.queryEmbedMs), 95),
          mean: mean(ok.map((r) => r.queryEmbedMs)),
        },
        embeddingSearchMs: {
          p50: percentile(ok.map((r) => r.embeddingSearchMs), 50),
          p95: percentile(ok.map((r) => r.embeddingSearchMs), 95),
        },
        currentSearchMs: {
          p50: percentile(ok.map((r) => r.currentSearchMs), 50),
          p95: percentile(ok.map((r) => r.currentSearchMs), 95),
        },
      },
      misses: {
        skillrank: ok
          .filter((row) => row.skillrank.top1 === 0)
          .map((row) => ({
            id: row.id,
            expected: row.expectedSlugs,
            actual: row.skillrankTop1Slug,
            decision: row.routeDecision,
            mrrRank: row.skillrank.mrr > 0 ? Math.round(1 / row.skillrank.mrr) : null,
          })),
        embeddingDirect: ok
          .filter((row) => row.embeddingDirect.top1 === 0)
          .map((row) => ({
            id: row.id,
            expected: row.expectedSlugs,
            actual: row.embeddingTop1Slug,
            mrrRank: row.embeddingDirect.mrr > 0 ? Math.round(1 / row.embeddingDirect.mrr) : null,
          })),
        currentRetrieval: ok
          .filter((row) => row.currentRetrieval.top1 === 0)
          .map((row) => ({
            id: row.id,
            expected: row.expectedSlugs,
            actual: row.currentTop1Slug,
            mrrRank: row.currentRetrieval.mrr > 0 ? Math.round(1 / row.currentRetrieval.mrr) : null,
          })),
      },
      generatedAt: new Date().toISOString(),
    };

    mkdirSync(dirname(resolve(outPath)), { recursive: true });
    writeFileSync(resolve(outPath), JSON.stringify({ summary, rows }, null, 2));
    console.log(`Saved ${outPath}`);
    for (const [name, metrics] of [
      ["SkillRank", summary.overall.skillrank],
      ["Embedding direct", summary.overall.embeddingDirect],
      ["Hybrid RRF", summary.overall.embeddingHybrid],
      ["Hybrid weighted", summary.overall.embeddingHybridWeighted],
      ["Current retrieval", summary.overall.currentRetrieval],
      ["Route+embed RRF", summary.overall.routeEmbeddingRrf],
      ["Confidence fallback", summary.overall.confidenceFallback],
    ] as const) {
      console.log(
        `${name.padEnd(19)} Top-1 ${formatPercent(metrics.top1)}  MRR ${metrics.mrr.toFixed(3)}  Recall@20/Hit@10 ${formatPercent(metrics.recall20)}`,
      );
    }
    console.log(
      `Latency query embedding p50 ${summary.latency.queryEmbedMs.p50.toFixed(1)}ms p95 ${summary.latency.queryEmbedMs.p95.toFixed(1)}ms; embedding dot ${summary.latency.embeddingSearchMs.p50.toFixed(2)}ms; current search p50 ${summary.latency.currentSearchMs.p50.toFixed(1)}ms`,
    );
  } finally {
    await client.end({ timeout: 5 });
  }
}

main().catch((error) => {
  console.error("Embedding benchmark failed:", error instanceof Error ? error.message : error);
  process.exit(1);
});
