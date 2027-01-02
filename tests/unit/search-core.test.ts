import assert from "node:assert/strict";
import { test } from "node:test";

import { prepareSkill, scorePreparedSkill, type SkillDoc } from "../../src/lib/search-core";
import { analyzeQuery } from "../../src/lib/text";

function doc(overrides: Partial<SkillDoc> = {}): SkillDoc {
  return {
    id: "id-1",
    slug: "test-skill",
    name: "Test Skill",
    summary: "Helps with a specific task.",
    description: "Helps with a specific task.",
    whenToUse: "Use when the task matches.",
    whenNotToUse: "",
    category: "Build & Implement",
    domain: "Software Engineering",
    tags: [],
    tools: [],
    triggers: [],
    examples: [],
    content: "# Test Skill\n\nBody.",
    riskLevel: "low",
    status: "active",
    version: "1.0.0",
    author: null,
    license: null,
    sourceUrl: null,
    sourceRepo: null,
    sourcePath: null,
    sourceCommit: null,
    source: "manual",
    contentHash: "hash-1",
    routeCount: 0,
    positiveFeedback: 0,
    negativeFeedback: 0,
    feedbackCount: 0,
    outcomeSolved: 0,
    outcomePartial: 0,
    outcomeFailed: 0,
    wrongSkillCount: 0,
    avgHelpfulness: 0,
    qualityScore: 0.55,
    lastRoutedAt: null,
    createdAt: new Date(0),
    updatedAt: new Date(0),
    ...overrides,
  };
}

test("whenNotToUse overlap produces a negative score", () => {
  const skill = prepareSkill(
    doc({ whenNotToUse: "Wiring animation states, ragdolls and joint physics." }),
  );
  const analysis = analyzeQuery("Wiring animation states and ragdoll physics");
  const score = scorePreparedSkill(skill, analysis, "hybrid");
  assert.ok(score.negativeScore > 0.2, `negativeScore=${score.negativeScore}`);
});

test("a matching skill outscores an unrelated one", () => {
  const matching = prepareSkill(
    doc({
      name: "Godot Shaders",
      summary: "Godot 4 spatial shaders with scrolling UVs and fresnel rim lighting.",
      category: "Build & Implement",
      domain: "Game Development",
      triggers: ["write a godot shader"],
    }),
  );
  const unrelated = prepareSkill(
    doc({
      name: "Invoice Generator",
      summary: "Generate invoices and track payments for small businesses.",
      category: "Build & Implement",
      domain: "Product & Business",
    }),
  );
  const analysis = analyzeQuery("Write a Godot 4 spatial shader with scrolling UVs and fresnel rim lighting.");
  const a = scorePreparedSkill(matching, analysis, "hybrid");
  const b = scorePreparedSkill(unrelated, analysis, "hybrid");
  assert.ok(a.retrievalScore > b.retrievalScore, `${a.retrievalScore} vs ${b.retrievalScore}`);
});
