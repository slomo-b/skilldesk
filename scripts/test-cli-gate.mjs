#!/usr/bin/env node
/**
 * Tests for the CLI local gate, local route cache, stats and idempotent feedback.
 * Uses a local mock SkillDesk server and a temporary cache/config directory.
 *
 *   node scripts/test-cli-gate.mjs
 */
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

import { evaluateGate } from "../cli/gate.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const cliPath = path.resolve(here, "..", "cli", "skilldesk.mjs");
const tmp = mkdtempSync(path.join(os.tmpdir(), "skilldesk-gate-test-"));
const configPath = path.join(tmp, "config.json");
const cacheDir = path.join(tmp, "cache");
const apiKey = "sd_live_test_do_not_store_me";
const feedbackToken = "11111111-1111-4111-8111-111111111111";

let passed = 0;
function ok(name, condition, detail = "") {
  if (!condition) {
    console.error(`✗ ${name}${detail ? ` — ${detail}` : ""}`);
    process.exitCode = 1;
    throw new Error(`assertion failed: ${name}${detail ? ` — ${detail}` : ""}`);
  }
  passed += 1;
  console.log(`✓ ${name}${detail ? ` — ${detail}` : ""}`);
}

function makeEnv(extra = {}) {
  const env = {
    ...process.env,
    SKILLDESK_CONFIG: configPath,
    SKILLDESK_CACHE_DIR: cacheDir,
    SKILLDESK_URL: "http://127.0.0.1:9",
    SKILLDESK_API_KEY: apiKey,
    NO_COLOR: "1",
    ...extra,
  };
  for (const key of ["SKILLDESK_GATE", "SKILLDESK_GATE_THRESHOLD", "SKILLDESK_CACHE_TTL", "SKILLDESK_CACHE_MAX_ENTRIES", "SKILLDESK_CACHE_MAX_BYTES", "XDG_CACHE_HOME"]) {
    if (!(key in extra)) delete env[key];
  }
  return env;
}

const execFileAsync = promisify(execFile);

async function runCli(args, env = makeEnv()) {
  try {
    const { stdout, stderr } = await execFileAsync(process.execPath, [cliPath, ...args], { env, encoding: "utf8", maxBuffer: 8 * 1024 * 1024 });
    return { status: 0, stdout, stderr };
  } catch (error) {
    return {
      status: typeof error.code === "number" ? error.code : 1,
      stdout: String(error.stdout ?? ""),
      stderr: String(error.stderr ?? ""),
    };
  }
}

async function runJson(args, env = makeEnv()) {
  const result = await runCli([...args, "--print", "json"], env);
  if (result.status !== 0) throw new Error(`CLI failed (${result.status}) for ${args.join(" ")}: ${result.stderr || result.stdout}`);
  return JSON.parse(result.stdout);
}

// ---------------------------------------------------------------------------
// 1. Gate unit behaviour
// ---------------------------------------------------------------------------
console.log("\nGate heuristics\n");
const shouldSkip = [
  ["hi", "greeting"],
  ["ok danke", "greeting"],
  ["liste die Dateien auf", "trivial_operation"],
  ["git status", "trivial_operation"],
  ["run the tests", "trivial_operation"],
  ["read package.json", "trivial_operation"],
  ["fix a typo in README.md", "trivial_operation"],
  ["correct the typo in docs/api.md", "trivial_operation"],
  ["move src/a.ts to src/b.ts", "trivial_operation"],
  ["update the version from 1.0 to 1.1", "trivial_operation"],
  ["run the build and tell me if it passes", "trivial_operation"],
  ["what is React?", "question_only"],
  ["what is the difference between React and Vue?", "question_only"],
];
for (const [task, expectedReason] of shouldSkip) {
  const gate = evaluateGate(task);
  ok(`gate skips: ${task}`, gate.shouldRoute === false && gate.reason === expectedReason, `score=${gate.score} reason=${gate.reason}`);
}
const shouldRoute = [
  "Build a production-ready editorial portfolio website for an architecture studio with an asymmetric project index, strong typography and scroll storytelling.",
  "Build a 3D mechanical keyboard configurator with Three.js using an import map, OrbitControls, shadows and an exploded view.",
  "Create a multi-step accessible municipal benefits application form with WCAG 2.2 AA, focus management and an error summary.",
  "Godot 4 enemy stops chasing after losing sight of the player",
  "Our Stripe webhook fails with a 400 signature error in production",
  "baue ein Login Formular mit React und Tailwind",
  "Find the main JavaScript performance bottlenecks in our TypeScript frontend using V8 profiling.",
  "Set up Vitest tests for our TypeScript utilities with mocking and coverage.",
  "Baue ein hierarchisches Bayesian-Modell für unsere Konversionsraten und prüfe die Konvergenz mit MCMC.",
  "Formuliere meine vage Prompt-Idee in einen klaren, ausführbaren Prompt mit Kontext, Ziel und Ausgabe.",
  "Schütze unsere öffentliche API vor Missbrauch mit Token-Bucket- und Sliding-Window-Rate-Limits.",
  "Fix a race condition in a Go worker pool",
  "Why does this React list re-render every time the parent state changes, and how should I memoize it?",
  "Prepare a board update on ARR, churn and runway",
];
for (const task of shouldRoute) {
  const gate = evaluateGate(task);
  ok(`gate routes: ${task.slice(0, 58)}`, gate.shouldRoute === true, `score=${gate.score}`);
}
{
  const gate = evaluateGate("Help me", { context: "Godot 4 enemy stops chasing after losing sight of the player; debug the state machine." });
  ok("gate uses context for short task", gate.shouldRoute === true, `score=${gate.score}`);
  const trivial = evaluateGate("list the files", { context: "Godot 4 enemy stops chasing after losing sight of the player; debug the state machine with tests and trace the bug." });
  ok("context substance overrides trivial operation", trivial.shouldRoute === true, `score=${trivial.score}`);
}

// ---------------------------------------------------------------------------
// 2. Offline skips: no API key, no reachable server
// ---------------------------------------------------------------------------
console.log("\nOffline gate (no network)\n");
{
  const env = makeEnv({ SKILLDESK_API_KEY: "", SKILLDESK_URL: "http://127.0.0.1:9" });
  const hi = await runJson(["route", "hi"], env);
  ok("skipped greeting has no feedback token", hi.decision === "skipped" && hi.skipped === true && hi.feedbackToken === null && hi.usage.next === "proceed_without_skill", `reason=${hi.gate.reason}`);

  const files = await runJson(["route", "list the files in this folder"], env);
  ok("skipped trivial operation", files.decision === "skipped" && files.usage.feedback.required === false, `reason=${files.gate.reason}`);

  const slug = await runCli(["route", "hi", "--slug"], env);
  ok("--slug on skipped exits 2 with empty stdout", slug.status === 2 && slug.stdout.trim() === "", `status=${slug.status}`);

  const human = await runCli(["route", "what is React?"], env);
  ok("human output on skip is a single dim line", human.status === 0 && human.stdout.includes("skipped") && human.stdout.includes("without a skill"), human.stdout.trim().slice(0, 120));

  const stats = JSON.parse((await runCli(["stats", "--json"], env)).stdout);
  ok("stats count offline skips and zero API calls", stats.gateSkipped === 4 && stats.apiCalls === 0 && stats.estimatedApiCallsAvoided === 4, JSON.stringify({ skipped: stats.gateSkipped, api: stats.apiCalls }));
}

// ---------------------------------------------------------------------------
// 3. Mock server: gate pass-through, cache, overrides, feedback idempotence
// ---------------------------------------------------------------------------
console.log("\nCLI cache and server flow (mock API)\n");
let routeRequests = 0;
let feedbackRequests = 0;
const feedbackBodies = [];
const feedbackRecordedIds = new Set();

const server = http.createServer((req, res) => {
  let raw = "";
  req.on("data", (chunk) => {
    raw += chunk;
  });
  req.on("end", () => {
    const send = (status, body) => {
      res.writeHead(status, { "Content-Type": "application/json" });
      res.end(JSON.stringify(body));
    };
    if (req.url === "/api/v1/route" && req.method === "POST") {
      routeRequests += 1;
      const body = JSON.parse(raw || "{}");
      const usage = {
        version: "2026-12",
        next: "apply_skill",
        instructions: [
          "Read skill.content and follow it as the playbook for this task with your own tools and judgment.",
          "After finishing or abandoning the task, send the outcome feedback below. This is how SkillDesk learns which skills actually help.",
        ],
        feedback: {
          required: true,
          when: "after the task is finished, failed or abandoned",
          endpoint: "POST /api/v1/feedback",
          url: "http://127.0.0.1/api/v1/feedback",
          routeId: feedbackToken,
          schemaVersion: 2,
          fields: {},
          example: { routeId: feedbackToken, outcome: "solved", helpfulness: 5 },
        },
      };
      return send(200, {
        requestId: feedbackToken,
        decision: "routed",
        routed: true,
        confidence: 0.91,
        margin: 0.4,
        skill: {
          slug: "test-skill",
          name: "Test Skill",
          summary: "Mock skill",
          description: "Mock skill",
          whenToUse: "tests",
          whenNotToUse: "",
          taskType: "Build & Implement",
          category: "Build & Implement",
          domain: "Web Development",
          tags: ["test"],
          tools: [],
          triggers: [],
          examples: [],
          riskLevel: "low",
          version: "1.0.0",
          author: null,
          license: "MIT",
          sourceUrl: null,
          qualityScore: 0.6,
          feedbackCount: 0,
          content: `# Test Skill\n\nTask: ${body.task}`,
        },
        alternatives: [],
        reason: "Mock route",
        signals: {
          mode: "decision_model",
          modelClassProbability: 0.9,
          retrievalScore: 0.8,
          matchedTerms: [],
          matchedConcepts: [],
          matchedFields: [],
          candidatesEvaluated: 1,
        },
        model: { id: "m", version: "v-test", kind: "mlp", trainedAt: new Date().toISOString(), feedbackExamples: 0, validationTop1: 0.9, validationMrr: 0.9, stale: false },
        timings: { retrievalMs: 1, decisionMs: 1, totalMs: 2 },
        feedbackToken,
        usage,
        warnings: [],
      });
    }
    if (req.url === "/api/v1/auth/me" && req.method === "GET") {
      const auth = req.headers.authorization ?? "";
      if (auth === "Bearer sd_live_auth_good") {
        return send(200, {
          ok: true,
          key: { name: "Console Key", prefix: "sd_live_auth", scopes: ["route", "search", "read"], rateLimitPerMin: 240 },
          workspace: { name: "Demo workspace", slug: "demo", plan: "free" },
        });
      }
      return send(401, { error: { code: "invalid_api_key", message: "The API key is invalid or has been revoked." } });
    }
    if (req.url === "/api/v1/feedback" && req.method === "POST") {
      feedbackRequests += 1;
      const fbBody = JSON.parse(raw || "{}");
      if (feedbackRecordedIds.has(fbBody.routeId)) {
        return send(409, { error: { code: "duplicate", message: "Feedback was already recorded for this route." } });
      }
      feedbackRecordedIds.add(fbBody.routeId);
      feedbackBodies.push(fbBody);
      return send(200, {
        ok: true,
        routeId: feedbackToken,
        feedback: { id: "f", outcome: "solved", helpfulness: 5, legacy: "helpful", failureMode: null, correctSkillSlug: null },
        learning: { corrected: false, skillQuality: 0.65, trainExamples: 1 },
      });
    }
    send(404, { error: { code: "not_found", message: "not found" } });
  });
});

await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const port = server.address().port;
const mockEnv = makeEnv({ SKILLDESK_URL: `http://127.0.0.1:${port}` });
const complexTask = "Build a production-ready editorial portfolio website for an architecture studio with an asymmetric project index, strong typography and scroll storytelling";

try {
  const first = await runJson(["route", complexTask], mockEnv);
  ok("complex task reaches API", routeRequests === 1 && first.decision === "routed" && first.skill.slug === "test-skill" && first.cached !== true, `requests=${routeRequests}`);

  const second = await runJson(["route", `  ${complexTask.toUpperCase()}  `], mockEnv);
  ok("identical task served from local cache without API call", routeRequests === 1 && second.cached === true && second.cache.source === "local" && second.skill.slug === "test-skill", `requests=${routeRequests}`);

  const refreshed = await runJson(["route", complexTask, "--refresh"], mockEnv);
  ok("--refresh bypasses local cache", routeRequests === 2 && refreshed.cached !== true, `requests=${routeRequests}`);

  const forced = await runJson(["route", "hi", "--force"], mockEnv);
  ok("--force bypasses local gate", routeRequests === 3 && forced.decision === "routed", `requests=${routeRequests}`);

  const filtered = await runJson(["route", "fix it", "--category", "Debug & Fix"], mockEnv);
  ok("explicit filters bypass local gate", routeRequests === 4 && filtered.decision === "routed", `requests=${routeRequests}`);

  const withContext = await runJson(["route", "Help me", "--context", "Godot 4 enemy stops chasing after losing sight of the player; debug the state machine."], mockEnv);
  ok("short task with substantial context reaches API", routeRequests === 5 && withContext.decision === "routed", `requests=${routeRequests}`);

  const gateOff = await runJson(["route", "hi", "--no-cache"], makeEnv({ SKILLDESK_URL: `http://127.0.0.1:${port}`, SKILLDESK_GATE: "off" }));
  ok("SKILLDESK_GATE=off disables gate", routeRequests === 6 && gateOff.decision === "routed", `requests=${routeRequests}`);

  const noCache = await runJson(["route", complexTask, "--no-cache"], mockEnv);
  ok("--no-cache bypasses cache read", routeRequests === 7 && noCache.cached !== true, `requests=${routeRequests}`);

  // Feedback success marks cached entries; later cached route says feedback is not required.
  const fb1 = await runCli(["feedback", feedbackToken, "--outcome", "solved", "--rating", "5", "--would-reuse"], mockEnv);
  ok("feedback succeeds", fb1.status === 0 && fb1.stdout.includes("Feedback saved"), fb1.stdout.trim().slice(0, 90));
  const cachedAfterFeedback = await runJson(["route", complexTask], mockEnv);
  ok(
    "cached route after feedback sets required=false",
    cachedAfterFeedback.cached === true &&
      cachedAfterFeedback.usage.feedback.required === false &&
      cachedAfterFeedback.usage.feedback.alreadySubmitted === true &&
      cachedAfterFeedback.usage.instructions.some((line) => /already recorded/i.test(line)) &&
      !cachedAfterFeedback.usage.instructions.some((line) => /send the outcome feedback/i.test(line)),
    `required=${cachedAfterFeedback.usage.feedback.required}`,
  );

  const fb2 = await runCli(["feedback", feedbackToken, "--outcome", "solved", "--rating", "5"], mockEnv);
  ok("duplicate feedback exits 0 and is idempotent", fb2.status === 0 && fb2.stdout.includes("already recorded") && feedbackRequests === 2, fb2.stdout.trim());

  const stats = JSON.parse((await runCli(["stats", "--json"], mockEnv)).stdout);
  ok(
    "stats reflect gate skips, cache hits and API calls",
    stats.gateSkipped === 4 &&
      stats.cacheHits === 2 &&
      stats.apiCalls === 7 &&
      stats.feedbackSubmitted === 1 &&
      stats.feedbackDuplicates === 1 &&
      stats.estimatedApiCallsAvoided === stats.gateSkipped + stats.cacheHits,
    JSON.stringify({ skipped: stats.gateSkipped, hits: stats.cacheHits, api: stats.apiCalls, fb: stats.feedbackSubmitted, dup: stats.feedbackDuplicates }),
  );

  const cacheRaw = readFileSync(path.join(cacheDir, "routes.json"), "utf8");
  ok("local cache does not contain the API key", !cacheRaw.includes(apiKey), `${cacheRaw.length} bytes`);
  ok(
    "stats expose cache entry/byte usage",
    stats.cacheEntries >= 1 && stats.cacheMaxEntries === 200 && stats.cacheBytes > 0 && stats.cacheMaxBytes === 4 * 1024 * 1024,
    JSON.stringify({ entries: stats.cacheEntries, bytes: stats.cacheBytes }),
  );

  // CLI auth: validate a pasted console key, save it, reject invalid keys, and logout.
  const authUrl = `http://127.0.0.1:${port}`;
  const authGood = await runCli(["auth", "--url", authUrl, "--key", "sd_live_auth_good"], mockEnv);
  ok(
    "skilldesk auth validates and saves a console key",
    authGood.status === 0 &&
      authGood.stdout.includes("Authenticated as Console Key") &&
      authGood.stdout.includes("Demo workspace") &&
      !authGood.stdout.includes("sd_live_auth_good") &&
      JSON.parse(readFileSync(configPath, "utf8")).apiKey === "sd_live_auth_good" &&
      JSON.parse(readFileSync(configPath, "utf8")).url === authUrl,
    authGood.stdout.trim().split("\n")[0],
  );
  const authBad = await runCli(["auth", "--url", authUrl, "--key", "sd_live_wrong"], mockEnv);
  ok(
    "skilldesk auth rejects an invalid key and keeps the saved key",
    authBad.status === 1 &&
      authBad.stderr.includes("invalid or has been revoked") &&
      JSON.parse(readFileSync(configPath, "utf8")).apiKey === "sd_live_auth_good",
    authBad.stderr.trim(),
  );
  const logout = await runCli(["logout"], mockEnv);
  ok(
    "skilldesk logout removes the stored API key",
    logout.status === 0 && logout.stdout.includes("Signed out") && !JSON.parse(readFileSync(configPath, "utf8")).apiKey,
    logout.stdout.trim(),
  );

  const resetOut = await runCli(["stats", "--reset", "--json"], mockEnv);
  const afterReset = JSON.parse((await runCli(["stats", "--json"], mockEnv)).stdout);
  ok("stats --reset clears counters", resetOut.status === 0 && afterReset.routeCommands === 0 && afterReset.gateSkipped === 0, JSON.stringify({ route: afterReset.routeCommands }));

  // Quick feedback shortcuts map to outcomes, default ratings and corrections.
  const quickEnv = makeEnv({
    SKILLDESK_URL: `http://127.0.0.1:${port}`,
    SKILLDESK_CACHE_DIR: path.join(tmp, "cache-quick"),
  });
  const quickSolved = await runCli(["feedback", "22222222-2222-4222-8222-222222222222", "--quick", "solved"], quickEnv);
  const quickPartial = await runCli(["feedback", "33333333-3333-4333-8333-333333333333", "--quick", "partial"], quickEnv);
  const quickFailed = await runCli(
    ["feedback", "44444444-4444-4444-8444-444444444444", "--quick", "failed", "--correct", "test-skill"],
    quickEnv,
  );
  const solvedBody = feedbackBodies.find((body) => body.routeId === "22222222-2222-4222-8222-222222222222");
  const partialBody = feedbackBodies.find((body) => body.routeId === "33333333-3333-4333-8333-333333333333");
  const failedBody = feedbackBodies.find((body) => body.routeId === "44444444-4444-4444-8444-444444444444");
  ok(
    "feedback --quick maps solved/partial/failed with default ratings",
    quickSolved.status === 0 &&
      quickPartial.status === 0 &&
      quickFailed.status === 0 &&
      solvedBody?.outcome === "solved" &&
      solvedBody?.helpfulness === 5 &&
      partialBody?.outcome === "partially_solved" &&
      partialBody?.helpfulness === 3 &&
      failedBody?.outcome === "not_solved" &&
      failedBody?.helpfulness === 2,
    JSON.stringify({ solved: solvedBody?.outcome, partial: partialBody?.outcome, failed: failedBody?.outcome }),
  );
  ok(
    "feedback --quick forwards correction slug",
    failedBody?.correctSkillSlug === "test-skill",
    `correct=${failedBody?.correctSkillSlug}`,
  );

  // Cache normalization folds case, umlauts/diacritics and sharp ß.
  const normDir = path.join(tmp, "cache-norm");
  const normEnv = makeEnv({ SKILLDESK_URL: `http://127.0.0.1:${port}`, SKILLDESK_CACHE_DIR: normDir });
  const beforeNorm = routeRequests;
  const norm1 = await runJson(["route", "Prüfe die Architektur der Anwendung"], normEnv);
  const norm2 = await runJson(["route", "prufe die architektur der anwendung"], normEnv);
  ok(
    "local cache folds umlauts and case",
    routeRequests === beforeNorm + 1 && norm1.cached !== true && norm2.cached === true,
    `requests=${routeRequests - beforeNorm} cached=${norm2.cached}`,
  );

  // Cache limits: max entries and byte budget prune oldest entries without breaking routing.
  const limitsDir = path.join(tmp, "cache-limits");
  const limitsEnv = makeEnv({
    SKILLDESK_URL: `http://127.0.0.1:${port}`,
    SKILLDESK_CACHE_DIR: limitsDir,
    SKILLDESK_CACHE_MAX_ENTRIES: "2",
    SKILLDESK_CACHE_MAX_BYTES: "100000",
  });
  for (const suffix of ["alpha", "beta", "gamma"]) {
    await runJson(["route", `${complexTask} ${suffix}`], limitsEnv);
  }
  const limitsFile = JSON.parse(readFileSync(path.join(limitsDir, "routes.json"), "utf8"));
  const limitEntries = Object.values(limitsFile.entries);
  ok(
    "cache max entries keeps newest entries",
    limitEntries.length === 2 &&
      limitEntries.some((entry) => entry.result.skill.content.includes("gamma")) &&
      !limitEntries.some((entry) => entry.result.skill.content.includes("alpha")),
    `entries=${limitEntries.length}`,
  );

  const bytesDir = path.join(tmp, "cache-bytes");
  const bytesEnv = makeEnv({
    SKILLDESK_URL: `http://127.0.0.1:${port}`,
    SKILLDESK_CACHE_DIR: bytesDir,
    SKILLDESK_CACHE_MAX_ENTRIES: "10",
    SKILLDESK_CACHE_MAX_BYTES: "4096",
  });
  for (const suffix of ["one", "two", "three"]) {
    await runJson(["route", `${complexTask} ${suffix}`], bytesEnv);
  }
  const bytesRaw = readFileSync(path.join(bytesDir, "routes.json"), "utf8");
  const bytesEntries = Object.values(JSON.parse(bytesRaw).entries);
  ok(
    "cache byte cap prunes oldest entries",
    Buffer.byteLength(bytesRaw) <= 4096 && bytesEntries.length >= 1 && bytesEntries.length < 3,
    `bytes=${Buffer.byteLength(bytesRaw)} entries=${bytesEntries.length}`,
  );

  // Expired entries are ignored/pruned lazily on read.
  const expiredDir = path.join(tmp, "cache-expired");
  mkdirSync(expiredDir, { recursive: true });
  writeFileSync(
    path.join(expiredDir, "routes.json"),
    JSON.stringify({
      version: 2,
      entries: {
        expired: { createdAt: 1, expiresAt: 1, result: { decision: "skipped" } },
        live: { createdAt: Date.now(), expiresAt: Date.now() + 60000, result: { decision: "skipped" } },
      },
    }),
  );
  const expiredStats = JSON.parse((await runCli(["stats", "--json"], makeEnv({ SKILLDESK_CACHE_DIR: expiredDir }))).stdout);
  ok("expired cache entries are ignored on read", expiredStats.cacheEntries === 1, `entries=${expiredStats.cacheEntries}`);
} finally {
  server.close();
  rmSync(tmp, { recursive: true, force: true });
}

console.log(`\n${passed} checks passed.`);
