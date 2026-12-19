#!/usr/bin/env node
/**
 * SkillDesk CLI — routes tasks to the best skill, searches the library and
 * installs skills for local agents. Zero dependencies (Node.js 20+).
 *
 * Config resolution: flags > env (SKILLDESK_URL, SKILLDESK_API_KEY) > ~/.config/skilldesk/config.json
 */
import { chmodSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

const VERSION = "1.1.0";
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
  return {
    url: (process.env.SKILLDESK_URL || file.url || "http://localhost:3000").replace(/\/+$/, ""),
    apiKey: process.env.SKILLDESK_API_KEY || file.apiKey || "",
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

async function request(pathname, { method = "GET", body, query, throwOnError = false } = {}) {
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
  if (!response.ok) {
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

function printRouteHuman(result, { showContent = true } = {}) {
  const color = result.decision === "routed" ? c.green : result.decision === "review" ? c.yellow : c.red;
  const label = result.decision === "routed" ? "routed" : result.decision === "review" ? "review" : "no match";
  console.log("");
  console.log(`${c.bold("SkillDesk")} ${c.dim(`· ${label} · ${pct(result.confidence)} confidence`)}`);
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
    if (example) {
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

async function cmdRoute(argv) {
  const { positional, flags } = parseFlags(argv);
  const task = positional.join(" ").trim();
  if (!task) fail('Provide a task: skilldesk route "Describe the work your agent should do"');
  const body = { task, includeContent: !flags["no-content"] };
  if (flags.context) body.context = flags.context;
  if (flags.top) body.topK = Number(flags.top);
  const filters = optionalFilters(flags);
  if (filters) body.filters = filters;
  const result = await request("/api/v1/route", { method: "POST", body });
  const printMode = flags.print || (flags.json ? "json" : flags.slug ? "slug" : flags.skill ? "skill" : "human");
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

  if (flags.outcome) {
    body.outcome = String(flags.outcome);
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
  if (!hasExplicit) fail("Provide --outcome <solved|partially_solved|not_solved|abandoned> --rating 1-5 (or legacy --helpful / --not-helpful / --wrong <slug>).");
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

  const result = await request("/api/v1/feedback", { method: "POST", body });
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

async function cmdConfig(argv) {
  const { flags } = parseFlags(argv);
  if (!flags.url && !flags.key) {
    const { url, apiKey } = resolveConfig();
    console.log(`URL: ${url}`);
    console.log(`API key: ${apiKey ? `${apiKey.slice(0, 12)}... (${process.env.SKILLDESK_API_KEY ? "from ENV" : "from config"})` : "not set"}`);
    console.log(c.dim(`Config file: ${CONFIG_PATH}`));
    return;
  }
  const current = readConfig();
  if (flags.url) current.url = String(flags.url).replace(/\/+$/, "");
  if (flags.key) current.apiKey = String(flags.key);
  writeConfig(current);
  console.log(c.green(`Configuration saved: ${CONFIG_PATH}`));
}

function help() {
  console.log(`SkillDesk CLI v${VERSION} — the right skill and usage contract for every agent task

Usage:
  skilldesk route "<task>" [--top 3] [--context "..."] [--category "Debug & Fix"] [--domain "Web Development"]
                         [--tag X] [--tool X] [--risk low,medium] [--print human|json|slug|skill]
                         [--no-content] [--install [dir]]
  skilldesk search "<query>" [--limit 8] [--mode hybrid|keyword|semantic] [--category X] [--domain X] [--json]
  skilldesk get <slug> [--json|--meta]
  skilldesk install <slug> [--dir .skills]
  skilldesk feedback <routeId> --outcome <solved|partially_solved|not_solved|abandoned> --rating <1-5>
                         [--accuracy 1-5] [--actionability 1-5] [--completeness 1-5] [--clarity 1-5]
                         [--would-reuse | --no-reuse] [--correct <slug>] [--failure-mode <mode>]
                         [--note "evidence"] [--improvement "what would help"] [--agent opencode] [--model "..."]
                         [--duration-ms N] [--steps N] [--tool-calls N] [--tokens N]
                         Legacy: --helpful | --not-helpful | --wrong <correct-slug>
  skilldesk ingest <file-or-folder> [--json]     (platform admin key with ingest scope)
  skilldesk models [--json]
  skilldesk train [--json]                      (platform admin key with manage scope)
  skilldesk config [--url <url>] [--key <api-key>]

Environment:
  SKILLDESK_URL       e.g. https://skilldesk.dev (default: http://localhost:3000)
  SKILLDESK_API_KEY   workspace API key (sd_live_...)
  SKILLDESK_CONFIG    alternative path to the config file

Examples:
  skilldesk route "Godot 4 enemy stops reacting after losing sight" --slug
  skilldesk route "Audit our checkout form for WCAG 2.2 AA" --install .skills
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
    case "config": return cmdConfig(rest);
    default:
      console.error(`Unknown command: ${command}`);
      help();
      process.exit(1);
  }
}

main().catch((error) => fail(error instanceof Error ? error.message : String(error)));
