import { z } from "zod";

import { authenticateApiKey, checkRateLimit, rateLimitHeaders, touchApiKey } from "@/lib/api-keys";
import { apiError, apiJson, readJsonBody, zodDetails } from "@/lib/http";
import { applyRouteCacheMetadata, findRouteCache, routeCacheFingerprint, routeCacheTtlMs, storeRouteCache } from "@/lib/route-cache";
import { routeTask, type RouteResult } from "@/lib/routing";
import { checkWorkspaceQuota } from "@/lib/workspaces";

export const dynamic = "force-dynamic";

const routeBodySchema = z.object({
  task: z.string().trim().min(3, "task must be at least 3 characters.").max(2000, "task must be at most 2000 characters."),
  context: z.string().trim().max(4000, "context must be at most 4000 characters.").optional(),
  topK: z.number().int().min(1).max(10).optional(),
  includeContent: z.boolean().optional(),
  filters: z
    .object({
      category: z.string().trim().max(80).optional(),
      domain: z.string().trim().max(80).optional(),
      tags: z.array(z.string().trim().min(1).max(60)).max(10).optional(),
      tools: z.array(z.string().trim().min(1).max(60)).max(10).optional(),
      risks: z.array(z.enum(["low", "medium", "high"])).max(3).optional(),
    })
    .optional(),
});

export async function POST(request: Request) {
  const auth = await authenticateApiKey(request, "route");
  if (!auth.ok) return auth.response;
  const limit = await checkRateLimit(auth.key.id, auth.key.rateLimitPerMin);
  if (!limit.allowed) {
    return apiError(429, "rate_limited", "Rate limit reached. Retry later.", { retryAfterSeconds: limit.retryAfterSeconds });
  }
  const body = await readJsonBody(request);
  if (!body.ok) return body.response;
  const parsed = routeBodySchema.safeParse(body.value);
  if (!parsed.success) {
    return apiError(422, "validation_error", "Invalid input for /api/v1/route.", zodDetails(parsed.error));
  }
  void touchApiKey(auth.key.id).catch(() => undefined);
  const input = parsed.data;
  const source = request.headers.get("x-skilldesk-client")?.toLowerCase() === "cli" ? "cli" : "api";
  const topK = input.topK ?? 3;
  const includeContent = input.includeContent ?? true;
  const workspaceId = auth.key.workspaceId;
  const ttlMs = workspaceId ? routeCacheTtlMs() : 0;
  const fingerprint = workspaceId
    ? routeCacheFingerprint({
        workspaceId,
        task: input.task,
        context: input.context,
        topK,
        includeContent,
        filters: input.filters,
      })
    : null;
  const quota = await checkWorkspaceQuota(workspaceId);

  // Identical requests within the dedupe TTL return the previous answer without
  // creating a route event or consuming monthly quota. Cache hits are still
  // allowed when the workspace is over quota.
  if (ttlMs > 0 && fingerprint) {
    try {
      const cached = await findRouteCache(fingerprint);
      if (cached) {
        const result = applyRouteCacheMetadata(cached.response, {
          ageMs: cached.ageMs,
          expiresAt: cached.expiresAt,
          feedbackSubmitted: cached.feedbackSubmitted,
        });
        const headers = rateLimitHeaders(limit);
        headers["X-SkillDesk-Cache"] = "hit";
        headers["X-SkillDesk-Model"] = result.model?.version ?? "retrieval";
        headers["X-SkillDesk-Skill"] = result.skill?.slug ?? "";
        headers["X-SkillDesk-Quota-Limit"] = String(quota.limit);
        headers["X-SkillDesk-Quota-Used"] = String(quota.used);
        headers["X-SkillDesk-Quota-Remaining"] = String(quota.remaining);
        return apiJson(result, { headers });
      }
    } catch (error) {
      console.error("route cache lookup failed", error instanceof Error ? error.message : error);
    }
  }

  if (!quota.allowed) {
    return apiError(429, "monthly_quota_exceeded", "Monthly route quota reached. Upgrade the workspace plan or wait for the next period.", {
      used: quota.used,
      limit: quota.limit,
      resetsAt: new Date(quota.resetAt).toISOString(),
    });
  }
  try {
    const result = await routeTask({
      task: input.task,
      context: input.context,
      topK,
      includeContent,
      filters: input.filters,
      source,
      apiKeyId: auth.key.id,
      workspaceId: auth.key.workspaceId,
      trackPopularity: request.headers.get("x-skilldesk-smoke") !== "1",
    });
    if (ttlMs > 0 && fingerprint && workspaceId) {
      try {
        await storeRouteCache({
          fingerprint,
          workspaceId,
          requestId: result.requestId,
          result,
          ttlMs,
        });
      } catch (error) {
        console.error("route cache store failed", error instanceof Error ? error.message : error);
      }
    }
    const headers = rateLimitHeaders(limit);
    headers["X-SkillDesk-Cache"] = ttlMs > 0 ? "miss" : "disabled";
    headers["X-SkillDesk-Model"] = result.model?.version ?? "retrieval";
    headers["X-SkillDesk-Skill"] = result.skill?.slug ?? "";
    headers["X-SkillDesk-Quota-Limit"] = String(quota.limit);
    headers["X-SkillDesk-Quota-Used"] = String(quota.used + 1);
    headers["X-SkillDesk-Quota-Remaining"] = String(Math.max(0, quota.remaining - 1));
    return apiJson(result as RouteResult, { headers });
  } catch (error) {
    console.error("route failed", error instanceof Error ? error.message : error);
    return apiError(500, "routing_failed", "Routing failed. Please try again later.");
  }
}
