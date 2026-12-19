#!/usr/bin/env tsx
/**
 * End-to-end smoke test against a running SkillDesk instance.
 *
 *   SKILLDESK_URL=http://localhost:3000 SKILLDESK_API_KEY=sd_live_… npm run test:smoke
 *
 * Requires an API key with scopes: route, search, read, ingest. It creates route
 * events and one helpful feedback entry, but does not modify the skill library
 * or retrain the model.
 */
import { execFileSync } from "node:child_process";
import path from "node:path";
import { loadScriptEnv } from "./_env";

loadScriptEnv();

const baseUrl = (process.argv[2] || process.env.SKILLDESK_URL || "http://localhost:3000").replace(/\/+$/, "");
const apiKey = process.env.SKILLDESK_API_KEY || "";
if (!apiKey) {
  console.error("SKILLDESK_API_KEY fehlt (Key mit Scopes route,search,read,ingest).");
  process.exit(1);
}

interface CheckResult {
  name: string;
  ok: boolean;
  detail: string;
}
const results: CheckResult[] = [];

function check(name: string, condition: boolean, detail: string): void {
  results.push({ name, ok: condition, detail });
  console.log(`${condition ? "✓" : "✗"} ${name}${detail ? ` – ${detail}` : ""}`);
}

async function call(pathname: string, init: RequestInit = {}, key = apiKey): Promise<{ status: number; data: Record<string, unknown>; raw: string }> {
  const response = await fetch(`${baseUrl}${pathname}`, {
    ...init,
    headers: {
      ...(key ? { Authorization: `Bearer ${key}` } : {}),
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...(init.headers ?? {}),
    },
  });
  const raw = await response.text();
  let data: Record<string, unknown> = {};
  try {
    data = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
  } catch {
    data = { raw };
  }
  return { status: response.status, data, raw };
}

function pick(obj: unknown, ...keys: string[]): unknown {
  let current: unknown = obj;
  for (const key of keys) {
    if (!current || typeof current !== "object") return undefined;
    current = (current as Record<string, unknown>)[key];
  }
  return current;
}

async function main(): Promise<void> {
  console.log(`SkillDesk Smoke-Test gegen ${baseUrl}\n`);

  // 1. Health
  const health = await call("/api/health", {}, "");
  check("Healthcheck", health.status === 200 && health.data.status === "ok", `status=${String(health.data.status)} skills=${String(health.data.skills)}`);
  const model = health.data.model as { version?: string; skillCount?: number } | null;
  check("Aktives Decision-Modell", Boolean(model?.version), model?.version ?? "kein Modell (Retrieval-Fallback)");

  // 2. Auth guard
  const unauth = await call("/api/v1/route", { method: "POST", body: JSON.stringify({ task: "Test ohne Key" }) }, "");
  check("Auth-Schutz ohne Key", unauth.status === 401, `HTTP ${unauth.status}`);

  // 3. Route: Game AI (German query, gated ensemble expected)
  const game = await call("/api/v1/route", {
    method: "POST",
    body: JSON.stringify({ task: "Unser Godot 4 Gegner reagiert nicht auf Sichtkontakt und bleibt einfach stehen", topK: 3, includeContent: false }),
  });
  const gameSlug = String(pick(game.data, "skill", "slug") ?? "");
  check(
    "Route: Game-AI-Aufgabe",
    game.status === 200 && (gameSlug.includes("game-ai") || gameSlug.includes("behavior-trees")),
    `decision=${String(game.data.decision)} conf=${String(game.data.confidence)} slug=${gameSlug}`,
  );
  check("Route enthält Alternativen & Feedback-Token", Array.isArray(game.data.alternatives) && typeof game.data.feedbackToken === "string", `alternativen=${(game.data.alternatives as unknown[])?.length ?? 0}`);

  // 4. Route: Postgres migration (decision model expected)
  const pg = await call("/api/v1/route", {
    method: "POST",
    body: JSON.stringify({ task: "Zero downtime Postgres migration for a 5 million row table", includeContent: false }),
  });
  check(
    "Route: Postgres-Migration",
    pg.status === 200 && pick(pg.data, "skill", "slug") === "postgres-migration-plan" && pg.data.decision === "routed",
    `decision=${String(pg.data.decision)} conf=${String(pg.data.confidence)} slug=${String(pick(pg.data, "skill", "slug"))}`,
  );

  // 5. Route: Accessibility (German query)
  const a11y = await call("/api/v1/route", {
    method: "POST",
    body: JSON.stringify({ task: "Prüfe unser Buchungsformular auf WCAG 2.2 AA Barrierefreiheit und schlage Fixes vor", includeContent: false }),
  });
  const a11ySlug = String(pick(a11y.data, "skill", "slug") ?? "");
  check(
    "Route: WCAG-Aufgabe",
    a11y.status === 200 && a11ySlug.includes("accessibility") && a11y.data.decision !== "no_match",
    `decision=${String(a11y.data.decision)} conf=${String(a11y.data.confidence)} slug=${a11ySlug}`,
  );

  // 6. Route with content (default)
  const withContent = await call("/api/v1/route", {
    method: "POST",
    body: JSON.stringify({ task: "Hardening-Review für unseren Docker-Container vor dem Produktivbetrieb", topK: 2 }),
  });
  const content = String(pick(withContent.data, "skill", "content") ?? "");
  check(
    "Route: Inhalt wird mitgeliefert",
    withContent.status === 200 && content.length > 200 && withContent.data.decision === "routed",
    `slug=${String(pick(withContent.data, "skill", "slug"))} content=${content.length} Zeichen`,
  );

  // 7. Search modes & filters
  const search = await call("/api/v1/search?q=docker%20hardening&limit=5");
  const firstSearchSlug = String(pick(search.data, "results") && (pick(search.data, "results") as Array<Record<string, unknown>>)[0]?.slug);
  check("Suche: hybrid", search.status === 200 && (firstSearchSlug.includes("container-hardening") || firstSearchSlug.includes("hardening")), `top=${firstSearchSlug} total=${String(search.data.total)}`);
  const semantic = await call("/api/v1/search?q=Gegner%20Sichtkontakt&mode=semantic&limit=5&category=Game%20Development");
  check("Suche: semantisch + Domänenfilter", semantic.status === 200 && Array.isArray(semantic.data.results) && (semantic.data.results as unknown[]).length > 0, `total=${String(semantic.data.total)}`);

  // 8. Skills API
  const skills = await call("/api/v1/skills?category=Game%20Development&limit=4");
  const skillItems = (skills.data.results as unknown[]) ?? [];
  check("Skills-Liste mit Domänenfilter", skills.status === 200 && skillItems.length === 4 && skillItems.every((s) => pick(s, "category") === "Game Development"), `total=${String(skills.data.total)}`);
  const gd = await call("/api/v1/skills/gamedev-skills-godot-gdscript");
  check("Skill-Detail mit Inhalt & Attribution", gd.status === 200 && String(gd.data.content ?? "").length > 500 && String(gd.data.sourceRepo ?? "").includes("gamedev-skills"), `license=${String(gd.data.license)}`);
  const invalidIngest = await call("/api/v1/skills", {
    method: "POST",
    body: JSON.stringify({ name: "x", summary: "zu kurz", content: "zu kurz" }),
  });
  check("Ingest-Validierung (422)", invalidIngest.status === 422, `HTTP ${invalidIngest.status} code=${String(pick(invalidIngest.data, "error", "code"))}`);

  // 9. Feedback (helpful) + duplicate guard
  const feedbackToken = String(game.data.feedbackToken ?? "");
  if (feedbackToken) {
    const fb = await call("/api/v1/feedback", { method: "POST", body: JSON.stringify({ routeId: feedbackToken, helpful: true, note: "Smoke-Test" }) });
    check("Feedback hilfreich", fb.status === 200 && fb.data.ok === true, `feedback=${String(fb.data.feedback)}`);
    const dup = await call("/api/v1/feedback", { method: "POST", body: JSON.stringify({ routeId: feedbackToken, helpful: false }) });
    check("Feedback unveränderlich (409)", dup.status === 409, `HTTP ${dup.status}`);
  } else {
    check("Feedback hilfreich", false, "kein feedbackToken aus Route erhalten");
  }

  // 10. Models endpoint
  const models = await call("/api/v1/models");
  check("Modelle lesen", models.status === 200 && Boolean(models.data.active), `active=${String(pick(models.data, "active", "version"))}`);

  // 11. CLI
  const cliPath = path.resolve(process.cwd(), "cli", "skilldesk.mjs");
  try {
    const env = { ...process.env, SKILLDESK_URL: baseUrl, SKILLDESK_API_KEY: apiKey };
    const slug = execFileSync(process.execPath, [cliPath, "route", "Zero downtime Postgres migration for a 5 million row table", "--slug"], { env, encoding: "utf8" }).trim();
    check("CLI: route --slug", slug === "postgres-migration-plan", `slug=${slug}`);
    const cliSearch = JSON.parse(execFileSync(process.execPath, [cliPath, "search", "react performance", "--limit", "3", "--json"], { env, encoding: "utf8" })) as { results?: unknown[] };
    check("CLI: search --json", Array.isArray(cliSearch.results) && cliSearch.results.length === 3, `results=${cliSearch.results?.length ?? 0}`);
    const cliHelp = execFileSync(process.execPath, [cliPath, "--help"], { env, encoding: "utf8" });
    check("CLI: help", cliHelp.includes("skilldesk route"), "ok");
  } catch (error) {
    check("CLI-Aufrufe", false, error instanceof Error ? error.message : String(error));
  }

  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} Checks bestanden.`);
  if (failed.length > 0) {
    console.error(`Fehlgeschlagen: ${failed.map((f) => f.name).join(", ")}`);
    process.exit(1);
  }
}

main().catch((error) => {
  console.error("Smoke-Test abgebrochen:", error instanceof Error ? error.message : error);
  process.exit(1);
});
