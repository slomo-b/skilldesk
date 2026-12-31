import { readFileSync } from "node:fs";
import { resolve } from "node:path";

export type BenchmarkSplit = "dev" | "test" | "all";

export interface BenchmarkTask {
  id: string;
  lang: string;
  category: string;
  task: string;
  expectedSlugs: string[];
  split?: "dev" | "test";
  /** "feedback" for tasks exported from real route_events + skill_feedback. */
  origin?: string;
  meta?: Record<string, unknown>;
}

export interface BenchmarkFile {
  version: number;
  description: string;
  tasks: BenchmarkTask[];
}

export function loadBenchmark(path = "benchmarks/routing-tasks.json", split: BenchmarkSplit = "all"): BenchmarkTask[] {
  const file = JSON.parse(readFileSync(resolve(path), "utf8")) as BenchmarkFile;
  if (!Array.isArray(file.tasks) || file.tasks.length === 0) throw new Error("Benchmark has no tasks");
  if (split === "all") return file.tasks;
  const filtered = file.tasks.filter((task) => task.split === split);
  if (filtered.length === 0) throw new Error(`Benchmark has no tasks for split "${split}"`);
  return filtered;
}

export interface RankingMetrics {
  top1: number;
  top3: number;
  top5: number;
  recall20: number;
  mrr: number;
}

export function evaluateRanking(rankedSlugs: string[], expectedSlugs: string[]): RankingMetrics {
  const expected = new Set(expectedSlugs);
  const firstIndex = rankedSlugs.findIndex((slug) => expected.has(slug));
  const hitAt = (k: number) => rankedSlugs.slice(0, k).some((slug) => expected.has(slug));
  return {
    top1: rankedSlugs.length > 0 && expected.has(rankedSlugs[0]) ? 1 : 0,
    top3: hitAt(3) ? 1 : 0,
    top5: hitAt(5) ? 1 : 0,
    recall20: hitAt(20) ? 1 : 0,
    mrr: firstIndex >= 0 && firstIndex < 20 ? 1 / (firstIndex + 1) : 0,
  };
}

export function percentile(values: number[], p: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[index];
}

export function mean(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export interface AggregateMetrics {
  count: number;
  top1: number;
  top3: number;
  top5: number;
  recall20: number;
  mrr: number;
}

export function aggregate(metrics: RankingMetrics[]): AggregateMetrics {
  return {
    count: metrics.length,
    top1: mean(metrics.map((m) => m.top1)),
    top3: mean(metrics.map((m) => m.top3)),
    top5: mean(metrics.map((m) => m.top5)),
    recall20: mean(metrics.map((m) => m.recall20)),
    mrr: mean(metrics.map((m) => m.mrr)),
  };
}

export function formatPercent(value: number): string {
  return `${(value * 100).toFixed(1)}%`;
}

export function cosine(a: Float32Array, b: Float32Array): number {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i += 1) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  return dot / (Math.sqrt(normA) * Math.sqrt(normB) || 1);
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolvePromise) => setTimeout(resolvePromise, ms));
}
