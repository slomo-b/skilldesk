#!/usr/bin/env tsx
/**
 * Exports the rolling real-feedback holdout from skill_feedback + route_events
 * as a benchmark file compatible with scripts/benchmark-routing.ts.
 *
 * The exported tasks are withheld from training by src/lib/model/feedback-holdout.ts
 * (the trainer uses the same selection), so evaluating a model on this file is a
 * genuine out-of-training check on real agent tasks.
 *
 * Usage:
 *   DATABASE_URL=postgres://... npx tsx scripts/export-feedback-holdout.ts \
 *     --out benchmarks/feedback-holdout.local.json
 *
 * Output contains task text and feedback metadata but never feedback notes,
 * workspace names or API keys. The default output path is gitignored.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { loadScriptEnv } from "./_env";

loadScriptEnv();

function arg(name: string, fallback?: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1] : fallback;
}

async function main(): Promise<void> {
  const outPath = arg("out", "benchmarks/feedback-holdout.local.json")!;
  const { desc, eq } = await import("drizzle-orm");
  const { db, client } = await import("../src/lib/db");
  const { skillFeedback, routeEvents, skills } = await import("../src/lib/schema");
  const { buildAliasGroups } = await import("../src/lib/skill-aliases");
  const {
    buildFeedbackHoldout,
    getFeedbackHoldoutConfig,
    isContradictoryFeedback,
    isTestFeedbackAgent,
    isTestFeedbackNote,
  } = await import("../src/lib/model/feedback-holdout");
  const { analyzeQuery } = await import("../src/lib/text");

  try {
    const allSkillRows = await db
      .select({ id: skills.id, slug: skills.slug })
      .from(skills);
    const slugById = new Map(allSkillRows.map((row) => [row.id, row.slug]));
    const activeSkills = await db
      .select({ id: skills.id, slug: skills.slug, name: skills.name, category: skills.category })
      .from(skills)
      .where(eq(skills.status, "active"));
    const activeBySlug = new Map(activeSkills.map((row) => [row.slug, row]));
    const aliasGroups = buildAliasGroups(activeSkills.map((row) => ({ slug: row.slug, name: row.name })));

    const rows = await db
      .select({
        feedbackId: skillFeedback.id,
        routeEventId: skillFeedback.routeEventId,
        task: routeEvents.task,
        context: routeEvents.context,
        outcome: skillFeedback.outcome,
        helpfulness: skillFeedback.helpfulness,
        failureMode: skillFeedback.failureMode,
        skillId: skillFeedback.skillId,
        correctSkillId: skillFeedback.correctSkillId,
        agentName: skillFeedback.agentName,
        note: skillFeedback.note,
        createdAt: skillFeedback.createdAt,
        routeDecision: routeEvents.decision,
        routeConfidence: routeEvents.confidence,
        routeSkillSlug: routeEvents.skillSlug,
        routeModelVersion: routeEvents.modelVersion,
        routeSource: routeEvents.source,
      })
      .from(skillFeedback)
      .innerJoin(routeEvents, eq(skillFeedback.routeEventId, routeEvents.id))
      .orderBy(desc(skillFeedback.createdAt))
      .limit(2500);

    const config = getFeedbackHoldoutConfig();
    const filteredRows = rows.filter(
      (row) =>
        !isTestFeedbackAgent(row.agentName) &&
        !isTestFeedbackNote(row.note) &&
        !isContradictoryFeedback(row.outcome, row.failureMode),
    );
    const holdout = buildFeedbackHoldout(
      filteredRows.map((row) => ({
        feedbackId: row.feedbackId,
        task: row.task,
        context: row.context,
        outcome: row.outcome,
        helpfulness: row.helpfulness,
        failureMode: row.failureMode,
        selectedSlug: row.skillId ? (slugById.get(row.skillId) ?? null) : null,
        correctedSlug: row.correctSkillId ? (slugById.get(row.correctSkillId) ?? null) : null,
        createdAt: row.createdAt,
      })),
      aliasGroups,
      config,
      new Set(activeSkills.map((row) => row.slug)),
    );

    const metaByFeedbackId = new Map(rows.map((row) => [row.feedbackId, row]));
    const tasks = holdout.cases
      .filter((item) => activeBySlug.has(item.targetSlug))
      .map((item) => {
        const meta = metaByFeedbackId.get(item.feedbackId)!;
        const target = activeBySlug.get(item.targetSlug);
        const language = analyzeQuery(item.text).language;
        return {
          id: `fb-${item.feedbackId.slice(0, 8)}`,
          lang: language === "unknown" ? "unknown" : language,
          category: target?.category ?? "real-feedback",
          task: item.text,
          expectedSlugs: item.expectedSlugs.filter((slug) => activeBySlug.has(slug)),
          split: "test" as const,
          origin: "feedback" as const,
          meta: {
            labelKind: item.kind,
            recordedOutcome: meta.outcome,
            recordedHelpfulness: meta.helpfulness,
            recordedFailureMode: meta.failureMode,
            recordedSkillSlug: meta.routeSkillSlug ?? item.row.selectedSlug,
            recordedCorrectSkillSlug: item.row.correctedSlug,
            recordedAt: new Date(meta.createdAt).toISOString(),
            feedbackId: meta.feedbackId,
            routeEventId: meta.routeEventId,
            routeDecision: meta.routeDecision,
            routeConfidence: meta.routeConfidence,
            routeModelVersion: meta.routeModelVersion,
            routeSource: meta.routeSource,
          },
        };
      });

    const file = {
      version: 1,
      source: "real-feedback",
      description:
        "Rolling holdout of real agent tasks labelled by outcome feedback (solved reports and corrections). " +
        "Selected by src/lib/model/feedback-holdout.ts and withheld from training. Generated from route_events + skill_feedback; contains no feedback notes.",
      generatedAt: new Date().toISOString(),
      holdout: {
        config,
        eligibleCases: holdout.eligibleCount,
        holdoutCases: holdout.holdoutCount,
        trainCases: holdout.trainCount,
        exportedCases: tasks.length,
      },
      tasks,
    };

    mkdirSync(dirname(resolve(outPath)), { recursive: true });
    writeFileSync(resolve(outPath), JSON.stringify(file, null, 2));
    console.log(`Saved ${outPath}`);
    console.log(
      `Feedback cases: ${holdout.eligibleCount} eligible, ${holdout.holdoutCount} holdout, ${holdout.trainCount} remain for training, ${tasks.length} exported.`,
    );
    const corrections = tasks.filter((task) => task.meta.labelKind === "correction").length;
    console.log(`Holdout labels: ${tasks.length - corrections} solved, ${corrections} corrections.`);
    if (tasks.length === 0) {
      console.log("No eligible holdout cases yet (need at least 4 unique labelled feedback tasks).");
    }
  } finally {
    await client.end({ timeout: 5 });
  }
}

main().catch((error) => {
  console.error("Export failed:", error instanceof Error ? error.message : error);
  process.exit(1);
});
