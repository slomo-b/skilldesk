import { eq, sql } from "drizzle-orm";

import { db, getLibraryRevision } from "@/lib/db";
import { apiError, apiJson } from "@/lib/http";
import { getActiveModel } from "@/lib/model/store";
import { routeTask } from "@/lib/routing";
import { skills } from "@/lib/schema";
import { searchLibrary } from "@/lib/search";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

function authorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  return request.headers.get("authorization") === `Bearer ${secret}`;
}

interface Check {
  name: string;
  passed: boolean;
  detail: string;
}

/** Lightweight production self-check for the Coolify scheduled task. Read-only, never persists route events. */
async function handle(request: Request) {
  if (!authorized(request)) return apiError(401, "unauthorized", "Missing or invalid cron secret.");
  const started = Date.now();
  const checks: Check[] = [];
  try {
    const [skillCountRow] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(skills)
      .where(eq(skills.status, "active"));
    const activeSkills = Number(skillCountRow?.count ?? 0);
    checks.push({ name: "skills", passed: activeSkills > 0, detail: `${activeSkills} active skills` });

    const revision = await getLibraryRevision();
    const active = await getActiveModel();
    const modelCoverage = active ? active.compiled.classes.length : 0;
    checks.push({
      name: "active_model",
      passed: Boolean(active) && modelCoverage === activeSkills,
      detail: active
        ? `${active.row.version} (${modelCoverage}/${activeSkills} classes${active.row.libraryRevision === revision ? "" : `, stale revision ${active.row.libraryRevision} != ${revision}`})`
        : "no active model",
    });
    if (active) {
      const validation = active.compiled.artifact.metrics?.validation;
      const top1 = validation?.top1 ?? null;
      checks.push({
        name: "model_validation",
        passed: top1 === null || top1 >= 0.8,
        detail:
          top1 === null
            ? "no validation metrics"
            : `validation Top-1 ${(top1 * 100).toFixed(1)}% · ECE ${(validation?.ece ?? 0).toFixed(3)}`,
      });
    }

    const search = await searchLibrary({ q: "docker container hardening", limit: 5, mode: "hybrid" });
    checks.push({
      name: "search",
      passed: search.hits.length > 0,
      detail: `${search.hits.length} hits in ${Math.round(search.tookMs)} ms · top ${search.hits[0]?.doc.slug ?? "—"}`,
    });

    const route = await routeTask({
      task: "Audit our checkout form against WCAG 2.2 AA and fix keyboard focus and contrast issues.",
      topK: 3,
      includeContent: false,
      persist: false,
      source: "api",
    });
    checks.push({
      name: "route",
      passed: route.decision !== "no_match" && Boolean(route.skill),
      detail: `${route.decision} · ${route.skill?.slug ?? "none"} · ${Math.round(route.confidence * 100)}% · ${route.timings.totalMs.toFixed(0)} ms`,
    });

    const ok = checks.every((check) => check.passed);
    return apiJson(
      {
        ok,
        service: "skilldesk",
        modelVersion: active?.row.version ?? null,
        libraryRevision: revision,
        activeSkills,
        checks,
        tookMs: Date.now() - started,
      },
      { status: ok ? 200 : 500 },
    );
  } catch (error) {
    console.error("self-check failed", error instanceof Error ? error.message : error);
    return apiJson(
      {
        ok: false,
        service: "skilldesk",
        error: error instanceof Error ? error.message : String(error),
        checks,
        tookMs: Date.now() - started,
      },
      { status: 500 },
    );
  }
}

export async function GET(request: Request) {
  return handle(request);
}

export async function POST(request: Request) {
  return handle(request);
}
