import type { SkillDoc } from "./search-core";

export function serializeSkillSummary(doc: SkillDoc) {
  return {
    slug: doc.slug,
    name: doc.name,
    summary: doc.summary,
    taskType: doc.category,
    category: doc.category,
    domain: doc.domain,
    tags: doc.tags,
    tools: doc.tools,
    riskLevel: doc.riskLevel,
    status: doc.status,
    version: doc.version,
    author: doc.author,
    license: doc.license,
    source: doc.source,
    sourceRepo: doc.sourceRepo,
    sourcePath: doc.sourcePath,
    sourceCommit: doc.sourceCommit,
    sourceUrl: doc.sourceUrl,
    routeCount: doc.routeCount,
    feedbackCount: doc.feedbackCount,
    qualityScore: Math.round(doc.qualityScore * 1000) / 1000,
    avgHelpfulness: Math.round(doc.avgHelpfulness * 100) / 100,
    updatedAt: doc.updatedAt.toISOString(),
  };
}

export function serializeSkillFull(doc: SkillDoc, includeContent = true) {
  return {
    ...serializeSkillSummary(doc),
    description: doc.description,
    whenToUse: doc.whenToUse,
    whenNotToUse: doc.whenNotToUse,
    triggers: doc.triggers,
    examples: doc.examples,
    ...(includeContent ? { content: doc.content } : {}),
  };
}
