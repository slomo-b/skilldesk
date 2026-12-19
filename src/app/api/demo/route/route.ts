import { z } from "zod";

import { apiError, apiJson, clientIp, readJsonBody, zodDetails } from "@/lib/http";
import { routeTask } from "@/lib/routing";

export const dynamic = "force-dynamic";

const demoBodySchema = z.object({
  task: z.string().trim().min(6, "Describe the task in at least 6 characters.").max(500, "Keep the demo task under 500 characters."),
});

interface DemoEntry {
  windowStart: number;
  count: number;
}

const globalForDemo = globalThis as unknown as {
  __skilldeskDemoLimits?: Map<string, DemoEntry>;
};
const demoLimits = globalForDemo.__skilldeskDemoLimits ?? new Map<string, DemoEntry>();
globalForDemo.__skilldeskDemoLimits = demoLimits;

function allowDemo(key: string, limit: number): boolean {
  const now = Date.now();
  let entry = demoLimits.get(key);
  if (!entry || now - entry.windowStart >= 60_000) {
    entry = { windowStart: now, count: 0 };
    demoLimits.set(key, entry);
  }
  if (entry.count >= limit) return false;
  entry.count += 1;
  if (demoLimits.size > 5000) {
    for (const [k, v] of demoLimits) if (now - v.windowStart >= 60_000) demoLimits.delete(k);
  }
  return true;
}

/** Public, rate-limited routing preview for the landing page. Never writes route events. */
export async function POST(request: Request) {
  const ip = clientIp(request);
  if (!allowDemo(`ip:${ip}`, 12) || !allowDemo("global", 240)) {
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
