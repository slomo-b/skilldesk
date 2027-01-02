#!/usr/bin/env tsx
/**
 * Unified SkillDesk evaluation runner.
 *
 * Runs one or more benchmark files through the full route pipeline, computes
 * routing + abstain + calibration + slice metrics, compares against a baseline
 * and enforces suite thresholds. Exits non-zero on a failed gate.
 *
 * Usage:
 *   npx tsx scripts/eval-runner.ts --suite evals/suites/fast.json \
 *     --baseline evals/baselines/fast.json --out evals/reports/fast.json \
 *     --markdown evals/reports/fast.md
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { loadScriptEnv } from "./_env";
import {
  aggregate,
  evaluateRanking,
  formatPercent,
  mean,
  percentile,
  sleep,
  type RankingMetrics,
} from "./benchmark-utils";
import { abstainCurve, bootstrapCI, calibrationMetrics, mcnemarExact, riskCoverage } from "../src/lib/eval-metrics";

loadScriptEnv();

interface EvalTask {
  id: string;
  lang?: string;
  category?: string;
  task: string;
  context?: string;
  expectedSlugs?: string[];
  expectNoMatch?: boolean;
  split?: "dev" | "test";
  difficulty?: string;
  origin?: string;
}

interface BenchmarkSpec {
  path: string;
  split?: "dev" | "test" | "all";
  limit?: number;
  label?: string;
}

interface SliceThreshold {
  slice: "byCategory" | "byLang" | "bySplit";
  key: string;
  metric: "top1" | "mrr" | "hit10";
  min: number;
}

interface SuiteConfig {
  name: string;
  description?: string;
  benchmarks: BenchmarkSpec[];
  thresholds?: Record<string, number>;
  sliceThresholds?: SliceThreshold[];
  tolerances?: Record<string, number>;
  retrieval?: boolean;
  waitForWarmupMs?: number;
}

interface EvalRow {
  id: string;
  benchmark: string;
  split: string;
  category: string;
  lang: string;
  difficulty?: string;
  task: string;
  expectedSlugs: string[];
  expectNoMatch: boolean;
  decision: string;
  confidence: number;
  modelVersion: string | null;
  topSlug: string | null;
  rankedSlugs: string[];
  mrrRank: number | null;
  metrics: RankingMetrics;
  retrievalMetrics: RankingMetrics | null;
  routeTimings: { totalMs: number; retrievalMs: number; decisionMs: number };
  error?: string;
}

function args(): { flags: Record<string, string | boolean>; multi: Record<string, string[]> } {
  const flags: Record<string, string | boolean> = {};
  const multi: Record<string, string[]> = {};
  const argv = process.argv.slice(2);
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith("--")) continue;
    const eq = token.indexOf("=");
    const name = eq >= 0 ? token.slice(2, eq) : token.slice(2);
    let value: string | boolean = true;
    if (eq >= 0) value = token.slice(eq + 1);
    else if (argv[i + 1] && !argv[i + 1].startsWith("--")) {
      value = argv[i + 1];
      i += 1;
    }
    if (name === "benchmark") {
      multi.benchmark = multi.benchmark ?? [];
      multi.benchmark.push(String(value));
    } else {
      flags[name] = value;
    }
  }
  return { flags, multi };
}

function numberFlag(value: string | boolean | undefined, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

/** Deterministic stratified sample: round-robin across categories, sorted by id. */
function sampleTasks(tasks: EvalTask[], limit?: number): EvalTask[] {
  if (!limit || tasks.length <= limit) return tasks;
  const byCategory = new Map<string, EvalTask[]>();
  for (const task of [...tasks].sort((a, b) => a.id.localeCompare(b.id))) {
    const key = task.expectNoMatch ? "no-match" : task.category || "general";
    const list = byCategory.get(key) ?? [];
    list.push(task);
    byCategory.set(key, list);
  }
  const keys = [...byCategory.keys()].sort();
  const out: EvalTask[] = [];
  let depth = 0;
  while (out.length < limit) {
    let added = false;
    for (const key of keys) {
      const list = byCategory.get(key)!;
      if (depth < list.length) {
        out.push(list[depth]);
        added = true;
        if (out.length >= limit) break;
      }
    }
    if (!added) break;
    depth += 1;
  }
  return out;
}

function loadSuite(flags: Record<string, string | boolean>): SuiteConfig {
  if (typeof flags.suite === "string") {
    const raw = JSON.parse(readFileSync(resolve(flags.suite), "utf8")) as SuiteConfig;
    return { ...raw, name: raw.name ?? flags.suite };
  }
  const benchmarks: BenchmarkSpec[] = [];
  const benchmark = flags.benchmark;
  if (typeof benchmark === "string") {
    benchmarks.push({
      path: benchmark,
      split: (flags.split as BenchmarkSpec["split"]) ?? "all",
      limit: flags.limit !== undefined ? Number(flags.limit) : undefined,
    });
  } else {
    benchmarks.push({
      path: "benchmarks/routing-tasks.json",
      split: (flags.split as BenchmarkSpec["split"]) ?? "all",
      limit: flags.limit !== undefined ? Number(flags.limit) : undefined,
    });
  }
  return { name: "ad-hoc", benchmarks, retrieval: flags["no-retrieval"] ? false : true };
}

function loadTasks(spec: BenchmarkSpec): EvalTask[] {
  const raw = JSON.parse(readFileSync(resolve(spec.path), "utf8")) as { tasks?: EvalTask[] };
  if (!Array.isArray(raw.tasks)) throw new Error(`${spec.path} has no tasks array`);
  let tasks = raw.tasks;
  if (spec.split && spec.split !== "all") {
    tasks = tasks.filter((task) => (task.split ?? "dev") === spec.split);
  }
  return sampleTasks(tasks, spec.limit);
}

interface SliceMetrics {
  count: number;
  top1: number;
  mrr: number;
  hit10: number;
}

function sliceOf(rows: EvalRow[], key: (row: EvalRow) => string): Record<string, SliceMetrics> {
  const groups = new Map<string, EvalRow[]>();
  for (const row of rows) {
    const k = key(row);
    const list = groups.get(k) ?? [];
    list.push(row);
    groups.set(k, list);
  }
  return Object.fromEntries(
    [...groups.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([k, list]) => {
        const agg = aggregate(list.map((row) => row.metrics));
        return [k, { count: list.length, top1: agg.top1, mrr: agg.mrr, hit10: agg.recall20 }];
      }),
  );
}

function sliceOfNoMatch(rows: EvalRow[], key: (row: EvalRow) => string): Record<string, { count: number; accurate: number }> {
  const groups = new Map<string, EvalRow[]>();
  for (const row of rows) {
    const k = key(row);
    const list = groups.get(k) ?? [];
    list.push(row);
    groups.set(k, list);
  }
  return Object.fromEntries(
    [...groups.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([k, list]) => [k, { count: list.length, accurate: list.filter((row) => row.decision === "no_match").length }]),
  );
}

function diffBaseline(current: EvalRow[], baselineRows: EvalRow[]) {
  const base = new Map(baselineRows.map((row) => [row.id, row]));
  const fixed: string[] = [];
  const broke: string[] = [];
  for (const row of current) {
    if (row.error) continue;
    const before = base.get(row.id);
    if (!before) continue;
    if (row.expectNoMatch) continue;
    const now = row.metrics.top1;
    const then = before.metrics.top1;
    if (now > then) fixed.push(row.id);
    else if (now < then) broke.push(row.id);
  }
  return { common: current.filter((row) => base.has(row.id)).length, fixed, broke };
}

function markdownReport(report: Awaited<ReturnType<typeof run>>): string {
  const lines: string[] = [];
  lines.push(`# SkillDesk evaluation report — ${report.suite.name}`);
  lines.push("");
  lines.push(`Generated: ${report.generatedAt} · model: ${report.modelVersion ?? "retrieval fallback"} · tasks: ${report.summary.evaluated}`);
  lines.push("");
  lines.push("## Summary");
  lines.push("");
  lines.push("| Metric | Value |");
  lines.push("| --- | ---: |");
  const ci = report.summary.confidenceIntervals;
  const ciText = (interval: { lower: number; upper: number } | null | undefined, percent = true) =>
    interval
      ? percent
        ? ` (${formatPercent(interval.lower)}–${formatPercent(interval.upper)})`
        : ` (${interval.lower.toFixed(3)}–${interval.upper.toFixed(3)})`
      : "";
  lines.push(`| Top-1 | ${formatPercent(report.summary.skillrank.top1)}${ciText(ci?.top1)} |`);
  lines.push(`| Top-3 | ${formatPercent(report.summary.skillrank.top3)} |`);
  lines.push(`| MRR | ${report.summary.skillrank.mrr.toFixed(3)}${ciText(ci?.mrr, false)} |`);
  lines.push(`| Hit@10 | ${formatPercent(report.summary.skillrank.recall20)}${ciText(ci?.hit10)} |`);
  if (report.summary.retrieval) lines.push(`| Retrieval Top-1 | ${formatPercent(report.summary.retrieval.top1)} |`);
  if (report.summary.noMatch) {
    lines.push(
      `| No-match accuracy | ${formatPercent(report.summary.noMatch.accuracy)}${ciText(ci?.noMatchAccuracy)} (${report.summary.noMatch.accurate}/${report.summary.noMatch.count}) |`,
    );
  }
  lines.push(`| Routed / review / no_match | ${report.summary.decisions.routed} / ${report.summary.decisions.review} / ${report.summary.decisions.no_match} |`);
  lines.push(`| Latency p50 / p95 | ${report.summary.latency.routeTotalMs.p50.toFixed(0)} ms / ${report.summary.latency.routeTotalMs.p95.toFixed(0)} ms |`);
  if (report.summary.calibration) {
    lines.push(`| ECE / Brier | ${report.summary.calibration.ece.toFixed(3)} / ${report.summary.calibration.brier.toFixed(3)} |`);
  }
  lines.push("");
  lines.push("## Slices (Top-1 / MRR / count)");
  lines.push("");
  lines.push("| Slice | Top-1 | MRR | Tasks |");
  lines.push("| --- | ---: | ---: | ---: |");
  for (const key of ["byCategory", "byLang", "bySplit"] as const) {
    const slice = report.slices[key] ?? {};
    for (const [name, value] of Object.entries(slice)) {
      lines.push(`| ${key}:${name} | ${formatPercent(value.top1)} | ${value.mrr.toFixed(3)} | ${value.count} |`);
    }
  }
  lines.push("");
  lines.push("## Risk–coverage (normal tasks)");
  lines.push("");
  lines.push("| Confidence ≥ | Coverage | Selective accuracy |");
  lines.push("| ---: | ---: | ---: |");
  for (const point of report.summary.riskCoverage) {
    lines.push(`| ${point.threshold.toFixed(2)} | ${formatPercent(point.coverage)} | ${formatPercent(point.selectiveAccuracy)} |`);
  }
  lines.push("");
  lines.push("## Review-threshold trade-off (abstain)");
  lines.push("");
  lines.push("| Review threshold | No-match rejected | Normal tasks lost | Lost-task top-1 accuracy |");
  lines.push("| ---: | ---: | ---: | ---: |");
  for (const point of report.summary.abstainCurve) {
    lines.push(
      `| ${point.threshold.toFixed(2)} | ${formatPercent(point.noMatchRejected)} | ${point.normalLost} | ${formatPercent(point.normalLostAccuracy)} |`,
    );
  }
  lines.push("");
  if (report.misses.length > 0) {
    lines.push(`## Misses (${report.misses.length})`);
    lines.push("");
    lines.push("| ID | Decision | Top | Expected | MRR rank | Task |");
    lines.push("| --- | --- | --- | --- | ---: | --- |");
    for (const miss of report.misses) {
      lines.push(`| ${miss.id} | ${miss.decision} | ${miss.topSlug ?? "—"} | ${miss.expected.join(", ")} | ${miss.mrrRank ?? "—"} | ${miss.task.slice(0, 80).replace(/\|/g, "\\|")} |`);
    }
    lines.push("");
  }
  if (report.noMatchFailures.length > 0) {
    lines.push(`## No-match failures (${report.noMatchFailures.length})`);
    lines.push("");
    lines.push("| ID | Decision | Top | Confidence | Task |");
    lines.push("| --- | --- | --- | ---: | --- |");
    for (const row of report.noMatchFailures) {
      lines.push(`| ${row.id} | ${row.decision} | ${row.topSlug ?? "—"} | ${row.confidence.toFixed(2)} | ${row.task.slice(0, 80).replace(/\|/g, "\\|")} |`);
    }
    lines.push("");
  }
  if (report.confusionPairs.length > 0) {
    lines.push("## Top confusion pairs");
    lines.push("");
    lines.push("| Count | Expected | Got |");
    lines.push("| ---: | --- | --- |");
    for (const pair of report.confusionPairs) {
      lines.push(`| ${pair.count} | ${pair.expected} | ${pair.got} |`);
    }
    lines.push("");
  }
  if (report.baselineDiff) {
    lines.push("## Baseline diff");
    lines.push("");
    lines.push(`Fixed: ${report.baselineDiff.fixed.length} (${report.baselineDiff.fixed.join(", ") || "—"})`);
    lines.push("");
    lines.push(`Broke: ${report.baselineDiff.broke.length} (${report.baselineDiff.broke.join(", ") || "—"})`);
    lines.push("");
    lines.push(`McNemar exact p-value: ${report.baselineDiff.mcnemarP.toFixed(4)}`);
    lines.push("");
    lines.push("| Metric | Δ |");
    lines.push("| --- | ---: |");
    for (const [key, value] of Object.entries(report.baselineDiff.deltas)) {
      lines.push(`| ${key} | ${value >= 0 ? "+" : ""}${(value * 100).toFixed(1)} pp |`);
    }
    lines.push("");
  }
  if (report.checks.length > 0) {
    lines.push("## Gate checks");
    lines.push("");
    lines.push("| Check | Result | Detail |");
    lines.push("| --- | --- | --- |");
    for (const check of report.checks) {
      lines.push(`| ${check.name} | ${check.passed ? "PASS" : "FAIL"} | ${check.detail} |`);
    }
    lines.push("");
  }
  return lines.join("\n");
}

type Check = { name: string; passed: boolean; detail: string };

async function run(config: SuiteConfig, options: { baseline?: string; noRetrieval?: boolean; tolerances: Record<string, number> }) {
  const { client } = await import("../src/lib/db");
  const { routeTask } = await import("../src/lib/routing");
  const { searchLibrary } = await import("../src/lib/search");

  const runRetrieval = options.noRetrieval !== true && config.retrieval !== false;
  const rows: EvalRow[] = [];
  try {
    if (config.benchmarks.length > 0) {
      await searchLibrary({ q: "warm up retrieval cache", limit: 5, mode: "hybrid" });
      await sleep(config.waitForWarmupMs ?? 250);
    }
    for (const spec of config.benchmarks) {
      const tasks = loadTasks(spec);
      const label = spec.label ?? spec.path;
      for (const task of tasks) {
        const expectNoMatch = Boolean(task.expectNoMatch);
        const expected = task.expectedSlugs ?? [];
        const baseRow = {
          id: task.id,
          benchmark: label,
          split: task.split ?? "dev",
          category: task.category ?? (expectNoMatch ? "no-match" : "general"),
          lang: task.lang ?? "en",
          difficulty: task.difficulty,
          task: task.task,
          expectedSlugs: expected,
          expectNoMatch,
        };
        try {
          const route = await routeTask({
            task: task.task,
            ...(task.context ? { context: task.context } : {}),
            topK: 10,
            includeContent: false,
            persist: false,
            source: "api",
          });
          const rankedSlugs = route.skill
            ? [route.skill.slug, ...route.alternatives.map((alt) => alt.slug)]
            : route.alternatives.map((alt) => alt.slug);
          const metrics = expectNoMatch
            ? { top1: 0, top3: 0, top5: 0, recall20: 0, mrr: 0 }
            : evaluateRanking(rankedSlugs, expected);
          let retrievalMetrics: RankingMetrics | null = null;
          if (runRetrieval && !expectNoMatch) {
            const search = await searchLibrary({ q: task.task, limit: 50, mode: "hybrid" });
            retrievalMetrics = evaluateRanking(search.hits.map((hit) => hit.doc.slug), expected);
          }
          const firstRank = expectNoMatch ? -1 : rankedSlugs.findIndex((slug) => expected.includes(slug));
          rows.push({
            ...baseRow,
            decision: route.decision,
            confidence: route.confidence,
            modelVersion: route.model?.version ?? null,
            topSlug: rankedSlugs[0] ?? null,
            rankedSlugs: rankedSlugs.slice(0, 10),
            mrrRank: firstRank >= 0 ? firstRank + 1 : null,
            metrics,
            retrievalMetrics,
            routeTimings: route.timings,
          });
        } catch (error) {
          rows.push({
            ...baseRow,
            decision: "error",
            confidence: 0,
            modelVersion: null,
            topSlug: null,
            rankedSlugs: [],
            mrrRank: null,
            metrics: { top1: 0, top3: 0, top5: 0, recall20: 0, mrr: 0 },
            retrievalMetrics: null,
            routeTimings: { totalMs: 0, retrievalMs: 0, decisionMs: 0 },
            error: error instanceof Error ? error.message : String(error),
          });
        }
      }
    }
  } finally {
    await client.end({ timeout: 5 });
  }

  const ok = rows.filter((row) => !row.error);
  const normal = ok.filter((row) => !row.expectNoMatch);
  const noMatchRows = ok.filter((row) => row.expectNoMatch);
  const retrievalRows = normal.filter((row) => row.retrievalMetrics);
  const decisions = { routed: 0, review: 0, no_match: 0, error: rows.filter((r) => r.error).length } as Record<string, number>;
  for (const row of ok) decisions[row.decision] = (decisions[row.decision] ?? 0) + 1;

  const noMatch = noMatchRows.length
    ? {
        count: noMatchRows.length,
        accurate: noMatchRows.filter((row) => row.decision === "no_match").length,
        accuracy: noMatchRows.filter((row) => row.decision === "no_match").length / noMatchRows.length,
        falseAccepts: noMatchRows.filter((row) => row.decision !== "no_match").length,
      }
    : null;

  const calibration = calibrationMetrics(
    normal.map((row) => row.confidence),
    normal.map((row) => row.metrics.top1 === 1),
  );

  const summary = {
    suite: config.name,
    tasks: rows.length,
    evaluated: ok.length,
    errors: rows.length - ok.length,
    modelVersion: ok.find((row) => row.modelVersion)?.modelVersion ?? null,
    skillrank: aggregate(normal.map((row) => row.metrics)),
    retrieval: retrievalRows.length ? aggregate(retrievalRows.map((row) => row.retrievalMetrics!)) : null,
    noMatch,
    decisions,
    calibration: normal.length ? calibration : null,
    confidenceIntervals: {
      top1: bootstrapCI(normal.map((row) => row.metrics.top1)),
      mrr: bootstrapCI(normal.map((row) => row.metrics.mrr)),
      hit10: bootstrapCI(normal.map((row) => row.metrics.recall20)),
      noMatchAccuracy: noMatchRows.length
        ? bootstrapCI(noMatchRows.map((row) => (row.decision === "no_match" ? 1 : 0)))
        : null,
    },
    riskCoverage: riskCoverage(
      normal.map((row) => ({ confidence: row.confidence, correct: row.metrics.top1 === 1 })),
      [0.2, 0.25, 0.3, 0.35, 0.4, 0.45, 0.5],
    ),
    abstainCurve: abstainCurve(
      normal.map((row) => ({ confidence: row.confidence, correct: row.metrics.top1 === 1 })),
      noMatchRows.map((row) => ({ confidence: row.confidence })),
      [0.2, 0.25, 0.3, 0.35, 0.4, 0.45],
    ),
    latency: {
      routeTotalMs: {
        p50: percentile(ok.map((row) => row.routeTimings.totalMs), 50),
        p95: percentile(ok.map((row) => row.routeTimings.totalMs), 95),
        mean: mean(ok.map((row) => row.routeTimings.totalMs)),
      },
    },
  };

  const slices = {
    byCategory: sliceOf(normal, (row) => row.category),
    byLang: sliceOf(normal, (row) => row.lang),
    bySplit: sliceOf(normal, (row) => row.split),
    noMatchByCategory: noMatchRows.length ? sliceOfNoMatch(noMatchRows, (row) => row.category) : undefined,
  };

  const misses = normal
    .filter((row) => row.metrics.top1 === 0)
    .map((row) => ({
      id: row.id,
      task: row.task,
      expected: row.expectedSlugs,
      topSlug: row.topSlug,
      decision: row.decision,
      confidence: row.confidence,
      mrrRank: row.mrrRank,
    }));
  const noMatchFailures = noMatchRows
    .filter((row) => row.decision !== "no_match")
    .map((row) => ({ id: row.id, task: row.task, decision: row.decision, topSlug: row.topSlug, confidence: row.confidence }));
  const confusionCounts = new Map<string, { expected: string; got: string; count: number }>();
  for (const row of normal) {
    if (row.metrics.top1 !== 0 || !row.topSlug || row.expectedSlugs.length === 0) continue;
    const expected = row.expectedSlugs[0];
    if (row.expectedSlugs.includes(row.topSlug)) continue;
    const key = `${expected} -> ${row.topSlug}`;
    const entry = confusionCounts.get(key) ?? { expected, got: row.topSlug, count: 0 };
    entry.count += 1;
    confusionCounts.set(key, entry);
  }
  const confusionPairs = [...confusionCounts.values()].sort((a, b) => b.count - a.count || a.expected.localeCompare(b.expected)).slice(0, 15);

  const checks: Check[] = [];
  if (summary.errors > 0) {
    checks.push({ name: "no_errors", passed: false, detail: `${summary.errors} task(s) failed with errors` });
  }
  const thresholds = config.thresholds ?? {};
  const noMatchAccuracy = summary.noMatch?.accuracy;
  if (thresholds.top1 !== undefined) {
    checks.push({
      name: "threshold_top1",
      passed: summary.skillrank.top1 >= thresholds.top1,
      detail: `${formatPercent(summary.skillrank.top1)} >= ${formatPercent(thresholds.top1)}`,
    });
  }
  if (thresholds.mrr !== undefined) {
    checks.push({ name: "threshold_mrr", passed: summary.skillrank.mrr >= thresholds.mrr, detail: `${summary.skillrank.mrr.toFixed(3)} >= ${thresholds.mrr.toFixed(3)}` });
  }
  if (thresholds.hit10 !== undefined) {
    checks.push({
      name: "threshold_hit10",
      passed: summary.skillrank.recall20 >= thresholds.hit10,
      detail: `${formatPercent(summary.skillrank.recall20)} >= ${formatPercent(thresholds.hit10)}`,
    });
  }
  if (thresholds.noMatchAccuracy !== undefined && noMatchAccuracy !== undefined) {
    checks.push({
      name: "threshold_no_match_accuracy",
      passed: noMatchAccuracy >= thresholds.noMatchAccuracy,
      detail: `${formatPercent(noMatchAccuracy)} >= ${formatPercent(thresholds.noMatchAccuracy)}`,
    });
  }
  if (thresholds.maxLatencyP95Ms !== undefined) {
    checks.push({
      name: "threshold_latency_p95",
      passed: summary.latency.routeTotalMs.p95 <= thresholds.maxLatencyP95Ms,
      detail: `${summary.latency.routeTotalMs.p95.toFixed(0)} ms <= ${thresholds.maxLatencyP95Ms} ms`,
    });
  }

  for (const rule of config.sliceThresholds ?? []) {
    const slice = (slices as Record<string, Record<string, { top1: number; mrr: number; hit10: number; count: number }> | undefined>)[rule.slice];
    const entry = slice?.[rule.key];
    if (!entry) {
      checks.push({ name: `slice_${rule.slice}_${rule.key}_${rule.metric}`, passed: false, detail: `slice ${rule.slice}.${rule.key} missing` });
      continue;
    }
    const value = rule.metric === "top1" ? entry.top1 : rule.metric === "mrr" ? entry.mrr : entry.hit10;
    checks.push({
      name: `slice_${rule.slice}_${rule.key}_${rule.metric}`,
      passed: value >= rule.min,
      detail: `${rule.metric} ${rule.metric === "mrr" ? value.toFixed(3) : formatPercent(value)} >= ${rule.metric === "mrr" ? rule.min.toFixed(3) : formatPercent(rule.min)} (${entry.count} tasks)`,
    });
  }

  let baselineDiff: { common: number; fixed: string[]; broke: string[]; deltas: Record<string, number>; mcnemarP: number } | undefined;
  if (options.baseline) {
    const baseline = JSON.parse(readFileSync(resolve(options.baseline), "utf8")) as { rows?: EvalRow[]; summary?: Record<string, unknown> };
    if (Array.isArray(baseline.rows)) {
      const diff = diffBaseline(rows, baseline.rows);
      const baseSummary = baseline.summary as {
        skillrank?: { top1?: number; mrr?: number; recall20?: number };
        noMatch?: { accuracy?: number } | null;
      };
      const deltas: Record<string, number> = {};
      if (baseSummary?.skillrank?.top1 !== undefined) deltas.top1 = summary.skillrank.top1 - baseSummary.skillrank.top1;
      if (baseSummary?.skillrank?.mrr !== undefined) deltas.mrr = summary.skillrank.mrr - baseSummary.skillrank.mrr;
      if (baseSummary?.skillrank?.recall20 !== undefined) deltas.hit10 = summary.skillrank.recall20 - baseSummary.skillrank.recall20;
      if (baseSummary?.noMatch?.accuracy !== undefined && noMatchAccuracy !== undefined) {
        deltas.noMatchAccuracy = noMatchAccuracy - baseSummary.noMatch.accuracy;
      }
      baselineDiff = { ...diff, deltas, mcnemarP: mcnemarExact(diff.fixed.length, diff.broke.length) };
      const top1Tol = options.tolerances.top1;
      if (top1Tol !== undefined && deltas.top1 !== undefined) {
        checks.push({
          name: "baseline_top1",
          passed: deltas.top1 >= -top1Tol,
          detail: `${deltas.top1 >= 0 ? "+" : ""}${(deltas.top1 * 100).toFixed(1)} pp (tolerance -${(top1Tol * 100).toFixed(1)} pp)`,
        });
      }
      const noMatchTol = options.tolerances.noMatchAccuracy;
      if (noMatchTol !== undefined && deltas.noMatchAccuracy !== undefined) {
        checks.push({
          name: "baseline_no_match_accuracy",
          passed: deltas.noMatchAccuracy >= -noMatchTol,
          detail: `${deltas.noMatchAccuracy >= 0 ? "+" : ""}${(deltas.noMatchAccuracy * 100).toFixed(1)} pp (tolerance -${(noMatchTol * 100).toFixed(1)} pp)`,
        });
      }
    }
  }

  return {
    generatedAt: new Date().toISOString(),
    suite: { name: config.name, description: config.description ?? null, benchmarks: config.benchmarks },
    modelVersion: summary.modelVersion,
    summary,
    slices,
    misses,
    noMatchFailures,
    confusionPairs,
    baselineDiff,
    checks,
    passed: checks.every((check) => check.passed),
    rows,
  };
}

async function main(): Promise<void> {
  const { flags, multi } = args();
  if (multi.benchmark && multi.benchmark.length > 0) {
    flags.benchmark = multi.benchmark[0];
  }
  const config = loadSuite(flags);
  if (multi.benchmark && multi.benchmark.length > 1) {
    config.benchmarks = multi.benchmark.map((path, index) => ({
      path,
      split: index === 0 ? ((flags.split as BenchmarkSpec["split"]) ?? "all") : "all",
      limit: index === 0 && flags.limit !== undefined ? Number(flags.limit) : undefined,
    }));
  }
  const tolerances = {
    top1: numberFlag(flags["tolerance-top1"], config.tolerances?.top1 ?? 0.01),
    mrr: numberFlag(flags["tolerance-mrr"], config.tolerances?.mrr ?? 0.01),
    hit10: numberFlag(flags["tolerance-hit10"], config.tolerances?.hit10 ?? 0.01),
    noMatchAccuracy: numberFlag(flags["tolerance-no-match"], config.tolerances?.noMatchAccuracy ?? 0.05),
  };
  const report = await run(config, {
    baseline: typeof flags.baseline === "string" ? flags.baseline : undefined,
    noRetrieval: flags["no-retrieval"] === true,
    tolerances,
  });

  if (typeof flags.out === "string") {
    mkdirSync(dirname(resolve(flags.out)), { recursive: true });
    writeFileSync(resolve(flags.out), JSON.stringify(report, null, 2));
    console.log(`Saved ${flags.out}`);
  }
  if (typeof flags.markdown === "string") {
    mkdirSync(dirname(resolve(flags.markdown)), { recursive: true });
    writeFileSync(resolve(flags.markdown), markdownReport(report));
    console.log(`Saved ${flags.markdown}`);
  }
  if (flags.json === true || flags.out === undefined) {
    console.log(
      JSON.stringify(
        {
          suite: report.suite,
          modelVersion: report.modelVersion,
          summary: report.summary,
          passed: report.passed,
          checks: report.checks,
          confusionPairs: report.confusionPairs,
          baselineDiff: report.baselineDiff,
        },
        null,
        2,
      ),
    );
  } else {
    const s = report.summary;
    console.log(`Suite ${report.suite.name} · model ${report.modelVersion ?? "retrieval fallback"} · ${s.evaluated} tasks`);
    console.log(`SkillRank  Top-1 ${formatPercent(s.skillrank.top1)}  MRR ${s.skillrank.mrr.toFixed(3)}  Hit@10 ${formatPercent(s.skillrank.recall20)}`);
    if (s.noMatch) {
      const nmci = s.confidenceIntervals.noMatchAccuracy;
      console.log(
        `No-match   ${formatPercent(s.noMatch.accuracy)}${nmci ? ` (${formatPercent(nmci.lower)}–${formatPercent(nmci.upper)})` : ""} accurate (${s.noMatch.accurate}/${s.noMatch.count}), ${s.noMatch.falseAccepts} false accepts`,
      );
    }
    if (report.baselineDiff) {
      const d = report.baselineDiff;
      console.log(
        `Baseline   fixed ${d.fixed.length}, broke ${d.broke.length}, ΔTop-1 ${(d.deltas.top1 * 100).toFixed(1)} pp, McNemar p=${d.mcnemarP.toFixed(3)}`,
      );
    }
    for (const check of report.checks) console.log(`  ${check.passed ? "✓" : "✗"} ${check.name}: ${check.detail}`);
    console.log(report.passed ? "Evaluation gate passed." : "Evaluation gate FAILED.");
  }
  process.exitCode = report.passed || flags["no-fail"] === true ? 0 : 1;
}

main().catch((error) => {
  console.error("Evaluation failed:", error instanceof Error ? error.message : error);
  process.exit(1);
});
