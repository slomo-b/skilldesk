export interface AutoRetrainConfig {
  enabled: boolean;
  feedbackThreshold: number;
  correctionThreshold: number;
  skillDebounceMinutes: number;
  minIntervalMinutes: number;
  maxAgeHours: number;
  maxAgeMinFeedback: number;
  fullRefreshDays: number;
  rejectionCooldownMinutes: number;
  gateTop1Tolerance: number;
  gateMrrTolerance: number;
  gateLogLossTolerance: number;
  gateEceTolerance: number;
  gateRealHoldoutMin: number;
  gateRealHoldoutTolerance: number;
}

function envInt(name: string, fallback: number, min = 0, max = 1_000_000): number {
  const value = Number(process.env[name]);
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.trunc(value)));
}

function envFloat(name: string, fallback: number, min = -10, max = 10): number {
  const value = Number(process.env[name]);
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

export function getAutoRetrainConfig(): AutoRetrainConfig {
  const legacyThreshold = envInt("AUTO_RETRAIN_FEEDBACK_THRESHOLD", 25, 1, 100_000);
  return {
    enabled: process.env.MODEL_AUTO_TRAIN !== "false" && process.env.AUTO_RETRAIN !== "false",
    feedbackThreshold: envInt("MODEL_FEEDBACK_THRESHOLD", legacyThreshold, 1, 100_000),
    correctionThreshold: envInt("MODEL_CORRECTION_THRESHOLD", 5, 1, 100_000),
    skillDebounceMinutes: envInt("MODEL_SKILL_DEBOUNCE_MIN", 5, 0, 1440),
    minIntervalMinutes: envInt("MODEL_MIN_INTERVAL_MIN", 30, 0, 10080),
    maxAgeHours: envInt("MODEL_MAX_AGE_HOURS", 24, 1, 24 * 365),
    maxAgeMinFeedback: envInt("MODEL_MAX_AGE_MIN_FEEDBACK", 5, 0, 100_000),
    fullRefreshDays: envInt("MODEL_FULL_REFRESH_DAYS", 7, 1, 365),
    rejectionCooldownMinutes: envInt("MODEL_REJECTION_COOLDOWN_MIN", 180, 0, 10080),
    gateTop1Tolerance: envFloat("MODEL_GATE_TOP1_TOLERANCE", 0.02, 0, 1),
    gateMrrTolerance: envFloat("MODEL_GATE_MRR_TOLERANCE", 0.02, 0, 1),
    gateLogLossTolerance: envFloat("MODEL_GATE_LOGLOSS_TOLERANCE", 0.1, 0, 5),
    gateEceTolerance: envFloat("MODEL_GATE_ECE_TOLERANCE", 0.05, 0, 1),
    gateRealHoldoutMin: envInt("MODEL_GATE_REAL_HOLDOUT_MIN", 8, 0, 100_000),
    gateRealHoldoutTolerance: envFloat("MODEL_GATE_REAL_HOLDOUT_TOLERANCE", 0.1, 0, 1),
  };
}
