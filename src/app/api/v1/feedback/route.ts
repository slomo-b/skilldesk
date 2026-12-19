import { z } from "zod";

import { authenticateApiKey, checkRateLimit, rateLimitHeaders, touchApiKey } from "@/lib/api-keys";
import { apiError, apiJson, readJsonBody, zodDetails } from "@/lib/http";
import { submitRouteFeedback } from "@/lib/routing";

export const dynamic = "force-dynamic";

const feedbackBodySchema = z
  .object({
    routeId: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "routeId muss eine UUID sein."),
    helpful: z.boolean().optional(),
    label: z.enum(["helpful", "not_helpful", "wrong_skill"]).optional(),
    correctSkillSlug: z.string().regex(/^[a-z0-9][a-z0-9-]{1,79}$/).optional(),
    note: z.string().max(1000).optional(),
  })
  .refine((value) => value.helpful !== undefined || value.label !== undefined, {
    message: "Bitte helpful oder label angeben.",
    path: ["helpful"],
  });

export async function POST(request: Request) {
  const auth = await authenticateApiKey(request, "route");
  if (!auth.ok) return auth.response;
  const limitResult = checkRateLimit(`feedback:${auth.key.id}`, auth.key.rateLimitPerMin);
  if (!limitResult.allowed) {
    return apiError(429, "rate_limited", "Rate-Limit erreicht.", { retryAfterSeconds: limitResult.retryAfterSeconds });
  }
  const body = await readJsonBody(request);
  if (!body.ok) return body.response;
  const parsed = feedbackBodySchema.safeParse(body.value);
  if (!parsed.success) {
    return apiError(422, "validation_error", "Ungültige Feedback-Eingabe.", zodDetails(parsed.error));
  }
  void touchApiKey(auth.key.id).catch(() => undefined);
  const result = await submitRouteFeedback(parsed.data);
  if (!result.ok) {
    const status = result.code === "not_found" ? 404 : result.code === "duplicate" ? 409 : 422;
    return apiError(status, result.code, result.message);
  }
  return apiJson(result, { headers: rateLimitHeaders(limitResult) });
}
