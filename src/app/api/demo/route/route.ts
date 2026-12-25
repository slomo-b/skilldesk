import { z } from "zod";

import { apiError, apiJson, clientIp, readJsonBody, zodDetails } from "@/lib/http";
import { checkRateLimit } from "@/lib/api-keys";
import { sha256Hex } from "@/lib/text";
import { routeTask } from "@/lib/routing";

export const dynamic = "force-dynamic";

const demoBodySchema = z.object({
  task: z.string().trim().min(6, "Describe the task in at least 6 characters.").max(500, "Keep the demo task under 500 characters."),
});

/** Public, rate-limited routing preview for the landing page. Never writes route events. */
export async function POST(request: Request) {
  const ip = clientIp(request);
  const [ipLimit, globalLimit] = await Promise.all([
    checkRateLimit(`demo:ip:${sha256Hex(ip)}`, 5),
    checkRateLimit("demo:global", 60),
  ]);
  if (!ipLimit.allowed || !globalLimit.allowed) {
    return apiError(429, "rate_limited", "The public demo is busy. Try again in a minute or start free for your own API key.");
  }
  const body = await readJsonBody(request, 8 * 1024);
  if (!body.ok) return body.response;
  const parsed = demoBodySchema.safeParse(body.value);
  if (!parsed.success) return apiError(422, "validation_error", "Invalid demo input.", zodDetails(parsed.error));

  try {
    const result = await routeTask({ task: parsed.data.task, topK: 3, includeContent: false, source: "api", persist: false, apiKeyId: null, workspaceId: null });
    return apiJson(
      {
        demo: true,
        decision: result.decision,
        confidence: result.confidence,
        reason: result.reason,
        skill: result.skill
          ? {
              slug: result.skill.slug,
              name: result.skill.name,
              taskType: result.skill.taskType,
              domain: result.skill.domain,
              summary: result.skill.summary,
              qualityScore: result.skill.qualityScore,
              feedbackCount: result.skill.feedbackCount,
            }
          : null,
        alternatives: result.alternatives.map((alt) => ({ slug: alt.slug, name: alt.name, taskType: alt.taskType, domain: alt.domain, confidence: alt.confidence })),
        signals: {
          mode: result.signals.mode,
          matchedFields: result.signals.matchedFields,
          matchedConcepts: result.signals.matchedConcepts,
          candidatesEvaluated: result.signals.candidatesEvaluated,
        },
        timings: result.timings,
        warnings: result.warnings,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("public demo route failed", error instanceof Error ? error.message : error);
    return apiError(500, "demo_failed", "The demo could not route this task. Please try again.");
  }
}
