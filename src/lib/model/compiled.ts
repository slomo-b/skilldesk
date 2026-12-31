import type { DocScore, SkillDoc } from "../search-core";
import {
  classifierLogits,
  classifierProbabilities,
  softmaxFromLogits,
  type LinearClassifier,
} from "./classifier";
import type { SparseFeature } from "./features";
import { rankerLogits } from "./ranker";
import {
  EMBEDDING_RANKER_INPUTS,
  MODEL_KIND,
  TEXT_DIM,
  type EmbeddingFeatureContext,
  type ModelArtifact,
  type RankerWeights,
} from "./types";

export interface CompiledModel {
  artifact: ModelArtifact;
  version: string;
  kind: string;
  classes: ModelArtifact["classes"];
  slugToClass: Map<string, number>;
  classifier: LinearClassifier;
  ranker: RankerWeights;
  temperature: number;
  thresholds: { route: number; review: number };
  trainedAt: string;
  libraryRevision: number;
}

export function compileModel(artifact: ModelArtifact): CompiledModel {
  const classes = artifact.classes ?? [];
  const classCount = classes.length;
  const dim = artifact.textDim || TEXT_DIM;
  const classifier: LinearClassifier = {
    dim,
    classes: classCount,
    w: Float32Array.from(artifact.w ?? []),
    b: Float32Array.from(artifact.b ?? []),
  };
  const slugToClass = new Map<string, number>();
  classes.forEach((cls, index) => slugToClass.set(cls.slug, index));
  const ranker: RankerWeights = {
    inputs: artifact.ranker?.inputs ?? EMBEDDING_RANKER_INPUTS,
    hidden: artifact.ranker?.hidden ?? 16,
    w1: artifact.ranker?.w1 ?? [],
    b1: artifact.ranker?.b1 ?? [],
    w2: artifact.ranker?.w2 ?? [],
    b2: artifact.ranker?.b2 ?? 0,
  };
  return {
    artifact,
    version: artifact.version,
    kind: artifact.kind || MODEL_KIND,
    classes,
    slugToClass,
    classifier,
    ranker,
    temperature: artifact.temperature || 1,
    thresholds: artifact.thresholds ?? { route: 0.46, review: 0.2 },
    trainedAt: artifact.trainedAt,
    libraryRevision: artifact.libraryRevision,
  };
}

export interface ClassifierPrediction {
  probabilities: Float32Array;
  /** 1-based rank per class index (higher probability = better rank). */
  rankByClass: Int32Array;
  rankScoreByClass: Float32Array;
  topIndices: number[];
}

export function predictClasses(compiled: CompiledModel, features: SparseFeature[]): ClassifierPrediction {
  const probabilities = classifierProbabilities(compiled.classifier, features);
  const count = probabilities.length;
  const order = Array.from({ length: count }, (_, i) => i).sort((a, b) => probabilities[b] - probabilities[a]);
  const rankByClass = new Int32Array(count);
  const rankScoreByClass = new Float32Array(count);
  order.forEach((classIndex, position) => {
    rankByClass[classIndex] = position + 1;
    rankScoreByClass[classIndex] = 1 / (1 + position);
  });
  return { probabilities, rankByClass, rankScoreByClass, topIndices: order };
}

export function classifierLogitsFor(compiled: CompiledModel, features: SparseFeature[]): Float32Array {
  return classifierLogits(compiled.classifier, features);
}

export function softmaxForLogits(logits: Float32Array | number[], temperature = 1): Float32Array {
  return softmaxFromLogits(logits, temperature);
}

export interface RankerCandidateInput {
  doc: SkillDoc;
  score: DocScore;
  retrievalRank: number;
}

export interface RankedCandidate {
  doc: SkillDoc;
  score: DocScore;
  retrievalRank: number;
  features: number[];
  logit: number;
  probability: number;
  classifierProbability: number;
  classifierRank: number | null;
}

const queryClassifierStatsCache = new WeakMap<
  ClassifierPrediction,
  { entropy: number; margin: number }
>();

function queryClassifierStats(prediction: ClassifierPrediction): { entropy: number; margin: number } {
  const cached = queryClassifierStatsCache.get(prediction);
  if (cached) return cached;
  const probs = prediction.probabilities;
  let entropy = 0;
  for (let i = 0; i < probs.length; i += 1) {
    const p = Math.max(probs[i], 1e-12);
    entropy -= p * Math.log(p);
  }
  const maxEntropy = Math.log(Math.max(2, probs.length));
  const top1 = probs[prediction.topIndices[0]] ?? 0;
  const top2 = probs[prediction.topIndices[1]] ?? 0;
  const stats = {
    entropy: maxEntropy > 0 ? Math.min(1, Math.max(0, entropy / maxEntropy)) : 0,
    margin: Math.min(1, Math.max(0, top1 - top2)),
  };
  queryClassifierStatsCache.set(prediction, stats);
  return stats;
}

/**
 * Candidate feature vector. Layout is kept backward compatible with 23-input
 * models (19 base + 4 embedding features) and extends new models with the
 * `whenNotToUse` negative-match feature (20 base inputs without embeddings,
 * 24 inputs with embedding features).
 * 0 lexical, 1 trigger, 2 concept, 3 fuzzy, 4 task/tags/tools, 5 name (+exact),
 * 6 classifier probability, 7 classifier rank score, 8 retrieval rank score,
 * 9 outcome quality prior (Bayesian-smoothed from rich feedback),
 * 10 popularity, 11 exact-name flag, 12 feedback volume, 13 solved rate,
 * 14 trigger phrase similarity, 15 classifier entropy, 16 classifier top-1
 * margin, 17 negative/wrong-skill rate, 18 average helpfulness,
 * 19 embedding similarity, 20 embedding rank score, 21 embedding gap to top,
 * 22 embedding top-1/top-2 margin.
 */
export function buildCandidateFeatures(
  candidate: RankerCandidateInput,
  compiled: CompiledModel,
  prediction: ClassifierPrediction,
  maxRouteCount: number,
  embeddingContext?: EmbeddingFeatureContext,
): number[] | null {
  const classIndex = compiled.slugToClass.get(candidate.doc.slug);
  if (classIndex === undefined) return null;
  const classifierProbability = prediction.probabilities[classIndex] ?? 0;
  const classifierRankScore = prediction.rankScoreByClass[classIndex] ?? 0;
  const { doc, score } = candidate;
  void maxRouteCount;
  const priorQuality = Math.min(1, Math.max(0, doc.qualityScore));
  // Fixed saturation scale instead of "max in candidate set": prevents a single
  // route from making a skill look 100% popular when counts are still tiny.
  const popularity = Math.min(1, Math.log1p(Math.max(0, doc.routeCount)) / Math.log1p(50));
  const feedbackVolume = Math.min(1, doc.feedbackCount / (doc.feedbackCount + 10));
  const solvedRate = Math.min(1, Math.max(0, (doc.outcomeSolved + 0.5 * doc.outcomePartial + 1) / (doc.feedbackCount + 2)));
  const classifierStats = queryClassifierStats(prediction);
  const negativeRate = Math.min(
    1,
    Math.max(0, (doc.negativeFeedback + doc.wrongSkillCount) / Math.max(1, doc.feedbackCount + 3)),
  );
  const helpfulnessNorm = Math.min(1, Math.max(0, doc.avgHelpfulness / 5));
  const rawEmbeddingSimilarity = embeddingContext?.similarityBySlug.get(doc.slug);
  // Center around typical E5 cosine range (0.70-0.95) so differences are visible
  // to the small MLP instead of being compressed into 0.9x.
  const embeddingSimilarity =
    rawEmbeddingSimilarity === undefined
      ? 0
      : Math.min(1, Math.max(0, (rawEmbeddingSimilarity - 0.70) / 0.25));
  const embeddingRankScore = embeddingContext?.rankScoreBySlug.get(doc.slug) ?? 0;
  const embeddingGap =
    rawEmbeddingSimilarity === undefined || !embeddingContext
      ? 1
      : Math.min(1, Math.max(0, (embeddingContext.topSimilarity - rawEmbeddingSimilarity) / 0.10));
  const embeddingMargin = embeddingContext
    ? Math.min(1, Math.max(0, embeddingContext.margin / 0.05))
    : 0;
  const baseFeatures = [
    score.lexicalScore,
    score.triggerScore,
    score.conceptScore,
    score.fuzzyScore,
    score.tagToolScore,
    score.nameScore,
    classifierProbability,
    classifierRankScore,
    1 / (1 + Math.max(0, candidate.retrievalRank - 1)),
    priorQuality,
    popularity,
    score.exactName,
    feedbackVolume,
    solvedRate,
    score.triggerPhrase,
    classifierStats.entropy,
    classifierStats.margin,
    negativeRate,
    helpfulnessNorm,
  ];
  const embeddingFeatures = [embeddingSimilarity, embeddingRankScore, embeddingGap, embeddingMargin];
  const inputs = compiled.ranker.inputs;
  if (inputs <= baseFeatures.length) return baseFeatures.slice(0, inputs);
  if (inputs === baseFeatures.length + 1) return [...baseFeatures, score.negativeScore];
  if (inputs <= EMBEDDING_RANKER_INPUTS) {
    return [...baseFeatures, ...embeddingFeatures].slice(0, inputs);
  }
  return [...baseFeatures, ...embeddingFeatures, score.negativeScore].slice(0, inputs);
}

export function rankCandidates(
  candidates: RankerCandidateInput[],
  compiled: CompiledModel,
  prediction: ClassifierPrediction,
  embeddingContext?: EmbeddingFeatureContext,
): RankedCandidate[] {
  const usable = candidates.filter((c) => compiled.slugToClass.has(c.doc.slug));
  if (usable.length === 0) return [];
  const maxRouteCount = Math.max(...usable.map((c) => c.doc.routeCount), 1);
  const featureVectors = usable.map((c) =>
    buildCandidateFeatures(c, compiled, prediction, maxRouteCount, embeddingContext)!,
  );
  const logits = rankerLogits(compiled.ranker, featureVectors);
  const probabilities = softmaxFromLogits(logits, compiled.temperature);
  return usable
    .map((candidate, index) => {
      const classIndex = compiled.slugToClass.get(candidate.doc.slug)!;
      return {
        ...candidate,
        features: featureVectors[index],
        logit: logits[index],
        probability: probabilities[index],
        classifierProbability: prediction.probabilities[classIndex] ?? 0,
        classifierRank: prediction.rankByClass[classIndex] ?? null,
      };
    })
    .sort((a, b) => b.probability - a.probability || b.logit - a.logit);
}
