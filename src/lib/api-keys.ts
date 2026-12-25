import { randomBytes } from "node:crypto";
import { and, desc, eq, isNull, sql } from "drizzle-orm";

import { db } from "./db";
import { apiError } from "./http";
import { getPlan } from "./plans";
import { apiKeys, auditLogs, workspaces, type ApiKey } from "./schema";
import { DEFAULT_AGENT_SCOPES, isApiScope, type ApiScope } from "./scopes";
import { sha256Hex } from "./text";

export { API_SCOPES, DEFAULT_AGENT_SCOPES, SCOPE_LABELS, isApiScope, type ApiScope } from "./scopes";

export interface ApiKeyWithSecret {
  key: ApiKey;
  secret: string;
}

export async function createApiKey(input: {
  name: string;
  scopes: string[];
  workspaceId: string;
  createdBy?: string | null;
  audit?: boolean;
}): Promise<ApiKeyWithSecret> {
  const workspace = await db.query.workspaces.findFirst({ where: eq(workspaces.id, input.workspaceId) });
  const plan = getPlan(workspace?.plan);
  const prefixPart = randomBytes(4).toString("hex");
  const secretPart = randomBytes(24).toString("base64url");
  const secret = `sd_live_${prefixPart}_${secretPart}`;
  const keyPrefix = `sd_live_${prefixPart}`;
  const scopes = input.scopes.filter(isApiScope);
  const [key] = await db
    .insert(apiKeys)
    .values({
      name: input.name,
      workspaceId: input.workspaceId,
      keyPrefix,
      keyHash: sha256Hex(secret),
      scopes: scopes.length > 0 ? scopes : DEFAULT_AGENT_SCOPES,
      // Rate limits are fixed by the workspace plan, never chosen per key.
      rateLimitPerMin: plan.rateLimitPerMin,
      createdBy: input.createdBy ?? null,
    })
    .returning();
  if (input.audit) {
    await db.insert(auditLogs).values({
      userId: input.createdBy ?? null,
      action: "api_key.create",
      entity: "api_key",
      entityId: key.id,
      metadata: { name: key.name, scopes: key.scopes, prefix: key.keyPrefix, workspaceId: input.workspaceId },
    });
  }
  return { key, secret };
}

export async function listApiKeys(workspaceId?: string): Promise<ApiKey[]> {
  if (workspaceId) {
    return db.select().from(apiKeys).where(eq(apiKeys.workspaceId, workspaceId)).orderBy(desc(apiKeys.createdAt));
  }
  return db.select().from(apiKeys).orderBy(desc(apiKeys.createdAt));
}

export async function revokeApiKey(id: string, userId?: string | null, workspaceId?: string): Promise<boolean> {
  const conditions = [eq(apiKeys.id, id), isNull(apiKeys.revokedAt)];
  if (workspaceId) conditions.push(eq(apiKeys.workspaceId, workspaceId));
  const [updated] = await db
    .update(apiKeys)
    .set({ revokedAt: new Date() })
    .where(and(...conditions))
    .returning();
  if (!updated) return false;
  await db.insert(auditLogs).values({
    userId: userId ?? null,
    action: "api_key.revoke",
    entity: "api_key",
    entityId: id,
    metadata: { name: updated.name, prefix: updated.keyPrefix, workspaceId: updated.workspaceId },
  });
  return true;
}

export function extractApiKey(request: Request): string | null {
  const auth = request.headers.get("authorization");
  if (auth) {
    const match = /^Bearer\s+(.+)$/i.exec(auth.trim());
    if (match) return match[1].trim();
  }
  const headerKey = request.headers.get("x-api-key");
  return headerKey?.trim() || null;
}

type AuthResult = { ok: true; key: ApiKey } | { ok: false; response: Response };

export async function authenticateApiKey(request: Request, requiredScope?: ApiScope): Promise<AuthResult> {
  const raw = extractApiKey(request);
  if (!raw) {
    return {
      ok: false,
      response: apiError(401, "missing_api_key", "Missing API key. Send it as `Authorization: Bearer sd_live_...`."),
    };
  }
  const rows = await db
    .select({ key: apiKeys, plan: workspaces.plan })
    .from(apiKeys)
    .leftJoin(workspaces, eq(apiKeys.workspaceId, workspaces.id))
    .where(eq(apiKeys.keyHash, sha256Hex(raw)))
    .limit(1);
  const row = rows[0];
  if (!row || row.key.revokedAt) {
    return { ok: false, response: apiError(401, "invalid_api_key", "The API key is invalid or has been revoked.") };
  }
  if (requiredScope && !row.key.scopes.includes(requiredScope)) {
    return {
      ok: false,
      response: apiError(403, "insufficient_scope", `This API key is missing the "${requiredScope}" scope.`),
    };
  }
  // Effective rate limit always follows the current workspace plan, so legacy
  // keys with old custom limits and plan upgrades/downgrades take effect at once.
  const effectiveKey: ApiKey = { ...row.key, rateLimitPerMin: getPlan(row.plan).rateLimitPerMin };
  return { ok: true, key: effectiveKey };
}

export async function touchApiKey(id: string): Promise<void> {
  // Throttle last_used_at writes to at most once every 30 seconds per key.
  await db
    .update(apiKeys)
    .set({ lastUsedAt: new Date() })
    .where(and(eq(apiKeys.id, id), sql`(${apiKeys.lastUsedAt} IS NULL OR ${apiKeys.lastUsedAt} < now() - interval '30 seconds')`));
}

interface RateLimitEntry {
  windowStart: number;
  count: number;
}

const globalForRateLimit = globalThis as unknown as {
  __skilldeskRateLimits?: Map<string, RateLimitEntry>;
};
const rateLimits = globalForRateLimit.__skilldeskRateLimits ?? new Map<string, RateLimitEntry>();
globalForRateLimit.__skilldeskRateLimits = rateLimits;

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAt: number;
  retryAfterSeconds: number;
}

export function checkRateLimit(keyId: string, limitPerMin: number): RateLimitResult {
  const now = Date.now();
  const windowMs = 60_000;
  let entry = rateLimits.get(keyId);
  if (!entry || now - entry.windowStart >= windowMs) {
    entry = { windowStart: now, count: 0 };
    rateLimits.set(keyId, entry);
  }
  const resetAt = entry.windowStart + windowMs;
  if (entry.count >= limitPerMin) {
    return { allowed: false, limit: limitPerMin, remaining: 0, resetAt, retryAfterSeconds: Math.max(1, Math.ceil((resetAt - now) / 1000)) };
  }
  entry.count += 1;
  if (rateLimits.size > 10_000) {
    for (const [k, v] of rateLimits) if (now - v.windowStart >= windowMs) rateLimits.delete(k);
  }
  return { allowed: true, limit: limitPerMin, remaining: Math.max(0, limitPerMin - entry.count), resetAt, retryAfterSeconds: 0 };
}

export function rateLimitHeaders(result: RateLimitResult): Record<string, string> {
  return {
    "X-RateLimit-Limit": String(result.limit),
    "X-RateLimit-Remaining": String(result.remaining),
    "X-RateLimit-Reset": String(Math.ceil(result.resetAt / 1000)),
  };
}
