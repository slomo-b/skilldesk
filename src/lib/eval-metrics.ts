/**
 * Evaluation statistics used by the eval runner and unit tests:
 * bootstrap confidence intervals, exact McNemar test for paired baseline
 * comparisons, calibration error and risk-coverage / abstain curves.
 */

export interface ConfidenceInterval {
  lower: number;
  upper: number;
  level: number;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function quantile(sorted: number[], q: number): number {
  if (sorted.length === 0) return 0;
  const position = (sorted.length - 1) * q;
  const lower = Math.floor(position);
  const upper = Math.ceil(position);
  if (lower === upper) return sorted[lower];
  return sorted[lower] + (sorted[upper] - sorted[lower]) * (position - lower);
}

/** Deterministic bootstrap CI for the mean of per-task values (0/1 or reciprocals). */
export function bootstrapCI(
  values: number[],
  options: { iterations?: number; level?: number; seed?: number } = {},
): ConfidenceInterval {
  const iterations = options.iterations ?? 1000;
  const level = options.level ?? 0.95;
  if (values.length === 0) return { lower: 0, upper: 0, level };
  const rand = mulberry32(options.seed ?? 0x5eed1234);
  const means: number[] = [];
  const n = values.length;
  for (let i = 0; i < iterations; i += 1) {
    let sum = 0;
    for (let j = 0; j < n; j += 1) sum += values[Math.floor(rand() * n)];
    means.push(sum / n);
  }
  means.sort((a, b) => a - b);
  const alpha = (1 - level) / 2;
  return {
    lower: quantile(means, alpha),
    upper: quantile(means, 1 - alpha),
    level,
  };
}

function binomialCoefficient(n: number, k: number): number {
  if (k < 0 || k > n) return 0;
  let result = 1;
  const m = Math.min(k, n - k);
  for (let i = 1; i <= m; i += 1) result = (result * (n - m + i)) / i;
  return result;
}

/** Two-sided exact McNemar test p-value from fixed/broke counts of paired tasks. */
export function mcnemarExact(fixed: number, broke: number): number {
  const n = fixed + broke;
  if (n === 0) return 1;
  const k = Math.min(fixed, broke);
  let tail = 0;
  for (let i = 0; i <= k; i += 1) tail += binomialCoefficient(n, i);
  const p = 2 * tail * 0.5 ** n;
  return Math.min(1, Math.round(p * 10000) / 10000);
}

export function calibrationMetrics(confidences: number[], correct: boolean[]): { ece: number; brier: number } {
  if (confidences.length === 0) return { ece: 0, brier: 0 };
  const bins = Array.from({ length: 10 }, () => ({ count: 0, confidence: 0, correct: 0 }));
  let brier = 0;
  for (let i = 0; i < confidences.length; i += 1) {
    const confidence = Math.min(1, Math.max(0, confidences[i]));
    const hit = correct[i] ? 1 : 0;
    const bin = bins[Math.min(9, Math.floor(confidence * 10))];
    bin.count += 1;
    bin.confidence += confidence;
    bin.correct += hit;
    brier += (confidence - hit) ** 2;
  }
  let ece = 0;
  for (const bin of bins) {
    if (bin.count === 0) continue;
    ece += (bin.count / confidences.length) * Math.abs(bin.confidence / bin.count - bin.correct / bin.count);
  }
  return { ece: Math.round(ece * 10000) / 10000, brier: Math.round((brier / confidences.length) * 10000) / 10000 };
}

export interface RiskCoveragePoint {
  threshold: number;
  coverage: number;
  selectiveAccuracy: number;
}

/** Coverage and selective accuracy when accepting only tasks with confidence >= threshold. */
export function riskCoverage(
  rows: Array<{ confidence: number; correct: boolean }>,
  thresholds: number[] = [0.2, 0.25, 0.3, 0.35, 0.4, 0.45, 0.5],
): RiskCoveragePoint[] {
  return thresholds.map((threshold) => {
    const accepted = rows.filter((row) => row.confidence >= threshold);
    return {
      threshold,
      coverage: rows.length === 0 ? 0 : accepted.length / rows.length,
      selectiveAccuracy: accepted.length === 0 ? 0 : accepted.filter((row) => row.correct).length / accepted.length,
    };
  });
}

export interface AbstainCurvePoint {
  threshold: number;
  /** Share of no-match tasks that would be rejected (confidence < threshold). */
  noMatchRejected: number;
  /** Normal tasks that would lose their review/route decision at this threshold. */
  normalLost: number;
  normalLostAccuracy: number;
}

/** Trade-off of raising the review threshold: no-match rejection vs lost valid coverage. */
export function abstainCurve(
  normal: Array<{ confidence: number; correct: boolean }>,
  noMatch: Array<{ confidence: number }>,
  thresholds: number[] = [0.2, 0.25, 0.3, 0.35, 0.4, 0.45],
): AbstainCurvePoint[] {
  return thresholds.map((threshold) => {
    const lost = normal.filter((row) => row.confidence >= 0.2 && row.confidence < threshold);
    return {
      threshold,
      noMatchRejected: noMatch.length === 0 ? 0 : noMatch.filter((row) => row.confidence < threshold).length / noMatch.length,
      normalLost: lost.length,
      normalLostAccuracy: lost.length === 0 ? 0 : lost.filter((row) => row.correct).length / lost.length,
    };
  });
}
