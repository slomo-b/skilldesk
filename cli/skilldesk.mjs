#!/usr/bin/env node
/**
 * SkillDesk CLI — routes tasks to the best skill, searches the library and
 * installs skills for local agents. Zero dependencies (Node.js 20+).
 *
 * Config resolution: flags > env (SKILLDESK_URL, SKILLDESK_API_KEY) > ~/.config/skilldesk/config.json
 */
import { createHash } from "node:crypto";
import readline from "node:readline";
import { chmodSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

import { runAgentSetup } from "./agent-setup.mjs";
import { evaluateGate, GATE_VERSION } from "./gate.mjs";

const VERSION = "2.4.2";
const CACHE_VERSION = 2;
const DEFAULT_CACHE_TTL_SECONDS = 21600;
const DEFAULT_CACHE_MAX_ENTRIES = 200;
const DEFAULT_CACHE_MAX_BYTES = 4 * 1024 * 1024;
const CONFIG_PATH = process.env.SKILLDESK_CONFIG || path.join(os.homedir(), ".config", "skilldesk", "config.json");
const useColor = process.stdout.isTTY && !process.env.NO_COLOR;
const c = {
  bold: (s) => (useColor ? `\x1b[1m${s}\x1b[0m` : s),
  dim: (s) => (useColor ? `\x1b[2m${s}\x1b[0m` : s),
  green: (s) => (useColor ? `\x1b[32m${s}\x1b[0m` : s),
  yellow: (s) => (useColor ? `\x1b[33m${s}\x1b[0m` : s),
  red: (s) => (useColor ? `\x1b[31m${s}\x1b[0m` : s),
  cyan: (s) => (useColor ? `\x1b[36m${s}\x1b[0m` : s),
};

const VALUE_FLAGS = new Set([
  "top", "context", "category", "domain", "tag", "tool", "risk", "limit", "mode", "print", "dir", "note", "role", "url", "key",
  "install", "outcome", "rating", "helpfulness", "accuracy", "actionability", "completeness", "clarity", "failure-mode", "correct",
  "improvement", "agent", "model", "agent-version", "duration-ms", "steps", "tool-calls", "tokens", "retries",
  "quick",
  "threshold", "cache-ttl", "gate", "min-gate-score",
]);

function readConfig() {
  try {
    return JSON.parse(readFileSync(CONFIG_PATH, "utf8"));
  } catch {
    return {};
  }
}

function writeConfig(config) {
  mkdirSync(path.dirname(CONFIG_PATH), { recursive: true, mode: 0o700 });
  writeFileSync(CONFIG_PATH, `${JSON.stringify(config, null, 2)}\n`, { mode: 0o600 });
  try {
    chmodSync(CONFIG_PATH, 0o600);
  } catch {
    // best effort on non-POSIX filesystems
  }
}

function resolveConfig() {
  const file = readConfig();
  const ttlRaw = Number(file.cacheTtlSeconds);
  const gateRaw = Number(file.minGateScore);
  return {
    url: (process.env.SKILLDESK_URL || file.url || "http://localhost:3000").replace(/\/+$/, ""),
    apiKey: process.env.SKILLDESK_API_KEY || file.apiKey || "",
    gate: file.gate !== false,
    cacheTtlSeconds: Number.isFinite(ttlRaw) ? Math.max(0, Math.trunc(ttlRaw)) : DEFAULT_CACHE_TTL_SECONDS,
    minGateScore: Number.isFinite(gateRaw) ? gateRaw : undefined,
  };
}

function parseFlags(argv) {
  const positional = [];
  const flags = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--") {
      positional.push(...argv.slice(i + 1));
      break;
    }
    if (arg.startsWith("--")) {
      const eq = arg.indexOf("=");
      if (eq !== -1) {
        flags[arg.slice(2, eq)] = arg.slice(eq + 1);
        continue;
      }
      const name = arg.slice(2);
      const next = argv[i + 1];
      if (next !== undefined && !next.startsWith("--") && VALUE_FLAGS.has(name)) {
        flags[name] = next;
        i += 1;
      } else {
        flags[name] = true;
      }
    } else {
      positional.push(arg);
    }
  }
  return { positional, flags };
}

function fail(message) {
  console.error(c.red(`Error: ${message}`));
  process.exit(1);
}

function buildUrl(base, pathname, query) {
  const target = new URL(`${base}${pathname}`);
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") target.searchParams.set(key, String(value));
    }
  }
  return target;
}

async function request(pathname, { method = "GET", body, query, throwOnError = false, acceptStatuses = [] } = {}) {
  const { url, apiKey } = resolveConfig();
  if (!apiKey) fail("No API key configured. Set SKILLDESK_API_KEY or run `skilldesk config --key sd_live_...`.");
  let response;
  try {
    response = await fetch(buildUrl(url, pathname, query), {
      method,
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "x-skilldesk-client": "cli",
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (error) {
    const message = `API not reachable at ${url}: ${error?.cause?.code || error?.message || error}`;
    if (throwOnError) throw new Error(message);
    fail(message);
  }
  const text = await response.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { raw: text };
  }
  if (!response.ok && !acceptStatuses.includes(response.status)) {
    const message = data?.error?.message || `HTTP ${response.status}`;
    const code = data?.error?.code ? ` [${data.error.code}]` : "";
    const details = Array.isArray(data?.error?.details)
      ? `\n${data.error.details.map((d) => `  - ${d.path || "?"}: ${d.message}`).join("\n")}`
      : "";
    if (throwOnError) throw new Error(`${message}${code}${details}`);
    fail(`${message}${code}${details}`);
  }
  return data;
}

function pct(value) {
  return `${Math.round((Number(value) || 0) * 100)}%`;
}

// ---------------------------------------------------------------------------
// Local route cache + stats (best effort, never stores API keys)
// ---------------------------------------------------------------------------

function cachePaths() {
  const dir = process.env.SKILLDESK_CACHE_DIR || path.join(process.env.XDG_CACHE_HOME || path.join(os.homedir(), ".cache"), "skilldesk");
  return { dir, routes: path.join(dir, "routes.json"), stats: path.join(dir, "stats.json") };
}

function readJsonFile(file, fallback) {
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch {
    return fallback;
  }
}

function writeJsonAtomic(file, value) {
  try {
    mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
    const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
    writeFileSync(tmp, `${JSON.stringify(value)}\n`, { mode: 0o600 });
    try {
      renameSync(tmp, file);
    } catch {
      writeFileSync(file, `${JSON.stringify(value)}\n`, { mode: 0o600 });
    }
  } catch {
    // Local caching and stats are best effort; never break routing.
  }
}

function stableStringify(value) {
  if (Array.isArray(value)) return `[${value.map((item) => stableStringify(item)).join(",")}]`;
  if (value && typeof value === "object") {
    return `{${Object.keys(value)
      .sort()
      .filter((key) => value[key] !== undefined)
      .map((key) => `${JSON.stringify(key)}:${stableStringify(value[key])}`)
      .join(",")}}`;
  }
  return JSON.stringify(value);
}

function collapseText(value) {
  return String(value ?? "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/ß/g, "ss")
    .replace(/[’‘`´]/g, "'")
    .replace(/\s+/g, " ")
    .replace(/\s+([,.;:!?])/g, "$1")
    .trim();
}

function resolveCacheLimits() {
  const entriesRaw = Number(process.env.SKILLDESK_CACHE_MAX_ENTRIES);
  const bytesRaw = Number(process.env.SKILLDESK_CACHE_MAX_BYTES);
  const maxEntries = Number.isFinite(entriesRaw) && entriesRaw >= 1 ? Math.trunc(entriesRaw) : DEFAULT_CACHE_MAX_ENTRIES;
  const maxBytes = Number.isFinite(bytesRaw) && bytesRaw >= 512 ? Math.trunc(bytesRaw) : DEFAULT_CACHE_MAX_BYTES;
  return { maxEntries, maxBytes };
}

function resolveCacheTtl(flags, config) {
  const raw = flags["cache-ttl"] ?? process.env.SKILLDESK_CACHE_TTL ?? config.cacheTtlSeconds;
  const ttl = Number(raw);
  if (!Number.isFinite(ttl)) return DEFAULT_CACHE_TTL_SECONDS;
  return Math.max(0, Math.trunc(ttl));
}

function routeCacheKey(config, body) {
  const keyHash = createHash("sha256").update(config.apiKey).digest("hex").slice(0, 16);
  const normalizedBody = {
    task: collapseText(body.task),
    context: body.context ? collapseText(body.context) : undefined,
    topK: body.topK ?? 3,
    includeContent: body.includeContent !== false,
    filters: body.filters ?? null,
  };
  return createHash("sha256").update(stableStringify({ v: CACHE_VERSION, url: config.url, key: keyHash, body: normalizedBody })).digest("hex");
}

function readRouteCache() {
  const raw = readJsonFile(cachePaths().routes, null);
  if (!raw || raw.version !== CACHE_VERSION || typeof raw.entries !== "object" || raw.entries === null) {
    return { version: CACHE_VERSION, entries: {} };
  }
  const now = Date.now();
  const entries = {};
  for (const [key, entry] of Object.entries(raw.entries)) {
    if (!entry || !entry.result) continue;
    if (entry.expiresAt && entry.expiresAt <= now) continue;
    entries[key] = entry;
  }
  return { version: CACHE_VERSION, entries };
}

function writeRouteCache(cache) {
  const now = Date.now();
  const limits = resolveCacheLimits();
  const live = Object.entries(cache.entries || {})
    .filter(([, entry]) => entry && entry.result && (!entry.expiresAt || entry.expiresAt > now))
    .sort((a, b) => (b[1].createdAt || 0) - (a[1].createdAt || 0));
  const entries = {};
  let usedBytes = 64; // JSON envelope overhead
  let count = 0;
  for (const [key, entry] of live) {
    if (count >= limits.maxEntries) break;
    const entryBytes = Buffer.byteLength(JSON.stringify(key), "utf8") + Buffer.byteLength(JSON.stringify(entry), "utf8") + 2;
    if (usedBytes + entryBytes > limits.maxBytes) continue;
    entries[key] = entry;
    usedBytes += entryBytes;
    count += 1;
  }
  writeJsonAtomic(cachePaths().routes, { version: CACHE_VERSION, entries });
}

function adjustCachedResult(result, entry) {
  const out = JSON.parse(JSON.stringify(result));
  out.cached = true;
  out.cache = {
    hit: true,
    source: "local",
    ageMs: Math.max(0, Date.now() - (entry.createdAt || Date.now())),
    expiresAt: new Date(entry.expiresAt || Date.now()).toISOString(),
  };
  if (entry.feedbackSubmittedAt && out.usage?.feedback) {
    out.usage.feedback.required = false;
    out.usage.feedback.alreadySubmitted = true;
    if (Array.isArray(out.usage.instructions)) {
      const kept = out.usage.instructions.filter((line) => !/feedback/i.test(String(line)));
      kept.push("Feedback for this cached route was already recorded. Do not send it again.");
      out.usage.instructions = kept;
    }
  }
  return out;
}

function statsDefaults() {
  return {
    version: 1,
    routeCommands: 0,
    gateSkipped: 0,
    cacheHits: 0,
    apiCalls: 0,
    serverCacheHits: 0,
    feedbackSubmitted: 0,
    feedbackDuplicates: 0,
    byReason: {},
    lastUpdated: null,
  };
}

function readStats() {
  const raw = readJsonFile(cachePaths().stats, null);
  const base = statsDefaults();
  if (!raw || typeof raw !== "object") return base;
  return {
    ...base,
    ...raw,
    byReason: raw.byReason && typeof raw.byReason === "object" ? raw.byReason : {},
  };
}

function updateStats(updater) {
  const stats = readStats();
  updater(stats);
  stats.lastUpdated = new Date().toISOString();
  writeJsonAtomic(cachePaths().stats, stats);
}

function markFeedbackInCache(routeId) {
  if (!routeId) return;
  const cache = readRouteCache();
  let changed = false;
  for (const entry of Object.values(cache.entries)) {
    if (entry?.result?.feedbackToken === routeId && !entry.feedbackSubmittedAt) {
      entry.feedbackSubmittedAt = Date.now();
      changed = true;
    }
  }
  if (changed) writeRouteCache(cache);
}

function buildSkippedResult(gate, elapsedMs) {
  return {
    requestId: null,
    decision: "skipped",
    routed: false,
    confidence: 0,
    margin: 0,
    skill: null,
    alternatives: [],
    reason: gate.summary,
    signals: {
      mode: "local_gate",
      modelClassProbability: null,
      retrievalScore: 0,
      matchedTerms: [],
      matchedConcepts: [],
      matchedFields: [],
      candidatesEvaluated: 0,
    },
    model: null,
    timings: { retrievalMs: 0, decisionMs: elapsedMs, totalMs: elapsedMs },
    feedbackToken: null,
    usage: {
      version: "2027-01",
      next: "proceed_without_skill",
      instructions: [
        "No skill needed for this task. Proceed with your own tools and judgment.",
        "Do not send feedback for a skipped task.",
      ],
      feedback: {
        required: false,
        when: "skipped tasks are not routed",
        endpoint: "",
        url: "",
        routeId: null,
        schemaVersion: 2,
        fields: {},
        example: null,
      },
    },
    warnings: [],
    skipped: true,
    gate: {
      version: gate.version,
      score: gate.score,
      threshold: gate.threshold,
      reason: gate.reason,
      summary: gate.summary,
      matched: gate.matched,
      elapsedMs: gate.elapsedMs,
    },
  };
}

function printRouteHuman(result, { showContent = true } = {}) {
  const color = result.decision === "routed" ? c.green : result.decision === "review" ? c.yellow : c.red;
  const label = result.decision === "routed" ? "routed" : result.decision === "review" ? "review" : "no match";
  console.log("");
  console.log(`${c.bold("SkillDesk")} ${c.dim(`· ${label} · ${pct(result.confidence)} confidence`)}`);
  if (result.cached) console.log(c.dim(`  cached result (${Math.round((result.cache?.ageMs ?? 0) / 1000)}s old, no new API route consumed)`));
  if (result.warnings?.length) for (const warning of result.warnings) console.log(c.yellow(`! ${warning}`));
  console.log("");
  if (result.skill) {
    console.log(`${color(c.bold(result.skill.name))}  ${c.dim(result.skill.slug)}`);
    console.log(`${c.dim(`${result.skill.taskType} · ${result.skill.domain}`)}  ${result.skill.tags.slice(0, 5).map((t) => `#${t}`).join(" ")}`);
    console.log("");
    console.log(result.reason);
  } else {
    console.log(color(c.bold("No matching skill")));
    console.log(result.reason);
  }
  if (result.alternatives?.length) {
    console.log("");
    console.log(c.dim("Alternatives:"));
    for (const alt of result.alternatives.slice(0, 4)) {
      console.log(`  ${pct(alt.confidence).padStart(5)}  ${alt.name} ${c.dim(`(${alt.slug} · ${alt.taskType})`)}`);
    }
  }
  const t = result.timings;
  console.log(
    c.dim(
      `\n${result.signals.candidatesEvaluated} candidates · model ${result.model?.version ?? "retrieval fallback"} · ${t.totalMs} ms (retrieval ${t.retrievalMs} ms, decision ${t.decisionMs} ms)`,
    ),
  );
  console.log(c.dim(`Route ID: ${result.feedbackToken}`));
  if (result.usage) {
    console.log(c.dim("\nNext step"));
    for (const line of result.usage.instructions ?? []) console.log(`  - ${line}`);
    const example = result.usage.feedback?.example;
    if (example && result.usage.feedback?.required !== false) {
      const { routeId: _routeId, ...feedbackFields } = example;
      console.log(c.dim("\nReport the outcome after finishing:"));
      console.log(`  skilldesk feedback ${result.feedbackToken} ${feedbackArgsFromExample(feedbackFields)}`);
    }
  }
  if (showContent && result.skill?.content) {
    console.log(`\n${"-".repeat(72)}\n`);
    console.log(result.skill.content);
  }
  console.log("");
}

function feedbackArgsFromExample(example) {
  const args = [];
  if (example.outcome) args.push(`--outcome ${example.outcome}`);
  if (example.helpfulness) args.push(`--rating ${example.helpfulness}`);
  if (example.failureMode) args.push(`--failure-mode ${example.failureMode}`);
  if (example.wouldReuse === true) args.push("--would-reuse");
  if (example.note) args.push(`--note ${JSON.stringify(example.note)}`);
  return args.join(" ");
}

function optionalFilters(flags) {
  const filters = {};
  if (flags.category) filters.category = flags.category;
  if (flags.domain) filters.domain = flags.domain;
  if (flags.tag) filters.tags = [flags.tag];
  if (flags.tool) filters.tools = [flags.tool];
  if (flags.risk) filters.risks = String(flags.risk).split(",").map((r) => r.trim()).filter(Boolean);
  return Object.keys(filters).length > 0 ? filters : undefined;
}

async function outputRouteResult(result, printMode, flags) {
  if (printMode === "json") {
    console.log(JSON.stringify(result, null, 2));
    return;
  }
  if (printMode === "slug") {
    if (!result.skill) {
      process.exitCode = 2;
      return;
    }
    console.log(result.skill.slug);
    return;
  }
  if (printMode === "skill") {
    if (!result.skill) {
      console.error(result.reason);
      process.exitCode = 2;
      return;
    }
    console.log(result.skill.content ?? "(no content included; remove --no-content)");
    return;
  }
  printRouteHuman(result, { showContent: !flags["no-content"] });
  if (flags.install) {
    if (result.skill) await installSkill(result.skill.slug, typeof flags.install === "string" ? flags.install : flags.dir, { quiet: false });
    else console.error(c.yellow("Nothing installed: no skill was selected."));
  }
}

async function cmdRoute(argv) {
  const started = performance.now();
  const { positional, flags } = parseFlags(argv);
  const task = positional.join(" ").trim();
  if (!task) fail('Provide a task: skilldesk route "Describe the work your agent should do"');
  const config = resolveConfig();
  const body = { task, includeContent: !flags["no-content"] };
  if (flags.context) body.context = flags.context;
  if (flags.top) body.topK = Number(flags.top);
  const filters = optionalFilters(flags);
  if (filters) body.filters = filters;
  const printMode = flags.print || (flags.json ? "json" : flags.slug ? "slug" : flags.skill ? "skill" : "human");

  // 1. Local gate: simple tasks are answered locally and never reach the API.
  const gateEnabled = !flags.force && !flags["no-gate"] && config.gate && process.env.SKILLDESK_GATE !== "off";
  if (gateEnabled && !filters) {
    const thresholdRaw = flags.threshold ?? process.env.SKILLDESK_GATE_THRESHOLD ?? config.minGateScore;
    const gate = evaluateGate(task, { context: typeof flags.context === "string" ? flags.context : undefined, threshold: thresholdRaw });
    if (!gate.shouldRoute) {
      const elapsedMs = Math.round((performance.now() - started) * 100) / 100;
      const result = buildSkippedResult(gate, elapsedMs);
      updateStats((stats) => {
        stats.routeCommands += 1;
        stats.gateSkipped += 1;
        stats.byReason[gate.reason] = (stats.byReason[gate.reason] ?? 0) + 1;
      });
      if (printMode === "json") {
        console.log(JSON.stringify(result, null, 2));
        return;
      }
      if (printMode === "slug" || printMode === "skill") {
        process.exitCode = 2;
        return;
      }
      console.log(c.dim(`SkillDesk · skipped · ${gate.summary}`));
      return;
    }
  }

  // 2. Local route cache: identical task + context + filters within TTL reuse the previous response.
  const ttl = resolveCacheTtl(flags, config);
  const cacheEnabled = ttl > 0 && !flags["no-cache"];
  const cacheKey = cacheEnabled ? routeCacheKey(config, body) : null;
  if (cacheEnabled && !flags.refresh) {
    const cache = readRouteCache();
    const entry = cache.entries[cacheKey];
    if (entry && entry.result && (!entry.expiresAt || entry.expiresAt > Date.now())) {
      const result = adjustCachedResult(entry.result, entry);
      updateStats((stats) => {
        stats.routeCommands += 1;
        stats.cacheHits += 1;
      });
      await outputRouteResult(result, printMode, flags);
      return;
    }
  }

  // 3. Network route.
  const result = await request("/api/v1/route", { method: "POST", body });
  const serverCached = Boolean(result?.cached);
  updateStats((stats) => {
    stats.routeCommands += 1;
    stats.apiCalls += 1;
    if (serverCached) stats.serverCacheHits += 1;
  });
  if (cacheEnabled && result && typeof result.decision === "string") {
    const cache = readRouteCache();
    const now = Date.now();
    const stored = JSON.parse(JSON.stringify(result));
    delete stored.cached;
    delete stored.cache;
    cache.entries[cacheKey] = {
      createdAt: now,
      expiresAt: now + ttl * 1000,
      result: stored,
    };
    writeRouteCache(cache);
  }
  await outputRouteResult(result, printMode, flags);
}

async function cmdSearch(argv) {
  const { positional, flags } = parseFlags(argv);
  const q = positional.join(" ").trim();
  if (!q) fail('Provide a search query: skilldesk search "docker hardening"');
  const data = await request("/api/v1/search", {
    query: { q, limit: flags.limit || 8, mode: flags.mode, category: flags.category, domain: flags.domain, tag: flags.tag, tool: flags.tool, risk: flags.risk },
  });
  if (flags.json) {
    console.log(JSON.stringify(data, null, 2));
    return;
  }
  console.log(c.dim(`${data.total} results · ${data.tookMs} ms · ${data.mode}${data.interpreted.concepts.length ? ` · concepts: ${data.interpreted.concepts.join(", ")}` : ""}\n`));
  for (const item of data.results) {
    console.log(`${String(item.rank).padStart(2)}. ${c.bold(item.name)}  ${c.dim(item.slug)}  ${c.cyan(item.score.toFixed(3))}`);
    console.log(`    ${c.dim(`${item.taskType} · ${item.domain}`)} · ${item.summary.slice(0, 140)}${item.summary.length > 140 ? "…" : ""}`);
  }
}

async function cmdGet(argv) {
  const { positional, flags } = parseFlags(argv);
  const slug = positional[0];
  if (!slug) fail("Provide a skill slug: skilldesk get <slug>");
  const skill = await request(`/api/v1/skills/${encodeURIComponent(slug)}`, { query: { includeArchived: flags["include-archived"] ? "true" : undefined } });
  if (flags.json) {
    console.log(JSON.stringify(skill, null, 2));
    return;
  }
  if (flags.meta) {
    const { content: _content, ...meta } = skill;
    console.log(JSON.stringify(meta, null, 2));
    return;
  }
  console.log(skill.content ?? "");
}

function yamlString(value) {
  return JSON.stringify(String(value ?? ""));
}

function skillToMarkdown(skill) {
  return [
    "---",
    `name: ${yamlString(skill.name)}`,
    `slug: ${yamlString(skill.slug)}`,
    `category: ${yamlString(skill.taskType || skill.category)}`,
    `domain: ${yamlString(skill.domain)}`,
    `summary: ${yamlString(skill.summary)}`,
    `whenToUse: ${yamlString(skill.whenToUse || "")}`,
    `whenNotToUse: ${yamlString(skill.whenNotToUse || "")}`,
    `tags: [${(skill.tags || []).map(yamlString).join(", ")}]`,
    `tools: [${(skill.tools || []).map(yamlString).join(", ")}]`,
    `triggers: [${(skill.triggers || []).map(yamlString).join(", ")}]`,
    `examples: ${JSON.stringify(skill.examples || [])}`,
    `riskLevel: ${yamlString(skill.riskLevel || "low")}`,
    `version: ${yamlString(skill.version || "1.0.0")}`,
    `author: ${skill.author ? yamlString(skill.author) : "null"}`,
    `license: ${skill.license ? yamlString(skill.license) : "null"}`,
    ...(skill.sourceUrl ? [`sourceUrl: ${yamlString(skill.sourceUrl)}`] : []),
    ...(skill.sourceRepo ? [`sourceRepo: ${yamlString(skill.sourceRepo)}`] : []),
    `source: ${yamlString(skill.source || "api")}`,
    "---",
    "",
    skill.content || "",
    "",
  ].join("\n");
}

async function installSkill(slug, dir, { quiet = false } = {}) {
  const skill = await request(`/api/v1/skills/${encodeURIComponent(slug)}`);
  const targetRoot = path.resolve(dir || path.join(process.cwd(), ".skills"));
  const targetDir = path.join(targetRoot, skill.slug);
  mkdirSync(targetDir, { recursive: true });
  const targetFile = path.join(targetDir, "SKILL.md");
  writeFileSync(targetFile, skillToMarkdown(skill), "utf8");
  if (!quiet) {
    console.log(c.green(`Installed: ${targetFile}`));
    if (skill.sourceUrl) console.log(c.dim(`Source: ${skill.sourceUrl} · License: ${skill.license || "see source"}`));
    console.log(c.dim(`For agents: keep SKILL.md in .skills/${skill.slug}/ or reference the path from AGENTS.md / CLAUDE.md.`));
  }
  return targetFile;
}

async function cmdInstall(argv) {
  const { positional, flags } = parseFlags(argv);
  const slug = positional[0];
  if (!slug) fail("Provide a skill slug: skilldesk install <slug> [--dir .skills]");
  await installSkill(slug, flags.dir, { quiet: false });
}

function integerFlag(value) {
  const n = Number(value);
  return Number.isFinite(n) ? Math.trunc(n) : undefined;
}

async function cmdFeedback(argv) {
  const { positional, flags } = parseFlags(argv);
  const routeId = positional[0];
  if (!routeId) fail("Provide a route ID: skilldesk feedback <routeId> --outcome solved --rating 5");
  const body = { routeId };
  let hasExplicit = false;

  if (flags.outcome || flags.quick) {
    const quickMap = { solved: "solved", partial: "partially_solved", partially_solved: "partially_solved", failed: "not_solved", not_solved: "not_solved", abandoned: "abandoned" };
    const rawOutcome = flags.outcome ?? quickMap[String(flags.quick).toLowerCase()];
    if (!rawOutcome) fail("Use --quick solved|partial|failed|abandoned (or --outcome solved|partially_solved|not_solved|abandoned).");
    body.outcome = String(rawOutcome);
    hasExplicit = true;
    const defaultRating = { solved: 5, partially_solved: 3, not_solved: 2, abandoned: 1 }[body.outcome] ?? 3;
    const rating = flags.rating ?? flags.helpfulness;
    body.helpfulness = rating !== undefined ? integerFlag(rating) : defaultRating;
  } else if (flags.helpful) {
    body.helpful = true;
    hasExplicit = true;
  } else if (flags["not-helpful"]) {
    body.helpful = false;
    hasExplicit = true;
  } else if (flags.wrong) {
    body.helpful = false;
    body.correctSkillSlug = flags.wrong;
    hasExplicit = true;
  }
  if (!hasExplicit) fail("Provide --quick <solved|partial|failed|abandoned> or --outcome <solved|partially_solved|not_solved|abandoned> --rating 1-5 (or legacy --helpful / --not-helpful / --wrong <slug>).");
  for (const key of ["accuracy", "actionability", "completeness", "clarity"]) {
    if (flags[key] !== undefined) body[key] = integerFlag(flags[key]);
  }
  if (flags.correct) body.correctSkillSlug = flags.correct;
  if (flags["failure-mode"]) body.failureMode = flags["failure-mode"];
  if (flags["would-reuse"]) body.wouldReuse = true;
  if (flags["no-reuse"]) body.wouldReuse = false;
  if (flags.note) body.note = flags.note;
  if (flags.improvement) body.improvement = flags.improvement;
  const agent = {};
  if (flags.agent) agent.name = flags.agent;
  if (flags.model) agent.model = flags.model;
  if (flags["agent-version"]) agent.version = flags["agent-version"];
  if (Object.keys(agent).length > 0) body.agent = agent;
  const execution = {};
  if (flags["duration-ms"] !== undefined) execution.durationMs = integerFlag(flags["duration-ms"]);
  if (flags.steps !== undefined) execution.steps = integerFlag(flags.steps);
  if (flags["tool-calls"] !== undefined) execution.toolCalls = integerFlag(flags["tool-calls"]);
  if (flags.tokens !== undefined) execution.tokens = integerFlag(flags.tokens);
  if (flags.retries !== undefined) execution.retries = integerFlag(flags.retries);
  if (Object.keys(execution).length > 0) body.execution = execution;

  const result = await request("/api/v1/feedback", { method: "POST", body, acceptStatuses: [409] });
  if (result?.error?.code === "duplicate") {
    markFeedbackInCache(routeId);
    updateStats((stats) => {
      stats.feedbackDuplicates += 1;
    });
    console.log(c.yellow("Feedback was already recorded for this route — nothing to do."));
    return;
  }
  if (result?.ok === false || result?.error) {
    fail(result?.error?.message || "Feedback could not be saved.");
  }
  markFeedbackInCache(routeId);
  updateStats((stats) => {
    stats.feedbackSubmitted += 1;
  });
  console.log(c.green(`Feedback saved: ${result.feedback.outcome} · helpfulness ${result.feedback.helpfulness}/5 (${result.feedback.legacy})`));
  if (result.learning?.corrected) console.log(c.dim("Correction recorded as a high-weight training example for the correct skill."));
  if (result.learning?.skillQuality !== null && result.learning?.skillQuality !== undefined) console.log(c.dim(`Updated skill quality: ${(result.learning.skillQuality * 100).toFixed(1)}%`));
}

function collectSkillFiles(inputPath) {
  const stat = statSync(inputPath);
  if (stat.isFile()) return [inputPath];
  const out = [];
  for (const entry of readdirSync(inputPath, { withFileTypes: true })) {
    const full = path.join(inputPath, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "node_modules" || entry.name === ".git") continue;
      out.push(...collectSkillFiles(full));
    } else if (entry.isFile() && entry.name.toLowerCase() === "skill.md") {
      out.push(full);
    }
  }
  return out.sort();
}

async function cmdIngest(argv) {
  const { positional, flags } = parseFlags(argv);
  const target = positional[0];
  if (!target) fail("Provide a file or folder: skilldesk ingest ./my-skill/SKILL.md");
  if (!existsSync(target)) fail(`Path does not exist: ${target}`);
  const files = collectSkillFiles(target);
  if (files.length === 0) fail("No SKILL.md files found.");
  let created = 0;
  let updated = 0;
  const failures = [];
  for (const file of files) {
    const markdown = readFileSync(file, "utf8");
    try {
      const result = await request("/api/v1/skills", { method: "POST", body: { markdown }, throwOnError: true });
      if (result.created) created += 1;
      else updated += 1;
      if (!flags.json) console.log(`${result.created ? "+" : "~"} ${result.skill.slug} ${c.dim(`(${path.relative(path.dirname(target), file) || path.basename(file)})`)}`);
    } catch (error) {
      failures.push({ file, error: error instanceof Error ? error.message : String(error) });
    }
  }
  if (failures.length > 0) {
    console.error(c.red(`${failures.length} skill(s) failed:`));
    for (const failure of failures) console.error(`  - ${failure.file}: ${failure.error}`);
    process.exitCode = 1;
  }
  if (flags.json) console.log(JSON.stringify({ total: files.length, created, updated, failed: failures.length }, null, 2));
  else console.log(`\n${files.length} file(s): ${created} created, ${updated} updated, ${failures.length} failed.`);
}

async function cmdTrain(argv) {
  const { flags } = parseFlags(argv);
  if (!flags.json) console.log(c.yellow("Training is running. With ~900 skills this takes about 1-2 minutes."));
  const result = await request("/api/v1/models/train", { method: "POST" });
  if (flags.json) {
    console.log(JSON.stringify(result, null, 2));
    return;
  }
  const m = result.metrics;
  console.log(c.green(`Model ${result.version} is active (${result.skillCount} classes, ${(result.durationMs / 1000).toFixed(1)}s).`));
  console.log(`Validation: Top-1 ${pct(m.validation.top1)} · Top-3 ${pct(m.validation.top3)} · MRR ${m.validation.mrr.toFixed(3)} · LogLoss ${m.validation.logLoss.toFixed(3)}`);
  console.log(c.dim(`Training examples: ${m.train.examples} · feedback examples: ${result.feedbackExamples}`));
}

async function cmdModels(argv) {
  const { flags } = parseFlags(argv);
  const data = await request("/api/v1/models");
  if (flags.json) {
    console.log(JSON.stringify(data, null, 2));
    return;
  }
  if (!data.active) {
    console.log(c.yellow("No active decision model yet. The retrieval fallback is active."));
    return;
  }
  const m = data.active;
  console.log(c.bold(`Active model: ${m.version}`) + (m.stale ? c.yellow(" (stale: library changed)") : c.green(" (current)")));
  console.log(`  Classes: ${m.classCount} · library revision: ${m.libraryRevision} · feedback examples: ${m.feedbackExamples} · size: ${(m.sizeBytes / 1024).toFixed(0)} KB`);
  const v = m.metrics?.validation;
  if (v) console.log(`  Validation: Top-1 ${pct(v.top1)} · Top-3 ${pct(v.top3)} · MRR ${Number(v.mrr).toFixed(3)}`);
  console.log(c.dim(`  Trained: ${m.activatedAt ? new Date(m.activatedAt).toLocaleString("en-GB") : "-"}`));
}

function promptLine(question) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer);
    });
  });
}

function promptSecret(question) {
  return new Promise((resolve, reject) => {
    if (!process.stdin.isTTY) {
      let data = "";
      process.stdin.setEncoding("utf8");
      process.stdin.on("data", (chunk) => {
        data += chunk;
        if (data.includes("\n")) {
          process.stdin.pause();
          resolve(data.split(/\r?\n/)[0].trim());
        }
      });
      process.stdin.on("end", () => resolve(data.split(/\r?\n/)[0].trim()));
      process.stdin.resume();
      return;
    }
    process.stdout.write(question);
    const stdin = process.stdin;
    let value = "";
    const finish = () => {
      stdin.setRawMode(false);
      stdin.pause();
      stdin.removeListener("data", onData);
      process.stdout.write("\n");
    };
    const onData = (chunk) => {
      for (const char of String(chunk)) {
        if (char === "\u0003") {
          finish();
          reject(new Error("Cancelled."));
          return;
        }
        if (char === "\r" || char === "\n") {
          finish();
          resolve(value);
          return;
        }
        if (char === "\u007f" || char === "\b") {
          if (value.length > 0) {
            value = value.slice(0, -1);
            process.stdout.write("\b \b");
          }
          continue;
        }
        if (char >= " ") {
          value += char;
          process.stdout.write("*");
        }
      }
    };
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");
    stdin.on("data", onData);
  });
}

async function cmdAuth(argv) {
  const { flags } = parseFlags(argv);
  const config = readConfig();
  const configuredUrl = (process.env.SKILLDESK_URL || config.url || "https://skilldesk.dev").replace(/\/+$/, "");
  let url;
  if (flags.url) {
    url = String(flags.url).replace(/\/+$/, "");
  } else if (process.stdin.isTTY) {
    const answer = (await promptLine(`SkillDesk URL [${configuredUrl}]: `)).trim();
    url = (answer || configuredUrl).replace(/\/+$/, "");
  } else {
    url = configuredUrl;
  }
  if (!/^https?:\/\//i.test(url)) fail("URL must start with http:// or https://");

  let apiKey;
  if (flags.key) {
    apiKey = String(flags.key).trim();
  } else if (process.stdin.isTTY) {
    apiKey = (await promptSecret("Paste your API key from the SkillDesk console (hidden): ")).trim();
  } else {
    apiKey = (await promptSecret("API key: ")).trim();
  }
  if (!apiKey) fail("No API key entered.");

  let response;
  try {
    response = await fetch(buildUrl(url, "/api/v1/auth/me"), {
      headers: { Authorization: `Bearer ${apiKey}`, "x-skilldesk-client": "cli" },
    });
  } catch (error) {
    fail(`Could not reach ${url}: ${error?.cause?.code || error?.message || error}`);
  }
  const text = await response.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (!response.ok) {
    fail(data?.error?.message || `Authentication failed (HTTP ${response.status}).`);
  }
  if (!data?.ok || !data?.key || !data?.workspace) fail("Unexpected response from SkillDesk.");

  config.url = url;
  config.apiKey = apiKey;
  writeConfig(config);
  console.log(c.green(`Authenticated as ${data.key.name} · workspace ${data.workspace.name} (${data.workspace.plan} plan)`));
  console.log(c.dim(`Key ${data.key.prefix}… · scopes: ${(data.key.scopes || []).join(", ")} · saved to ${CONFIG_PATH}`));
  console.log(c.dim('Try: skilldesk route "Audit our checkout form for WCAG 2.2 AA" --print slug'));
}

async function cmdLogout() {
  const config = readConfig();
  if (!config.apiKey) {
    console.log(c.dim("No API key is stored. Already signed out."));
    return;
  }
  delete config.apiKey;
  writeConfig(config);
  console.log(c.green("Signed out of SkillDesk. The API key remains valid in the console until you revoke it there."));
}

async function cmdConfig(argv) {
  const { flags } = parseFlags(argv);
  const changing =
    flags.url !== undefined ||
    flags.key !== undefined ||
    flags.gate !== undefined ||
    flags["cache-ttl"] !== undefined ||
    flags["min-gate-score"] !== undefined;
  if (!changing) {
    const { url, apiKey, gate, cacheTtlSeconds, minGateScore } = resolveConfig();
    const paths = cachePaths();
    const limits = resolveCacheLimits();
    console.log(`URL: ${url}`);
    console.log(`API key: ${apiKey ? `${apiKey.slice(0, 12)}... (${process.env.SKILLDESK_API_KEY ? "from ENV" : "from config"})` : "not set"}`);
    console.log(`Local gate: ${gate ? "on" : "off"}${minGateScore !== undefined ? ` (threshold ${minGateScore})` : ""}`);
    console.log(
      `Local cache: ${cacheTtlSeconds > 0 ? `${cacheTtlSeconds}s TTL` : "off"} · ${limits.maxEntries} entries / ${limits.maxBytes} bytes · ${paths.dir}`,
    );
    console.log(c.dim(`Config file: ${CONFIG_PATH}`));
    return;
  }
  const current = readConfig();
  if (flags.url !== undefined) current.url = String(flags.url).replace(/\/+$/, "");
  if (flags.key !== undefined) current.apiKey = String(flags.key);
  if (flags.gate !== undefined) {
    const raw = String(flags.gate).toLowerCase();
    current.gate = !["off", "false", "0", "no"].includes(raw);
  }
  if (flags["cache-ttl"] !== undefined) {
    const ttl = Number(flags["cache-ttl"]);
    if (!Number.isFinite(ttl) || ttl < 0) fail("--cache-ttl must be a non-negative number of seconds.");
    current.cacheTtlSeconds = Math.trunc(ttl);
  }
  if (flags["min-gate-score"] !== undefined) {
    const threshold = Number(flags["min-gate-score"]);
    if (!Number.isFinite(threshold) || threshold < 5 || threshold > 95) fail("--min-gate-score must be between 5 and 95.");
    current.minGateScore = threshold;
  }
  writeConfig(current);
  console.log(c.green(`Configuration saved: ${CONFIG_PATH}`));
}

async function cmdStats(argv) {
  const { flags } = parseFlags(argv);
  if (flags.reset) {
    writeJsonAtomic(cachePaths().stats, statsDefaults());
    if (flags.json) console.log(JSON.stringify(statsDefaults(), null, 2));
    else console.log(c.green("Local SkillDesk stats reset."));
    return;
  }
  const stats = readStats();
  const paths = cachePaths();
  const cache = readRouteCache();
  const limits = resolveCacheLimits();
  let cacheBytes = 0;
  try {
    cacheBytes = statSync(paths.routes).size;
  } catch {
    // no cache file yet
  }
  const out = {
    ...stats,
    estimatedApiCallsAvoided: (stats.gateSkipped || 0) + (stats.cacheHits || 0),
    cacheDir: paths.dir,
    cacheEntries: Object.keys(cache.entries).length,
    cacheMaxEntries: limits.maxEntries,
    cacheBytes,
    cacheMaxBytes: limits.maxBytes,
  };
  if (flags.json) {
    console.log(JSON.stringify(out, null, 2));
    return;
  }
  console.log(c.bold("SkillDesk local routing stats"));
  console.log(`  Route commands:          ${out.routeCommands}`);
  console.log(`  Skipped locally by gate: ${out.gateSkipped}`);
  console.log(`  Served from local cache: ${out.cacheHits}`);
  console.log(`  Network API calls:       ${out.apiCalls}${out.serverCacheHits ? ` (${out.serverCacheHits} deduplicated by server)` : ""}`);
  console.log(c.green(`  API calls avoided:       ${out.estimatedApiCallsAvoided}`));
  const reasons = Object.entries(out.byReason || {});
  if (reasons.length > 0) console.log(c.dim(`  Gate reasons: ${reasons.map(([key, value]) => `${key}=${value}`).join(", ")}`));
  console.log(
    c.dim(
      `  Local cache:             ${out.cacheEntries}/${out.cacheMaxEntries} entries · ${out.cacheBytes}/${out.cacheMaxBytes} bytes · ${out.cacheDir}`,
    ),
  );
}

function help() {
  console.log(`SkillDesk CLI v${VERSION} — the right skill and usage contract for every agent task

Usage:
  skilldesk route "<task>" [--top 3] [--context "..."] [--category "Debug & Fix"] [--domain "Web Development"]
                         [--tag X] [--tool X] [--risk low,medium] [--print human|json|slug|skill]
                         [--no-content] [--install [dir]] [--force] [--refresh] [--no-cache]
                         [--threshold 34] [--cache-ttl SECONDS]
  skilldesk search "<query>" [--limit 8] [--mode hybrid|keyword|semantic] [--category X] [--domain X] [--json]
  skilldesk get <slug> [--json|--meta]
  skilldesk install <slug> [--dir .skills]
  skilldesk feedback <routeId> --quick <solved|partial|failed|abandoned>
                         [--correct <slug>] [--failure-mode <mode>] [--note "evidence"]
                         [--agent opencode] [--model "..."] [--would-reuse | --no-reuse]
  skilldesk feedback <routeId> --outcome <solved|partially_solved|not_solved|abandoned> --rating <1-5>
                         [--accuracy 1-5] [--actionability 1-5] [--completeness 1-5] [--clarity 1-5]
                         [--would-reuse | --no-reuse] [--correct <slug>] [--failure-mode <mode>]
                         [--note "evidence"] [--improvement "what would help"] [--agent opencode] [--model "..."]
                         [--duration-ms N] [--steps N] [--tool-calls N] [--tokens N]
                         Legacy: --helpful | --not-helpful | --wrong <correct-slug>
  skilldesk ingest <file-or-folder> [--json]     (platform admin key with ingest scope)
  skilldesk models [--json]
  skilldesk train [--json]                      (platform admin key with manage scope)
  skilldesk stats [--json] [--reset]            local gate/cache savings
  skilldesk setup [--url URL --key KEY] [--targets auto|all|LIST] [--project DIR]
                         [--copy|--link] [--dry-run] [--remove]   install skill + instructions for all harnesses
  skilldesk auth [--url <url>] [--key <api-key>]  sign in with an API key from the console (hidden prompt)
  skilldesk login                               alias for auth
  skilldesk logout                              remove the stored API key from this machine
  skilldesk config [--url <url>] [--key <api-key>] [--gate on|off] [--cache-ttl SECONDS] [--min-gate-score 5-95]

Local gate and cache:
  Simple tasks (greetings, one-off shell/file operations, short factual questions, tiny edits) are
  skipped locally and never call the API. Decide with decision: skipped / usage.next: proceed_without_skill.
  Identical task + context + filters within the cache TTL reuse the previous route without an API call.
  Use --force to bypass the gate, --refresh to bypass the cache, or --no-cache to disable cache read/write.
  Gate is on by default; disable with SKILLDESK_GATE=off or skilldesk config --gate off.
  Cache TTL defaults to 21600s (6h); disable with SKILLDESK_CACHE_TTL=0 or --cache-ttl 0.

Environment:
  SKILLDESK_URL            e.g. https://skilldesk.dev (default: http://localhost:3000)
  SKILLDESK_API_KEY        workspace API key (sd_live_...)
  SKILLDESK_CONFIG         alternative path to the config file
  SKILLDESK_CACHE_DIR      alternative cache directory (default: ~/.cache/skilldesk)
  SKILLDESK_CACHE_TTL      local route cache TTL in seconds (0 disables)
  SKILLDESK_CACHE_MAX_ENTRIES  max cached routes (default: 200)
  SKILLDESK_CACHE_MAX_BYTES    max local cache bytes (default: 4194304)
  SKILLDESK_GATE           off to always route (default: on)
  SKILLDESK_GATE_THRESHOLD local gate threshold (default: 34)

Examples:
  skilldesk auth                                 paste your API key from the console
  skilldesk route "Godot 4 enemy stops reacting after losing sight" --slug
  skilldesk route "Audit our checkout form for WCAG 2.2 AA" --install .skills
  skilldesk route "list the files" --print json        # decision: skipped, no API call
  skilldesk stats --json
  skilldesk feedback 0b6e5d2e-... --outcome solved --rating 5 --would-reuse --note "Checklist fixed the FSM bug"
`);
}

async function main() {
  const [command, ...rest] = process.argv.slice(2);
  if (!command || command === "help" || command === "--help" || command === "-h") return help();
  if (command === "--version" || command === "-v") return console.log(VERSION);
  switch (command) {
    case "route": return cmdRoute(rest);
    case "search": return cmdSearch(rest);
    case "get": return cmdGet(rest);
    case "install": return cmdInstall(rest);
    case "feedback": return cmdFeedback(rest);
    case "ingest": return cmdIngest(rest);
    case "models": return cmdModels(rest);
    case "train": return cmdTrain(rest);
    case "stats": return cmdStats(rest);
    case "setup": return runAgentSetup(rest);
    case "auth":
    case "login": return cmdAuth(rest);
    case "logout": return cmdLogout();
    case "config": return cmdConfig(rest);
    default:
      console.error(`Unknown command: ${command}`);
      help();
      process.exit(1);
  }
}

main().catch((error) => fail(error instanceof Error ? error.message : String(error)));
