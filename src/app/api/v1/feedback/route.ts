import { z } from "zod";

import { authenticateApiKey, checkRateLimit, rateLimitHeaders, touchApiKey } from "@/lib/api-keys";
import { apiError, apiJson, readJsonBody, zodDetails } from "@/lib/http";
import { submitRouteFeedback } from "@/lib/routing";

export const dynamic = "force-dynamic";

const rating = z.number().int().min(1).max(5);
const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const slugRe = /^[a-z0-9][a-z0-9-]{1,79}$/;

const feedbackBodySchema = z
  .object({
    routeId: z.string().regex(uuidRe, "routeId must be a UUID."),
    outcome: z.enum(["solved", "partially_solved", "not_solved", "abandoned"]).optional(),
    helpfulness: rating.optional(),
    accuracy: rating.optional(),
    actionability: rating.optional(),
    completeness: rating.optional(),
    clarity: rating.optional(),
    wouldReuse: z.boolean().optional(),
    failureMode: z.enum(["wrong_skill", "missing_skill", "missing_info", "outdated", "too_vague", "tool_error", "other"]).optional(),
    correctSkillSlug: z.string().regex(slugRe, "correctSkillSlug must be a valid skill slug.").optional(),
    note: z.string().max(2000).optional(),
    improvement: z.string().max(2000).optional(),
    agent: z
      .object({
        name: z.string().trim().max(80).optional(),
        model: z.string().trim().max(100).optional(),
        version: z.string().trim().max(40).optional(),
      })
      .optional(),
    execution: z
      .object({
        durationMs: z.number().int().min(0).max(2_000_000_000).optional(),
        steps: z.number().int().min(0).max(1_000_000).optional(),
        toolCalls: z.number().int().min(0).max(1_000_000).optional(),
        tokens: z.number().int().min(0).max(2_000_000_000).optional(),
        retries: z.number().int().min(0).max(10_000).optional(),
      })
      .optional(),
    // Legacy v1 fields
    helpful: z.boolean().optional(),
    label: z.enum(["helpful", "not_helpful", "wrong_skill"]).optional(),
  })
  .superRefine((value, ctx) => {
    if (value.outcome === undefined && value.label === undefined && value.helpful === undefined) {
      ctx.addIssue({ code: "custom", path: ["outcome"], message: "Provide outcome + helpfulness, or the legacy helpful/label field." });
    }
    if (value.outcome !== undefined && value.helpfulness === undefined) {
      ctx.addIssue({ code: "custom", path: ["helpfulness"], message: "helpfulness (1-5) is required together with outcome." });
    }
    if (value.failureMode === "wrong_skill" && !value.correctSkillSlug) {
      ctx.addIssue({ code: "custom", path: ["correctSkillSlug"], message: "correctSkillSlug is required when failureMode is wrong_skill." });
    }
    if (value.label === "wrong_skill" && !value.correctSkillSlug) {
      ctx.addIssue({ code: "custom", path: ["correctSkillSlug"], message: "correctSkillSlug is required for label=wrong_skill." });
    }
  });

export async function POST(request: Request) {
  const auth = await authenticateApiKey(request, "route");
  if (!auth.ok) return auth.response;
  const limitResult = await checkRateLimit(`feedback:${auth.key.id}`, auth.key.rateLimitPerMin);
  if (!limitResult.allowed) {
    return apiError(429, "rate_limited", "Rate limit reached. Retry later.", { retryAfterSeconds: limitResult.retryAfterSeconds });
  }
  const body = await readJsonBody(request);
  if (!body.ok) return body.response;
  const parsed = feedbackBodySchema.safeParse(body.value);
  if (!parsed.success) {
    return apiError(422, "validation_error", "Invalid feedback payload.", zodDetails(parsed.error));
  }
  void touchApiKey(auth.key.id).catch(() => undefined);
  try {
    const result = await submitRouteFeedback({ ...parsed.data, workspaceId: auth.key.workspaceId });
    if (!result.ok) {
      const status = result.code === "not_found" ? 404 : result.code === "duplicate" ? 409 : 422;
      return apiError(status, result.code, result.message);
    }
    return apiJson(result, { headers: rateLimitHeaders(limitResult), status: 200 });
  } catch (error) {
    console.error("feedback failed", error instanceof Error ? error.message : error);
    return apiError(500, "feedback_failed", "Feedback could not be saved. Please try again later.");
  }
}
