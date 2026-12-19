import { randomUUID } from "node:crypto";
import { eq, sql } from "drizzle-orm";

import { db, getLibraryRevision } from "./db";
import {
  predictClasses,
  rankCandidates,
  type ClassifierPrediction,
  type CompiledModel,
} from "./model/compiled";
import { extractSparseFeatures } from "./model/features";
import { softmaxFromLogits } from "./model/classifier";
import { getActiveModel } from "./model/store";
import { TEXT_DIM, type ScoreThresholds } from "./model/types";
import { routeEvents, skills, type RouteDecision } from "./schema";
import { scorePreparedSkill, type DocScore, type SearchFilters, type SkillDoc } from "./search-core";
import { getPreparedSkill, getSkillDocsBySlugs, searchLibrary } from "./search";

export type RouteSource = "api" | "cli" | "playground";

export interface RouteInput {
  task: string;
  context?: string;
  topK?: number;
  includeContent?: boolean;
  filters?: SearchFilters;
  source?: RouteSource;
  apiKeyId?: string | null;
}

export interface RoutedSkill {
  slug: string;
  name: string;
  summary: string;
  description: string;
  whenToUse: string;
  whenNotToUse: string;
  category: string;
  tags: string[];
  tools: string[];
  triggers: string[];
  examples: Array<{ task: string; context?: string }>;
  riskLevel: "low" | "medium" | "high";
  version: string;
  author: string | null;
  license: string | null;
  sourceUrl: string | null;
  content?: string;
}

export interface RouteAlternative {
  slug: string;
  name: string;
  category: string;
  confidence: number;
  classifierProbability: number;
  retrievalScore: number;
  source: "decision_model" | "retrieval";
}

export interface RouteResult {
  requestId: string;
  decision: RouteDecision;
  routed: boolean;
  confidence: number;
  margin: number;
  skill: RoutedSkill | null;
  alternatives: RouteAlternative[];
  reason: string;
  signals: {
    mode: "decision_model" | "retrieval";
    modelClassProbability: number | null;
    retrievalScore: number;
    matchedTerms: string[];
    matchedConcepts: string[];
    matchedFields: string[];
    candidatesEvaluated: number;
  };
  model: {
    id: string;
    version: string;
    kind: string;
    trainedAt: string;
    feedbackExamples: number;
    validationTop1: number;
    validationMrr: number;
    stale: boolean;
  } | null;
  timings: {
    retrievalMs: number;
    decisionMs: number;
    totalMs: number;
  };
  feedbackToken: string;
  warnings: string[];
}

export interface RouteCandidate {
  doc: SkillDoc;
  score: DocScore;
  retrievalRank: number;
  probability: number;
  classifierProbability: number;
  classifierRank: number | null;
  kind: "model" | "retrieval";
  logit?: number;
}

const RETRIEVAL_THRESHOLDS: ScoreThresholds = { route: 0.45, review: 0.22 };

function clamp01(value: number): number {
  if (value < 0) return 0;
  if (value > 1) return 1;
  return value;
}

export function retrievalConfidence(score: DocScore): number {
  // A transparent fallback when no model (or no class for a brand-new skill) is available.
  return Math.min(0.97, clamp01(0.12 + 0.86 * score.retrievalScore));
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function round4(value: number): number {
  return Math.round(value * 10000) / 10000;
}

function toPayload(doc: SkillDoc, includeContent: boolean): RoutedSkill {
  return {
    slug: doc.slug,
    name: doc.name,
    summary: doc.summary,
    description: doc.description,
    whenToUse: doc.whenToUse,
    whenNotToUse: doc.whenNotToUse,
    category: doc.category,
    tags: doc.tags,
    tools: doc.tools,
    triggers: doc.triggers,
    examples: doc.examples,
    riskLevel: doc.riskLevel,
    version: doc.version,
    author: doc.author,
    license: doc.license,
    sourceUrl: doc.sourceUrl,
    ...(includeContent ? { content: doc.content } : {}),
  };
}

function toAlternative(candidate: RouteCandidate): RouteAlternative {
  return {
    slug: candidate.doc.slug,
    name: candidate.doc.name,
    category: candidate.doc.category,
    confidence: round4(candidate.probability),
    classifierProbability: round4(candidate.classifierProbability),
    retrievalScore: round4(candidate.score.retrievalScore),
    source: candidate.kind === "model" ? "decision_model" : "retrieval",
  };
}

function buildReason(
  top: RouteCandidate,
  second: RouteCandidate | undefined,
  decision: RouteDecision,
  thresholds: ScoreThresholds,
  hasModel: boolean,
  confidence: number,
  margin: number,
): string {
  const percent = Math.round(confidence * 100);
  const fields = top.score.matchedFields.length > 0 ? top.score.matchedFields.join(", ") : "keine direkten Metadaten-Treffer";
  const gap = second ? `, Abstand zum nächsten Kandidaten ${Math.round(margin * 100)} Punkte` : "";
  if (decision === "no_match") {
    return `Keine ausreichende Sicherheit (${percent}% < ${Math.round(thresholds.review * 100)}%). Bester Kandidat wäre «${top.doc.name}» gewesen; bitte Aufgabe präzisieren.`;
  }
  if (top.kind === "model") {
    const classPercent = Math.round(top.classifierProbability * 100);
    return `SkillRank hat «${top.doc.name}» mit ${percent}% Konfidenz gewählt (Intent-Klasse ${classPercent}%, Treffer: ${fields}${gap}).`;
  }
  if (hasModel) {
    return `Retrieval-Fusion hat «${top.doc.name}» mit ${percent}% Konfidenz gewählt, weil der Intent-Klassifikator unsicher war (Treffer: ${fields}${gap}).`;
  }
  return `Retrieval-Fallback hat «${top.doc.name}» mit ${percent}% Konfidenz gewählt (Treffer: ${fields}${gap}).`;
}

function rankKnownCandidates(
  candidates: Array<{ doc: SkillDoc; score: DocScore; retrievalRank: number }>,
  compiled: CompiledModel,
  prediction: ClassifierPrediction,
): RouteCandidate[] {
  return rankCandidates(candidates, compiled, prediction).map((c) => ({
    doc: c.doc,
    score: c.score,
    retrievalRank: c.retrievalRank,
    probability: c.probability,
    classifierProbability: c.classifierProbability,
    classifierRank: c.classifierRank,
    kind: "model" as const,
    logit: c.logit,
  }));
}

export async function routeTask(input: RouteInput): Promise<RouteResult> {
  const started = performance.now();
  const topK = Math.min(10, Math.max(1, input.topK ?? 3));
  const includeContent = input.includeContent !== false;
  const source: RouteSource = input.source ?? "api";
  const task = input.task.trim().slice(0, 2000);
  const context = input.context?.trim().slice(0, 4000) || undefined;
  const filters = input.filters;
  const warnings: string[] = [];

  // 1. Candidate retrieval ---------------------------------------------------
  const retrievalQuery = [task, context].filter(Boolean).join(" ").slice(0, 1800);
  const search = await searchLibrary({ q: retrievalQuery, limit: 32, mode: "hybrid", filters });
  const retrievalMs = round2(performance.now() - started);
  const analysis = search.analysis;
  const retrievalCandidates = search.hits;
  const revision = await getLibraryRevision();
  const activeModel = await getActiveModel();

  let candidates: RouteCandidate[] = [];
  let thresholds: ScoreThresholds = RETRIEVAL_THRESHOLDS;
  let decisionMode: "decision_model" | "retrieval" = "retrieval";
  let modelClassProbability: number | null = null;
  let modelInfo: RouteResult["model"] = null;
  let stale = false;
  let measuredDecisionMs = 0;

  if (activeModel) {
    const { row, compiled } = activeModel;
    stale = compiled.libraryRevision !== revision;
    thresholds = compiled.thresholds ?? RETRIEVAL_THRESHOLDS;
    modelInfo = {
      id: row.id,
      version: row.version,
      kind: compiled.kind,
      trainedAt: compiled.trainedAt,
      feedbackExamples: row.feedbackExamples,
      validationTop1: compiled.artifact.metrics?.validation?.top1 ?? 0,
      validationMrr: compiled.artifact.metrics?.validation?.mrr ?? 0,
      stale,
    };
    const decisionStarted = performance.now();
    const modelText = [task, context].filter(Boolean).join(" ").slice(0, 4000);
    const features = extractSparseFeatures(modelText, TEXT_DIM);
    const prediction = predictClasses(compiled, features);

    // Base candidates from hybrid retrieval (all classes, including brand-new skills).
    const candidateMap = new Map<string, { doc: SkillDoc; score: DocScore; retrievalRank: number }>();
    retrievalCandidates.forEach((hit, index) => {
      candidateMap.set(hit.doc.slug, { doc: hit.doc, score: hit.score, retrievalRank: index + 1 });
    });

    // Add top classifier classes that retrieval did not surface.
    const extraSlugs = prediction.topIndices
      .slice(0, 8)
      .map((classIndex) => compiled.classes[classIndex]?.slug)
      .filter((slug): slug is string => Boolean(slug) && !candidateMap.has(slug));
    if (extraSlugs.length > 0) {
      const docs = await getSkillDocsBySlugs(extraSlugs);
      const preparedExtras = docs
        .filter((doc) => doc.status === "active")
        .filter((doc) => !filters || passesFiltersLocal(doc, filters))
        .map((doc) => ({ doc, score: scorePreparedSkill(getPreparedSkill(doc), analysis, "hybrid") }));
      preparedExtras.forEach((item, index) => {
        candidateMap.set(item.doc.slug, { ...item, retrievalRank: retrievalCandidates.length + index + 1 });
      });
    }

    const allCandidates = [...candidateMap.values()];
    const known = allCandidates.filter((c) => compiled.slugToClass.has(c.doc.slug));
    const unknown = allCandidates.filter((c) => !compiled.slugToClass.has(c.doc.slug));
    const rankedKnown = rankKnownCandidates(known, compiled, prediction);
    const rankedUnknown: RouteCandidate[] = unknown
      .map((c) => ({
        doc: c.doc,
        score: c.score,
        retrievalRank: c.retrievalRank,
        probability: retrievalConfidence(c.score),
        classifierProbability: 0,
        classifierRank: null,
        kind: "retrieval" as const,
      }))
      .sort((a, b) => b.probability - a.probability);

    // Gated ensemble: the MLP ranking is trusted in proportion to how confident
    // the intent classifier is. With 900+ classes, out-of-distribution wording
    // (e.g. German task for an English skill) yields a flat classifier; then the
    // retrieval distribution takes over, so the MLP cannot override strong
    // concept/trigger matches with a noisy class signal.
    const maxClassProbability = rankedKnown.length > 0 ? Math.max(...prediction.probabilities) : 0;
    const alpha = clamp01((maxClassProbability - 0.03) / 0.15);
    let retrievalProbs = new Map<string, number>();
    if (alpha < 0.999) {
      const retProbs = softmaxFromLogits(
        allCandidates.map((c) => c.score.retrievalScore),
        0.07,
      );
      allCandidates.forEach((c, index) => retrievalProbs.set(c.doc.slug, retProbs[index]));
      // Fallback when a candidate was filtered out of allCandidates (should not happen).
      if (retrievalProbs.size === 0) retrievalProbs = new Map();
    }
    const useModel = alpha >= 0.25;
    const fused: RouteCandidate[] = [
      ...rankedKnown.map((c) => ({
        ...c,
        probability: alpha * c.probability + (1 - alpha) * (retrievalProbs.get(c.doc.slug) ?? 0),
        kind: useModel ? ("model" as const) : ("retrieval" as const),
      })),
      ...rankedUnknown.map((c) => ({
        ...c,
        probability: (1 - alpha) * (retrievalProbs.get(c.doc.slug) ?? 0),
        kind: "retrieval" as const,
      })),
    ].sort((a, b) => b.probability - a.probability || b.classifierProbability - a.classifierProbability);
    candidates = fused;
    decisionMode = useModel && fused[0]?.kind === "model" ? "decision_model" : "retrieval";
    modelClassProbability = fused[0] ? fused[0].classifierProbability : null;
    measuredDecisionMs = round2(performance.now() - decisionStarted);
    if (stale) warnings.push("Die Bibliothek wurde seit dem letzten Training geändert. Bitte das Decision-Modell neu trainieren.");
  } else {
    warnings.push("Noch kein Decision-Modell trainiert – derzeit ist der Hybrid-Retrieval-Fallback aktiv.");
    candidates = retrievalCandidates.map((hit, index) => ({
      doc: hit.doc,
      score: hit.score,
      retrievalRank: index + 1,
      probability: retrievalConfidence(hit.score),
      classifierProbability: 0,
      classifierRank: null,
      kind: "retrieval" as const,
    }));
  }

  // 2. Decision --------------------------------------------------------------
  const top = candidates[0];
  const second = candidates[1];
  // In retrieval mode (no model, or classifier too uncertain and gated out) the
  // Top-1 confidence comes from the transparent retrieval heuristic. This keeps
  // the review/route thresholds meaningful even though the listwise softmax
  // distribution is spread over dozens of candidates.
  const confidence = top
    ? round4(decisionMode === "retrieval" ? Math.max(top.probability, retrievalConfidence(top.score)) : top.probability)
    : 0;
  const secondConfidence = second
    ? decisionMode === "retrieval"
      ? Math.min(second.probability, retrievalConfidence(second.score))
      : second.probability
    : 0;
  const margin = top ? round4(confidence - secondConfidence) : 0;
  const decision: RouteDecision = !top
    ? "no_match"
    : confidence >= thresholds.route
      ? "routed"
      : confidence >= thresholds.review
        ? "review"
        : "no_match";
  const selected = decision === "no_match" || !top ? null : top;
  const reason = top
    ? buildReason(top, second, decision, thresholds, Boolean(activeModel), confidence, margin)
    : "Die Bibliothek enthält keine aktiven Skills (oder keine Treffer für die gewählten Filter).";
  const alternatives = candidates.slice(top && decision !== "no_match" ? 1 : 0, top && decision !== "no_match" ? topK : Math.max(1, topK - 1)).map(toAlternative);
  const totalMs = round2(performance.now() - started);
  const requestId = randomUUID();

  // 3. Persist route event + update selection stats ---------------------------
  const candidateSummary = candidates.slice(0, 5).map((c) => ({
    slug: c.doc.slug,
    confidence: round4(c.probability),
    classifierProbability: round4(c.classifierProbability),
    retrievalScore: round4(c.score.retrievalScore),
    source: c.kind,
  }));
  const eventValues = {
    requestId,
    apiKeyId: input.apiKeyId ?? null,
    source,
    task,
    context: context ?? null,
    filters: (filters ?? null) as unknown as Record<string, unknown> | null,
    skillId: top?.doc.id ?? null,
    skillSlug: top?.doc.slug ?? null,
    decision,
    confidence,
    runnerUpSlug: second?.doc.slug ?? null,
    margin,
    candidates: candidateSummary,
    modelId: activeModel?.row.id ?? null,
    modelVersion: activeModel?.row.version ?? null,
    decisionMode: decisionMode === "decision_model" ? "model" : "retrieval",
    retrievalMs,
    decisionMs: measuredDecisionMs,
    totalMs,
  };
  await Promise.all([
    db.insert(routeEvents).values(eventValues),
    selected
      ? db
          .update(skills)
          .set({ routeCount: sql`${skills.routeCount} + 1`, lastRoutedAt: new Date() })
          .where(eq(skills.id, selected.doc.id))
      : Promise.resolve(),
  ]);

  return {
    requestId,
    decision,
    routed: decision === "routed",
    confidence,
    margin,
    skill: selected ? toPayload(selected.doc, includeContent) : null,
    alternatives,
    reason,
    signals: {
      mode: decisionMode,
      modelClassProbability: modelClassProbability === null ? null : round4(modelClassProbability),
      retrievalScore: top ? round4(top.score.retrievalScore) : 0,
      matchedTerms: top?.score.matchedTerms ?? [],
      matchedConcepts: top?.score.matchedConcepts ?? [],
      matchedFields: top?.score.matchedFields ?? [],
      candidatesEvaluated: candidates.length,
    },
    model: modelInfo,
    timings: {
      retrievalMs,
      decisionMs: measuredDecisionMs,
      totalMs,
    },
    feedbackToken: requestId,
    warnings,
  };
}

function passesFiltersLocal(doc: SkillDoc, filters: SearchFilters): boolean {
  if (filters.category && doc.category !== filters.category) return false;
  if (filters.risks?.length && !filters.risks.includes(doc.riskLevel)) return false;
  if (filters.tags?.length && !filters.tags.some((tag) => doc.tags.includes(tag))) return false;
  if (filters.tools?.length && !filters.tools.some((tool) => doc.tools.includes(tool))) return false;
  return true;
}

export async function submitRouteFeedback(input: {
  routeId: string;
  helpful?: boolean;
  label?: "helpful" | "not_helpful" | "wrong_skill";
  correctSkillSlug?: string;
  note?: string;
}): Promise<{ ok: true; feedback: "helpful" | "not_helpful" | "wrong_skill"; routeId: string } | { ok: false; code: "not_found" | "invalid" | "duplicate"; message: string }> {
  const event = await db.query.routeEvents.findFirst({ where: eq(routeEvents.requestId, input.routeId) });
  if (!event) return { ok: false, code: "not_found", message: "Route-ID nicht gefunden." };
  let label: "helpful" | "not_helpful" | "wrong_skill";
  if (input.label) label = input.label;
  else if (input.helpful === true) label = "helpful";
  else if (input.helpful === false) label = input.correctSkillSlug ? "wrong_skill" : "not_helpful";
  else return { ok: false, code: "invalid", message: "Bitte helpful oder label angeben." };

  let correctSkillId: string | null = null;
  if (input.correctSkillSlug) {
    const correct = await db.query.skills.findFirst({ where: eq(skills.slug, input.correctSkillSlug) });
    if (!correct) return { ok: false, code: "invalid", message: "correctSkillSlug existiert nicht." };
    correctSkillId = correct.id;
    if (label === "helpful" && correct.id !== event.skillId) label = "wrong_skill";
  }
  if (label === "wrong_skill" && !correctSkillId) {
    return { ok: false, code: "invalid", message: "Für wrong_skill wird correctSkillSlug benötigt." };
  }

  const note = input.note?.trim().slice(0, 1000) || null;
  const now = new Date();
  // Update only if no feedback was recorded yet; feedback is immutable to keep training data clean.
  const updated = await db
    .update(routeEvents)
    .set({ feedback: label, correctSkillId, feedbackNote: note, feedbackAt: now })
    .where(sql`${routeEvents.id} = ${event.id} AND ${routeEvents.feedback} IS NULL`)
    .returning({ id: routeEvents.id });
  if (updated.length === 0) {
    return { ok: false, code: "duplicate", message: "Für diese Route-ID wurde bereits Feedback erfasst." };
  }

  // Selection feedback updates the affected skill(s).
  if (event.skillId) {
    if (label === "helpful") {
      await db.update(skills).set({ positiveFeedback: sql`${skills.positiveFeedback} + 1` }).where(eq(skills.id, event.skillId));
    } else {
      await db.update(skills).set({ negativeFeedback: sql`${skills.negativeFeedback} + 1` }).where(eq(skills.id, event.skillId));
      if (label === "wrong_skill" && correctSkillId) {
        await db.update(skills).set({ positiveFeedback: sql`${skills.positiveFeedback} + 1` }).where(eq(skills.id, correctSkillId));
      }
    }
  } else if (label === "helpful" && correctSkillId) {
    await db.update(skills).set({ positiveFeedback: sql`${skills.positiveFeedback} + 1` }).where(eq(skills.id, correctSkillId));
  }
  return { ok: true, feedback: label, routeId: input.routeId };
}
