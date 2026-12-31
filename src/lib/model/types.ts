export const MODEL_KIND = "skillrank-hash-mlp-v1";
export const MODEL_LABEL = "SkillRank";
export const TEXT_DIM = 2048;
/** Minimum ranker input count that includes the 4 embedding features (legacy 23-feature layout). */
export const EMBEDDING_RANKER_INPUTS = 23;
/** Lexical/classifier/feedback features + whenNotToUse negative match (no embeddings). */
export const BASE_RANKER_INPUTS = 20;
/** Full feature vector: 19 base + 4 embedding features + whenNotToUse negative match. */
export const RANKER_INPUTS = 24;
export const RANKER_HIDDEN = 16;
/** Candidate expansion sizes shared by training and serving for candidate parity. */
export const CLASSIFIER_CANDIDATE_SLOTS = 20;
export const EMBEDDING_CANDIDATE_SLOTS = 16;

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
  /** Expected calibration error of top-1 confidence (10 bins). */
  ece?: number;
  /** Brier score of top-1 correctness. */
  brier?: number;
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
  /** Rolling holdout of real agent feedback withheld from training. */
  realFeedbackHoldout?: ValidationMetrics & { eligible?: number; corrections?: number };
  /** Sampling version of the synthetic validation slice (gates compare only like-for-like). */
  validationVersion?: string;
  /** True when semantic embedding features/candidates were available during training. */
  embeddingFeatures?: boolean;
  /** Quality gate comparison against the previously active model (auto-training). */
  gate?: ModelGateResult;
}

export interface EmbeddingFeatureContext {
  similarityBySlug: Map<string, number>;
  rankScoreBySlug: Map<string, number>;
  topSimilarity: number;
  margin: number;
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
