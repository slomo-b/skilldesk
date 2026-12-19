import { z } from "zod";

import { authenticateApiKey, checkRateLimit, rateLimitHeaders, touchApiKey } from "@/lib/api-keys";
import { apiError, apiJson, readJsonBody, zodDetails } from "@/lib/http";
import { routeTask } from "@/lib/routing";

export const dynamic = "force-dynamic";

const routeBodySchema = z.object({
  task: z.string().trim().min(3, "task muss mindestens 3 Zeichen haben.").max(2000, "task darf maximal 2000 Zeichen haben."),
  context: z.string().trim().max(4000, "context darf maximal 4000 Zeichen haben.").optional(),
  topK: z.number().int().min(1).max(10).optional(),
  includeContent: z.boolean().optional(),
  filters: z
    .object({
      category: z.string().trim().max(80).optional(),
      tags: z.array(z.string().trim().min(1).max(60)).max(10).optional(),
      tools: z.array(z.string().trim().min(1).max(60)).max(10).optional(),
      risks: z.array(z.enum(["low", "medium", "high"])).max(3).optional(),
    })
    .optional(),
});

export async function POST(request: Request) {
  const auth = await authenticateApiKey(request, "route");
  if (!auth.ok) return auth.response;
  const limit = checkRateLimit(auth.key.id, auth.key.rateLimitPerMin);
  if (!limit.allowed) {
    return apiError(429, "rate_limited", "Rate-Limit erreicht. Bitte später erneut versuchen.", {
      retryAfterSeconds: limit.retryAfterSeconds,
    });
  }
  const body = await readJsonBody(request);
  if (!body.ok) return body.response;
  const parsed = routeBodySchema.safeParse(body.value);
  if (!parsed.success) {
    return apiError(422, "validation_error", "Ungültige Eingabe für /api/v1/route.", zodDetails(parsed.error));
  }
  void touchApiKey(auth.key.id).catch(() => undefined);
  const input = parsed.data;
  const source = request.headers.get("x-skilldesk-client")?.toLowerCase() === "cli" ? "cli" : "api";
  try {
    const result = await routeTask({
      task: input.task,
      context: input.context,
      topK: input.topK ?? 3,
      includeContent: input.includeContent ?? true,
      filters: input.filters,
      source,
      apiKeyId: auth.key.id,
    });
    const headers = rateLimitHeaders(limit);
    headers["X-SkillDesk-Model"] = result.model?.version ?? "retrieval";
    headers["X-SkillDesk-Skill"] = result.skill?.slug ?? "";
    return apiJson(result, { headers });
  } catch (error) {
    console.error("route failed", error instanceof Error ? error.message : error);
    return apiError(500, "routing_failed", "Das Routing ist fehlgeschlagen. Bitte später erneut versuchen.");
  }
}
