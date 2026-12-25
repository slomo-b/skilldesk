import { sql } from "drizzle-orm";
import {
  bigint,
  bigserial,
  boolean,
  customType,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  real,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

import type { ModelArtifact, SkillExample } from "./model/types";

const tsvector = customType<{ data: string }>({
  dataType() {
    return "tsvector";
  },
});

export const userRoleEnum = pgEnum("user_role", ["admin", "member"]);
export const skillStatusEnum = pgEnum("skill_status", ["active", "draft", "archived"]);
export const riskLevelEnum = pgEnum("risk_level", ["low", "medium", "high"]);
export const routeDecisionEnum = pgEnum("route_decision", ["routed", "review", "no_match"]);
export const routeFeedbackEnum = pgEnum("route_feedback", ["helpful", "not_helpful", "wrong_skill"]);
export const routeSourceEnum = pgEnum("route_source", ["api", "cli", "playground"]);
export const trainingStatusEnum = pgEnum("training_status", ["running", "succeeded", "failed", "queued", "rejected"]);
export const modelStatusEnum = pgEnum("model_status", ["active", "archived", "candidate", "rejected"]);
export const workspaceRoleEnum = pgEnum("workspace_role", ["owner", "admin", "member"]);
export const feedbackOutcomeEnum = pgEnum("feedback_outcome", ["solved", "partially_solved", "not_solved", "abandoned"]);

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  passwordHash: text("password_hash").notNull(),
  role: userRoleEnum("role").notNull().default("admin"),
  /** GitHub OAuth identity (nullable for email/password accounts). */
  githubId: text("github_id").unique(),
  githubLogin: text("github_login"),
  avatarUrl: text("avatar_url"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
});

export const workspaces = pgTable("workspaces", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  plan: text("plan").notNull().default("free"),
  isPlatform: boolean("is_platform").notNull().default(false),
  ownerId: uuid("owner_id").references(() => users.id, { onDelete: "set null" }),
  monthlyRouteLimit: integer("monthly_route_limit").notNull().default(1000),
  maxApiKeys: integer("max_api_keys").notNull().default(3),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const workspaceMembers = pgTable(
  "workspace_members",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: workspaceRoleEnum("role").notNull().default("member"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("workspace_members_workspace_user_idx").on(t.workspaceId, t.userId), index("workspace_members_user_idx").on(t.userId)],
);

export const apiUsage = pgTable(
  "api_usage",
  {
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    /** First day of the UTC month, YYYY-MM-DD. */
    periodStart: text("period_start").notNull(),
    requests: integer("requests").notNull().default(0),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.workspaceId, t.periodStart] })],
);

export const apiKeys = pgTable(
  "api_keys",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workspaceId: uuid("workspace_id").references(() => workspaces.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    keyPrefix: text("key_prefix").notNull(),
    keyHash: text("key_hash").notNull().unique(),
    scopes: text("scopes").array().notNull().default(sql`ARRAY['route','search','read']::text[]`),
    rateLimitPerMin: integer("rate_limit_per_min").notNull().default(240),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
  },
  (t) => [index("api_keys_active_idx").on(t.revokedAt)],
);

export const skills = pgTable(
  "skills",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull().unique(),
    name: text("name").notNull(),
    summary: text("summary").notNull(),
    description: text("description").notNull().default(""),
    whenToUse: text("when_to_use").notNull().default(""),
    whenNotToUse: text("when_not_to_use").notNull().default(""),
    /** Task type: what kind of work the skill helps with (see taxonomy.ts). */
    category: text("category").notNull().default("Build & Implement"),
    /** Field/industry in which the work happens. */
    domain: text("domain").notNull().default("General"),
    tags: text("tags").array().notNull().default(sql`'{}'::text[]`),
    tools: text("tools").array().notNull().default(sql`'{}'::text[]`),
    triggers: text("triggers").array().notNull().default(sql`'{}'::text[]`),
    examples: jsonb("examples").$type<SkillExample[]>().notNull().default(sql`'[]'::jsonb`),
    content: text("content").notNull(),
    riskLevel: riskLevelEnum("risk_level").notNull().default("low"),
    status: skillStatusEnum("status").notNull().default("active"),
    version: text("version").notNull().default("1.0.0"),
    author: text("author"),
    license: text("license"),
    sourceUrl: text("source_url"),
    sourceRepo: text("source_repo"),
    sourcePath: text("source_path"),
    sourceCommit: text("source_commit"),
    source: text("source").notNull().default("import"),
    extra: jsonb("extra").$type<Record<string, unknown>>().notNull().default(sql`'{}'::jsonb`),
    contentHash: text("content_hash").notNull(),
    searchText: text("search_text").notNull().default(""),
    // Maintained by the `skills_search_vector` trigger (see migration SQL).
    searchVector: tsvector("search_vector"),
    routeCount: integer("route_count").notNull().default(0),
    positiveFeedback: integer("positive_feedback").notNull().default(0),
    negativeFeedback: integer("negative_feedback").notNull().default(0),
    feedbackCount: integer("feedback_count").notNull().default(0),
    outcomeSolved: integer("outcome_solved").notNull().default(0),
    outcomePartial: integer("outcome_partial").notNull().default(0),
    outcomeFailed: integer("outcome_failed").notNull().default(0),
    wrongSkillCount: integer("wrong_skill_count").notNull().default(0),
    helpfulnessSum: real("helpfulness_sum").notNull().default(0),
    avgHelpfulness: real("avg_helpfulness").notNull().default(0),
    /** Bayesian-smoothed outcome quality in [0, 1], updated from rich feedback. */
    qualityScore: real("quality_score").notNull().default(0.55),
    lastRoutedAt: timestamp("last_routed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("skills_status_idx").on(t.status),
    index("skills_category_idx").on(t.category),
    index("skills_tags_idx").using("gin", t.tags),
    index("skills_search_vector_idx").using("gin", t.searchVector),
    index("skills_route_count_idx").on(t.routeCount),
  ],
);

export const models = pgTable(
  "models",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    version: text("version").notNull().unique(),
    kind: text("kind").notNull(),
    status: modelStatusEnum("status").notNull().default("archived"),
    artifact: jsonb("artifact").$type<ModelArtifact>().notNull(),
    skillCount: integer("skill_count").notNull().default(0),
    classCount: integer("class_count").notNull().default(0),
    feedbackExamples: integer("feedback_examples").notNull().default(0),
    sizeBytes: integer("size_bytes").notNull().default(0),
    metrics: jsonb("metrics").$type<Record<string, unknown>>().notNull().default(sql`'{}'::jsonb`),
    libraryRevision: integer("library_revision").notNull().default(0),
    activatedAt: timestamp("activated_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("models_status_idx").on(t.status)],
);

export const trainingRuns = pgTable("training_runs", {
  id: uuid("id").primaryKey().defaultRandom(),
  status: trainingStatusEnum("status").notNull().default("running"),
  trigger: text("trigger").notNull().default("manual"),
  reason: text("reason"),
  stage: text("stage").notNull().default("queued"),
  skillCount: integer("skill_count").notNull().default(0),
  exampleCount: integer("example_count").notNull().default(0),
  feedbackExamples: integer("feedback_examples").notNull().default(0),
  metrics: jsonb("metrics").$type<Record<string, unknown>>(),
  error: text("error"),
  modelId: uuid("model_id").references(() => models.id, { onDelete: "set null" }),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
});

export const routeEvents = pgTable(
  "route_events",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    requestId: uuid("request_id").notNull().unique().defaultRandom(),
    workspaceId: uuid("workspace_id").references(() => workspaces.id, { onDelete: "set null" }),
    apiKeyId: uuid("api_key_id").references(() => apiKeys.id, { onDelete: "set null" }),
    source: routeSourceEnum("source").notNull().default("api"),
    task: text("task").notNull(),
    context: text("context"),
    filters: jsonb("filters").$type<Record<string, unknown>>(),
    skillId: uuid("skill_id").references(() => skills.id, { onDelete: "set null" }),
    skillSlug: text("skill_slug"),
    decision: routeDecisionEnum("decision").notNull(),
    confidence: real("confidence").notNull().default(0),
    runnerUpSlug: text("runner_up_slug"),
    margin: real("margin").notNull().default(0),
    candidates: jsonb("candidates").$type<Array<Record<string, unknown>>>().notNull().default(sql`'[]'::jsonb`),
    modelId: uuid("model_id").references(() => models.id, { onDelete: "set null" }),
    modelVersion: text("model_version"),
    decisionMode: text("decision_mode").notNull().default("retrieval"),
    retrievalMs: real("retrieval_ms").notNull().default(0),
    decisionMs: real("decision_ms").notNull().default(0),
    totalMs: real("total_ms").notNull().default(0),
    feedback: routeFeedbackEnum("feedback"),
    correctSkillId: uuid("correct_skill_id").references(() => skills.id, { onDelete: "set null" }),
    feedbackNote: text("feedback_note"),
    feedbackAt: timestamp("feedback_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("route_events_created_idx").on(t.createdAt),
    index("route_events_skill_idx").on(t.skillId),
    index("route_events_feedback_idx").on(t.feedback),
    index("route_events_workspace_created_idx").on(t.workspaceId, t.createdAt),
  ],
);

export const routeCache = pgTable(
  "route_cache",
  {
    fingerprint: text("fingerprint").primaryKey(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    routeEventId: bigint("route_event_id", { mode: "number" })
      .notNull()
      .references(() => routeEvents.id, { onDelete: "cascade" }),
    response: jsonb("response").$type<Record<string, unknown>>().notNull(),
    hits: integer("hits").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    lastHitAt: timestamp("last_hit_at", { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (t) => [
    index("route_cache_workspace_idx").on(t.workspaceId),
    index("route_cache_event_idx").on(t.routeEventId),
    index("route_cache_expires_idx").on(t.expiresAt),
  ],
);

export const skillFeedback = pgTable(
  "skill_feedback",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workspaceId: uuid("workspace_id").references(() => workspaces.id, { onDelete: "cascade" }),
    routeEventId: bigint("route_event_id", { mode: "number" })
      .notNull()
      .unique()
      .references(() => routeEvents.id, { onDelete: "cascade" }),
    skillId: uuid("skill_id").references(() => skills.id, { onDelete: "set null" }),
    /** Skill the agent says would have been correct (corrections are high-value training data). */
    correctSkillId: uuid("correct_skill_id").references(() => skills.id, { onDelete: "set null" }),
    apiKeyId: uuid("api_key_id").references(() => apiKeys.id, { onDelete: "set null" }),
    schemaVersion: integer("schema_version").notNull().default(2),
    outcome: feedbackOutcomeEnum("outcome").notNull(),
    helpfulness: integer("helpfulness").notNull(),
    accuracy: integer("accuracy"),
    actionability: integer("actionability"),
    completeness: integer("completeness"),
    clarity: integer("clarity"),
    wouldReuse: boolean("would_reuse"),
    failureMode: text("failure_mode"),
    note: text("note"),
    improvement: text("improvement"),
    agentName: text("agent_name"),
    agentModel: text("agent_model"),
    agentVersion: text("agent_version"),
    executionDurationMs: integer("execution_duration_ms"),
    executionSteps: integer("execution_steps"),
    executionToolCalls: integer("execution_tool_calls"),
    executionTokens: integer("execution_tokens"),
    execution: jsonb("execution").$type<Record<string, unknown>>().notNull().default(sql`'{}'::jsonb`),
    raw: jsonb("raw").$type<Record<string, unknown>>().notNull().default(sql`'{}'::jsonb`),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("skill_feedback_workspace_created_idx").on(t.workspaceId, t.createdAt),
    index("skill_feedback_skill_idx").on(t.skillId),
    index("skill_feedback_outcome_idx").on(t.outcome),
  ],
);

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    action: text("action").notNull(),
    entity: text("entity").notNull(),
    entityId: text("entity_id"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default(sql`'{}'::jsonb`),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("audit_logs_created_idx").on(t.createdAt)],
);

export const appState = pgTable("app_state", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const rateLimitWindows = pgTable(
  "rate_limit_windows",
  {
    bucket: text("bucket").primaryKey(),
    windowStart: timestamp("window_start", { withTimezone: true }).notNull(),
    count: integer("count").notNull().default(0),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("rate_limit_windows_window_idx").on(t.windowStart)],
);

export type User = typeof users.$inferSelect;
export type ApiKey = typeof apiKeys.$inferSelect;
export type ApiUsageRow = typeof apiUsage.$inferSelect;
export type SkillRow = typeof skills.$inferSelect;
export type ModelRow = typeof models.$inferSelect;
export type TrainingRun = typeof trainingRuns.$inferSelect;
export type RouteEvent = typeof routeEvents.$inferSelect;
export type RouteCacheRow = typeof routeCache.$inferSelect;
export type Workspace = typeof workspaces.$inferSelect;
export type WorkspaceMember = typeof workspaceMembers.$inferSelect;
export type SkillFeedback = typeof skillFeedback.$inferSelect;
export type FeedbackOutcome = (typeof feedbackOutcomeEnum.enumValues)[number];
export type RouteDecision = (typeof routeDecisionEnum.enumValues)[number];
export type RiskLevel = (typeof riskLevelEnum.enumValues)[number];
export type SkillStatus = (typeof skillStatusEnum.enumValues)[number];
export type RouteFeedback = (typeof routeFeedbackEnum.enumValues)[number];
