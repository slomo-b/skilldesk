#!/usr/bin/env node
/**
 * Regression benchmark for the local CLI gate (`cli/gate.mjs`).
 *
 * Assertions:
 * - every substantive routing-benchmark task must pass the gate (0 false skips),
 * - every trivial task (greetings, shell ops, tiny edits, short questions) must be skipped
 *   (0 false routes),
 * - optional extra must-route files (e.g. a real-feedback holdout) must fully route.
 *
 * Usage:
 *   node scripts/benchmark-gate.mjs [--threshold 34] [--extra file.json] [--json]
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { evaluateGate, DEFAULT_GATE_THRESHOLD, GATE_VERSION } from "../cli/gate.mjs";

const args = process.argv.slice(2);
function argValue(name) {
  const index = args.indexOf(`--${name}`);
  return index >= 0 ? args[index + 1] : undefined;
}
const jsonOut = args.includes("--json");
const thresholdRaw = Number(argValue("threshold") ?? DEFAULT_GATE_THRESHOLD);
const threshold = Number.isFinite(thresholdRaw) ? thresholdRaw : DEFAULT_GATE_THRESHOLD;
const extras = [];
for (let i = 0; i < args.length; i += 1) {
  if (args[i] === "--extra" && args[i + 1]) extras.push(args[i + 1]);
}

export const TRIVIAL_CASES = [
  // greetings / acknowledgements
  "hi", "hallo", "hey", "thanks", "danke", "ok danke", "weiter", "continue", "status", "done",
  "passt", "super", "ok", "yes", "no", "stop", "halt", "mach weiter", "was geht", "alles klar",
  // shell / file operations
  "list the files", "liste die Dateien auf", "show me the files in this folder", "show git diff",
  "read package.json", "open the readme", "find the files", "git status", "git log", "git diff",
  "git branch", "ls -la", "pwd", "cat package.json", "echo hello", "grep foo src/a.ts",
  "grep TODO in src", 'find . -name "*.ts"', "run the tests", "run git status", "npm run build",
  "npm run lint", "pnpm test", "execute the test suite", "run the build and tell me if it passes",
  // time / branch / env queries
  "what's the time", "what time is it", "wie spät ist es", "what is the current branch",
  // tiny edits / renames / config values
  "fix a typo in README.md", "correct the typo in docs/api.md", "fix a typo",
  "rename foo.txt to bar.txt", "rename a.ts to b.ts", "move src/a.ts to src/b.ts",
  "delete temp.log", "delete old.log", "change version to 1.2.3", "bump version to 2.0.0",
  "update the version from 1.0 to 1.1", "set port to 3000", "format this file", "lint the code",
  "prettify the json", "add a comment", "remove console.log from app.ts", "delete unused import",
  "add blank line",
  // short factual questions
  "what does this file do", "what is in this folder", "what is React?", "what is the capital of France?",
  "who wrote this?", "is this correct?", "how are you?", "what is the difference between React and Vue?",
  "why is the sky blue?", "is React better than Vue?", "can you list the files?",
];

function loadTasks(path) {
  const raw = JSON.parse(readFileSync(resolve(path), "utf8"));
  const tasks = Array.isArray(raw) ? raw : raw.tasks;
  if (!Array.isArray(tasks)) throw new Error(`${path} has no tasks array`);
  return tasks;
}

const benchFile = "benchmarks/routing-tasks.json";
const mustRoute = loadTasks(benchFile).map((task) => ({ id: task.id ?? task.task, task: task.task }));
const trivial = TRIVIAL_CASES.map((task, index) => ({ id: `trivial-${index + 1}`, task }));
const extraSets = extras.map((path) => ({ path, tasks: loadTasks(path) }));

function evaluateSet(set) {
  const rows = set.map((entry) => ({ ...entry, gate: evaluateGate(entry.task, { threshold }) }));
  const routed = rows.filter((row) => row.gate.shouldRoute);
  const skipped = rows.filter((row) => !row.gate.shouldRoute);
  const scores = rows.map((row) => row.gate.score).sort((a, b) => a - b);
  return {
    count: rows.length,
    routed,
    skipped,
    minScore: scores[0] ?? 0,
    medianScore: scores[Math.floor(scores.length / 2)] ?? 0,
    maxScore: scores[scores.length - 1] ?? 0,
  };
}

const mustRouteResult = evaluateSet(mustRoute);
const trivialResult = evaluateSet(trivial);
const extraResults = extraSets.map((set) => ({ ...set, result: evaluateSet(set.tasks) }));

const failures = [];
for (const row of mustRouteResult.skipped) {
  failures.push(`must-route skipped: ${row.id} (score ${row.gate.score}) — ${row.task.slice(0, 100)}`);
}
for (const row of trivialResult.routed) {
  failures.push(`trivial routed: ${row.id} (score ${row.gate.score}) — ${row.task.slice(0, 100)}`);
}
for (const { path, result } of extraResults) {
  for (const row of result.skipped) {
    failures.push(`extra must-route skipped (${path}): ${row.id ?? row.task.slice(0, 60)} (score ${row.gate.score})`);
  }
}

const sweep = [20, 24, 28, 30, 32, 34, 36, 38, 40, 45].map((value) => ({
  threshold: value,
  benchmarkFalseSkips: mustRoute.filter((entry) => !evaluateGate(entry.task, { threshold: value }).shouldRoute).length,
  trivialFalseRoutes: trivial.filter((entry) => evaluateGate(entry.task, { threshold: value }).shouldRoute).length,
}));

const summary = {
  gateVersion: GATE_VERSION,
  threshold,
  mustRoute: {
    count: mustRouteResult.count,
    routed: mustRouteResult.routed.length,
    skipped: mustRouteResult.skipped.length,
    minScore: mustRouteResult.minScore,
    medianScore: mustRouteResult.medianScore,
    maxScore: mustRouteResult.maxScore,
  },
  trivial: {
    count: trivialResult.count,
    skipped: trivialResult.skipped.length,
    routed: trivialResult.routed.length,
    minScore: trivialResult.minScore,
    medianScore: trivialResult.medianScore,
    maxScore: trivialResult.maxScore,
  },
  extras: extraResults.map(({ path, result }) => ({
    path,
    count: result.count,
    routed: result.routed.length,
    skipped: result.skipped.length,
    minScore: result.minScore,
  })),
  sweep,
  failures,
  passed: failures.length === 0,
};

if (jsonOut) {
  console.log(JSON.stringify(summary, null, 2));
} else {
  console.log(`Gate benchmark · version ${GATE_VERSION} · threshold ${threshold}`);
  console.log(
    `  must-route  ${mustRouteResult.routed.length}/${mustRouteResult.count} routed · lowest score ${mustRouteResult.minScore} · median ${mustRouteResult.medianScore}`,
  );
  console.log(
    `  trivial     ${trivialResult.skipped.length}/${trivialResult.count} skipped · highest score ${trivialResult.maxScore} · median ${trivialResult.medianScore}`,
  );
  for (const { path, result } of extraResults) {
    console.log(`  extra       ${result.routed.length}/${result.count} routed · lowest score ${result.minScore} (${path})`);
  }
  console.log("  threshold sweep:");
  for (const row of sweep) {
    console.log(
      `    ${String(row.threshold).padStart(2)} → benchmark false skips ${row.benchmarkFalseSkips}, trivial false routes ${row.trivialFalseRoutes}`,
    );
  }
  if (failures.length > 0) {
    console.error(`\n${failures.length} gate regression(s):`);
    for (const failure of failures.slice(0, 20)) console.error(`  - ${failure}`);
    if (failures.length > 20) console.error(`  … and ${failures.length - 20} more`);
  } else {
    console.log("\nAll gate assertions passed.");
  }
}

process.exitCode = failures.length > 0 ? 1 : 0;
