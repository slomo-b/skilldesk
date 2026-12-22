import { client, getAppState, getLibraryRevision, setAppState } from "../db";
import { getAutoRetrainConfig, type AutoRetrainConfig } from "./config";
import { TrainingInProgressError, trainDecisionModel } from "./trainer";
import type { ModelGateResult } from "./types";

export const MODEL_DIRTY_KEY = "model_dirty";
export const MODEL_SCHEDULER_KEY = "model_scheduler_state";

export interface ModelDirtyState {
  lastSkillChangeAt?: string;
  lastSkillChangeReason?: string;
  lastSkillChangeRevision?: number;
  lastFeedbackAt?: string;
  lastReason?: string;
  lastAt?: string;
}

export interface ModelSchedulerState {
  lastCheckAt?: string;
  lastSkipAt?: string;
  lastSkipReason?: string;
  lastAttemptAt?: string;
  lastTrigger?: string;
  lastReason?: string;
  lastSuccessAt?: string;
  lastError?: string;
  lastRejectedRevision?: number;
  lastRejectedAt?: string;
  lastRejectedVersion?: string;
}

export { getAutoRetrainConfig, type AutoRetrainConfig } from "./config";

/**
 * Marks the model as needing attention. Skill changes drive the debounce window;
 * feedback updates the signal timestamp so the console can show recent activity.
 */
export async function markModelDirty(reason: string, meta: Record<string, unknown> = {}): Promise<void> {
  try {
    const current = await getAppState<ModelDirtyState | null>(MODEL_DIRTY_KEY, null);
    const now = new Date().toISOString();
    const feedback = reason === "feedback";
    const next: ModelDirtyState = {
      ...(current ?? {}),
      lastReason: reason,
      lastAt: now,
      ...(feedback ? { lastFeedbackAt: now } : { lastSkillChangeAt: now, lastSkillChangeReason: reason }),
      ...(meta as Partial<ModelDirtyState>),
    };
    await setAppState(MODEL_DIRTY_KEY, next);
  } catch (error) {
    // Dirty signalling must never break the main request path (feedback, imports).
    console.error("markModelDirty failed", error instanceof Error ? error.message : error);
  }
}

export type RetrainTrigger =
  | "initial"
  | "skill_change"
  | "feedback_threshold"
  | "max_age"
  | "full_refresh"
  | "cron_force";

export interface RetrainEvaluation {
  enabled: boolean;
  eligible: boolean;
  trigger: RetrainTrigger | null;
  reason: string;
  details: {
    feedbackSinceActive: number;
    correctionsSinceActive: number;
    feedbackThreshold: number;
    correctionThreshold: number;
    libraryRevision: number;
    modelRevision: number | null;
    modelAgeHours: number | null;
    modelAgeDays: number | null;
    skillChanged: boolean;
    skillDebounceRemainingSeconds: number;
    cooldownRemainingSeconds: number;
    cooldownActive: boolean;
    modelRunning: boolean;
    activeVersion: string | null;
    lastRun: { status: string; trigger: string; reason: string | null; startedAt: string; finishedAt: string | null } | null;
    rejectedRevision: number | null;
    rejectionCooldownRemainingSeconds: number;
  };
}

function iso(value: unknown): string | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(String(value));
  return Number.isFinite(date.getTime()) ? date.toISOString() : null;
}

export async function evaluateRetrainNeed(now = new Date()): Promise<RetrainEvaluation> {
  const config = getAutoRetrainConfig();
  const [revision, dirty, schedulerState] = await Promise.all([
    getLibraryRevision(),
    getAppState<ModelDirtyState>(MODEL_DIRTY_KEY, {}),
    getAppState<ModelSchedulerState>(MODEL_SCHEDULER_KEY, {}),
  ]);

  const activeRows = await client<Array<Record<string, unknown>>>`
    SELECT version, library_revision, activated_at, created_at
    FROM models WHERE status = 'active'
    ORDER BY activated_at DESC NULLS LAST, created_at DESC LIMIT 1
  `;
  const activeRow = activeRows[0];
  const activeVersion = activeRow ? String(activeRow.version) : null;
  const modelRevision = activeRow ? Number(activeRow.library_revision ?? 0) : null;
  const activeSince = activeRow ? iso(activeRow.activated_at ?? activeRow.created_at) : null;

  const feedbackRows = activeSince
    ? await client<Array<Record<string, unknown>>>`
        SELECT count(*)::int AS feedback_count,
               count(*) FILTER (
                 WHERE failure_mode = 'wrong_skill'
                    OR (correct_skill_id IS NOT NULL AND correct_skill_id IS DISTINCT FROM skill_id)
               )::int AS corrections_count
        FROM skill_feedback
        WHERE created_at > ${activeSince}::timestamptz
      `
    : await client<Array<Record<string, unknown>>>`
        SELECT count(*)::int AS feedback_count,
               count(*) FILTER (
                 WHERE failure_mode = 'wrong_skill'
                    OR (correct_skill_id IS NOT NULL AND correct_skill_id IS DISTINCT FROM skill_id)
               )::int AS corrections_count
        FROM skill_feedback
      `;
  const feedbackSinceActive = Number(feedbackRows[0]?.feedback_count ?? 0);
  const correctionsSinceActive = Number(feedbackRows[0]?.corrections_count ?? 0);

  const runRows = await client<Array<Record<string, unknown>>>`
    SELECT status, trigger, reason, started_at, finished_at
    FROM training_runs ORDER BY started_at DESC LIMIT 1
  `;
  const lastRunRow = runRows[0];
  const lastRun = lastRunRow
    ? {
        status: String(lastRunRow.status),
        trigger: String(lastRunRow.trigger),
        reason: lastRunRow.reason ? String(lastRunRow.reason) : null,
        startedAt: iso(lastRunRow.started_at) ?? now.toISOString(),
        finishedAt: iso(lastRunRow.finished_at),
      }
    : null;
  const modelRunning = lastRun?.status === "running";

  const ageMs = activeSince ? Math.max(0, now.getTime() - new Date(activeSince).getTime()) : null;
  const modelAgeHours = ageMs === null ? null : Math.round((ageMs / 3_600_000) * 100) / 100;
  const modelAgeDays = ageMs === null ? null : Math.round((ageMs / 86_400_000) * 100) / 100;

  const minIntervalMs = config.minIntervalMinutes * 60_000;
  const lastAttemptMs = lastRun ? new Date(lastRun.startedAt).getTime() : null;
  const cooldownRemainingMs =
    lastAttemptMs === null || lastRun?.status === "running" ? 0 : Math.max(0, minIntervalMs - (now.getTime() - lastAttemptMs));
  const cooldownActive = cooldownRemainingMs > 0;

  const skillChanged = modelRevision !== null ? modelRevision !== revision : true;
  const debounceMs = config.skillDebounceMinutes * 60_000;
  let skillDebounceRemainingMs = 0;
  if (skillChanged && dirty.lastSkillChangeAt) {
    skillDebounceRemainingMs = Math.max(0, debounceMs - (now.getTime() - new Date(dirty.lastSkillChangeAt).getTime()));
  }

  const rejectionCooldownMs = config.rejectionCooldownMinutes * 60_000;
  const rejectedSameRevision =
    schedulerState.lastRejectedRevision === revision && Boolean(schedulerState.lastRejectedAt)
      ? Math.max(0, rejectionCooldownMs - (now.getTime() - new Date(schedulerState.lastRejectedAt as string).getTime()))
      : 0;

  const baseDetails = {
    feedbackSinceActive,
    correctionsSinceActive,
    feedbackThreshold: config.feedbackThreshold,
    correctionThreshold: config.correctionThreshold,
    libraryRevision: revision,
    modelRevision,
    modelAgeHours,
    modelAgeDays,
    skillChanged,
    skillDebounceRemainingSeconds: Math.ceil(skillDebounceRemainingMs / 1000),
    cooldownRemainingSeconds: Math.ceil(cooldownRemainingMs / 1000),
    cooldownActive,
    modelRunning,
    activeVersion,
    lastRun,
    rejectedRevision: schedulerState.lastRejectedRevision ?? null,
    rejectionCooldownRemainingSeconds: Math.ceil(rejectedSameRevision / 1000),
  };

  const skip = (reason: string): RetrainEvaluation => ({
    enabled: config.enabled,
    eligible: false,
    trigger: null,
    reason,
    details: baseDetails,
  });
  const go = (trigger: RetrainTrigger, reason: string): RetrainEvaluation => ({
    enabled: config.enabled,
    eligible: true,
    trigger,
    reason,
    details: baseDetails,
  });

  if (!config.enabled) return skip("Auto-retraining is disabled (MODEL_AUTO_TRAIN=false or AUTO_RETRAIN=false).");
  if (modelRunning) return skip("A training run is already in progress.");
  if (!activeRow) {
    if (cooldownActive) return skip(`Retry cooldown active (${baseDetails.cooldownRemainingSeconds}s remaining) after the last training attempt.`);
    return go("initial", "No active model exists yet.");
  }
  if (rejectedSameRevision > 0) {
    return skip(
      `Last candidate for library revision ${revision} did not pass the quality gate; retrying in ${baseDetails.rejectionCooldownRemainingSeconds}s.`,
    );
  }
  if (skillChanged && skillDebounceRemainingMs > 0) {
    return skip(`Waiting for skill changes to settle (${baseDetails.skillDebounceRemainingSeconds}s debounce remaining).`);
  }
  if (cooldownActive) {
    return skip(
      `Cooldown active: ${baseDetails.cooldownRemainingSeconds}s remaining after the last training run (minimum interval ${config.minIntervalMinutes} min).`,
    );
  }

  if (skillChanged) {
    return go(
      "skill_change",
      `Library revision changed ${modelRevision ?? "?"} → ${revision}${dirty.lastSkillChangeReason ? ` (${dirty.lastSkillChangeReason})` : ""}.`,
    );
  }
  if (feedbackSinceActive >= config.feedbackThreshold || correctionsSinceActive >= config.correctionThreshold) {
    return go(
      "feedback_threshold",
      `${feedbackSinceActive} new feedback events (threshold ${config.feedbackThreshold}) · ${correctionsSinceActive} corrections (threshold ${config.correctionThreshold}).`,
    );
  }
  if ((modelAgeHours ?? 0) >= config.maxAgeHours && feedbackSinceActive >= config.maxAgeMinFeedback) {
    return go(
      "max_age",
      `Model is ${modelAgeHours}h old with ${feedbackSinceActive} new feedback events (threshold ${config.maxAgeMinFeedback}).`,
    );
  }
  if ((modelAgeDays ?? 0) >= config.fullRefreshDays) {
    return go("full_refresh", `Model is ${modelAgeDays} days old; scheduled refresh after ${config.fullRefreshDays} days.`);
  }

  const pending: string[] = [];
  pending.push(`${feedbackSinceActive}/${config.feedbackThreshold} new feedback`);
  pending.push(`${correctionsSinceActive}/${config.correctionThreshold} corrections`);
  pending.push(`model age ${modelAgeHours}h (max ${config.maxAgeHours}h)`);
  return skip(`No trigger reached yet: ${pending.join(", ")}; library current at revision ${revision}.`);
}

export interface SchedulerRunResult {
  ran: boolean;
  skipped?: boolean;
  busy?: boolean;
  failed?: boolean;
  activated?: boolean;
  version?: string;
  gate?: ModelGateResult;
  trigger?: string;
  reason: string;
  error?: string;
  evaluation: RetrainEvaluation;
  tookMs: number;
}

export async function runSchedulerCheck(options: { force?: boolean; trigger?: string; reason?: string } = {}): Promise<SchedulerRunResult> {
  const started = Date.now();
  const evaluation = await evaluateRetrainNeed();
  const currentState = await getAppState<ModelSchedulerState>(MODEL_SCHEDULER_KEY, {});
  const nowIso = new Date().toISOString();

  if (!options.force && !evaluation.eligible) {
    await setAppState(MODEL_SCHEDULER_KEY, {
      ...currentState,
      lastCheckAt: nowIso,
      lastSkipAt: nowIso,
      lastSkipReason: evaluation.reason,
    });
    return {
      ran: false,
      skipped: true,
      reason: evaluation.reason,
      evaluation,
      tookMs: Date.now() - started,
    };
  }

  const trigger = options.force ? options.trigger ?? "cron_force" : evaluation.trigger ?? "cron_force";
  const reason = options.force ? options.reason ?? "Manual force via scheduler" : evaluation.reason;
  try {
    const trained = await trainDecisionModel({ trigger, reason });
    const finishedAt = new Date().toISOString();
    const nextState: ModelSchedulerState = {
      ...currentState,
      lastCheckAt: nowIso,
      lastAttemptAt: nowIso,
      lastTrigger: trigger,
      lastReason: reason,
      lastError: undefined,
      lastSkipReason: undefined,
      ...(trained.activated
        ? {
            lastSuccessAt: finishedAt,
            lastRejectedRevision: undefined,
            lastRejectedAt: undefined,
            lastRejectedVersion: undefined,
          }
        : {
            lastRejectedRevision: evaluation.details.libraryRevision,
            lastRejectedAt: finishedAt,
            lastRejectedVersion: trained.version,
          }),
    };
    await setAppState(MODEL_SCHEDULER_KEY, nextState);
    return {
      ran: true,
      activated: trained.activated,
      version: trained.version,
      gate: trained.gate,
      trigger,
      reason,
      evaluation,
      tookMs: Date.now() - started,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (error instanceof TrainingInProgressError) {
      await setAppState(MODEL_SCHEDULER_KEY, {
        ...currentState,
        lastCheckAt: nowIso,
        lastSkipAt: nowIso,
        lastSkipReason: "training_in_progress",
      });
      return {
        ran: false,
        busy: true,
        reason: "A training run is already in progress.",
        evaluation,
        tookMs: Date.now() - started,
      };
    }
    console.error("scheduled model training failed", message);
    await setAppState(MODEL_SCHEDULER_KEY, {
      ...currentState,
      lastCheckAt: nowIso,
      lastAttemptAt: nowIso,
      lastTrigger: trigger,
      lastReason: reason,
      lastError: message.slice(0, 500),
    });
    return {
      ran: false,
      failed: true,
      error: message,
      trigger,
      reason,
      evaluation,
      tookMs: Date.now() - started,
    };
  }
}

export interface ModelAutomationStatus {
  config: AutoRetrainConfig;
  evaluation: RetrainEvaluation;
  state: ModelSchedulerState;
  dirty: ModelDirtyState;
  lastRejected: {
    version: string;
    createdAt: string;
    metrics: Record<string, unknown>;
  } | null;
}

export async function getModelAutomationStatus(): Promise<ModelAutomationStatus> {
  const [config, evaluation, state, dirty, rejectedRows] = await Promise.all([
    Promise.resolve(getAutoRetrainConfig()),
    evaluateRetrainNeed(),
    getAppState<ModelSchedulerState>(MODEL_SCHEDULER_KEY, {}),
    getAppState<ModelDirtyState>(MODEL_DIRTY_KEY, {}),
    client<Array<Record<string, unknown>>>`
      SELECT version, metrics, created_at FROM models
      WHERE status = 'rejected' ORDER BY created_at DESC LIMIT 1
    `,
  ]);
  const rejected = rejectedRows[0];
  return {
    config,
    evaluation,
    state,
    dirty,
    lastRejected: rejected
      ? {
          version: String(rejected.version),
          createdAt: iso(rejected.created_at) ?? new Date().toISOString(),
          metrics: (rejected.metrics as Record<string, unknown>) ?? {},
        }
      : null,
  };
}
