export const MODEL_KIND = "skillrank-hash-mlp-v1";
export const MODEL_LABEL = "SkillRank";
export const TEXT_DIM = 2048;
export const RANKER_INPUTS = 14;
export const RANKER_HIDDEN = 16;

export interface SkillExample {
  task: string;
  context?: string;
}

export interface ModelClass {
  skillId: string;
  slug: string;
  name: string;
}

export interface RankerWeights {
  inputs: number;
  hidden: number;
  w1: number[];
  b1: number[];
  w2: number[];
  b2: number;
}

export interface ValidationMetrics {
  examples: number;
  top1: number;
  top3: number;
  mrr: number;
  logLoss: number;
}

export interface ModelGateCheck {
  name: string;
  passed: boolean;
  candidate: number | string | null;
  active: number | string | null;
  tolerance: string | null;
  message: string;
}

export interface ModelGateResult {
  passed: boolean;
  activeVersion: string | null;
  evaluatedAt: string;
  checks: ModelGateCheck[];
  reasons: string[];
}

export interface ModelMetrics {
  validation: ValidationMetrics;
  classifierValidation: ValidationMetrics;
  train: {
    examples: number;
    loss: number;
    epochs: number;
  };
  averageCandidates: number;
  temperature: number;
  /** Quality gate comparison against the previously active model (auto-training). */
  gate?: ModelGateResult;
}

export interface ScoreThresholds {
  route: number;
  review: number;
}

export interface ModelArtifact {
  kind: string;
  version: string;
  trainedAt: string;
  libraryRevision: number;
  textDim: number;
  classes: ModelClass[];
  /** Row-major weight matrix: [featureIndex * classCount + classIndex] */
  w: number[];
  /** Class bias */
  b: number[];
  ranker: RankerWeights;
  temperature: number;
  thresholds: ScoreThresholds;
  metrics: ModelMetrics;
  feedbackExamples: number;
  trainExamples: number;
}
