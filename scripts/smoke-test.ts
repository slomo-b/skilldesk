#!/usr/bin/env tsx
/**
 * End-to-end smoke test against a running SkillDesk instance.
 *
 *   SKILLDESK_URL=http://localhost:3000 SKILLDESK_API_KEY=sd_live_… npm run test:smoke
 *
 * Requires an API key with scopes: route, search, read, ingest. It creates route
 * events and feedback entries, but does not modify the skill library or retrain the model.
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { loadScriptEnv } from "./_env";

loadScriptEnv();

const baseUrl = (process.argv[2] || process.env.SKILLDESK_URL || "http://localhost:3000").replace(/\/+$/, "");
const apiKey = process.env.SKILLDESK_API_KEY || "";
if (!apiKey) {
  console.error("SKILLDESK_API_KEY is missing (key with scopes route,search,read,ingest).");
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

async function call(pathname: string, init: RequestInit = {}, key = apiKey): Promise<{ status: number; data: Record<string, unknown>; raw: string; headers: Headers }> {
  const response = await fetch(`${baseUrl}${pathname}`, {
    ...init,
    headers: {
      ...(key ? { Authorization: `Bearer ${key}` } : {}),
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      "x-skilldesk-smoke": "1",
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
  return { status: response.status, data, raw, headers: response.headers };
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
  console.log(`SkillDesk smoke test against ${baseUrl}\n`);
  // Unique per run so tasks that submit feedback do not collide with the server dedupe cache on re-runs.
  const smokeRun = `smoke-${Date.now().toString(36)}`;

  // 1. Health
  const health = await call("/api/health", {}, "");
  check("Health check", health.status === 200 && health.data.status === "ok", `status=${String(health.data.status)} skills=${String(health.data.skills)}`);
  const model = health.data.model as { version?: string; skillCount?: number } | null;
  check("Active decision model", Boolean(model?.version), model?.version ?? "no model (retrieval fallback)");

  // 2. Auth guard
  const unauth = await call("/api/v1/route", { method: "POST", body: JSON.stringify({ task: "Test without a key" }) }, "");
  check("Auth guard without key", unauth.status === 401, `HTTP ${unauth.status}`);

  // 3. Public demo endpoint
  const demo = await call("/api/demo/route", {
    method: "POST",
    body: JSON.stringify({ task: "Review our checkout form for WCAG 2.2 AA issues" }),
  }, "");
  check(
    "Public demo route",
    demo.status === 200 && demo.data.demo === true && typeof demo.data.decision === "string",
    `decision=${String(demo.data.decision)} conf=${String(demo.data.confidence)}`,
  );

  // 4. Route: game AI (gated ensemble / game dev expected)
  const game = await call("/api/v1/route", {
    method: "POST",
    body: JSON.stringify({ task: "Our Godot 4 enemy stops chasing after losing sight of the player", context: smokeRun, topK: 3, includeContent: false }),
  });
  const gameSlug = String(pick(game.data, "skill", "slug") ?? "");
  check(
    "Route: Godot enemy AI task",
    game.status === 200 && (gameSlug.includes("game-ai") || gameSlug.includes("godot") || gameSlug.includes("behavior")),
    `decision=${String(game.data.decision)} conf=${String(game.data.confidence)} slug=${gameSlug}`,
  );
  check(
    "Route returns alternatives, feedback token and usage contract",
    Array.isArray(game.data.alternatives) &&
      typeof game.data.feedbackToken === "string" &&
      typeof pick(game.data, "usage", "next") === "string" &&
      Array.isArray(pick(game.data, "usage", "instructions")),
    `alternatives=${(game.data.alternatives as unknown[])?.length ?? 0}`,
  );

  // 4b. Server dedupe: identical requests inside the cache TTL do not create another event or quota use.
  const dedupeBody = JSON.stringify({ task: "Dedupe cache probe: design a responsive pricing page with an accessible comparison table", includeContent: false });
  const dedupe1 = await call("/api/v1/route", { method: "POST", body: dedupeBody });
  const dedupe2 = await call("/api/v1/route", { method: "POST", body: dedupeBody.replace("Dedupe cache probe", "  dedupe   CACHE probe  ") });
  check(
    "Route dedupe cache hit",
    dedupe1.status === 200 && dedupe2.status === 200 && dedupe2.data.cached === true && dedupe2.data.feedbackToken === dedupe1.data.feedbackToken && dedupe2.headers.get("x-skilldesk-cache") === "hit",
    `cache=${String(dedupe2.headers.get("x-skilldesk-cache"))} cached=${String(dedupe2.data.cached)}`,
  );
  check(
    "Dedupe cache hit does not consume quota",
    dedupe1.headers.get("x-skilldesk-quota-used") === dedupe2.headers.get("x-skilldesk-quota-used"),
    `used ${String(dedupe1.headers.get("x-skilldesk-quota-used"))} -> ${String(dedupe2.headers.get("x-skilldesk-quota-used"))}`,
  );

  // 5. Route: Postgres migration
  const pg = await call("/api/v1/route", {
    method: "POST",
    body: JSON.stringify({ task: "Plan a zero downtime Postgres migration for a 5 million row table", context: smokeRun, includeContent: false }),
  });
  check(
    "Route: Postgres migration task",
    pg.status === 200 && Boolean(pick(pg.data, "skill", "slug")) && pg.data.decision !== "no_match",
    `decision=${String(pg.data.decision)} conf=${String(pg.data.confidence)} slug=${String(pick(pg.data, "skill", "slug"))}`,
  );

  // 6. Route: accessibility review
  const a11y = await call("/api/v1/route", {
    method: "POST",
    body: JSON.stringify({ task: "Audit our booking form for WCAG 2.2 AA accessibility compliance with axe-core", includeContent: false }),
  });
  const a11ySlug = String(pick(a11y.data, "skill", "slug") ?? "");
  check(
    "Route: WCAG accessibility task",
    a11y.status === 200 && (a11ySlug.includes("accessibility") || a11ySlug.includes("wcag")) && a11y.data.decision !== "no_match",
    `decision=${String(a11y.data.decision)} conf=${String(a11y.data.confidence)} slug=${a11ySlug}`,
  );

  // 7. Route with content (default)
  const withContent = await call("/api/v1/route", {
    method: "POST",
    body: JSON.stringify({ task: "Hardening review for our Docker container before production launch", topK: 2 }),
  });
  const content = String(pick(withContent.data, "skill", "content") ?? "");
  check(
    "Route: skill content is returned",
    withContent.status === 200 && content.length > 200 && withContent.data.decision === "routed",
    `slug=${String(pick(withContent.data, "skill", "slug"))} content=${content.length} chars`,
  );

  // 8. Search modes & filters
  const search = await call("/api/v1/search?q=docker%20hardening&limit=5");
  const firstSearchSlug = String(pick(search.data, "results") && (pick(search.data, "results") as Array<Record<string, unknown>>)[0]?.slug);
  check("Search: hybrid", search.status === 200 && firstSearchSlug.includes("hardening"), `top=${firstSearchSlug} total=${String(search.data.total)}`);
  const semantic = await call("/api/v1/search?q=enemy%20sight%20perception&mode=semantic&limit=5&category=Build%20%26%20Implement");
  check("Search: semantic + task type filter", semantic.status === 200 && Array.isArray(semantic.data.results) && (semantic.data.results as unknown[]).length > 0, `total=${String(semantic.data.total)}`);
  // Generic verbs ("fixing") must not outrank the query's domain nouns (avatar, rigging).
  for (const [label, query] of [
    ["Search: domain nouns beat generic verb", "fixing%20avatar%20rigging"],
    ["Search: domain nouns beat generic verb (typo)", "fixing%20avatr%20rigging"],
  ] as const) {
    const rigging = await call(`/api/v1/search?q=${query}&limit=5`);
    const top = ((rigging.data.results as Array<Record<string, unknown>>) ?? [])[0];
    check(label, rigging.status === 200 && pick(top, "domain") === "Game Development", `top=${String(pick(top, "slug"))} domain=${String(pick(top, "domain"))}`);
  }

  // 9. Skills API
  const skills = await call("/api/v1/skills?domain=Game%20Development&limit=4");
  const skillItems = (skills.data.results as unknown[]) ?? [];
  check(
    "Skills list with field filter",
    skills.status === 200 && skillItems.length === 4 && skillItems.every((s) => pick(s, "domain") === "Game Development"),
    `total=${String(skills.data.total)}`,
  );
  const gd = await call("/api/v1/skills/godot-gdscript");
  check(
    "Skill detail with content & attribution",
    gd.status === 200 && String(gd.data.content ?? "").length > 500 && String(gd.data.sourceRepo ?? "").includes("gamedev-skills"),
    `license=${String(gd.data.license)}`,
  );
  const invalidIngest = await call("/api/v1/skills", {
    method: "POST",
    body: JSON.stringify({ name: "x", summary: "too short", content: "too short" }),
  });
  check("Ingest validation (422)", invalidIngest.status === 422, `HTTP ${invalidIngest.status} code=${String(pick(invalidIngest.data, "error", "code"))}`);

  // 10. Feedback v2 + duplicate guard
  const feedbackToken = String(game.data.feedbackToken ?? "");
  if (feedbackToken) {
    const fb = await call("/api/v1/feedback", {
      method: "POST",
      body: JSON.stringify({
        routeId: feedbackToken,
        outcome: "solved",
        helpfulness: 5,
        accuracy: 5,
        actionability: 4,
        completeness: 4,
        wouldReuse: true,
        note: "Smoke test evidence",
        agent: { name: "smoke-test", model: "none" },
        execution: { durationMs: 1200, steps: 3, toolCalls: 1 },
      }),
    });
    check(
      "Feedback v2 accepted",
      fb.status === 200 && fb.data.ok === true && pick(fb.data, "feedback", "outcome") === "solved" && typeof pick(fb.data, "learning", "skillQuality") === "number",
      `outcome=${String(pick(fb.data, "feedback", "outcome"))} legacy=${String(pick(fb.data, "feedback", "legacy"))}`,
    );
    const dup = await call("/api/v1/feedback", { method: "POST", body: JSON.stringify({ routeId: feedbackToken, outcome: "not_solved", helpfulness: 2 }) });
    check("Feedback is immutable (409)", dup.status === 409, `HTTP ${dup.status}`);

    const wrongToken = String(appRouteToken(pg));
    if (wrongToken) {
      const routedSlug = String(pick(pg.data, "skill", "slug") ?? "");
      const a11ySlug = String(pick(a11y.data, "skill", "slug") ?? "godot-gdscript");
      const correctSlug = a11ySlug && a11ySlug !== routedSlug ? a11ySlug : "godot-gdscript";
      const correction = await call("/api/v1/feedback", {
        method: "POST",
        body: JSON.stringify({
          routeId: wrongToken,
          outcome: "not_solved",
          helpfulness: 1,
          failureMode: "wrong_skill",
          correctSkillSlug: correctSlug,
          note: "Smoke test correction",
          agent: { name: "smoke-test", model: "none" },
        }),
      });
      check(
        "Feedback correction recorded",
        correction.status === 200 && pick(correction.data, "learning", "corrected") === true,
        `correct=${correctSlug} quality=${String(pick(correction.data, "learning", "skillQuality"))}`,
      );
    }
  } else {
    check("Feedback v2 accepted", false, "no feedbackToken returned from route");
  }

  // 11. Models endpoint
  const models = await call("/api/v1/models");
  check("Read models", models.status === 200 && Boolean(models.data.active), `active=${String(pick(models.data, "active", "version"))}`);

  // 12. CLI
  const cliPath = path.resolve(process.cwd(), "cli", "skilldesk.mjs");
  const cliCache = mkdtempSync(path.join(os.tmpdir(), "skilldesk-smoke-cache-"));
  try {
    const env = { ...process.env, SKILLDESK_URL: baseUrl, SKILLDESK_API_KEY: apiKey, SKILLDESK_CACHE_DIR: cliCache, NO_COLOR: "1" };
    const slug = execFileSync(process.execPath, [cliPath, "route", "Our Godot 4 enemy stops chasing after losing sight of the player", "--context", smokeRun, "--slug"], { env, encoding: "utf8" }).trim();
    check("CLI: route --slug", slug.length > 0 && slug === gameSlug, `slug=${slug}`);
    const skipped = JSON.parse(execFileSync(process.execPath, [cliPath, "route", "hi", "--print", "json"], { env, encoding: "utf8" })) as { decision?: string; usage?: { next?: string } };
    check("CLI: local gate skips trivial task", skipped.decision === "skipped" && skipped.usage?.next === "proceed_without_skill", `decision=${String(skipped.decision)}`);
    const cliSearch = JSON.parse(execFileSync(process.execPath, [cliPath, "search", "react performance", "--limit", "3", "--json"], { env, encoding: "utf8" })) as { results?: unknown[] };
    check("CLI: search --json", Array.isArray(cliSearch.results) && cliSearch.results.length === 3, `results=${cliSearch.results?.length ?? 0}`);
    const cliHelp = execFileSync(process.execPath, [cliPath, "--help"], { env, encoding: "utf8" });
    check("CLI: help", cliHelp.includes("skilldesk route") && cliHelp.includes("--outcome"), "ok");
  } catch (error) {
    check("CLI calls", false, error instanceof Error ? error.message : String(error));
  } finally {
    rmSync(cliCache, { recursive: true, force: true });
  }

  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed.`);
  if (failed.length > 0) {
    console.error(`Failed: ${failed.map((f) => f.name).join(", ")}`);
    process.exit(1);
  }
}

function appRouteToken(result: { data: Record<string, unknown> }): string {
  return typeof result.data.feedbackToken === "string" ? result.data.feedbackToken : "";
}

main().catch((error) => {
  console.error("Smoke test aborted:", error instanceof Error ? error.message : error);
  process.exit(1);
});
