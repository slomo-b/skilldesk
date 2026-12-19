import "server-only";

import type { DemoPreview } from "./demo-preview";
import { routeTask } from "./routing";

/** Routes a landing-page example without writing route events or feedback tokens. */
export async function getDemoPreview(task: string): Promise<DemoPreview> {
  const result = await routeTask({ task, topK: 3, includeContent: false, source: "api", persist: false, apiKeyId: null, workspaceId: null });
  return {
    demo: true,
    task,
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
  };
}
