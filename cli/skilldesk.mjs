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

const VERSION = "1.0.0";
const CONFIG_PATH = process.env.SKILLDESK_CONFIG || path.join(os.homedir(), ".config", "skilldesk", "config.json");
const useColor = process.stdout.isTTY && !process.env.NO_COLOR;
const c = {
  bold: (s) => (useColor ? `\x1b[1m${s}\x1b[0m` : s),
  dim: (s) => (useColor ? `\x1b[2m${s}\x1b[0m` : s),
  green: (s) => (useColor ? `\x1b[32m${s}\x1b[0m` : s),
  yellow: (s) => (useColor ? `\x1b[33m${s}\x1b[0m` : s),
  red: (s) => (useColor ? `\x1b[31m${s}\x1b[0m` : s),
  magenta: (s) => (useColor ? `\x1b[35m${s}\x1b[0m` : s),
  cyan: (s) => (useColor ? `\x1b[36m${s}\x1b[0m` : s),
};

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
      if (next !== undefined && !next.startsWith("--") && ["top", "context", "category", "tag", "risk", "limit", "mode", "print", "dir", "note", "role", "url", "key", "tool", "install"].includes(name)) {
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

async function api(pathname, { method = "GET", body, query, expectText = false } = {}) {
  const { url, apiKey } = resolveConfig();
  if (!apiKey) {
    fail("Kein API-Key konfiguriert. Setze SKILLDESK_API_KEY oder führe `skilldesk config --key sd_live_…` aus.");
  }
  const target = new URL(`${url}${pathname}`);
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") target.searchParams.set(key, String(value));
    }
  }
  let response;
  try {
    response = await fetch(target, {
      method,
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "x-skilldesk-client": "cli",
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (error) {
    fail(`API nicht erreichbar unter ${url}: ${error?.cause?.code || error?.message || error}`);
  }
  const text = await response.text();
  if (expectText) return text;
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
    fail(`${message}${code}${details}`);
  }
  return data;
}

function fail(message) {
  console.error(c.red(`Fehler: ${message}`));
  process.exit(1);
}

function pct(value) {
  return `${Math.round((Number(value) || 0) * 100)}%`;
}

function printRouteHuman(result, { showContent = true } = {}) {
  const color = result.decision === "routed" ? c.green : result.decision === "review" ? c.yellow : c.red;
  console.log("");
  console.log(`${c.bold("SkillDesk")} ${c.dim(`· ${result.decision} · ${pct(result.confidence)} Konfidenz`)}`);
  if (result.warnings?.length) for (const warning of result.warnings) console.log(c.yellow(`! ${warning}`));
  console.log("");
  if (result.skill) {
    console.log(`${color(c.bold(result.skill.name))}  ${c.dim(result.skill.slug)}`);
    console.log(`${c.dim(result.skill.category)} · ${result.skill.tags.slice(0, 5).map((t) => `#${t}`).join(" ")}`);
    console.log("");
    console.log(result.reason);
  } else {
    console.log(color(c.bold("Kein passender Skill")));
    console.log(result.reason);
  }
  if (result.alternatives?.length) {
    console.log("");
    console.log(c.dim("Alternativen:"));
    for (const alt of result.alternatives.slice(0, 4)) {
      console.log(`  ${pct(alt.confidence).padStart(5)}  ${alt.name} ${c.dim(`(${alt.slug})`)}`);
    }
  }
  const t = result.timings;
  console.log(
    c.dim(
      `\n${result.signals.candidatesEvaluated} Kandidaten · Modell ${result.model?.version ?? "Retrieval-Fallback"} · ${t.totalMs} ms (Retrieval ${t.retrievalMs} ms, Entscheidung ${t.decisionMs} ms)`,
    ),
  );
  console.log(c.dim(`Feedback-ID: ${result.feedbackToken}`));
  if (showContent && result.skill?.content) {
    console.log(`\n${"-".repeat(72)}\n`);
    console.log(result.skill.content);
  }
  console.log("");
}

function parseRouteFlags(flags, positional) {
  const task = positional.join(" ").trim();
  if (!task) fail("Bitte eine Aufgabe angeben: skilldesk route \"Beschreibung der Aufgabe\"");
  const filters = {};
  if (flags.category) filters.category = flags.category;
  if (flags.tag) filters.tags = [flags.tag];
  if (flags.tool) filters.tools = [flags.tool];
  if (flags.risk) filters.risks = String(flags.risk).split(",").map((r) => r.trim()).filter(Boolean);
  const body = { task, includeContent: !flags["no-content"] };
  if (flags.context) body.context = flags.context;
  if (flags.top) body.topK = Number(flags.top);
  if (Object.keys(filters).length > 0) body.filters = filters;
  return body;
}

async function cmdRoute(argv) {
  const { positional, flags } = parseFlags(argv);
  const body = parseRouteFlags(flags, positional);
  const result = await api("/api/v1/route", { method: "POST", body });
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
    console.log(result.skill.content ?? "(kein Inhalt enthalten; --no-content weglassen)");
    return;
  }
  if (flags.content) body.includeContent = true;
  printRouteHuman(result, { showContent: !flags["no-content"] });
  if (flags.install) {
    if (result.skill) await installSkill(result.skill.slug, typeof flags.install === "string" ? flags.install : flags.dir, { quiet: false });
    else console.error(c.yellow("Nichts installiert: kein Skill ausgewählt."));
  }
}

async function cmdSearch(argv) {
  const { positional, flags } = parseFlags(argv);
  const q = positional.join(" ").trim();
  if (!q) fail("Bitte einen Suchbegriff angeben: skilldesk search \"docker hardening\"");
  const data = await api("/api/v1/search", {
    query: {
      q,
      limit: flags.limit || 8,
      mode: flags.mode,
      category: flags.category,
      tag: flags.tag,
      tool: flags.tool,
      risk: flags.risk,
    },
  });
  if (flags.json) {
    console.log(JSON.stringify(data, null, 2));
    return;
  }
  console.log(c.dim(`${data.total} Treffer · ${data.tookMs} ms · Modus ${data.mode}${data.interpreted.concepts.length ? ` · Konzepte: ${data.interpreted.concepts.join(", ")}` : ""}\n`));
  for (const item of data.results) {
    console.log(`${String(item.rank).padStart(2)}. ${c.bold(item.name)}  ${c.dim(item.slug)}  ${c.cyan(item.score.toFixed(3))}`);
    console.log(`    ${c.dim(item.category)} · ${item.summary.slice(0, 140)}${item.summary.length > 140 ? "…" : ""}`);
  }
}

async function cmdGet(argv) {
  const { positional, flags } = parseFlags(argv);
  const slug = positional[0];
  if (!slug) fail("Bitte einen Skill-Slug angeben: skilldesk get <slug>");
  const skill = await api(`/api/v1/skills/${encodeURIComponent(slug)}`, { query: { includeArchived: flags["include-archived"] ? "true" : undefined } });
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
  const lines = [
    "---",
    `name: ${yamlString(skill.name)}`,
    `slug: ${yamlString(skill.slug)}`,
    `category: ${yamlString(skill.category)}`,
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
  ];
  return lines.join("\n");
}

async function installSkill(slug, dir, { quiet = false } = {}) {
  const skill = await api(`/api/v1/skills/${encodeURIComponent(slug)}`);
  const targetRoot = path.resolve(dir || path.join(process.cwd(), ".skills"));
  const targetDir = path.join(targetRoot, skill.slug);
  mkdirSync(targetDir, { recursive: true });
  const targetFile = path.join(targetDir, "SKILL.md");
  writeFileSync(targetFile, skillToMarkdown(skill), "utf8");
  if (!quiet) {
    console.log(c.green(`Installiert: ${targetFile}`));
    if (skill.sourceUrl) console.log(c.dim(`Quelle: ${skill.sourceUrl} · Lizenz: ${skill.license || "siehe Quelle"}`));
    console.log(c.dim(`Für Agenten: SKILL.md in .skills/${skill.slug}/ ablegen oder Pfad in AGENTS.md/CLAUDE.md referenzieren.`));
  }
  return targetFile;
}

async function cmdInstall(argv) {
  const { positional, flags } = parseFlags(argv);
  const slug = positional[0];
  if (!slug) fail("Bitte einen Skill-Slug angeben: skilldesk install <slug> [--dir .skills]");
  await installSkill(slug, flags.dir, { quiet: false });
}

async function cmdFeedback(argv) {
  const { positional, flags } = parseFlags(argv);
  const routeId = positional[0];
  if (!routeId) fail("Bitte eine Route-ID angeben: skilldesk feedback <routeId> --helpful | --not-helpful | --wrong <slug>");
  const body = { routeId };
  if (flags.helpful) body.helpful = true;
  else if (flags["not-helpful"]) body.helpful = false;
  else if (flags.wrong) {
    body.label = "wrong_skill";
    body.correctSkillSlug = flags.wrong;
  } else fail("Bitte --helpful, --not-helpful oder --wrong <slug> angeben.");
  if (flags.note) body.note = flags.note;
  const result = await api("/api/v1/feedback", { method: "POST", body });
  console.log(c.green(`Feedback gespeichert: ${result.feedback} (${result.routeId})`));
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

/** Like api(), but throws instead of exiting — used by bulk ingest. */
async function apiThrow(pathname, options) {
  const { url, apiKey } = resolveConfig();
  const target = new URL(`${url}${pathname}`);
  const response = await fetch(target, {
    method: options.method || "GET",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "x-skilldesk-client": "cli",
      ...(options.body !== undefined ? { "Content-Type": "application/json" } : {}),
    },
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const text = await response.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { raw: text };
  }
  if (!response.ok) {
    const error = new Error(data?.error?.message || `HTTP ${response.status}`);
    error.code = data?.error?.code;
    throw error;
  }
  return data;
}

async function cmdTrain(argv) {
  const { flags } = parseFlags(argv);
  if (!flags.json) console.log(c.yellow("Training läuft … bei ~950 Skills dauert das etwa 1–2 Minuten."));
  const result = await api("/api/v1/models/train", { method: "POST" });
  if (flags.json) {
    console.log(JSON.stringify(result, null, 2));
    return;
  }
  const m = result.metrics;
  console.log(c.green(`Modell ${result.version} ist aktiv (${result.skillCount} Klassen, ${(result.durationMs / 1000).toFixed(1)} s).`));
  console.log(`Validierung: Top-1 ${pct(m.validation.top1)} · Top-3 ${pct(m.validation.top3)} · MRR ${m.validation.mrr.toFixed(3)} · LogLoss ${m.validation.logLoss.toFixed(3)}`);
  console.log(c.dim(`Trainingsbeispiele: ${m.train.examples} · Feedback-Beispiele: ${result.feedbackExamples}`));
}

async function cmdModels(argv) {
  const { flags } = parseFlags(argv);
  const data = await api("/api/v1/models");
  if (flags.json) {
    console.log(JSON.stringify(data, null, 2));
    return;
  }
  if (!data.active) {
    console.log(c.yellow("Noch kein aktives Decision-Modell. Der Retrieval-Fallback ist aktiv."));
    return;
  }
  const m = data.active;
  console.log(c.bold(`Aktives Modell: ${m.version}`) + (m.stale ? c.yellow(" (veraltet – Bibliothek wurde geändert)") : c.green(" (aktuell)")));
  console.log(`  Klassen: ${m.classCount} · Bibliothek-Revision: ${m.libraryRevision} · Feedback-Beispiele: ${m.feedbackExamples} · Grösse: ${(m.sizeBytes / 1024).toFixed(0)} KB`);
  const v = m.metrics?.validation;
  if (v) console.log(`  Validierung: Top-1 ${pct(v.top1)} · Top-3 ${pct(v.top3)} · MRR ${Number(v.mrr).toFixed(3)}`);
  console.log(c.dim(`  Trainiert: ${m.activatedAt ? new Date(m.activatedAt).toLocaleString("de-CH") : "—"}`));
}

async function cmdConfig(argv) {
  const { flags } = parseFlags(argv);
  if (!flags.url && !flags.key) {
    const { url, apiKey } = resolveConfig();
    console.log(`URL: ${url}`);
    console.log(`API-Key: ${apiKey ? `${apiKey.slice(0, 12)}… (${process.env.SKILLDESK_API_KEY ? "aus ENV" : "aus Config"})` : "nicht gesetzt"}`);
    console.log(c.dim(`Config-Datei: ${CONFIG_PATH}`));
    return;
  }
  const current = readConfig();
  if (flags.url) current.url = String(flags.url).replace(/\/+$/, "");
  if (flags.key) current.apiKey = String(flags.key);
  writeConfig(current);
  console.log(c.green(`Konfiguration gespeichert: ${CONFIG_PATH}`));
}

function help() {
  console.log(`SkillDesk CLI v${VERSION} — der perfekte AI-Skill für jede Aufgabe

Verwendung:
  skilldesk route "<Aufgabe>" [--top 3] [--context "..."] [--category X] [--tag X]
                          [--print human|json|slug|skill] [--no-content] [--install [dir]]
  skilldesk search "<Query>" [--limit 8] [--mode hybrid|keyword|semantic] [--json]
  skilldesk get <slug> [--json|--meta]
  skilldesk install <slug> [--dir .skills]
  skilldesk feedback <routeId> --helpful | --not-helpful | --wrong <slug> [--note "..."]
  skilldesk ingest <file-oder-ordner> [--json]
  skilldesk models [--json]
  skilldesk train [--json]
  skilldesk config [--url <url>] [--key <api-key>]

Umgebung:
  SKILLDESK_URL       z. B. https://skilldesk.example.ch (Default: http://localhost:3000)
  SKILLDESK_API_KEY   API-Key (sd_live_…)
  SKILLDESK_CONFIG    alternativer Pfad zur Config-Datei

Beispiele:
  skilldesk route "Godot 4 Input-System mit Gamepad-Unterstützung" --slug
  skilldesk route "Prüfe meine App auf WCAG-Barrieren" --install .skills
  skilldesk search "react performance" --limit 5
`);
}

async function main() {
  const [command, ...rest] = process.argv.slice(2);
  if (!command || command === "help" || command === "--help" || command === "-h") return help();
  if (command === "--version" || command === "-v") return console.log(VERSION);
  switch (command) {
    case "route":
      return cmdRoute(rest);
    case "search":
      return cmdSearch(rest);
    case "get":
      return cmdGet(rest);
    case "install":
      return cmdInstall(rest);
    case "feedback":
      return cmdFeedback(rest);
    case "ingest":
      return cmdIngest(rest);
    case "models":
      return cmdModels(rest);
    case "train":
      return cmdTrain(rest);
    case "config":
      return cmdConfig(rest);
    default:
      console.error(`Unbekannter Befehl: ${command}`);
      help();
      process.exit(1);
  }
}

async function cmdIngest(argv) {
  // Uses apiThrow so one bad file does not terminate the whole batch.
  const { positional, flags } = parseFlags(argv);
  const target = positional[0];
  if (!target) fail("Bitte eine Datei oder einen Ordner angeben: skilldesk ingest ./mein-skill/SKILL.md");
  if (!existsSync(target)) fail(`Pfad existiert nicht: ${target}`);
  const files = collectSkillFiles(target);
  if (files.length === 0) fail("Keine SKILL.md-Dateien gefunden.");
  let created = 0;
  let updated = 0;
  const failures = [];
  for (const file of files) {
    const markdown = readFileSync(file, "utf8");
    try {
      const result = await apiThrow("/api/v1/skills", { method: "POST", body: { markdown } });
      if (result.created) created += 1;
      else updated += 1;
      if (!flags.json) console.log(`${result.created ? "+" : "~"} ${result.skill.slug} ${c.dim(`(${path.relative(path.dirname(target), file) || path.basename(file)})`)}`);
    } catch (error) {
      failures.push({ file, error: error instanceof Error ? error.message : String(error) });
    }
  }
  if (failures.length > 0) {
    console.error(c.red(`${failures.length} Skill(s) fehlgeschlagen:`));
    for (const failure of failures) console.error(`  - ${failure.file}: ${failure.error}`);
    process.exitCode = 1;
  }
  if (flags.json) console.log(JSON.stringify({ total: files.length, created, updated, failed: failures.length }, null, 2));
  else console.log(`\n${files.length} Datei(en): ${created} neu, ${updated} aktualisiert, ${failures.length} fehlgeschlagen.`);
}

main().catch((error) => {
  fail(error instanceof Error ? error.message : String(error));
});
