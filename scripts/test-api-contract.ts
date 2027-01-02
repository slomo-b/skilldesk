#!/usr/bin/env tsx
/**
 * HTTP API contract test against a running SkillDesk instance. Model-agnostic:
 * works with retrieval fallback or an active decision model.
 *
 * Usage:
 *   SKILLDESK_URL=http://127.0.0.1:3000 SKILLDESK_API_KEY=sd_live_... \
 *     npx tsx scripts/test-api-contract.ts
 *
 * The key needs scopes route, search, read, ingest.
 */
const baseUrl = (process.argv[2] || process.env.SKILLDESK_URL || "http://localhost:3000").replace(/\/+$/, "");
const apiKey = process.env.SKILLDESK_API_KEY || "";
if (!apiKey) {
  console.error("SKILLDESK_API_KEY is missing.");
  process.exit(1);
}

let passed = 0;
const failures: string[] = [];
function check(name: string, condition: boolean, detail = ""): void {
  if (condition) {
    passed += 1;
    console.log(`✓ ${name}${detail ? ` — ${detail}` : ""}`);
  } else {
    failures.push(`${name}${detail ? ` — ${detail}` : ""}`);
    console.error(`✗ ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

async function call(pathname: string, init: RequestInit = {}, key: string | null = apiKey) {
  const response = await fetch(`${baseUrl}${pathname}`, {
    ...init,
    headers: {
      ...(key ? { Authorization: `Bearer ${key}` } : {}),
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      "x-skilldesk-smoke": "1",
      ...(init.headers ?? {}),
    },
  });
  const raw = await response.text();
  let data: Record<string, unknown> = {};
  try {
    data = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
  } catch {
    data = { raw };
  }
  return { status: response.status, data, headers: response.headers, raw };
}

function pick(value: unknown, ...path: string[]): unknown {
  let current: unknown = value;
  for (const segment of path) {
    if (!current || typeof current !== "object") return undefined;
    current = (current as Record<string, unknown>)[segment];
  }
  return current;
}

async function main(): Promise<void> {
  const health = await call("/api/health", {}, null);
  check("Health: ok", health.status === 200 && health.data.status === "ok" && Number(health.data.skills) > 0, `skills=${String(health.data.skills)}`);

  const unauthorized = await call("/api/v1/skills?limit=1", {}, null);
  check("Auth: missing key returns 401", unauthorized.status === 401, `HTTP ${unauthorized.status}`);

  const skills = await call("/api/v1/skills?limit=3");
  const skillItems = (skills.data.results as Array<Record<string, unknown>>) ?? [];
  check(
    "Skills: list returns summaries",
    skills.status === 200 && skillItems.length > 0 && skillItems.every((item) => typeof item.slug === "string" && typeof item.taskType === "string"),
    `total=${String(skills.data.total)}`,
  );

  const detail = await call("/api/v1/skills/godot-gdscript");
  check(
    "Skills: detail returns content and attribution",
    detail.status === 200 && String(detail.data.content ?? "").length > 500 && "license" in detail.data && "sourceRepo" in detail.data,
    `license=${String(detail.data.license)}`,
  );

  const missing = await call("/api/v1/skills/definitely-not-a-real-skill");
  check("Skills: unknown slug returns 404", missing.status === 404, `HTTP ${missing.status}`);

  const search = await call("/api/v1/search?q=docker%20hardening&limit=5");
  const hits = (search.data.results as Array<Record<string, unknown>>) ?? [];
  check("Search: hybrid returns results", search.status === 200 && hits.length > 0 && hits.length <= 5, `total=${String(search.data.total)}`);

  const runId = Date.now().toString(36);
  const task = `Audit our checkout form against WCAG 2.2 AA and fix keyboard focus and contrast issues (${runId}).`;
  const route = await call("/api/v1/route", { method: "POST", body: JSON.stringify({ task, topK: 3, includeContent: false }) });
  const decision = String(route.data.decision ?? "");
  const alternatives = (route.data.alternatives as unknown[]) ?? [];
  const usage = (route.data.usage as Record<string, unknown>) ?? {};
  check(
    "Route: returns decision, usage contract and feedback token",
    route.status === 200 &&
      ["routed", "review", "no_match"].includes(decision) &&
      typeof route.data.feedbackToken === "string" &&
      typeof usage.next === "string" &&
      alternatives.length <= 2,
    `decision=${decision} alternatives=${alternatives.length}`,
  );
  check(
    "Route: quota headers are present",
    route.headers.has("x-skilldesk-quota-limit") && route.headers.has("x-skilldesk-quota-used"),
    `limit=${route.headers.get("x-skilldesk-quota-limit") ?? "—"}`,
  );

  const cached = await call("/api/v1/route", { method: "POST", body: JSON.stringify({ task, topK: 3, includeContent: false }) });
  check(
    "Route: server dedupe cache returns cached:true with stable token",
    cached.status === 200 && cached.data.cached === true && cached.data.feedbackToken === route.data.feedbackToken,
    `cached=${String(cached.data.cached)}`,
  );

  const cronUnauthorized = await call("/api/cron/check", {}, null);
  check("Cron: self-check requires the cron secret", cronUnauthorized.status === 401, `HTTP ${cronUnauthorized.status}`);

  const models = await call("/api/v1/models");
  check(
    "Models: list endpoint responds",
    models.status === 200 && Array.isArray(models.data.recent) && (models.data.active === null || typeof models.data.active === "object"),
    `active=${String(models.data.active)}`,
  );

  const invalidFeedback = await call("/api/v1/feedback", {
    method: "POST",
    body: JSON.stringify({ routeId: route.data.feedbackToken }),
  });
  check("Feedback: validation error returns 422", invalidFeedback.status === 422, `HTTP ${invalidFeedback.status}`);

  const unknownFeedback = await call("/api/v1/feedback", {
    method: "POST",
    body: JSON.stringify({ routeId: "00000000-0000-4000-8000-000000000000", outcome: "solved", helpfulness: 5 }),
  });
  check("Feedback: unknown route returns 404", unknownFeedback.status === 404, `HTTP ${unknownFeedback.status}`);

  const feedback = await call("/api/v1/feedback", {
    method: "POST",
    body: JSON.stringify({ routeId: route.data.feedbackToken, outcome: "solved", helpfulness: 5, agent: { name: "api-contract-test", model: "none" } }),
  });
  const quality = pick(feedback.data, "learning", "skillQuality");
  check(
    "Feedback: v2 accepted",
    feedback.status === 200 && feedback.data.ok === true && (typeof quality === "number" || quality === null),
    `quality=${String(quality)}`,
  );

  const duplicate = await call("/api/v1/feedback", {
    method: "POST",
    body: JSON.stringify({ routeId: route.data.feedbackToken, outcome: "not_solved", helpfulness: 2 }),
  });
  check("Feedback: duplicate returns 409", duplicate.status === 409, `HTTP ${duplicate.status}`);

  const invalidIngest = await call("/api/v1/skills", {
    method: "POST",
    body: JSON.stringify({ name: "x", summary: "too short", content: "too short" }),
  });
  check("Skills: ingest validation returns 422", invalidIngest.status === 422, `HTTP ${invalidIngest.status}`);

  console.log(`\n${passed} checks passed, ${failures.length} failed.`);
  if (failures.length > 0) {
    console.error("Failed:");
    for (const failure of failures) console.error(`  - ${failure}`);
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error("API contract test failed:", error instanceof Error ? error.message : error);
  process.exit(1);
});
