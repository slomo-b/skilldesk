import "server-only";

import { client, getLibraryRevision } from "./db";
import type { ModelMetrics, ScoreThresholds } from "./model/types";
import type { FeedbackOutcome, RouteDecision, RouteFeedback } from "./schema";

function toDate(value: Date | string | null | undefined): Date | null {
  if (!value) return null;
  return value instanceof Date ? value : new Date(value);
}

function round(value: unknown, digits = 3): number {
  const n = Number(value ?? 0);
  if (!Number.isFinite(n)) return 0;
  const f = 10 ** digits;
  return Math.round(n * f) / f;
}

export interface PublicStats {
  skills: number;
  taskTypes: number;
  domains: number;
  sources: number;
  totalRoutes: number;
  feedbackCount: number;
  solvedRate: number;
  avgHelpfulness: number;
  activeModel: ModelSummary | null;
}

export async function getPublicStats(): Promise<PublicStats> {
  const [skillRows, routeRows, feedbackRows, activeModel] = await Promise.all([
    client<Array<Record<string, unknown>>>`
      SELECT count(*)::int AS skills, count(DISTINCT category)::int AS task_types, count(DISTINCT domain)::int AS domains,
             count(DISTINCT source_repo) FILTER (WHERE source = 'github')::int AS sources
      FROM skills WHERE status = 'active'
    `,
    client<Array<{ count: number }>>`SELECT count(*)::int AS count FROM route_events`,
    client<Array<Record<string, unknown>>>`
      SELECT count(*)::int AS total, count(*) FILTER (WHERE outcome = 'solved')::int AS solved,
             count(*) FILTER (WHERE outcome = 'partially_solved')::int AS partial, coalesce(avg(helpfulness), 0)::float AS avg_helpfulness
      FROM skill_feedback
    `,
    getActiveModelSummary(),
  ]);
  const s = skillRows[0] ?? {};
  const f = feedbackRows[0] ?? {};
  const total = Number(f.total ?? 0);
  return {
    skills: Number(s.skills ?? 0),
    taskTypes: Number(s.task_types ?? 0),
    domains: Number(s.domains ?? 0),
    sources: Number(s.sources ?? 0),
    totalRoutes: Number(routeRows[0]?.count ?? 0),
    feedbackCount: total,
    solvedRate: total > 0 ? round((Number(f.solved ?? 0) + 0.5 * Number(f.partial ?? 0)) / total, 3) : 0,
    avgHelpfulness: round(f.avg_helpfulness, 2),
    activeModel,
  };
}

export interface DailyRoutePoint {
  day: string;
  routes: number;
  routed: number;
  other: number;
}

export interface TopSkill {
  slug: string;
  name: string;
  taskType: string;
  domain: string;
  routeCount: number;
  qualityScore: number;
}

export interface RecentRoute {
  requestId: string;
  task: string;
  skillSlug: string | null;
  decision: RouteDecision;
  confidence: number;
  feedback: RouteFeedback | null;
  outcome: FeedbackOutcome | null;
  helpfulness: number | null;
  createdAt: Date;
}

export interface ModelSummary {
  id: string;
  version: string;
  kind: string;
  status: "active" | "archived" | "candidate" | "rejected";
  skillCount: number;
  classCount: number;
  feedbackExamples: number;
  sizeBytes: number;
  libraryRevision: number;
  metrics: Partial<ModelMetrics> & { thresholds?: ScoreThresholds };
  activatedAt: Date | null;
  createdAt: Date;
}

export interface TrainingRunSummary {
  id: string;
  status: "queued" | "running" | "succeeded" | "failed" | "rejected";
  trigger: string;
  reason: string | null;
  stage: string;
  skillCount: number;
  exampleCount: number;
  feedbackExamples: number;
  metrics: Record<string, unknown> | null;
  error: string | null;
  modelId: string | null;
  startedAt: Date;
  finishedAt: Date | null;
}

export interface DashboardData {
  library: {
    total: number;
    active: number;
    archived: number;
    taskTypes: number;
    domains: number;
    githubSourced: number;
    byTaskType: Array<{ value: string; count: number }>;
    byDomain: Array<{ value: string; count: number }>;
  };
  routes: {
    last24h: number;
    last7d: number;
    total: number;
    avgMs7d: number;
    avgConfidence7d: number;
  };
  feedback: {
    total: number;
    solved: number;
    partial: number;
    failed: number;
    avgHelpfulness: number;
    wouldReuse: number;
    corrections: number;
    solvedRate: number;
  };
  daily: DailyRoutePoint[];
  topSkills: TopSkill[];
  recentRoutes: RecentRoute[];
  activeModel: ModelSummary | null;
  runningTraining: TrainingRunSummary | null;
  libraryRevision: number;
}

function mapModelRow(row: Record<string, unknown>): ModelSummary {
  return {
    id: String(row.id),
    version: String(row.version),
    kind: String(row.kind),
    status: row.status as "active" | "archived",
    skillCount: Number(row.skill_count ?? 0),
    classCount: Number(row.class_count ?? 0),
    feedbackExamples: Number(row.feedback_examples ?? 0),
    sizeBytes: Number(row.size_bytes ?? 0),
    libraryRevision: Number(row.library_revision ?? 0),
    metrics: (row.metrics as ModelSummary["metrics"]) ?? {},
    activatedAt: toDate(row.activated_at as string | Date | null),
    createdAt: toDate(row.created_at as string | Date) ?? new Date(),
  };
}

function mapRunRow(row: Record<string, unknown>): TrainingRunSummary {
  return {
    id: String(row.id),
    status: row.status as TrainingRunSummary["status"],
    trigger: String(row.trigger),
    reason: row.reason ? String(row.reason) : null,
    stage: String(row.stage),
    skillCount: Number(row.skill_count ?? 0),
    exampleCount: Number(row.example_count ?? 0),
    feedbackExamples: Number(row.feedback_examples ?? 0),
    metrics: (row.metrics as Record<string, unknown> | null) ?? null,
    error: row.error ? String(row.error) : null,
    modelId: row.model_id ? String(row.model_id) : null,
    startedAt: toDate(row.started_at as string | Date) ?? new Date(),
    finishedAt: toDate(row.finished_at as string | Date | null),
  };
}

export async function getActiveModelSummary(): Promise<ModelSummary | null> {
  const rows = await client<Array<Record<string, unknown>>>`
    SELECT id, version, kind, status, skill_count, class_count, feedback_examples, size_bytes, library_revision, metrics, activated_at, created_at
    FROM models WHERE status = 'active' ORDER BY activated_at DESC NULLS LAST, created_at DESC LIMIT 1
  `;
  return rows[0] ? mapModelRow(rows[0]) : null;
}

export async function getRunningTraining(): Promise<TrainingRunSummary | null> {
  const rows = await client<Array<Record<string, unknown>>>`
    SELECT id, status, trigger, reason, stage, skill_count, example_count, feedback_examples, metrics, error, model_id, started_at, finished_at
    FROM training_runs WHERE status = 'running' ORDER BY started_at DESC LIMIT 1
  `;
  return rows[0] ? mapRunRow(rows[0]) : null;
}

export async function getDashboardData(workspaceId: string): Promise<DashboardData> {
  const [libraryRows, routeRows, feedbackRows, dailyRows, topRows, recentRows, activeModel, runningTraining, revision, byTask, byDomain] = await Promise.all([
    client<Array<Record<string, unknown>>>`
      SELECT count(*)::int AS total,
             count(*) FILTER (WHERE status = 'active')::int AS active,
             count(*) FILTER (WHERE status = 'archived')::int AS archived,
             count(DISTINCT category) FILTER (WHERE status = 'active')::int AS task_types,
             count(DISTINCT domain) FILTER (WHERE status = 'active')::int AS domains,
             count(*) FILTER (WHERE source = 'github' AND status = 'active')::int AS github_sourced
      FROM skills
    `,
    client<Array<Record<string, unknown>>>`
      SELECT count(*) FILTER (WHERE created_at > now() - interval '24 hours')::int AS last24h,
             count(*) FILTER (WHERE created_at > now() - interval '7 days')::int AS last7d,
             count(*)::int AS total,
             coalesce(avg(total_ms) FILTER (WHERE created_at > now() - interval '7 days'), 0)::float AS avg_ms,
             coalesce(avg(confidence) FILTER (WHERE created_at > now() - interval '7 days'), 0)::float AS avg_confidence
      FROM route_events WHERE workspace_id = ${workspaceId}
    `,
    client<Array<Record<string, unknown>>>`
      SELECT count(*)::int AS total,
             count(*) FILTER (WHERE outcome = 'solved')::int AS solved,
             count(*) FILTER (WHERE outcome = 'partially_solved')::int AS partial,
             count(*) FILTER (WHERE outcome IN ('not_solved', 'abandoned'))::int AS failed,
             coalesce(avg(helpfulness), 0)::float AS avg_helpfulness,
             count(*) FILTER (WHERE would_reuse = true)::int AS would_reuse,
             count(*) FILTER (WHERE failure_mode = 'wrong_skill')::int AS corrections
      FROM skill_feedback WHERE workspace_id = ${workspaceId}
    `,
    client<Array<Record<string, unknown>>>`
      SELECT to_char(d.day, 'YYYY-MM-DD') AS day,
             count(e.id)::int AS routes,
             count(e.id) FILTER (WHERE e.decision = 'routed')::int AS routed,
             count(e.id) FILTER (WHERE e.decision <> 'routed')::int AS other
      FROM generate_series(current_date - interval '13 days', current_date, interval '1 day') AS d(day)
      LEFT JOIN route_events e ON e.workspace_id = ${workspaceId} AND e.created_at >= d.day AND e.created_at < d.day + interval '1 day'
      GROUP BY d.day ORDER BY d.day
    `,
    client<Array<Record<string, unknown>>>`
      SELECT s.slug, s.name, s.category, s.domain, count(*)::int AS route_count, s.quality_score
      FROM route_events e JOIN skills s ON s.id = e.skill_id
      WHERE e.workspace_id = ${workspaceId} AND e.skill_id IS NOT NULL AND e.created_at > now() - interval '30 days'
      GROUP BY s.id ORDER BY route_count DESC, s.name ASC LIMIT 6
    `,
    client<Array<Record<string, unknown>>>`
      SELECT e.request_id, e.task, e.skill_slug, e.decision, e.confidence, e.feedback, f.outcome, f.helpfulness, e.created_at
      FROM route_events e LEFT JOIN skill_feedback f ON f.route_event_id = e.id
      WHERE e.workspace_id = ${workspaceId} ORDER BY e.created_at DESC LIMIT 7
    `,
    getActiveModelSummary(),
    getRunningTraining(),
    getLibraryRevision(),
    client<Array<{ value: string; count: number }>>`SELECT category AS value, count(*)::int AS count FROM skills WHERE status = 'active' GROUP BY category ORDER BY count DESC, category ASC`,
    client<Array<{ value: string; count: number }>>`SELECT domain AS value, count(*)::int AS count FROM skills WHERE status = 'active' GROUP BY domain ORDER BY count DESC, domain ASC`,
  ]);

  const lib = libraryRows[0] ?? {};
  const r = routeRows[0] ?? {};
  const f = feedbackRows[0] ?? {};
  const fbTotal = Number(f.total ?? 0);
  const solved = Number(f.solved ?? 0);
  const partial = Number(f.partial ?? 0);

  return {
    library: {
      total: Number(lib.total ?? 0),
      active: Number(lib.active ?? 0),
      archived: Number(lib.archived ?? 0),
      taskTypes: Number(lib.task_types ?? 0),
      domains: Number(lib.domains ?? 0),
      githubSourced: Number(lib.github_sourced ?? 0),
      byTaskType: byTask.map((row) => ({ value: row.value, count: Number(row.count) })),
      byDomain: byDomain.map((row) => ({ value: row.value, count: Number(row.count) })),
    },
    routes: {
      last24h: Number(r.last24h ?? 0),
      last7d: Number(r.last7d ?? 0),
      total: Number(r.total ?? 0),
      avgMs7d: Number(r.avg_ms ?? 0),
      avgConfidence7d: Number(r.avg_confidence ?? 0),
    },
    feedback: {
      total: fbTotal,
      solved,
      partial,
      failed: Number(f.failed ?? 0),
      avgHelpfulness: round(f.avg_helpfulness, 2),
      wouldReuse: Number(f.would_reuse ?? 0),
      corrections: Number(f.corrections ?? 0),
      solvedRate: fbTotal > 0 ? round((solved + 0.5 * partial) / fbTotal, 3) : 0,
    },
    daily: dailyRows.map((row) => ({ day: String(row.day), routes: Number(row.routes ?? 0), routed: Number(row.routed ?? 0), other: Number(row.other ?? 0) })),
    topSkills: topRows.map((row) => ({
      slug: String(row.slug),
      name: String(row.name),
      taskType: String(row.category),
      domain: String(row.domain),
      routeCount: Number(row.route_count ?? 0),
      qualityScore: round(row.quality_score, 3),
    })),
    recentRoutes: recentRows.map((row) => ({
      requestId: String(row.request_id),
      task: String(row.task ?? ""),
      skillSlug: row.skill_slug ? String(row.skill_slug) : null,
      decision: row.decision as RouteDecision,
      confidence: Number(row.confidence ?? 0),
      feedback: (row.feedback as RouteFeedback | null) ?? null,
      outcome: (row.outcome as FeedbackOutcome | null) ?? null,
      helpfulness: row.helpfulness === null || row.helpfulness === undefined ? null : Number(row.helpfulness),
      createdAt: toDate(row.created_at as string | Date) ?? new Date(),
    })),
    activeModel,
    runningTraining,
    libraryRevision: revision,
  };
}

export interface ModelsPageData {
  activeModel: ModelSummary | null;
  models: ModelSummary[];
  runs: TrainingRunSummary[];
  runningTraining: TrainingRunSummary | null;
  libraryRevision: number;
  activeSkills: number;
  feedbackSinceActive: number;
  workspaceFeedbackTotal: number;
  stale: boolean;
}

export async function getModelsPageData(workspaceId: string, includePlatformHistory = false): Promise<ModelsPageData> {
  const activeModel = await getActiveModelSummary();
  const activeSince = activeModel ? activeModel.activatedAt ?? activeModel.createdAt : null;
  const [modelRows, runRows, runningTraining, revision, skillCountRows, feedbackRows, totalFeedbackRows] = await Promise.all([
    includePlatformHistory
      ? client<Array<Record<string, unknown>>>`
          SELECT id, version, kind, status, skill_count, class_count, feedback_examples, size_bytes, library_revision, metrics, activated_at, created_at
          FROM models ORDER BY created_at DESC LIMIT 12
        `
      : Promise.resolve([] as Array<Record<string, unknown>>),
    includePlatformHistory
      ? client<Array<Record<string, unknown>>>`
          SELECT id, status, trigger, reason, stage, skill_count, example_count, feedback_examples, metrics, error, model_id, started_at, finished_at
          FROM training_runs ORDER BY started_at DESC LIMIT 12
        `
      : Promise.resolve([] as Array<Record<string, unknown>>),
    getRunningTraining(),
    getLibraryRevision(),
    client<Array<{ count: number }>>`SELECT count(*)::int AS count FROM skills WHERE status = 'active'`,
    activeSince
      ? client<Array<{ count: number }>>`SELECT count(*)::int AS count FROM skill_feedback WHERE workspace_id = ${workspaceId} AND created_at > ${activeSince.toISOString()}::timestamptz`
      : client<Array<{ count: number }>>`SELECT count(*)::int AS count FROM skill_feedback WHERE workspace_id = ${workspaceId}`,
    client<Array<{ count: number }>>`SELECT count(*)::int AS count FROM skill_feedback WHERE workspace_id = ${workspaceId}`,
  ]);
  return {
    activeModel,
    models: modelRows.map(mapModelRow),
    runs: runRows.map(mapRunRow),
    runningTraining,
    libraryRevision: revision,
    activeSkills: skillCountRows[0]?.count ?? 0,
    feedbackSinceActive: feedbackRows[0]?.count ?? 0,
    workspaceFeedbackTotal: totalFeedbackRows[0]?.count ?? 0,
    stale: Boolean(activeModel && activeModel.libraryRevision !== revision),
  };
}

export interface RouteEventRow {
  id: number;
  requestId: string;
  source: "api" | "cli" | "playground";
  task: string;
  skillSlug: string | null;
  decision: RouteDecision;
  confidence: number;
  margin: number;
  decisionMode: string;
  modelVersion: string | null;
  feedback: RouteFeedback | null;
  outcome: FeedbackOutcome | null;
  helpfulness: number | null;
  failureMode: string | null;
  correctSkillSlug: string | null;
  feedbackNote: string | null;
  improvement: string | null;
  totalMs: number;
  createdAt: Date;
  keyName: string | null;
}

export async function getRecentRouteEvents(workspaceId: string, limit = 80): Promise<RouteEventRow[]> {
  const rows = await client<Array<Record<string, unknown>>>`
    SELECT e.id, e.request_id, e.source, e.task, e.skill_slug, e.decision, e.confidence, e.margin,
           e.decision_mode, e.model_version, e.feedback, e.feedback_note, e.total_ms, e.created_at,
           k.name AS key_name, cs.slug AS correct_skill_slug,
           f.outcome, f.helpfulness, f.failure_mode, f.improvement
    FROM route_events e
    LEFT JOIN api_keys k ON k.id = e.api_key_id
    LEFT JOIN skills cs ON cs.id = e.correct_skill_id
    LEFT JOIN skill_feedback f ON f.route_event_id = e.id
    WHERE e.workspace_id = ${workspaceId}
    ORDER BY e.created_at DESC
    LIMIT ${Math.min(300, Math.max(1, limit))}
  `;
  return rows.map((row) => ({
    id: Number(row.id),
    requestId: String(row.request_id),
    source: row.source as RouteEventRow["source"],
    task: String(row.task ?? ""),
    skillSlug: row.skill_slug ? String(row.skill_slug) : null,
    decision: row.decision as RouteDecision,
    confidence: Number(row.confidence ?? 0),
    margin: Number(row.margin ?? 0),
    decisionMode: String(row.decision_mode ?? "retrieval"),
    modelVersion: row.model_version ? String(row.model_version) : null,
    feedback: (row.feedback as RouteFeedback | null) ?? null,
    outcome: (row.outcome as FeedbackOutcome | null) ?? null,
    helpfulness: row.helpfulness === null || row.helpfulness === undefined ? null : Number(row.helpfulness),
    failureMode: row.failure_mode ? String(row.failure_mode) : null,
    correctSkillSlug: row.correct_skill_slug ? String(row.correct_skill_slug) : null,
    feedbackNote: row.feedback_note ? String(row.feedback_note) : null,
    improvement: row.improvement ? String(row.improvement) : null,
    totalMs: Number(row.total_ms ?? 0),
    createdAt: toDate(row.created_at as string | Date) ?? new Date(),
    keyName: row.key_name ? String(row.key_name) : null,
  }));
}

export async function getApiKeyUsage(workspaceId: string): Promise<Record<string, { routes: number; routes7d: number }>> {
  const rows = await client<Array<{ api_key_id: string; routes: number; routes7d: number }>>`
    SELECT api_key_id, count(*)::int AS routes, count(*) FILTER (WHERE created_at > now() - interval '7 days')::int AS routes7d
    FROM route_events WHERE workspace_id = ${workspaceId} AND api_key_id IS NOT NULL GROUP BY api_key_id
  `;
  return Object.fromEntries(rows.map((row) => [row.api_key_id, { routes: Number(row.routes), routes7d: Number(row.routes7d) }]));
}

export interface AuditRow {
  id: number;
  action: string;
  entity: string;
  entityId: string | null;
  metadata: Record<string, unknown>;
  createdAt: Date;
  userName: string | null;
}

export async function getRecentAuditLogs(limit = 20): Promise<AuditRow[]> {
  const rows = await client<Array<Record<string, unknown>>>`
    SELECT a.id, a.action, a.entity, a.entity_id, a.metadata, a.created_at, u.name AS user_name
    FROM audit_logs a LEFT JOIN users u ON u.id = a.user_id
    ORDER BY a.created_at DESC LIMIT ${Math.min(100, Math.max(1, limit))}
  `;
  return rows.map((row) => ({
    id: Number(row.id),
    action: String(row.action),
    entity: String(row.entity),
    entityId: row.entity_id ? String(row.entity_id) : null,
    metadata: (row.metadata as Record<string, unknown>) ?? {},
    createdAt: toDate(row.created_at as string | Date) ?? new Date(),
    userName: row.user_name ? String(row.user_name) : null,
  }));
}

export async function getSkillFeedbackStats(slug: string): Promise<{
  routeCount: number;
  feedbackCount: number;
  solved: number;
  partial: number;
  failed: number;
  avgHelpfulness: number;
  qualityScore: number;
} | null> {
  const rows = await client<Array<Record<string, unknown>>>`
    SELECT route_count, feedback_count, outcome_solved, outcome_partial, outcome_failed, avg_helpfulness, quality_score
    FROM skills WHERE slug = ${slug} LIMIT 1
  `;
  if (!rows[0]) return null;
  return {
    routeCount: Number(rows[0].route_count ?? 0),
    feedbackCount: Number(rows[0].feedback_count ?? 0),
    solved: Number(rows[0].outcome_solved ?? 0),
    partial: Number(rows[0].outcome_partial ?? 0),
    failed: Number(rows[0].outcome_failed ?? 0),
    avgHelpfulness: Number(rows[0].avg_helpfulness ?? 0),
    qualityScore: Number(rows[0].quality_score ?? 0.55),
  };
}

// ---------------------------------------------------------------------------
// Feedback intelligence for the console
// ---------------------------------------------------------------------------

export interface IntelFeedbackRow {
  id: string;
  routeId: string;
  task: string;
  skillSlug: string | null;
  skillName: string | null;
  correctSkillSlug: string | null;
  outcome: FeedbackOutcome;
  helpfulness: number;
  accuracy: number | null;
  actionability: number | null;
  completeness: number | null;
  wouldReuse: boolean | null;
  failureMode: string | null;
  note: string | null;
  improvement: string | null;
  agentName: string | null;
  agentModel: string | null;
  createdAt: Date;
}

export interface IntelSkillRow {
  slug: string;
  name: string;
  taskType: string;
  domain: string;
  feedbackCount: number;
  solved: number;
  partial: number;
  failed: number;
  avgHelpfulness: number;
  qualityScore: number;
}

export interface IntelData {
  totals: {
    feedbackCount: number;
    solved: number;
    partial: number;
    failed: number;
    abandoned: number;
    solvedRate: number;
    avgHelpfulness: number;
    avgAccuracy: number;
    avgActionability: number;
    avgCompleteness: number;
    wouldReuseRate: number;
    corrections: number;
    improvements: number;
  };
  helpfulnessDistribution: Array<{ rating: number; count: number }>;
  failureModes: Array<{ value: string; count: number }>;
  byTaskType: Array<{ taskType: string; feedbackCount: number; solvedRate: number; avgHelpfulness: number }>;
  weakestSkills: IntelSkillRow[];
  strongestSkills: IntelSkillRow[];
  recent: IntelFeedbackRow[];
}

export async function getIntelData(workspaceId: string): Promise<IntelData> {
  const [totalRows, helpfulnessRows, failureRows, taskTypeRows, skillRows, recentRows] = await Promise.all([
    client<Array<Record<string, unknown>>>`
      SELECT count(*)::int AS total,
             count(*) FILTER (WHERE outcome = 'solved')::int AS solved,
             count(*) FILTER (WHERE outcome = 'partially_solved')::int AS partial,
             count(*) FILTER (WHERE outcome = 'not_solved')::int AS not_solved,
             count(*) FILTER (WHERE outcome = 'abandoned')::int AS abandoned,
             coalesce(avg(helpfulness), 0)::float AS avg_helpfulness,
             coalesce(avg(accuracy), 0)::float AS avg_accuracy,
             coalesce(avg(actionability), 0)::float AS avg_actionability,
             coalesce(avg(completeness), 0)::float AS avg_completeness,
             count(*) FILTER (WHERE would_reuse IS TRUE)::int AS would_reuse_true,
             count(*) FILTER (WHERE would_reuse IS NOT NULL)::int AS would_reuse_rated,
             count(*) FILTER (WHERE failure_mode = 'wrong_skill')::int AS corrections,
             count(*) FILTER (WHERE improvement IS NOT NULL AND improvement <> '')::int AS improvements
      FROM skill_feedback WHERE workspace_id = ${workspaceId}
    `,
    client<Array<{ rating: number; count: number }>>`
      SELECT g.rating, count(f.id)::int AS count
      FROM generate_series(1, 5) AS g(rating)
      LEFT JOIN skill_feedback f ON f.workspace_id = ${workspaceId} AND f.helpfulness = g.rating
      GROUP BY g.rating ORDER BY g.rating
    `,
    client<Array<{ value: string; count: number }>>`
      SELECT coalesce(failure_mode, 'none') AS value, count(*)::int AS count
      FROM skill_feedback WHERE workspace_id = ${workspaceId} GROUP BY coalesce(failure_mode, 'none') ORDER BY count DESC
    `,
    client<Array<Record<string, unknown>>>`
      SELECT s.category AS task_type, count(*)::int AS count,
             count(*) FILTER (WHERE f.outcome = 'solved')::int AS solved,
             count(*) FILTER (WHERE f.outcome = 'partially_solved')::int AS partial,
             coalesce(avg(f.helpfulness), 0)::float AS avg_helpfulness
      FROM skill_feedback f JOIN skills s ON s.id = f.skill_id
      WHERE f.workspace_id = ${workspaceId} GROUP BY s.category ORDER BY count DESC
    `,
    client<Array<Record<string, unknown>>>`
      SELECT s.slug, s.name, s.category, s.domain, s.feedback_count, s.outcome_solved, s.outcome_partial,
             s.outcome_failed, s.avg_helpfulness, s.quality_score
      FROM skills s
      WHERE s.id IN (SELECT DISTINCT skill_id FROM skill_feedback WHERE workspace_id = ${workspaceId} AND skill_id IS NOT NULL)
      ORDER BY s.quality_score ASC
    `,
    client<Array<Record<string, unknown>>>`
      SELECT f.id, e.request_id, e.task, e.skill_slug, s.name AS skill_name, cs.slug AS correct_skill_slug,
             f.outcome, f.helpfulness, f.accuracy, f.actionability, f.completeness, f.would_reuse, f.failure_mode,
             f.note, f.improvement, f.agent_name, f.agent_model, f.created_at
      FROM skill_feedback f
      JOIN route_events e ON e.id = f.route_event_id
      LEFT JOIN skills s ON s.id = f.skill_id
      LEFT JOIN skills cs ON cs.id = f.correct_skill_id
      WHERE f.workspace_id = ${workspaceId}
      ORDER BY f.created_at DESC LIMIT 30
    `,
  ]);

  const t = totalRows[0] ?? {};
  const count = Number(t.total ?? 0);
  const solved = Number(t.solved ?? 0);
  const partial = Number(t.partial ?? 0);
  const wouldRated = Number(t.would_reuse_rated ?? 0);
  const wouldTrue = Number(t.would_reuse_true ?? 0);

  const skillsMapped: IntelSkillRow[] = skillRows.map((row) => ({
    slug: String(row.slug),
    name: String(row.name),
    taskType: String(row.category),
    domain: String(row.domain),
    feedbackCount: Number(row.feedback_count ?? 0),
    solved: Number(row.outcome_solved ?? 0),
    partial: Number(row.outcome_partial ?? 0),
    failed: Number(row.outcome_failed ?? 0),
    avgHelpfulness: round(row.avg_helpfulness, 2),
    qualityScore: round(row.quality_score, 3),
  }));
  const weakestSkills = [...skillsMapped].sort((a, b) => a.qualityScore - b.qualityScore || b.feedbackCount - a.feedbackCount).slice(0, 6);
  const strongestSkills = [...skillsMapped].sort((a, b) => b.qualityScore - a.qualityScore || b.feedbackCount - a.feedbackCount).slice(0, 6);

  return {
    totals: {
      feedbackCount: count,
      solved,
      partial,
      failed: Number(t.not_solved ?? 0),
      abandoned: Number(t.abandoned ?? 0),
      solvedRate: count > 0 ? round((solved + 0.5 * partial) / count, 3) : 0,
      avgHelpfulness: round(t.avg_helpfulness, 2),
      avgAccuracy: round(t.avg_accuracy, 2),
      avgActionability: round(t.avg_actionability, 2),
      avgCompleteness: round(t.avg_completeness, 2),
      wouldReuseRate: wouldRated > 0 ? round(wouldTrue / wouldRated, 3) : 0,
      corrections: Number(t.corrections ?? 0),
      improvements: Number(t.improvements ?? 0),
    },
    helpfulnessDistribution: helpfulnessRows.map((row) => ({ rating: Number(row.rating), count: Number(row.count) })),
    failureModes: failureRows.map((row) => ({ value: String(row.value), count: Number(row.count) })),
    byTaskType: taskTypeRows.map((row) => ({
      taskType: String(row.task_type),
      feedbackCount: Number(row.count ?? 0),
      solvedRate: Number(row.count ?? 0) > 0 ? round((Number(row.solved ?? 0) + 0.5 * Number(row.partial ?? 0)) / Number(row.count ?? 0), 3) : 0,
      avgHelpfulness: round(row.avg_helpfulness, 2),
    })),
    weakestSkills,
    strongestSkills,
    recent: recentRows.map((row) => ({
      id: String(row.id),
      routeId: String(row.request_id),
      task: String(row.task ?? ""),
      skillSlug: row.skill_slug ? String(row.skill_slug) : null,
      skillName: row.skill_name ? String(row.skill_name) : null,
      correctSkillSlug: row.correct_skill_slug ? String(row.correct_skill_slug) : null,
      outcome: row.outcome as FeedbackOutcome,
      helpfulness: Number(row.helpfulness ?? 0),
      accuracy: row.accuracy === null || row.accuracy === undefined ? null : Number(row.accuracy),
      actionability: row.actionability === null || row.actionability === undefined ? null : Number(row.actionability),
      completeness: row.completeness === null || row.completeness === undefined ? null : Number(row.completeness),
      wouldReuse: row.would_reuse === null || row.would_reuse === undefined ? null : Boolean(row.would_reuse),
      failureMode: row.failure_mode ? String(row.failure_mode) : null,
      note: row.note ? String(row.note) : null,
      improvement: row.improvement ? String(row.improvement) : null,
      agentName: row.agent_name ? String(row.agent_name) : null,
      agentModel: row.agent_model ? String(row.agent_model) : null,
      createdAt: toDate(row.created_at as string | Date) ?? new Date(),
    })),
  };
}
