import "server-only";

import { createHash } from "node:crypto";
import { and, eq, gt, sql } from "drizzle-orm";

import { db } from "./db";
import type { RouteResult } from "./routing";
import { routeCache, routeEvents } from "./schema";

const DEFAULT_ROUTE_CACHE_TTL_SECONDS = 900;
const MAX_ROUTE_CACHE_TTL_SECONDS = 86_400;

export interface RouteCacheKeyInput {
  workspaceId: string;
  task: string;
  context?: string;
  topK?: number;
  includeContent?: boolean;
  filters?: unknown;
}

function stableStringify(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map((item) => stableStringify(item)).join(",")}]`;
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    return `{${Object.keys(record)
      .sort()
      .filter((key) => record[key] !== undefined)
      .map((key) => `${JSON.stringify(key)}:${stableStringify(record[key])}`)
      .join(",")}}`;
  }
  return JSON.stringify(value);
}

function normalizeText(value: string | undefined): string {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/\s+([,.;:!?])/g, "$1")
    .trim();
}

/**
 * Identical request fingerprint within a workspace. The cache key intentionally
 * ignores source (CLI/API) and API key so retries and multiple agents of the
 * same workspace share the same route answer.
 */
export function routeCacheFingerprint(input: RouteCacheKeyInput): string {
  const payload = {
    workspaceId: input.workspaceId,
    task: normalizeText(input.task),
    context: normalizeText(input.context),
    topK: input.topK ?? 3,
    includeContent: input.includeContent !== false,
    filters: input.filters ?? null,
  };
  return createHash("sha256").update(stableStringify(payload)).digest("hex");
}

export function routeCacheTtlMs(): number {
  const raw = Number(process.env.ROUTE_CACHE_TTL_SECONDS ?? DEFAULT_ROUTE_CACHE_TTL_SECONDS);
  if (!Number.isFinite(raw)) return DEFAULT_ROUTE_CACHE_TTL_SECONDS * 1000;
  const seconds = Math.min(MAX_ROUTE_CACHE_TTL_SECONDS, Math.max(0, Math.trunc(raw)));
  return seconds * 1000;
}

export interface RouteCacheHit {
  response: RouteResult;
  feedbackSubmitted: boolean;
  ageMs: number;
  expiresAt: Date;
}

export async function findRouteCache(fingerprint: string): Promise<RouteCacheHit | null> {
  const rows = await db
    .select({
      response: routeCache.response,
      createdAt: routeCache.createdAt,
      expiresAt: routeCache.expiresAt,
      feedback: routeEvents.feedback,
    })
    .from(routeCache)
    .innerJoin(routeEvents, eq(routeEvents.id, routeCache.routeEventId))
    .where(and(eq(routeCache.fingerprint, fingerprint), gt(routeCache.expiresAt, new Date())))
    .limit(1);
  const row = rows[0];
  if (!row) return null;
  void db
    .update(routeCache)
    .set({ hits: sql`${routeCache.hits} + 1`, lastHitAt: new Date() })
    .where(eq(routeCache.fingerprint, fingerprint))
    .catch(() => undefined);
  return {
    response: row.response as unknown as RouteResult,
    feedbackSubmitted: row.feedback !== null,
    ageMs: Math.max(0, Date.now() - row.createdAt.getTime()),
    expiresAt: row.expiresAt,
  };
}

export async function storeRouteCache(input: {
  fingerprint: string;
  workspaceId: string;
  requestId: string;
  result: RouteResult;
  ttlMs: number;
}): Promise<void> {
  if (input.ttlMs <= 0) return;
  const [event] = await db
    .select({ id: routeEvents.id })
    .from(routeEvents)
    .where(eq(routeEvents.requestId, input.requestId))
    .limit(1);
  if (!event) return;
  const now = new Date();
  const expiresAt = new Date(now.getTime() + input.ttlMs);
  await db
    .insert(routeCache)
    .values({
      fingerprint: input.fingerprint,
      workspaceId: input.workspaceId,
      routeEventId: event.id,
      response: input.result as unknown as Record<string, unknown>,
      expiresAt,
      createdAt: now,
      lastHitAt: now,
    })
    .onConflictDoUpdate({
      target: routeCache.fingerprint,
      set: {
        workspaceId: input.workspaceId,
        routeEventId: event.id,
        response: input.result as unknown as Record<string, unknown>,
        hits: 0,
        createdAt: now,
        lastHitAt: now,
        expiresAt,
      },
    });
}

export function applyRouteCacheMetadata(
  result: RouteResult,
  meta: { ageMs: number; expiresAt: Date; feedbackSubmitted: boolean },
): RouteResult {
  const out = JSON.parse(JSON.stringify(result)) as RouteResult;
  out.cached = true;
  out.cache = {
    hit: true,
    source: "server",
    ageMs: meta.ageMs,
    expiresAt: meta.expiresAt.toISOString(),
  };
  if (meta.feedbackSubmitted && out.usage?.feedback) {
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
