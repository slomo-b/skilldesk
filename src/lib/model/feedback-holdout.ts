import { aliasGroupOf, areAliases } from "../skill-aliases";
import { normalizeText, truncate } from "../text";

export type HoldoutFeedbackOutcome = "solved" | "partially_solved" | "not_solved" | "abandoned";

/** Internal/smoke/benchmark traffic must not teach or evaluate the routing model. */
export function isTestFeedbackAgent(agentName: string | null | undefined): boolean {
  const value = String(agentName ?? "").trim().toLowerCase();
  if (!value) return false;
  return /(?:^|[-_ ])(smoke|cli-test|benchmark|eval|qa-test|test)(?:$|[-_ ])/.test(value);
}

/** Test/contract-test notes are excluded even when an older client omitted the agent name. */
export function isTestFeedbackNote(note: string | null | undefined): boolean {
  const value = String(note ?? "").trim().toLowerCase();
  if (!value) return false;
  return /^(?:smoke[- ]?test|smoke test evidence|smoke test correction|api contract test|legacy v1|cli end-to-end test|no skill covered this synthetic task)\b/.test(
    value,
  );
}

/** Contradictory outcome/failure combinations are ignored as training labels. */
export function isContradictoryFeedback(outcome: string, failureMode: string | null | undefined): boolean {
  return outcome === "solved" && (failureMode === "missing_skill" || failureMode === "wrong_skill");
}

export interface FeedbackHoldoutRow {
  feedbackId: string;
  task: string;
  context: string | null;
  outcome: HoldoutFeedbackOutcome;
  helpfulness: number;
  failureMode: string | null;
  selectedSlug: string | null;
  correctedSlug: string | null;
  createdAt: Date | string;
}

export interface FeedbackHoldoutCase {
  feedbackId: string;
  text: string;
  key: string;
  /** The single skill slug that the label expects first. */
  targetSlug: string;
  /** Acceptable slugs (the target plus equivalent duplicate skills). */
  expectedSlugs: string[];
  kind: "correction" | "solved";
  row: FeedbackHoldoutRow;
}

export interface FeedbackHoldoutConfig {
  /** Share of eligible unique real-feedback tasks to withhold (rolling newest window). */
  fraction: number;
  /** Minimum holdout size once enough labelled cases exist. */
  min: number;
  /** Maximum holdout size (keeps evaluation cheap as feedback grows). */
  max: number;
}

function envNumber(name: string, fallback: number, min: number, max: number): number {
  const value = Number(process.env[name]);
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

export function getFeedbackHoldoutConfig(): FeedbackHoldoutConfig {
  return {
    fraction: envNumber("MODEL_FEEDBACK_HOLDOUT_FRACTION", 0.2, 0, 1),
    min: Math.trunc(envNumber("MODEL_FEEDBACK_HOLDOUT_MIN", 5, 0, 10_000)),
    max: Math.trunc(envNumber("MODEL_FEEDBACK_HOLDOUT_MAX", 100, 0, 100_000)),
  };
}

/** Must match the key used to deduplicate real feedback during training. */
export function feedbackHoldoutKey(task: string, context: string | null | undefined): string {
  const text = truncate([task, context ?? ""].join(" ").trim(), 1200);
  return normalizeText(text);
}

function timeOf(value: Date | string): number {
  const time = value instanceof Date ? value.getTime() : new Date(value).getTime();
  return Number.isFinite(time) ? time : 0;
}

/**
 * Selects a rolling holdout from real outcome feedback.
 *
 * Only unambiguously labelled cases are eligible:
 * - corrections where the supplied correct skill differs from the routed skill,
 * - `solved` reports for an existing routed skill without a contradictory
 *   `missing_skill` / `wrong_skill` failure mode.
 *
 * Duplicate task texts are collapsed to the newest report, matching training.
 * The newest `holdoutCount` eligible tasks are withheld; the rest stay available
 * for training, so the model can never train on the current holdout window.
 */
export function buildFeedbackHoldout(
  rows: FeedbackHoldoutRow[],
  aliasGroups: Map<string, string[]>,
  config: FeedbackHoldoutConfig = getFeedbackHoldoutConfig(),
  activeSlugs?: Set<string>,
): {
  cases: FeedbackHoldoutCase[];
  keys: Set<string>;
  eligibleCount: number;
  holdoutCount: number;
  trainCount: number;
} {
  const sorted = [...rows].sort((a, b) => timeOf(b.createdAt) - timeOf(a.createdAt));
  const seen = new Set<string>();
  const eligible: FeedbackHoldoutCase[] = [];

  for (const row of sorted) {
    const selected = row.selectedSlug || null;
    const corrected = row.correctedSlug || null;
    let targetSlug: string | null = null;
    let kind: FeedbackHoldoutCase["kind"] | null = null;
    if (corrected && selected && !areAliases(selected, corrected, aliasGroups)) {
      targetSlug = corrected;
      kind = "correction";
    } else if (
      row.outcome === "solved" &&
      selected &&
      row.failureMode !== "missing_skill" &&
      row.failureMode !== "wrong_skill"
    ) {
      targetSlug = selected;
      kind = "solved";
    }
    if (!targetSlug || !kind) continue;
    if (activeSlugs && !activeSlugs.has(targetSlug)) continue;

    const key = feedbackHoldoutKey(row.task, row.context);
    if (!key || key.length < 4 || seen.has(key)) continue;
    seen.add(key);
    const text = truncate([row.task, row.context ?? ""].join(" ").trim(), 1200);
    eligible.push({
      feedbackId: row.feedbackId,
      text,
      key,
      targetSlug,
      expectedSlugs: aliasGroupOf(targetSlug, aliasGroups),
      kind,
      row,
    });
  }

  const total = eligible.length;
  const wanted = Math.max(config.min, Math.ceil(total * config.fraction));
  const cap = Math.min(config.max, Math.floor(total / 2));
  const holdoutCount = total >= 4 ? Math.max(0, Math.min(wanted, cap)) : 0;
  const cases = eligible.slice(0, holdoutCount);
  return {
    cases,
    keys: new Set(cases.map((item) => item.key)),
    eligibleCount: total,
    holdoutCount: cases.length,
    trainCount: total - cases.length,
  };
}
