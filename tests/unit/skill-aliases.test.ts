import assert from "node:assert/strict";
import { test } from "node:test";

import { aliasGroupOf, areAliases, buildAliasGroups, normalizeAliasName } from "../../src/lib/skill-aliases";

test("identical display names are grouped", () => {
  const groups = buildAliasGroups([
    { slug: "mcp-builder", name: "MCP Server Development Guide" },
    { slug: "mcp-builder-2", name: "MCP Server Development Guide" },
    { slug: "other", name: "Unrelated Skill" },
  ]);
  assert.ok(areAliases("mcp-builder", "mcp-builder-2", groups));
  assert.equal(areAliases("mcp-builder", "other", groups), false);
});

test("curated equivalence families are grouped", () => {
  const groups = buildAliasGroups([
    { slug: "systematic-debugging", name: "Systematic Debugging" },
    { slug: "debugging-and-error-recovery", name: "Debugging and Error Recovery" },
    { slug: "diagnosing-bugs", name: "Diagnosing Bugs" },
    { slug: "code-review-and-quality", name: "Code Review and Quality" },
    { slug: "code-review-2", name: "Code Review" },
    { slug: "writing-plans", name: "Writing Plans" },
    { slug: "planning-and-task-breakdown", name: "Planning and Task Breakdown" },
    { slug: "tdd", name: "Test-Driven Development" },
    { slug: "test-driven-development", name: "Test driven development" },
  ]);
  assert.deepEqual(aliasGroupOf("systematic-debugging", groups).sort(), [
    "debugging-and-error-recovery",
    "diagnosing-bugs",
    "systematic-debugging",
  ]);
  assert.ok(areAliases("code-review-2", "code-review-and-quality", groups));
  assert.ok(areAliases("writing-plans", "planning-and-task-breakdown", groups));
  assert.ok(areAliases("tdd", "test-driven-development", groups));
});

test("phishing incident skills are grouped as an equivalence family", () => {
  const groups = buildAliasGroups([
    { slug: "conducting-phishing-incident-response", name: "Conducting Phishing Incident Response" },
    { slug: "investigating-phishing-email-incident", name: "Investigating Phishing Email Incident" },
  ]);
  assert.ok(areAliases("conducting-phishing-incident-response", "investigating-phishing-email-incident", groups));
});

test("AlterLab mirror duplicates and numeric suffixes are grouped, unrelated vendor names are not", () => {
  const groups = buildAliasGroups([
    { slug: "alterlab-polars", name: "Polars Engine" },
    { slug: "polars", name: "Polars Engine" },
    { slug: "alterlab-simpy", name: "SimPy discrete event simulation" },
    { slug: "simpy", name: "SimPy simulation" },
    { slug: "microsoft-docs", name: "Microsoft Docs" },
    { slug: "openai-docs", name: "OpenAI Docs" },
    { slug: "design-system", name: "Design System" },
    { slug: "expo-design-system", name: "Expo Design Systems" },
    { slug: "pdf", name: "PDF Processing Guide" },
    { slug: "pdf-2", name: "PDF Skill" },
  ]);
  assert.ok(areAliases("alterlab-polars", "polars", groups));
  assert.ok(areAliases("alterlab-simpy", "simpy", groups));
  assert.ok(areAliases("pdf", "pdf-2", groups));
  assert.equal(areAliases("microsoft-docs", "openai-docs", groups), false);
  assert.equal(areAliases("design-system", "expo-design-system", groups), false);
});

test("name normalization folds accents and punctuation", () => {
  assert.equal(normalizeAliasName("Fixing Character Rigging & Avatars!"), "fixing character rigging avatars");
});
