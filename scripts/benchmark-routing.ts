#!/usr/bin/env tsx
/**
 * Runs the fixed routing benchmark against the current SkillDesk retrieval and
 * SkillRank decision model on the configured database.
 *
 * Usage:
 *   DATABASE_URL=postgres://... npx tsx scripts/benchmark-routing.ts \
 *     --out benchmarks/results/current.json
 */
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { loadScriptEnv } from "./_env";
import {
  aggregate,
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

function arg(name: string, fallback?: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1] : fallback;
}

async function main(): Promise<void> {
  const outPath = arg("out", "benchmarks/results/current.json")!;
  const benchmarkPath = arg("benchmark", "benchmarks/routing-tasks.json")!;
  const splitArg = (arg("split", "all") ?? "all") as BenchmarkSplit;
  const split: BenchmarkSplit = splitArg === "dev" || splitArg === "test" ? splitArg : "all";
  const tasks = loadBenchmark(benchmarkPath, split);
  const { client } = await import("../src/lib/db");
  const { routeTask } = await import("../src/lib/routing");
  const { searchLibrary } = await import("../src/lib/search");

  try {
    // Trigger the background prepared-cache warmup, then let it finish so latency
    // numbers reflect steady-state serving rather than cold tokenisation.
    await searchLibrary({ q: "warm up retrieval cache", limit: 5, mode: "hybrid" });
    await sleep(8000);

    const rows: Array<{
      id: string;
      lang: string;
      category: string;
      split?: "dev" | "test";
      task: string;
      expectedSlugs: string[];
      decision: string;
      confidence: number;
      topSlug: string | null;
      rankedSlugs: string[];
      mrrRank: number | null;
      metrics: RankingMetrics;
      retrievalMetrics: RankingMetrics;
      routeTimings: { totalMs: number; retrievalMs: number; decisionMs: number };
      searchTookMs: number;
      candidatesEvaluated: number;
      candidatesScored: number;
      error?: string;
    }> = [];

    for (const task of tasks) {
      try {
        const route = await routeTask({
          task: task.task,
          topK: 10,
          includeContent: false,
          persist: false,
          source: "api",
        });
        const rankedSlugs = route.skill
          ? [route.skill.slug, ...route.alternatives.map((a) => a.slug)]
          : route.alternatives.map((a) => a.slug);
        const search = await searchLibrary({ q: task.task, limit: 50, mode: "hybrid" });
        const retrievalSlugs = search.hits.map((hit) => hit.doc.slug);
        const metrics = evaluateRanking(rankedSlugs, task.expectedSlugs);
        const retrievalMetrics = evaluateRanking(retrievalSlugs, task.expectedSlugs);
        const firstRank = rankedSlugs.findIndex((slug) => task.expectedSlugs.includes(slug));
        rows.push({
          id: task.id,
          lang: task.lang,
          category: task.category,
          split: task.split,
          task: task.task,
          expectedSlugs: task.expectedSlugs,
          decision: route.decision,
          confidence: route.confidence,
          topSlug: rankedSlugs[0] ?? null,
          rankedSlugs: rankedSlugs.slice(0, 10),
          mrrRank: firstRank >= 0 ? firstRank + 1 : null,
          metrics,
          retrievalMetrics,
          routeTimings: route.timings,
          searchTookMs: search.tookMs,
          candidatesEvaluated: route.signals.candidatesEvaluated,
          candidatesScored: search.candidatesScored,
        });
      } catch (error) {
        rows.push({
          id: task.id,
          lang: task.lang,
          category: task.category,
          split: task.split,
          task: task.task,
          expectedSlugs: task.expectedSlugs,
          decision: "error",
          confidence: 0,
          topSlug: null,
          rankedSlugs: [],
          mrrRank: null,
          metrics: { top1: 0, top3: 0, top5: 0, recall20: 0, mrr: 0 },
          retrievalMetrics: { top1: 0, top3: 0, top5: 0, recall20: 0, mrr: 0 },
          routeTimings: { totalMs: 0, retrievalMs: 0, decisionMs: 0 },
          searchTookMs: 0,
          candidatesEvaluated: 0,
          candidatesScored: 0,
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }

    const ok = rows.filter((row) => !row.error);
    const byCategory = new Map<string, typeof ok>();
    for (const row of ok) {
      const list = byCategory.get(row.category) ?? [];
      list.push(row);
      byCategory.set(row.category, list);
    }
    const bySplit = new Map<string, typeof ok>();
    for (const row of ok) {
      const key = row.split ?? "all";
      const list = bySplit.get(key) ?? [];
      list.push(row);
      bySplit.set(key, list);
    }
    const summary = {
      tasks: tasks.length,
      split,
      evaluated: ok.length,
      errors: rows.length - ok.length,
      skillrank: aggregate(ok.map((row) => row.metrics)),
      retrieval: aggregate(ok.map((row) => row.retrievalMetrics)),
      bySplit: Object.fromEntries(
        [...bySplit.entries()].map(([key, list]) => [
          key,
          {
            count: list.length,
            skillrank: aggregate(list.map((row) => row.metrics)),
            retrieval: aggregate(list.map((row) => row.retrievalMetrics)),
          },
        ]),
      ),
      latency: {
        routeTotalMs: {
          p50: percentile(ok.map((r) => r.routeTimings.totalMs), 50),
          p95: percentile(ok.map((r) => r.routeTimings.totalMs), 95),
          mean: mean(ok.map((r) => r.routeTimings.totalMs)),
        },
        routeRetrievalMs: {
          p50: percentile(ok.map((r) => r.routeTimings.retrievalMs), 50),
          p95: percentile(ok.map((r) => r.routeTimings.retrievalMs), 95),
          mean: mean(ok.map((r) => r.routeTimings.retrievalMs)),
        },
        routeDecisionMs: {
          p50: percentile(ok.map((r) => r.routeTimings.decisionMs), 50),
          p95: percentile(ok.map((r) => r.routeTimings.decisionMs), 95),
          mean: mean(ok.map((r) => r.routeTimings.decisionMs)),
        },
        searchTookMs: {
          p50: percentile(ok.map((r) => r.searchTookMs), 50),
          p95: percentile(ok.map((r) => r.searchTookMs), 95),
          mean: mean(ok.map((r) => r.searchTookMs)),
        },
      },
      byCategory: Object.fromEntries(
        [...byCategory.entries()].map(([category, list]) => [
          category,
          {
            count: list.length,
            skillrank: aggregate(list.map((row) => row.metrics)),
            retrieval: aggregate(list.map((row) => row.retrievalMetrics)),
          },
        ]),
      ),
      misses: ok
        .filter((row) => row.metrics.top1 === 0)
        .map((row) => ({
          id: row.id,
          expected: row.expectedSlugs,
          actual: row.topSlug,
          decision: row.decision,
          confidence: row.confidence,
          mrrRank: row.mrrRank,
        })),
      generatedAt: new Date().toISOString(),
    };

    mkdirSync(dirname(resolve(outPath)), { recursive: true });
    writeFileSync(resolve(outPath), JSON.stringify({ summary, rows }, null, 2));
    console.log(`Saved ${outPath}`);
    console.log(`Split      ${split} (${summary.evaluated} tasks)`);
    for (const [key, value] of Object.entries(summary.bySplit)) {
      console.log(`  ${key.padEnd(5)} SkillRank Top-1 ${formatPercent(value.skillrank.top1)}  MRR ${value.skillrank.mrr.toFixed(3)}  Hit@10 ${formatPercent(value.skillrank.recall20)}  (${value.count})`);
    }
    console.log(`SkillRank  Top-1 ${formatPercent(summary.skillrank.top1)}  MRR ${summary.skillrank.mrr.toFixed(3)}  Hit@10 ${formatPercent(summary.skillrank.recall20)}`);
    console.log(`Retrieval  Top-1 ${formatPercent(summary.retrieval.top1)}  MRR ${summary.retrieval.mrr.toFixed(3)}  Recall@20 ${formatPercent(summary.retrieval.recall20)}`);
    console.log(`Latency    route p50 ${summary.latency.routeTotalMs.p50.toFixed(1)}ms p95 ${summary.latency.routeTotalMs.p95.toFixed(1)}ms`);
    console.log(`Misses     ${summary.misses.length}/${summary.evaluated}`);
    if (summary.errors > 0) console.log(`Errors     ${summary.errors}`);
  } finally {
    await client.end({ timeout: 5 });
  }
}

main().catch((error) => {
  console.error("Benchmark failed:", error instanceof Error ? error.message : error);
  process.exit(1);
});
