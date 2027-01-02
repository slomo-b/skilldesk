import { randomBytes } from "node:crypto";
import { asc, desc, eq } from "drizzle-orm";

import { client, db, getLibraryRevision } from "../db";
import {
  prepareSkill,
  scorePreparedSkill,
  skillRowToDoc,
  sortScored,
  type DocScore,
  type PreparedSkill,
  type SkillDoc,
} from "../search-core";
import { models, routeEvents, skillFeedback, skills, trainingRuns, type ModelRow } from "../schema";
import { analyzeQuery, hash32, normalizeText, stemToken, truncate, type QueryAnalysis } from "../text";
import { mulberry32, softmaxFromLogits, trainLinearSoftmax, type ClassifierExample, type LinearClassifier } from "./classifier";
import {
  buildCandidateFeatures,
  compileModel,
  predictClasses,
  rankCandidates,
  type ClassifierPrediction,
  type CompiledModel,
} from "./compiled";
import { extractSparseFeatures, type SparseFeature } from "./features";
import { positiveIndicesOf, rankerLogits, trainRanker, type RankerSample } from "./ranker";
import { getAutoRetrainConfig } from "./config";
import { confusableSlugsFor } from "./confusables";
import {
  buildFeedbackHoldout,
  feedbackHoldoutKey,
  getFeedbackHoldoutConfig,
  isContradictoryFeedback,
  isTestFeedbackAgent,
  isTestFeedbackNote,
} from "./feedback-holdout";
import { aliasGroupOf, areAliases, buildAliasGroups } from "../skill-aliases";
import {
  getEmbeddingIndexSnapshot,
  makeEmbeddingFeatureContext,
  rankEmbeddingIndex,
  type EmbeddingIndex,
  type EmbeddingRankResult,
} from "../embeddings";
import { getQueryVectorsForTexts } from "./query-cache";
import {
  BASE_RANKER_INPUTS,
  CLASSIFIER_CANDIDATE_SLOTS,
  EMBEDDING_CANDIDATE_SLOTS,
  MODEL_KIND,
  RANKER_HIDDEN,
  RANKER_INPUTS,
  TEXT_DIM,
  type ModelArtifact,
  type ModelClass,
  type ModelGateCheck,
  type EmbeddingFeatureContext,
  type ModelGateResult,
  type ModelMetrics,
  type ScoreThresholds,
  type ValidationMetrics,
} from "./types";

const DEFAULT_THRESHOLDS: ScoreThresholds = { route: 0.45, review: 0.2 };

const globalForTraining = globalThis as unknown as {
  __skilldeskTraining?: { running: boolean };
};
const trainingLock = globalForTraining.__skilldeskTraining ?? { running: false };
globalForTraining.__skilldeskTraining = trainingLock;

export class TrainingInProgressError extends Error {
  constructor() {
    super("A training run is already in progress.");
    this.name = "TrainingInProgressError";
  }
}

export function isTrainingRunning(): boolean {
  return trainingLock.running;
}

interface LabeledExample {
  text: string;
  label: number;
  weight: number;
  kind: "synthetic" | "feedback";
  /** Real trigger/example phrasing vs. descriptive metadata text. */
  real: boolean;
  /** Skill that was originally selected for a corrected feedback example. */
  hardNegativeSlug?: string;
}

interface SplitResult {
  train: LabeledExample[];
  validation: LabeledExample[];
}

function round(value: number, digits = 5): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function calibrationMetrics(confidences: number[], correct: boolean[]): { ece: number; brier: number } {
  if (confidences.length === 0) return { ece: 0, brier: 0 };
  const bins = Array.from({ length: 10 }, () => ({ count: 0, confidence: 0, correct: 0 }));
  let brierSum = 0;
  for (let i = 0; i < confidences.length; i += 1) {
    const confidence = Math.min(1, Math.max(0, confidences[i]));
    const hit = correct[i] ? 1 : 0;
    const binIndex = Math.min(9, Math.floor(confidence * 10));
    bins[binIndex].count += 1;
    bins[binIndex].confidence += confidence;
    bins[binIndex].correct += hit;
    brierSum += (confidence - hit) ** 2;
  }
  let ece = 0;
  for (const bin of bins) {
    if (bin.count === 0) continue;
    const avgConfidence = bin.confidence / bin.count;
    const accuracy = bin.correct / bin.count;
    ece += (bin.count / confidences.length) * Math.abs(avgConfidence - accuracy);
  }
  return { ece: round(ece, 5), brier: round(brierSum / confidences.length, 5) };
}

function buildSyntheticItems(doc: SkillDoc): Array<{ text: string; kind: "real" | "descriptor" }> {
  const items: Array<{ text: string; kind: "real" | "descriptor" }> = [];
  for (const trigger of doc.triggers) items.push({ text: trigger, kind: "real" });
  for (const example of doc.examples) {
    items.push({ text: [example.task, example.context].filter(Boolean).join(" "), kind: "real" });
  }
  items.push({ text: `${doc.name}: ${doc.summary}`, kind: "descriptor" });
  items.push({ text: doc.summary, kind: "descriptor" });
  if (doc.whenToUse) items.push({ text: truncate(doc.whenToUse, 320), kind: "descriptor" });
  if (doc.tags.length > 0 || doc.category) {
    const lead = doc.triggers[0] ?? doc.summary;
    const labels = [doc.category, doc.domain, ...doc.tags.slice(0, 3)].filter(Boolean);
    items.push({ text: `${lead} (${labels.join(", ")})`, kind: "descriptor" });
  }
  const seen = new Set<string>();
  const unique: typeof items = [];
  for (const item of items) {
    const cleaned = item.text.trim().slice(0, 900);
    const key = normalizeText(cleaned);
    if (key.length < 4 || seen.has(key)) continue;
    seen.add(key);
    unique.push({ text: cleaned, kind: item.kind });
  }
  return unique;
}

function maxSyntheticPerSkill(classCount: number): number {
  if (classCount > 300) return 7;
  if (classCount > 150) return 9;
  if (classCount > 80) return 14;
  return 18;
}

function buildSplits(docs: SkillDoc[], feedback: LabeledExample[], classCount: number): SplitResult {
  const cap = maxSyntheticPerSkill(classCount);
  const train: LabeledExample[] = [];
  const validation: LabeledExample[] = [];

  docs.forEach((doc, label) => {
    const items = buildSyntheticItems(doc).slice(0, cap);
    if (items.length === 0) return;
    const rand = mulberry32(hash32(doc.slug, 0x51ed270b));
    const shuffle = <T>(input: T[]): T[] => {
      const copy = [...input];
      for (let i = copy.length - 1; i > 0; i -= 1) {
        const j = Math.floor(rand() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    };
    const real = shuffle(items.filter((item) => item.kind === "real"));
    const descriptor = shuffle(items.filter((item) => item.kind === "descriptor"));
    // Hold out real phrasing first (triggers/examples), then descriptors.
    const pool = [...real, ...descriptor];
    let holdoutCount = 0;
    if (classCount > 300) holdoutCount = pool.length >= 4 ? 1 : 0;
    else if (pool.length >= 10) holdoutCount = 2;
    else if (pool.length >= 5) holdoutCount = 1;
    if (pool.length - holdoutCount < 2) holdoutCount = 0;
    const valItems = pool.slice(0, holdoutCount);
    const trainItems = pool.slice(holdoutCount);
    for (const item of trainItems) train.push({ text: item.text, label, weight: 1, kind: "synthetic", real: item.kind === "real" });
    for (const item of valItems) validation.push({ text: item.text, label, weight: 1, kind: "synthetic", real: item.kind === "real" });
  });

  train.push(...feedback);
  return { train, validation };
}

/**
 * Caps the training set while keeping every class represented: first one
 * example per skill, then a second, and so on (round-robin). Feedback examples
 * are placed first within each class so learned corrections are kept.
 */
function limitTrainingExamples(examples: LabeledExample[], maxTotal: number): LabeledExample[] {
  if (examples.length <= maxTotal) return examples;
  const byLabel = new Map<number, LabeledExample[]>();
  for (const example of examples) {
    const list = byLabel.get(example.label);
    if (list) list.push(example);
    else byLabel.set(example.label, [example]);
  }
  for (const list of byLabel.values()) {
    // Keep user corrections first, then real trigger/example phrasings, then
    // descriptive metadata text. This matters when a large library is capped
    // to only a few examples per class.
    list.sort((a, b) => {
      const feedbackRank = (ex: LabeledExample) => (ex.kind === "feedback" ? 0 : 1);
      if (feedbackRank(a) !== feedbackRank(b)) return feedbackRank(a) - feedbackRank(b);
      return Number(b.real) - Number(a.real);
    });
  }
  const labels = [...byLabel.keys()];
  const out: LabeledExample[] = [];
  let depth = 0;
  let added = true;
  while (out.length < maxTotal && added) {
    added = false;
    for (const label of labels) {
      const list = byLabel.get(label);
      if (list && depth < list.length) {
        out.push(list[depth]);
        added = true;
        if (out.length >= maxTotal) break;
      }
    }
    depth += 1;
  }
  return out;
}

/**
 * Deterministic stratified validation sample: keeps a proportional quota per
 * task type and shuffles within each slice so validation is not dominated by
 * alphabetical skill order (the previous first-300-slug slice).
 */
function selectValidationExamples(
  examples: LabeledExample[],
  docs: SkillDoc[],
  maxTotal: number,
): LabeledExample[] {
  if (examples.length <= maxTotal) return examples;
  const categoryByLabel = docs.map((doc) => doc.category || "General");
  const groups = new Map<string, LabeledExample[]>();
  for (const example of examples) {
    const category = categoryByLabel[example.label] ?? "General";
    const list = groups.get(category);
    if (list) list.push(example);
    else groups.set(category, [example]);
  }
  const entries = [...groups.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  for (const [category, list] of entries) {
    const rand = mulberry32(hash32(category, 0x7a11d));
    for (let i = list.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rand() * (i + 1));
      const tmp = list[i];
      list[i] = list[j];
      list[j] = tmp;
    }
  }
  const total = examples.length;
  const alloc = entries.map(([category, list]) => {
    const exact = (maxTotal * list.length) / total;
    return { category, list, exact, take: Math.min(list.length, Math.floor(exact)) };
  });
  let remaining = maxTotal - alloc.reduce((sum, item) => sum + item.take, 0);
  const byFraction = [...alloc].sort((a, b) => {
    const diff = (b.exact - Math.floor(b.exact)) - (a.exact - Math.floor(a.exact));
    return diff !== 0 ? diff : a.category.localeCompare(b.category);
  });
  for (const item of byFraction) {
    if (remaining <= 0) break;
    if (item.take < item.list.length) {
      item.take += 1;
      remaining -= 1;
    }
  }
  while (remaining > 0) {
    let added = false;
    for (const item of alloc) {
      if (remaining <= 0) break;
      if (item.take < item.list.length) {
        item.take += 1;
        remaining -= 1;
        added = true;
      }
    }
    if (!added) break;
  }
  return alloc.flatMap((item) => item.list.slice(0, item.take));
}

function classifierMetrics(
  model: LinearClassifier,
  examples: Array<{ features: SparseFeature[]; label: number }>,
): ValidationMetrics {
  if (examples.length === 0) return { examples: 0, top1: 0, top3: 0, mrr: 0, logLoss: 0 };
  const classes = model.classes;
  let top1 = 0;
  let top3 = 0;
  let mrr = 0;
  let logLoss = 0;
  const confidences: number[] = [];
  const correctness: boolean[] = [];
  const logits = new Float32Array(classes);
  for (const example of examples) {
    logits.set(model.b);
    for (const feature of example.features) {
      const offset = feature.index * classes;
      for (let c = 0; c < classes; c += 1) logits[c] += model.w[offset + c] * feature.value;
    }
    const probs = softmaxFromLogits(logits, 1);
    const ranked = Array.from(probs.keys()).sort((a, b) => probs[b] - probs[a]);
    const rank = ranked.indexOf(example.label) + 1;
    if (rank === 1) top1 += 1;
    if (rank <= 3) top3 += 1;
    if (rank > 0) mrr += 1 / rank;
    logLoss += -Math.log(Math.max(probs[example.label], 1e-9));
    confidences.push(probs[ranked[0]] ?? 0);
    correctness.push(rank === 1);
  }
  const n = examples.length;
  const calibration = calibrationMetrics(confidences, correctness);
  return {
    examples: n,
    top1: top1 / n,
    top3: top3 / n,
    mrr: mrr / n,
    logLoss: logLoss / n,
    ece: calibration.ece,
    brier: calibration.brier,
  };
}

function calibrateTemperature(rankerModel: CompiledModel["ranker"], samples: RankerSample[]): number {
  if (samples.length === 0) return 1;
  const logitSets = samples.map((sample) => rankerLogits(rankerModel, sample.candidates));
  const positiveSets = samples.map((sample) => positiveIndicesOf(sample));
  let bestT = 1;
  let bestLoss = Infinity;
  for (let t = 0.4; t <= 3.0 + 1e-9; t += 0.05) {
    let loss = 0;
    for (let i = 0; i < samples.length; i += 1) {
      const probs = softmaxFromLogits(logitSets[i], t);
      const mass = positiveSets[i].reduce((sum, index) => sum + (probs[index] ?? 0), 0);
      loss += -Math.log(Math.max(mass, 1e-12));
    }
    loss /= samples.length;
    if (loss < bestLoss) {
      bestLoss = loss;
      bestT = t;
    }
  }
  return Math.round(bestT * 100) / 100;
}

function rankerMetrics(
  compiled: CompiledModel,
  samples: RankerSample[],
): ValidationMetrics {
  if (samples.length === 0) return { examples: 0, top1: 0, top3: 0, mrr: 0, logLoss: 0 };
  let top1 = 0;
  let top3 = 0;
  let mrr = 0;
  let logLoss = 0;
  const confidences: number[] = [];
  const correctness: boolean[] = [];
  for (const sample of samples) {
    const logits = rankerLogits(compiled.ranker, sample.candidates);
    const probs = softmaxFromLogits(logits, compiled.temperature);
    const positives = positiveIndicesOf(sample);
    const positiveSet = new Set(positives);
    const order = Array.from(probs.keys()).sort((a, b) => probs[b] - probs[a]);
    const rank = order.findIndex((index) => positiveSet.has(index)) + 1;
    if (rank === 1) top1 += 1;
    if (rank <= 3 && rank > 0) top3 += 1;
    if (rank > 0) mrr += 1 / rank;
    const positiveMass = positives.reduce((sum, index) => sum + (probs[index] ?? 0), 0);
    logLoss += -Math.log(Math.max(positiveMass, 1e-12));
    confidences.push(probs[order[0]] ?? 0);
    correctness.push(rank === 1);
  }
  const n = samples.length;
  const calibration = calibrationMetrics(confidences, correctness);
  return {
    examples: n,
    top1: top1 / n,
    top3: top3 / n,
    mrr: mrr / n,
    logLoss: logLoss / n,
    ece: calibration.ece,
    brier: calibration.brier,
  };
}

interface RawExampleCandidate {
  doc: SkillDoc;
  score: DocScore;
  retrievalRank: number;
}

interface CandidateIndex {
  /** stem -> document indices */
  postings: Map<string, number[]>;
  popular: number[];
}

/**
 * A lightweight inverted index over the metadata stems of all active skills.
 * During training it replaces the SQL candidate retrieval so that thousands of
 * synthetic examples do not each need to score the whole library.
 */
function buildCandidateIndex(prepared: PreparedSkill[]): CandidateIndex {
  const postings = new Map<string, number[]>();
  const add = (stem: string, docIndex: number) => {
    const list = postings.get(stem);
    if (list) list.push(docIndex);
    else postings.set(stem, [docIndex]);
  };
  prepared.forEach((p, index) => {
    for (const stem of p.allMetaStems) add(stem, index);
  });
  const popular = prepared
    .map((p, index) => ({ index, routeCount: p.doc.routeCount }))
    .sort((a, b) => b.routeCount - a.routeCount)
    .slice(0, 40)
    .map((entry) => entry.index);
  return { postings, popular };
}

function trainingRetrieval(
  analysis: QueryAnalysis,
  prepared: PreparedSkill[],
  index: CandidateIndex,
): Array<{ doc: SkillDoc; score: DocScore; retrievalRank: number }> {
  const candidateIndices = new Set<number>();
  const addPosting = (list: number[] | undefined, take: number, cap: number) => {
    if (!list || list.length === 0) return;
    const step = Math.max(1, Math.floor(list.length / take));
    let added = 0;
    for (let p = 0; p < list.length && added < take; p += step) {
      if (candidateIndices.size >= cap) break;
      const docIndex = list[p];
      if (candidateIndices.has(docIndex)) continue;
      candidateIndices.add(docIndex);
      added += 1;
    }
  };
  const addTerm = (term: string, take: number, cap: number) => {
    if (candidateIndices.size >= cap) return;
    addPosting(index.postings.get(term), take, cap);
    const stem = stemToken(term);
    if (stem !== term) addPosting(index.postings.get(stem), take, cap);
  };
  // Original query terms first, then concept expansions, then popular fallbacks.
  // A few popular skills are always included, mirroring the SQL popular CTE.
  for (const term of analysis.terms) {
    if (term.kind === "concept") continue;
    addTerm(term.term, 6, 20);
  }
  for (const term of analysis.expanded) addTerm(term, 3, 24);
  for (const i of index.popular.slice(0, 8)) candidateIndices.add(i);
  for (const i of index.popular) {
    if (candidateIndices.size >= 28) break;
    candidateIndices.add(i);
  }
  if (candidateIndices.size < 12) for (const i of index.popular) candidateIndices.add(i);
  return [...candidateIndices]
    .map((i) => ({ doc: prepared[i].doc, score: scorePreparedSkill(prepared[i], analysis, "hybrid") }))
    .sort(sortScored)
    .slice(0, 14)
    .map((hit, i) => ({ ...hit, retrievalRank: i + 1 }));
}

function buildCandidatePool(
  text: string,
  trueLabel: number,
  prepared: PreparedSkill[],
  docs: SkillDoc[],
  docIndexBySlug: Map<string, number>,
  retrievalIndex: CandidateIndex,
  compiled: CompiledModel,
  classes: ModelClass[],
  features: SparseFeature[],
  extraSlugs: string[] = [],
  embeddingTopSlugs: string[] = [],
): { prediction: ClassifierPrediction; candidates: RawExampleCandidate[] } {
  const analysis = analyzeQuery(text);
  const ranked = trainingRetrieval(analysis, prepared, retrievalIndex);
  const rankBySlug = new Map<string, number>();
  ranked.forEach((hit) => rankBySlug.set(hit.doc.slug, hit.retrievalRank));
  const scoreBySlug = new Map<string, DocScore>();
  for (const item of ranked) scoreBySlug.set(item.doc.slug, item.score);

  const prediction = predictClasses(compiled, features);
  const selected = new Set<string>();
  for (const hit of ranked.slice(0, 14)) selected.add(hit.doc.slug);
  for (const classIndex of prediction.topIndices.slice(0, CLASSIFIER_CANDIDATE_SLOTS)) {
    selected.add(classes[classIndex].slug);
  }
  selected.add(classes[trueLabel].slug);
  for (const slug of extraSlugs) selected.add(slug);
  for (const slug of embeddingTopSlugs.slice(0, EMBEDDING_CANDIDATE_SLOTS)) selected.add(slug);

  const candidates: RawExampleCandidate[] = [];
  for (const slug of selected) {
    const index = docIndexBySlug.get(slug);
    if (index === undefined) continue;
    const doc = docs[index];
    let score = scoreBySlug.get(slug);
    if (!score) {
      score = scorePreparedSkill(prepared[index], analysis, "hybrid");
      scoreBySlug.set(slug, score);
    }
    candidates.push({ doc, score, retrievalRank: rankBySlug.get(slug) ?? ranked.length + 1 });
  }
  return { prediction, candidates };
}

function makeRankerSample(
  text: string,
  trueLabel: number,
  weight: number,
  prepared: PreparedSkill[],
  docs: SkillDoc[],
  docIndexBySlug: Map<string, number>,
  retrievalIndex: CandidateIndex,
  compiled: CompiledModel,
  classes: ModelClass[],
  features: SparseFeature[],
  maxRouteCount: number,
  aliasGroups: Map<string, string[]>,
  hardNegativeSlug?: string,
  embedding?: { index: EmbeddingIndex; vector: Float32Array; rank: EmbeddingRankResult },
): RankerSample | null {
  const trueSlug = classes[trueLabel].slug;
  // Hard negatives: explicit correction targets plus curated confusion partners
  // mined from evaluation reports.
  const extraSlugSet = new Set<string>();
  if (hardNegativeSlug && !areAliases(trueSlug, hardNegativeSlug, aliasGroups)) extraSlugSet.add(hardNegativeSlug);
  for (const partner of confusableSlugsFor(trueSlug)) {
    if (partner !== trueSlug && !areAliases(trueSlug, partner, aliasGroups)) extraSlugSet.add(partner);
  }
  const extraSlugs = [...extraSlugSet];
  const embeddingTopSlugs = embedding ? embedding.rank.top.map((candidate) => candidate.slug) : [];
  const { prediction, candidates } = buildCandidatePool(
    text,
    trueLabel,
    prepared,
    docs,
    docIndexBySlug,
    retrievalIndex,
    compiled,
    classes,
    features,
    extraSlugs,
    embeddingTopSlugs,
  );
  const embeddingContext: EmbeddingFeatureContext | undefined = embedding
    ? makeEmbeddingFeatureContext(
        embedding.index,
        embedding.vector,
        embedding.rank,
        candidates.map((candidate) => candidate.doc.slug),
      )
    : undefined;
  const positives = new Set(aliasGroupOf(trueSlug, aliasGroups));
  const vectors: number[][] = [];
  let trueIndex = -1;
  const positiveIndices: number[] = [];
  for (const candidate of candidates) {
    const vector = buildCandidateFeatures(candidate, compiled, prediction, maxRouteCount, embeddingContext);
    if (!vector) continue;
    if (candidate.doc.slug === trueSlug) trueIndex = vectors.length;
    if (positives.has(candidate.doc.slug)) positiveIndices.push(vectors.length);
    vectors.push(vector);
  }
  if (trueIndex < 0 || vectors.length < 2) return null;
  return {
    candidates: vectors,
    trueIndex,
    positiveIndices: positiveIndices.length > 0 ? positiveIndices : [trueIndex],
    weight,
  };
}

async function updateRun(
  runId: string,
  values: Partial<{
    stage: string;
    skillCount: number;
    exampleCount: number;
    feedbackExamples: number;
    metrics: Record<string, unknown>;
    status: "queued" | "running" | "succeeded" | "failed" | "rejected";
    error: string | null;
    modelId: string | null;
    finishedAt: Date | null;
  }>,
): Promise<void> {
  await db.update(trainingRuns).set(values).where(eq(trainingRuns.id, runId));
}

export interface TrainDecisionModelOptions {
  trigger?: string;
  reason?: string;
  onProgress?: (stage: string) => void;
}

export interface TrainDecisionModelResult {
  runId: string;
  modelId: string;
  version: string;
  metrics: ModelMetrics;
  durationMs: number;
  feedbackExamples: number;
  skillCount: number;
  /** True when the candidate passed the gate and is now serving traffic. */
  activated: boolean;
  status: "activated" | "rejected";
  gate: ModelGateResult;
}

function evaluateModelGate(input: {
  candidateClasses: ModelClass[];
  activeSkills: string[];
  candidateMetrics: ModelMetrics;
  active: ModelRow | null;
  /** Active model evaluated on the current validation slice (v3 legacy models lack matching sampling). */
  activeValidation?: ValidationMetrics;
}): ModelGateResult {
  const config = getAutoRetrainConfig();
  const checks: ModelGateCheck[] = [];
  const evaluatedAt = new Date().toISOString();

  const classSlugs = new Set(input.candidateClasses.map((item) => item.slug));
  const missing = input.activeSkills.filter((slug) => !classSlugs.has(slug));
  checks.push({
    name: "skill_coverage",
    passed: missing.length === 0,
    candidate: input.candidateClasses.length,
    active: input.activeSkills.length,
    tolerance: null,
    message:
      missing.length === 0
        ? `All ${input.activeSkills.length} active skills are represented in the candidate classes.`
        : `Candidate is missing ${missing.length} active skill classes (${missing.slice(0, 3).join(", ")}${missing.length > 3 ? "…" : ""}).`,
  });

  if (!input.active) {
    return {
      passed: missing.length === 0,
      activeVersion: null,
      evaluatedAt,
      checks,
      reasons: missing.length === 0 ? [] : checks.filter((check) => !check.passed).map((check) => check.message),
    };
  }

  const activeMetrics = (input.active.metrics ?? {}) as Partial<ModelMetrics>;
  const activeValidation = input.activeValidation ?? activeMetrics.validation;
  const candidateValidation = input.candidateMetrics.validation;
  const canCompare =
    Boolean(activeValidation && activeValidation.examples > 0) &&
    Boolean(candidateValidation && candidateValidation.examples > 0);
  const sameValidationSlice =
    Boolean(input.activeValidation) ||
    (Boolean(activeMetrics.validationVersion) &&
      Boolean(input.candidateMetrics.validationVersion) &&
      activeMetrics.validationVersion === input.candidateMetrics.validationVersion);

  if (canCompare && sameValidationSlice && activeValidation && candidateValidation) {
    const top1Passed = candidateValidation.top1 >= activeValidation.top1 - config.gateTop1Tolerance;
    checks.push({
      name: "validation_top1",
      passed: top1Passed,
      candidate: round(candidateValidation.top1, 4),
      active: round(activeValidation.top1, 4),
      tolerance: `>= active - ${config.gateTop1Tolerance}`,
      message: `Top-1 ${top1Passed ? "passed" : "failed"}: candidate ${(candidateValidation.top1 * 100).toFixed(1)}% vs active ${(activeValidation.top1 * 100).toFixed(1)}%.`,
    });
    const mrrPassed = candidateValidation.mrr >= activeValidation.mrr - config.gateMrrTolerance;
    checks.push({
      name: "validation_mrr",
      passed: mrrPassed,
      candidate: round(candidateValidation.mrr, 4),
      active: round(activeValidation.mrr, 4),
      tolerance: `>= active - ${config.gateMrrTolerance}`,
      message: `MRR ${mrrPassed ? "passed" : "failed"}: candidate ${candidateValidation.mrr.toFixed(3)} vs active ${activeValidation.mrr.toFixed(3)}.`,
    });
    const logLossPassed = candidateValidation.logLoss <= activeValidation.logLoss + config.gateLogLossTolerance;
    checks.push({
      name: "validation_logloss",
      passed: logLossPassed,
      candidate: round(candidateValidation.logLoss, 4),
      active: round(activeValidation.logLoss, 4),
      tolerance: `<= active + ${config.gateLogLossTolerance}`,
      message: `LogLoss ${logLossPassed ? "passed" : "failed"}: candidate ${candidateValidation.logLoss.toFixed(3)} vs active ${activeValidation.logLoss.toFixed(3)}.`,
    });
    if (activeValidation.ece !== undefined && candidateValidation.ece !== undefined) {
      const ecePassed = candidateValidation.ece <= activeValidation.ece + config.gateEceTolerance;
      checks.push({
        name: "validation_ece",
        passed: ecePassed,
        candidate: round(candidateValidation.ece, 4),
        active: round(activeValidation.ece, 4),
        tolerance: `<= active + ${config.gateEceTolerance}`,
        message: `ECE ${ecePassed ? "passed" : "failed"}: candidate ${candidateValidation.ece.toFixed(3)} vs active ${activeValidation.ece.toFixed(3)}.`,
      });
    }
  } else {
    checks.push({
      name: "validation_metrics",
      passed: true,
      candidate: candidateValidation?.examples ?? 0,
      active: activeValidation?.examples ?? 0,
      tolerance: null,
      message: sameValidationSlice
        ? "Validation metric comparison skipped because the active model has no comparable holdout metrics."
        : "Validation metric comparison skipped because validation sampling changed (new models are evaluated on the stratified slice).",
    });
  }

  const activeHoldout = activeMetrics.realFeedbackHoldout;
  const candidateHoldout = input.candidateMetrics.realFeedbackHoldout;
  if (
    activeHoldout &&
    candidateHoldout &&
    activeHoldout.examples >= config.gateRealHoldoutMin &&
    candidateHoldout.examples >= config.gateRealHoldoutMin
  ) {
    const holdoutPassed = candidateHoldout.top1 >= activeHoldout.top1 - config.gateRealHoldoutTolerance;
    checks.push({
      name: "real_feedback_holdout_top1",
      passed: holdoutPassed,
      candidate: round(candidateHoldout.top1, 4),
      active: round(activeHoldout.top1, 4),
      tolerance: `>= active - ${config.gateRealHoldoutTolerance}`,
      message: `Real-feedback holdout Top-1 ${holdoutPassed ? "passed" : "failed"}: candidate ${(candidateHoldout.top1 * 100).toFixed(1)}% vs active ${(activeHoldout.top1 * 100).toFixed(1)}% (${candidateHoldout.examples} cases).`,
    });
  } else {
    checks.push({
      name: "real_feedback_holdout_top1",
      passed: true,
      candidate: candidateHoldout ? round(candidateHoldout.top1, 4) : null,
      active: activeHoldout ? round(activeHoldout.top1, 4) : null,
      tolerance: null,
      message: `Real-feedback holdout comparison skipped (need >= ${config.gateRealHoldoutMin} cases on both sides; active=${activeHoldout?.examples ?? 0}, candidate=${candidateHoldout?.examples ?? 0}).`,
    });
  }

  const reasons = checks.filter((check) => !check.passed).map((check) => check.message);
  return {
    passed: reasons.length === 0,
    activeVersion: input.active.version,
    evaluatedAt,
    checks,
    reasons,
  };
}

/**
 * Trains the complete decision model from the active skill library plus positive
 * route feedback: (1) hashed linear intent classifier, (2) listwise MLP
 * re-ranker over search + classifier features, (3) temperature calibration.
 */
export async function trainDecisionModel(options: TrainDecisionModelOptions = {}): Promise<TrainDecisionModelResult> {
  if (trainingLock.running) throw new TrainingInProgressError();
  trainingLock.running = true;
  let lockConn: Awaited<ReturnType<typeof client.reserve>> | null = null;
  let locked = false;
  try {
    lockConn = await client.reserve();
    const lockRows = await lockConn`SELECT pg_try_advisory_lock(hashtext('skilldesk_model_training')) AS locked`;
    locked = Boolean(lockRows[0]?.locked);
    if (!locked) throw new TrainingInProgressError();
  } catch (error) {
    if (lockConn) lockConn.release();
    trainingLock.running = false;
    throw error;
  }
  const started = performance.now();
  const trigger = options.trigger ?? "manual";
  const reason = options.reason ?? null;
  let run;
  try {
    const inserted = await db.insert(trainingRuns).values({ status: "running", trigger, reason, stage: "loading" }).returning();
    run = inserted[0];
  } catch (error) {
    if (lockConn) {
      try {
        if (locked) await lockConn`SELECT pg_advisory_unlock(hashtext('skilldesk_model_training'))`;
      } catch {
        // ignore unlock failure on a broken connection
      }
      lockConn.release();
    }
    trainingLock.running = false;
    throw error;
  }
  const runId = run.id;
  const progress = async (stage: string) => {
    options.onProgress?.(stage);
    await updateRun(runId, { stage });
  };

  try {
    const revision = await getLibraryRevision();
    const rows = await db.select().from(skills).where(eq(skills.status, "active")).orderBy(asc(skills.slug));
    const docs = rows.map(skillRowToDoc);
    if (docs.length < 2) {
      throw new Error("At least 2 active skills are required for training.");
    }
    const classCount = docs.length;
    const classes: ModelClass[] = docs.map((doc) => ({ skillId: doc.id, slug: doc.slug, name: doc.name }));
    const aliasGroups = buildAliasGroups(docs.map((doc) => ({ slug: doc.slug, name: doc.name })));
    const classIndexBySlug = new Map(classes.map((cls, index) => [cls.slug, index]));
    const docIndexBySlug = new Map(docs.map((doc, index) => [doc.slug, index]));
    const prepared = docs.map(prepareSkill);
    const retrievalIndex = buildCandidateIndex(prepared);
    const epochCount = classCount > 300 ? 12 : classCount > 150 ? 16 : classCount > 100 ? 18 : classCount > 60 ? 22 : 30;
    const maxTrainSamples = classCount > 300 ? 3200 : classCount > 150 ? 2800 : classCount > 80 ? 3000 : 4500;

    // Outcome feedback becomes additional, higher-weighted training data.
    // Corrections (wrong chosen skill, correct skill supplied) are the strongest signal.
    const feedbackRows = await db
      .select({
        id: skillFeedback.id,
        task: routeEvents.task,
        context: routeEvents.context,
        outcome: skillFeedback.outcome,
        helpfulness: skillFeedback.helpfulness,
        failureMode: skillFeedback.failureMode,
        skillId: skillFeedback.skillId,
        correctSkillId: skillFeedback.correctSkillId,
        agentName: skillFeedback.agentName,
        note: skillFeedback.note,
        createdAt: skillFeedback.createdAt,
      })
      .from(skillFeedback)
      .innerJoin(routeEvents, eq(skillFeedback.routeEventId, routeEvents.id))
      .orderBy(desc(skillFeedback.createdAt))
      .limit(2500);
    const filteredFeedbackRows = feedbackRows.filter(
      (row) =>
        !isTestFeedbackAgent(row.agentName) &&
        !isTestFeedbackNote(row.note) &&
        !isContradictoryFeedback(row.outcome, row.failureMode),
    );
    const allSkillRows = await db.select({ id: skills.id, slug: skills.slug }).from(skills);
    const slugById = new Map(allSkillRows.map((row) => [row.id, row.slug]));

    // A rolling window of the newest unambiguous real feedback is withheld from
    // training and evaluated on the compiled model, so real-agent success is
    // tracked without leaking the holdout cases into the training set.
    const feedbackHoldout = buildFeedbackHoldout(
      filteredFeedbackRows.map((row) => ({
        feedbackId: row.id,
        task: row.task,
        context: row.context,
        outcome: row.outcome,
        helpfulness: row.helpfulness,
        failureMode: row.failureMode,
        selectedSlug: row.skillId ? (slugById.get(row.skillId) ?? null) : null,
        correctedSlug: row.correctSkillId ? (slugById.get(row.correctSkillId) ?? null) : null,
        createdAt: row.createdAt,
      })),
      aliasGroups,
      getFeedbackHoldoutConfig(),
      new Set(classes.map((cls) => cls.slug)),
    );
    const feedbackHoldoutExamples: LabeledExample[] = [];
    for (const item of feedbackHoldout.cases) {
      const label = classIndexBySlug.get(item.targetSlug);
      if (label === undefined) continue;
      const selectedSlug = item.row.selectedSlug;
      const hardNegativeSlug =
        item.kind === "correction" && selectedSlug && !areAliases(selectedSlug, item.targetSlug, aliasGroups)
          ? selectedSlug
          : undefined;
      feedbackHoldoutExamples.push({
        text: item.text,
        label,
        weight: 1,
        kind: "feedback",
        real: true,
        ...(hardNegativeSlug ? { hardNegativeSlug } : {}),
      });
    }
    const feedbackExamples: LabeledExample[] = [];
    const feedbackSeen = new Set<string>();
    const nowMs = Date.now();
    for (const row of filteredFeedbackRows) {
      let targetSlug: string | undefined;
      let hardNegativeSlug: string | undefined;
      let weight = 0;
      const selectedSlug = row.skillId ? slugById.get(row.skillId) : undefined;
      const correctedSlug = row.correctSkillId ? slugById.get(row.correctSkillId) : undefined;
      const isRealCorrection = Boolean(
        correctedSlug && selectedSlug && !areAliases(selectedSlug, correctedSlug, aliasGroups),
      );
      if (isRealCorrection) {
        targetSlug = correctedSlug;
        hardNegativeSlug = selectedSlug;
        weight = 4;
      } else if (row.outcome === "solved") {
        targetSlug = selectedSlug;
        weight = row.helpfulness >= 4 ? 2.6 : 1.8;
      } else if (row.outcome === "partially_solved" && row.failureMode !== "wrong_skill" && row.helpfulness >= 3) {
        targetSlug = selectedSlug;
        weight = 1.3;
      } else if (correctedSlug && selectedSlug && areAliases(selectedSlug, correctedSlug, aliasGroups)) {
        // The user selected an equivalent duplicate skill; keep it as a mild positive.
        targetSlug = selectedSlug;
        weight = 1.5;
      }
      if (!targetSlug || weight <= 0) continue;
      const label = classIndexBySlug.get(targetSlug);
      if (label === undefined) continue;
      const text = truncate([row.task, row.context ?? ""].join(" ").trim(), 1200);
      const key = feedbackHoldoutKey(row.task, row.context) || normalizeText(text);
      if (!key || feedbackSeen.has(key)) continue;
      if (feedbackHoldout.keys.has(key)) continue;
      feedbackSeen.add(key);
      const ageDays = Math.max(0, (nowMs - new Date(row.createdAt).getTime()) / 86_400_000);
      const decay = Math.max(0.25, Math.pow(0.5, ageDays / 90));
      weight = Math.max(0.1, Math.round(weight * decay * 100) / 100);
      feedbackExamples.push({
        text,
        label,
        weight,
        kind: "feedback",
        real: true,
        ...(hardNegativeSlug ? { hardNegativeSlug } : {}),
      });
    }
    // In-memory label for the split stage (feedback examples are already labeled).
    const feedbackCount = feedbackExamples.length;

    await progress("splitting");
    const split = buildSplits(docs, feedbackExamples, classCount);
    if (split.train.length === 0) throw new Error("No training examples could be generated.");
    const cappedTrain = limitTrainingExamples(split.train, maxTrainSamples);
    await updateRun(runId, {
      skillCount: classCount,
      exampleCount: cappedTrain.length + split.validation.length,
      feedbackExamples: feedbackCount,
    });
    // Stratified validation slice across task types; unlike the old cap this
    // does not depend on alphabetical slug order.
    const rankerValidationExamples = selectValidationExamples(
      split.validation,
      docs,
      classCount > 300 ? 480 : classCount > 150 ? 600 : 1200,
    );

    // Optional semantic features/candidates. Embedding query vectors are cached
    // in Postgres so retraining only embeds newly added tasks/feedback.
    await progress("preparing_embeddings");
    let embeddingIndex: EmbeddingIndex | null = null;
    try {
      embeddingIndex = await getEmbeddingIndexSnapshot();
    } catch (error) {
      console.warn("embedding index unavailable for training:", error instanceof Error ? error.message : error);
    }
    let embeddingFeaturesEnabled = Boolean(embeddingIndex && embeddingIndex.slugs.length > 0);
    const embeddingByText = new Map<
      string,
      { index: EmbeddingIndex; vector: Float32Array; rank: EmbeddingRankResult }
    >();
    if (embeddingFeaturesEnabled && embeddingIndex) {
      try {
        const texts = [
          ...new Set([
            ...cappedTrain.map((example) => example.text),
            ...rankerValidationExamples.map((example) => example.text),
            ...feedbackHoldoutExamples.map((example) => example.text),
          ]),
        ];
        const vectorsByText = await getQueryVectorsForTexts(texts);
        for (const text of texts) {
          const vector = vectorsByText.get(text);
          if (!vector) continue;
          const rank = rankEmbeddingIndex(embeddingIndex, vector, 16);
          embeddingByText.set(text, { index: embeddingIndex, vector, rank });
        }
        if (embeddingByText.size === 0) embeddingFeaturesEnabled = false;
      } catch (error) {
        console.warn("embedding query features unavailable; training without them:", error instanceof Error ? error.message : error);
        embeddingFeaturesEnabled = false;
        embeddingByText.clear();
      }
    }
    const rankerInputs = embeddingFeaturesEnabled ? RANKER_INPUTS : BASE_RANKER_INPUTS;

    // --- 1. Hashed linear intent classifier --------------------------------
    await progress("training_classifier");
    const featureCache = new Map<string, SparseFeature[]>();
    const featuresFor = (text: string): SparseFeature[] => {
      const key = text;
      const cached = featureCache.get(key);
      if (cached) return cached;
      const features = extractSparseFeatures(text, TEXT_DIM);
      featureCache.set(key, features);
      return features;
    };
    const classifierExamples: ClassifierExample[] = cappedTrain.map((example) => ({
      features: featuresFor(example.text),
      label: example.label,
      weight: example.weight,
    }));
    const trainedClassifier = trainLinearSoftmax(classifierExamples, {
      classes: classCount,
      dim: TEXT_DIM,
      epochs: epochCount,
      learningRate: 0.38,
      l2: 2e-5,
      seed: 20261219,
    });
    const validationClassifierExamples = split.validation.map((example) => ({
      features: featuresFor(example.text),
      label: example.label,
    }));
    const classifierValidation = classifierMetrics(trainedClassifier.model, validationClassifierExamples);

    // Temporary compiled model lets us compute candidate features consistently.
    const placeholderMetrics: ModelMetrics = {
      validation: { examples: 0, top1: 0, top3: 0, mrr: 0, logLoss: 0 },
      classifierValidation,
      train: { examples: cappedTrain.length, loss: trainedClassifier.finalLoss, epochs: trainedClassifier.epochs },
      averageCandidates: 0,
      temperature: 1,
    };
    const tempArtifact: ModelArtifact = {
      kind: MODEL_KIND,
      version: "training",
      trainedAt: new Date().toISOString(),
      libraryRevision: revision,
      textDim: TEXT_DIM,
      classes,
      w: Array.from(trainedClassifier.model.w),
      b: Array.from(trainedClassifier.model.b),
      ranker: {
        inputs: rankerInputs,
        hidden: RANKER_HIDDEN,
        w1: new Array(rankerInputs * RANKER_HIDDEN).fill(0),
        b1: new Array(RANKER_HIDDEN).fill(0),
        w2: new Array(RANKER_HIDDEN).fill(0),
        b2: 0,
      },
      temperature: 1,
      thresholds: DEFAULT_THRESHOLDS,
      metrics: placeholderMetrics,
      feedbackExamples: feedbackCount,
      trainExamples: split.train.length,
    };
    const tempCompiled = compileModel(tempArtifact);
    const maxRouteCount = Math.max(...docs.map((d) => d.routeCount), 1);

    // --- 2. Listwise re-ranker ---------------------------------------------
    await progress("building_candidates");
    const trainSamples: RankerSample[] = [];
    for (const example of cappedTrain) {
      const sample = makeRankerSample(
        example.text,
        example.label,
        example.weight,
        prepared,
        docs,
        docIndexBySlug,
        retrievalIndex,
        tempCompiled,
        classes,
        featuresFor(example.text),
        maxRouteCount,
        aliasGroups,
        example.hardNegativeSlug,
        embeddingByText.get(example.text),
      );
      if (sample) trainSamples.push(sample);
    }
    if (trainSamples.length === 0) {
      throw new Error("No candidate lists could be generated for ranking.");
    }
    const validationSamples: RankerSample[] = [];
    for (const example of rankerValidationExamples) {
      const sample = makeRankerSample(
        example.text,
        example.label,
        example.weight,
        prepared,
        docs,
        docIndexBySlug,
        retrievalIndex,
        tempCompiled,
        classes,
        featuresFor(example.text),
        maxRouteCount,
        aliasGroups,
        example.hardNegativeSlug,
        embeddingByText.get(example.text),
      );
      if (sample) validationSamples.push(sample);
    }
    const feedbackHoldoutSamples: RankerSample[] = [];
    for (const example of feedbackHoldoutExamples) {
      const sample = makeRankerSample(
        example.text,
        example.label,
        example.weight,
        prepared,
        docs,
        docIndexBySlug,
        retrievalIndex,
        tempCompiled,
        classes,
        featuresFor(example.text),
        maxRouteCount,
        aliasGroups,
        example.hardNegativeSlug,
        embeddingByText.get(example.text),
      );
      if (sample) feedbackHoldoutSamples.push(sample);
    }

    await progress("training_ranker");
    const trainedRanker = trainRanker(trainSamples, {
      inputs: rankerInputs,
      hidden: RANKER_HIDDEN,
      epochs: classCount > 300 ? 40 : classCount > 150 ? 60 : 90,
      learningRate: 0.02,
      l2: 1e-4,
      seed: 424242,
    });

    // --- 3. Calibration + validation ---------------------------------------
    await progress("evaluating");
    const temperature = calibrateTemperature(trainedRanker.model, validationSamples);
    const finalCompiled = compileModel({
      ...tempArtifact,
      ranker: trainedRanker.model,
      temperature,
    });
    const validation = rankerMetrics(finalCompiled, validationSamples);
    const realFeedbackHoldout = {
      ...rankerMetrics(finalCompiled, feedbackHoldoutSamples),
      eligible: feedbackHoldout.eligibleCount,
      corrections: feedbackHoldout.cases.filter((item) => item.kind === "correction").length,
    };
    const averageCandidates =
      trainSamples.reduce((sum, sample) => sum + sample.candidates.length, 0) / trainSamples.length;
    const metrics: ModelMetrics = {
      validation,
      classifierValidation,
      validationVersion: "stratified-v1",
      realFeedbackHoldout,
      train: {
        examples: cappedTrain.length,
        loss: round(trainedRanker.finalLoss, 5),
        epochs: trainedRanker.epochs,
      },
      averageCandidates: round(averageCandidates, 2),
      temperature,
      embeddingFeatures: embeddingFeaturesEnabled,
    };

    // --- 4. Quality gate against the active model --------------------------
    await progress("evaluating_gate");
    const activeModel = await db.query.models.findFirst({ where: eq(models.status, "active") });
    let activeValidationOnCurrentSlice: ValidationMetrics | undefined;
    if (activeModel) {
      try {
        const activeCompiled = compileModel(activeModel.artifact);
        const activeFeatureCache = new Map<string, SparseFeature[]>();
        const activeFeaturesFor = (text: string): SparseFeature[] => {
          const cached = activeFeatureCache.get(text);
          if (cached) return cached;
          const value = extractSparseFeatures(text, activeCompiled.classifier.dim);
          activeFeatureCache.set(text, value);
          return value;
        };
        const activeSamples: RankerSample[] = [];
        for (const example of rankerValidationExamples) {
          const sample = makeRankerSample(
            example.text,
            example.label,
            example.weight,
            prepared,
            docs,
            docIndexBySlug,
            retrievalIndex,
            activeCompiled,
            classes,
            activeFeaturesFor(example.text),
            maxRouteCount,
            aliasGroups,
            example.hardNegativeSlug,
            embeddingByText.get(example.text),
          );
          if (sample) activeSamples.push(sample);
        }
        activeValidationOnCurrentSlice = rankerMetrics(activeCompiled, activeSamples);
      } catch (error) {
        console.warn("could not evaluate active model on current validation slice:", error instanceof Error ? error.message : error);
      }
    }
    const gate = evaluateModelGate({
      candidateClasses: classes,
      activeSkills: docs.map((doc) => doc.slug),
      candidateMetrics: metrics,
      active: activeModel ?? null,
      activeValidation: activeValidationOnCurrentSlice,
    });
    metrics.gate = gate;

    // --- 5. Persist candidate + atomically activate only when gate passes ----
    await progress("saving");
    const stamp = new Date().toISOString().replace(/[-:TZ.]/g, "").slice(0, 14);
    const version = `v${stamp}-${randomBytes(2).toString("hex")}`;
    const artifact: ModelArtifact = {
      ...tempArtifact,
      version,
      trainedAt: new Date().toISOString(),
      classes,
      w: Array.from(trainedClassifier.model.w, (v) => round(v, 5)),
      b: Array.from(trainedClassifier.model.b, (v) => round(v, 5)),
      ranker: {
        inputs: rankerInputs,
        hidden: RANKER_HIDDEN,
        w1: trainedRanker.model.w1.map((v) => round(v, 5)),
        b1: trainedRanker.model.b1.map((v) => round(v, 5)),
        w2: trainedRanker.model.w2.map((v) => round(v, 5)),
        b2: round(trainedRanker.model.b2, 5),
      },
      temperature,
      thresholds: DEFAULT_THRESHOLDS,
      metrics,
      feedbackExamples: feedbackCount,
      trainExamples: cappedTrain.length,
    };
    const sizeBytes = Buffer.byteLength(JSON.stringify(artifact), "utf8");
    const finishedAt = new Date();

    const { modelId, modelRow } = await db.transaction(async (tx) => {
      if (!gate.passed) {
        const [inserted] = await tx
          .insert(models)
          .values({
            version,
            kind: MODEL_KIND,
            status: "rejected",
            artifact,
            skillCount: classCount,
            classCount,
            feedbackExamples: feedbackCount,
            sizeBytes,
            metrics: metrics as unknown as Record<string, unknown>,
            libraryRevision: revision,
            activatedAt: null,
          })
          .returning();
        await tx
          .update(trainingRuns)
          .set({
            status: "rejected",
            stage: "rejected_gate",
            modelId: inserted.id,
            metrics: metrics as unknown as Record<string, unknown>,
            error: truncate(`Quality gate failed: ${gate.reasons.join(" ")}`, 600),
            finishedAt,
          })
          .where(eq(trainingRuns.id, runId));
        return { modelId: inserted.id, modelRow: inserted };
      }
      await tx.update(models).set({ status: "archived" }).where(eq(models.status, "active"));
      const [inserted] = await tx
        .insert(models)
        .values({
          version,
          kind: MODEL_KIND,
          status: "active",
          artifact,
          skillCount: classCount,
          classCount,
          feedbackExamples: feedbackCount,
          sizeBytes,
          metrics: metrics as unknown as Record<string, unknown>,
          libraryRevision: revision,
          activatedAt: finishedAt,
        })
        .returning();
      await tx
        .update(trainingRuns)
        .set({
          status: "succeeded",
          stage: "completed",
          modelId: inserted.id,
          metrics: metrics as unknown as Record<string, unknown>,
          finishedAt,
        })
        .where(eq(trainingRuns.id, runId));
      return { modelId: inserted.id, modelRow: inserted };
    });

    return {
      runId,
      modelId,
      version: modelRow.version,
      metrics,
      durationMs: Math.round(performance.now() - started),
      feedbackExamples: feedbackCount,
      skillCount: classCount,
      activated: gate.passed,
      status: gate.passed ? "activated" : "rejected",
      gate,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown training error";
    await updateRun(runId, { status: "failed", stage: "failed", error: truncate(message, 600), finishedAt: new Date() }).catch(
      () => undefined,
    );
    throw error;
  } finally {
    if (lockConn) {
      try {
        if (locked) await lockConn`SELECT pg_advisory_unlock(hashtext('skilldesk_model_training'))`;
      } catch {
        // the connection may already be gone; Postgres releases session locks on close
      }
      lockConn.release();
    }
    trainingLock.running = false;
  }
}

/** Evaluates a list of raw task strings against the compiled model without touching the DB (used by scripts/tests). */
export function evaluateQueries(
  compiled: CompiledModel,
  prepared: PreparedSkill[],
  queries: Array<{ task: string; expectedSlug?: string }>,
) {
  const docs = prepared.map((p) => p.doc);
  const docBySlug = new Map(docs.map((d) => [d.slug, d]));
  const retrievalIndex = buildCandidateIndex(prepared);
  return queries.map((query) => {
    const features = extractSparseFeatures(query.task, compiled.classifier.dim);
    const prediction = predictClasses(compiled, features);
    const analysis = analyzeQuery(query.task);
    const hits = trainingRetrieval(analysis, prepared, retrievalIndex);
    const hitBySlug = new Map(hits.map((h) => [h.doc.slug, h]));
    const selected = new Set<string>();
    for (const hit of hits.slice(0, 14)) selected.add(hit.doc.slug);
    prediction.topIndices
      .slice(0, CLASSIFIER_CANDIDATE_SLOTS)
      .forEach((ci) => selected.add(compiled.classes[ci].slug));
    if (query.expectedSlug) selected.add(query.expectedSlug);
    const candidates = [...selected]
      .map((slug) => {
        const doc = docBySlug.get(slug);
        const hit = hitBySlug.get(slug);
        if (!doc || !hit) return null;
        return { doc, score: hit.score, retrievalRank: hit.retrievalRank };
      })
      .filter((c): c is NonNullable<typeof c> => c !== null);
    const rankedCandidates = rankCandidates(candidates, compiled, prediction);
    return {
      task: query.task,
      expectedSlug: query.expectedSlug,
      topSlug: rankedCandidates[0]?.doc.slug ?? null,
      confidence: rankedCandidates[0]?.probability ?? 0,
      alternatives: rankedCandidates.slice(1, 4).map((c) => ({ slug: c.doc.slug, probability: c.probability })),
    };
  });
}
