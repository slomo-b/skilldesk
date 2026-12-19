import "server-only";

import { client, getLibraryRevision } from "./db";
import type { ModelMetrics, ScoreThresholds } from "./model/types";
import type { RouteDecision, RouteFeedback } from "./schema";

function toDate(value: Date | string | null | undefined): Date | null {
  if (!value) return null;
  return value instanceof Date ? value : new Date(value);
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
  category: string;
  routeCount: number;
  positiveFeedback: number;
  negativeFeedback: number;
}

export interface RecentRoute {
  requestId: string;
  task: string;
  skillSlug: string | null;
  decision: RouteDecision;
  confidence: number;
  feedback: RouteFeedback | null;
  createdAt: Date;
}

export interface ModelSummary {
  id: string;
  version: string;
  kind: string;
  status: "active" | "archived";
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
  status: "running" | "succeeded" | "failed";
  trigger: string;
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
    categories: number;
    byCategory: Array<{ category: string; count: number }>;
    githubSourced: number;
  };
  routes: {
    last24h: number;
    last7d: number;
    total: number;
    helpful: number;
    negative: number;
    feedbackTotal: number;
    feedbackRate: number;
    avgMs7d: number;
    avgConfidence7d: number;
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

export async function getActiveModelSummary(): Promise<ModelSummary | null> {
  const rows = await client<Array<Record<string, unknown>>>`
    SELECT id, version, kind, status, skill_count, class_count, feedback_examples, size_bytes, library_revision, metrics, activated_at, created_at
    FROM models WHERE status = 'active' ORDER BY activated_at DESC NULLS LAST, created_at DESC LIMIT 1
  `;
  return rows[0] ? mapModelRow(rows[0]) : null;
}

export async function getRunningTraining(): Promise<TrainingRunSummary | null> {
  const rows = await client<Array<Record<string, unknown>>>`
    SELECT id, status, trigger, stage, skill_count, example_count, feedback_examples, metrics, error, model_id, started_at, finished_at
    FROM training_runs WHERE status = 'running' ORDER BY started_at DESC LIMIT 1
  `;
  if (!rows[0]) return null;
  const row = rows[0];
  return {
    id: String(row.id),
    status: row.status as TrainingRunSummary["status"],
    trigger: String(row.trigger),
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

export async function getDashboardData(): Promise<DashboardData> {
  const [libraryRows, routeRows, dailyRows, topRows, recentRows, activeModel, runningTraining, revision] = await Promise.all([
    client<Array<Record<string, unknown>>>`
      SELECT count(*)::int AS total,
             count(*) FILTER (WHERE status = 'active')::int AS active,
             count(*) FILTER (WHERE status = 'archived')::int AS archived,
             count(DISTINCT category) FILTER (WHERE status = 'active')::int AS categories,
             count(*) FILTER (WHERE source = 'github' AND status = 'active')::int AS github_sourced
      FROM skills
    `,
    client<Array<Record<string, unknown>>>`
      SELECT
        count(*) FILTER (WHERE created_at > now() - interval '24 hours')::int AS last24h,
        count(*) FILTER (WHERE created_at > now() - interval '7 days')::int AS last7d,
        count(*)::int AS total,
        count(*) FILTER (WHERE feedback = 'helpful')::int AS helpful,
        count(*) FILTER (WHERE feedback IN ('not_helpful', 'wrong_skill'))::int AS negative,
        count(*) FILTER (WHERE feedback IS NOT NULL)::int AS feedback_total,
        coalesce(avg(total_ms) FILTER (WHERE created_at > now() - interval '7 days'), 0)::float AS avg_ms,
        coalesce(avg(confidence) FILTER (WHERE created_at > now() - interval '7 days'), 0)::float AS avg_confidence
      FROM route_events
    `,
    client<Array<Record<string, unknown>>>`
      SELECT to_char(d.day, 'YYYY-MM-DD') AS day,
             count(e.id)::int AS routes,
             count(e.id) FILTER (WHERE e.decision = 'routed')::int AS routed,
             count(e.id) FILTER (WHERE e.decision <> 'routed')::int AS other
      FROM generate_series(current_date - interval '13 days', current_date, interval '1 day') AS d(day)
      LEFT JOIN route_events e ON e.created_at >= d.day AND e.created_at < d.day + interval '1 day'
      GROUP BY d.day
      ORDER BY d.day
    `,
    client<Array<Record<string, unknown>>>`
      SELECT slug, name, category, route_count, positive_feedback, negative_feedback
      FROM skills WHERE route_count > 0 ORDER BY route_count DESC, name ASC LIMIT 6
    `,
    client<Array<Record<string, unknown>>>`
      SELECT request_id, task, skill_slug, decision, confidence, feedback, created_at
      FROM route_events ORDER BY created_at DESC LIMIT 7
    `,
    getActiveModelSummary(),
    getRunningTraining(),
    getLibraryRevision(),
  ]);

  const byCategory = await client<Array<{ category: string; count: number }>>`
    SELECT category, count(*)::int AS count FROM skills WHERE status = 'active' GROUP BY category ORDER BY count DESC, category ASC
  `;
  const lib = libraryRows[0] ?? {};
  const r = routeRows[0] ?? {};
  const feedbackTotal = Number(r.feedback_total ?? 0);

  return {
    library: {
      total: Number(lib.total ?? 0),
      active: Number(lib.active ?? 0),
      archived: Number(lib.archived ?? 0),
      categories: Number(lib.categories ?? 0),
      githubSourced: Number(lib.github_sourced ?? 0),
      byCategory: byCategory.map((row) => ({ category: row.category, count: Number(row.count) })),
    },
    routes: {
      last24h: Number(r.last24h ?? 0),
      last7d: Number(r.last7d ?? 0),
      total: Number(r.total ?? 0),
      helpful: Number(r.helpful ?? 0),
      negative: Number(r.negative ?? 0),
      feedbackTotal,
      feedbackRate: feedbackTotal > 0 ? Number(r.helpful ?? 0) / feedbackTotal : 0,
      avgMs7d: Number(r.avg_ms ?? 0),
      avgConfidence7d: Number(r.avg_confidence ?? 0),
    },
    daily: dailyRows.map((row) => ({
      day: String(row.day),
      routes: Number(row.routes ?? 0),
      routed: Number(row.routed ?? 0),
      other: Number(row.other ?? 0),
    })),
    topSkills: topRows.map((row) => ({
      slug: String(row.slug),
      name: String(row.name),
      category: String(row.category),
      routeCount: Number(row.route_count ?? 0),
      positiveFeedback: Number(row.positive_feedback ?? 0),
      negativeFeedback: Number(row.negative_feedback ?? 0),
    })),
    recentRoutes: recentRows.map((row) => ({
      requestId: String(row.request_id),
      task: String(row.task ?? ""),
      skillSlug: row.skill_slug ? String(row.skill_slug) : null,
      decision: row.decision as RouteDecision,
      confidence: Number(row.confidence ?? 0),
      feedback: (row.feedback as RouteFeedback | null) ?? null,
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
  stale: boolean;
}

export async function getModelsPageData(): Promise<ModelsPageData> {
  const activeModel = await getActiveModelSummary();
  const activeSince = activeModel ? activeModel.activatedAt ?? activeModel.createdAt : null;
  const [modelRows, runRows, runningTraining, revision, skillCountRows, feedbackRows] = await Promise.all([
    client<Array<Record<string, unknown>>>`
      SELECT id, version, kind, status, skill_count, class_count, feedback_examples, size_bytes, library_revision, metrics, activated_at, created_at
      FROM models ORDER BY created_at DESC LIMIT 12
    `,
    client<Array<Record<string, unknown>>>`
      SELECT id, status, trigger, stage, skill_count, example_count, feedback_examples, metrics, error, model_id, started_at, finished_at
      FROM training_runs ORDER BY started_at DESC LIMIT 12
    `,
    getRunningTraining(),
    getLibraryRevision(),
    client<Array<{ count: number }>>`SELECT count(*)::int AS count FROM skills WHERE status = 'active'`,
    activeSince
      ? client<Array<{ count: number }>>`SELECT count(*)::int AS count FROM route_events WHERE feedback IS NOT NULL AND created_at > ${activeSince.toISOString()}::timestamptz`
      : client<Array<{ count: number }>>`SELECT count(*)::int AS count FROM route_events WHERE feedback IS NOT NULL`,
  ]);
  return {
    activeModel,
    models: modelRows.map(mapModelRow),
    runs: runRows.map((row) => ({
      id: String(row.id),
      status: row.status as TrainingRunSummary["status"],
      trigger: String(row.trigger),
      stage: String(row.stage),
      skillCount: Number(row.skill_count ?? 0),
      exampleCount: Number(row.example_count ?? 0),
      feedbackExamples: Number(row.feedback_examples ?? 0),
      metrics: (row.metrics as Record<string, unknown> | null) ?? null,
      error: row.error ? String(row.error) : null,
      modelId: row.model_id ? String(row.model_id) : null,
      startedAt: toDate(row.started_at as string | Date) ?? new Date(),
      finishedAt: toDate(row.finished_at as string | Date | null),
    })),
    runningTraining,
    libraryRevision: revision,
    activeSkills: skillCountRows[0]?.count ?? 0,
    feedbackSinceActive: feedbackRows[0]?.count ?? 0,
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
  correctSkillSlug: string | null;
  feedbackNote: string | null;
  totalMs: number;
  createdAt: Date;
  keyName: string | null;
}

export async function getRecentRouteEvents(limit = 80): Promise<RouteEventRow[]> {
  const rows = await client<Array<Record<string, unknown>>>`
    SELECT e.id, e.request_id, e.source, e.task, e.skill_slug, e.decision, e.confidence, e.margin,
           e.decision_mode, e.model_version, e.feedback, e.feedback_note, e.total_ms, e.created_at,
           k.name AS key_name, cs.slug AS correct_skill_slug
    FROM route_events e
    LEFT JOIN api_keys k ON k.id = e.api_key_id
    LEFT JOIN skills cs ON cs.id = e.correct_skill_id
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
    correctSkillSlug: row.correct_skill_slug ? String(row.correct_skill_slug) : null,
    feedbackNote: row.feedback_note ? String(row.feedback_note) : null,
    totalMs: Number(row.total_ms ?? 0),
    createdAt: toDate(row.created_at as string | Date) ?? new Date(),
    keyName: row.key_name ? String(row.key_name) : null,
  }));
}

export async function getApiKeyUsage(): Promise<Record<string, { routes: number; routes7d: number }>> {
  const rows = await client<Array<{ api_key_id: string; routes: number; routes7d: number }>>`
    SELECT api_key_id,
           count(*)::int AS routes,
           count(*) FILTER (WHERE created_at > now() - interval '7 days')::int AS routes7d
    FROM route_events WHERE api_key_id IS NOT NULL GROUP BY api_key_id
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

export async function getSkillFeedbackStats(slug: string): Promise<{ routeCount: number; positive: number; negative: number } | null> {
  const rows = await client<Array<{ route_count: number; positive_feedback: number; negative_feedback: number }>>`
    SELECT route_count, positive_feedback, negative_feedback FROM skills WHERE slug = ${slug} LIMIT 1
  `;
  if (!rows[0]) return null;
  return {
    routeCount: Number(rows[0].route_count),
    positive: Number(rows[0].positive_feedback),
    negative: Number(rows[0].negative_feedback),
  };
}
