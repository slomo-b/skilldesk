import assert from "node:assert/strict";
import { test } from "node:test";

import {
  buildFeedbackHoldout,
  isContradictoryFeedback,
  isTestFeedbackAgent,
  isTestFeedbackNote,
  type FeedbackHoldoutRow,
} from "../../src/lib/model/feedback-holdout";

test("test agents, test notes and contradictory labels are detected", () => {
  assert.equal(isTestFeedbackAgent("smoke-test"), true);
  assert.equal(isTestFeedbackAgent("cli-test"), true);
  assert.equal(isTestFeedbackAgent("benchmark"), true);
  assert.equal(isTestFeedbackAgent("opencode"), false);
  assert.equal(isTestFeedbackAgent(null), false);
  assert.equal(isTestFeedbackNote("Smoke test correction"), true);
  assert.equal(isTestFeedbackNote("Legacy v1 helpful test."), true);
  assert.equal(isTestFeedbackNote("API contract test: routed skill covers"), true);
  assert.equal(isTestFeedbackNote("Checklist fixed the FSM bug"), false);
  assert.equal(isContradictoryFeedback("solved", "missing_skill"), true);
  assert.equal(isContradictoryFeedback("solved", "wrong_skill"), true);
  assert.equal(isContradictoryFeedback("solved", null), false);
});

function row(index: number, overrides: Partial<FeedbackHoldoutRow> = {}): FeedbackHoldoutRow {
  return {
    feedbackId: `f-${index}`,
    task: `Task number ${index} about a project`,
    context: null,
    outcome: "solved",
    helpfulness: 5,
    failureMode: null,
    selectedSlug: "skill-a",
    correctedSlug: null,
    createdAt: new Date(2027, 0, index),
    ...overrides,
  };
}

test("rolling holdout withholds the newest eligible cases and dedupes task texts", () => {
  const rows: FeedbackHoldoutRow[] = [
    ...Array.from({ length: 10 }, (_, i) => row(i + 1)),
    row(11, { task: "Task number 10 about a project" }), // duplicate newer text
    row(12, { outcome: "not_solved", failureMode: "wrong_skill", correctedSlug: "skill-a" }), // same slug, not a correction
    row(13, { outcome: "not_solved", failureMode: null }), // not eligible
  ];
  const holdout = buildFeedbackHoldout(rows, new Map(), { fraction: 0.2, min: 5, max: 100 });
  assert.equal(holdout.eligibleCount, 10);
  assert.equal(holdout.holdoutCount, 5);
  assert.equal(holdout.trainCount, 5);
  assert.equal(holdout.cases.length, 5);
  // newest duplicate report (f-11) wins over the older f-10 report
  assert.equal(holdout.cases[0].feedbackId, "f-11");
  assert.equal(holdout.cases[0].key, holdout.cases[0].key.toLowerCase());
  assert.equal(holdout.cases[4].feedbackId, "f-6");
  assert.equal(holdout.cases.some((item) => item.feedbackId === "f-10"), false);
  for (const item of holdout.cases) assert.ok(holdout.keys.has(item.key));
});

test("corrections toward a genuinely different skill are eligible and target that skill", () => {
  const rows: FeedbackHoldoutRow[] = [
    row(10, { outcome: "not_solved", helpfulness: 1, failureMode: "wrong_skill", selectedSlug: "skill-a", correctedSlug: "skill-b" }),
    row(1),
    row(2),
    row(3),
    row(4),
  ];
  const holdout = buildFeedbackHoldout(rows, new Map(), { fraction: 0.2, min: 5, max: 100 });
  const correction = holdout.cases.find((item) => item.feedbackId === "f-10");
  assert.ok(correction);
  assert.equal(correction.kind, "correction");
  assert.equal(correction.targetSlug, "skill-b");
});

test("alias corrections are not treated as wrong-skill corrections", () => {
  const aliasGroups = new Map<string, string[]>([
    ["systematic-debugging", ["systematic-debugging", "debugging-and-error-recovery", "diagnosing-bugs"]],
    ["debugging-and-error-recovery", ["systematic-debugging", "debugging-and-error-recovery", "diagnosing-bugs"]],
    ["diagnosing-bugs", ["systematic-debugging", "debugging-and-error-recovery", "diagnosing-bugs"]],
  ]);
  const rows: FeedbackHoldoutRow[] = [
    row(1, { outcome: "not_solved", failureMode: "wrong_skill", selectedSlug: "systematic-debugging", correctedSlug: "diagnosing-bugs" }),
    ...Array.from({ length: 4 }, (_, i) => row(i + 2)),
  ];
  const holdout = buildFeedbackHoldout(rows, aliasGroups, { fraction: 0.2, min: 5, max: 100 });
  assert.equal(holdout.cases.some((item) => item.feedbackId === "f-1" && item.kind === "correction"), false);
  // f-1 is not eligible at all because outcome is not_solved and correction targets an alias.
  assert.equal(holdout.eligibleCount, 4);
  assert.equal(holdout.holdoutCount, 2);
  assert.equal(holdout.cases.some((item) => item.feedbackId === "f-1"), false);
});

test("unknown target skills can be excluded via activeSlugs", () => {
  const rows = Array.from({ length: 10 }, (_, i) => row(i + 1, i < 5 ? { selectedSlug: "missing-skill" } : {}));
  const holdout = buildFeedbackHoldout(rows, new Map(), { fraction: 0.2, min: 5, max: 100 }, new Set(["skill-a"]));
  assert.equal(holdout.eligibleCount, 5);
  for (const item of holdout.cases) assert.equal(item.targetSlug, "skill-a");
});
