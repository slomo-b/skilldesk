import type { SkillExample } from "./model/types";
import type { RiskLevel, SkillRow, SkillStatus } from "./schema";
import {
  analyzeQuery,
  CONCEPTS,
  contentTokens,
  diceSets,
  normalizeText,
  rawTokens,
  stemToken,
  tokenStems,
  trigramSet,
  type QueryAnalysis,
} from "./text";

export type SearchMode = "hybrid" | "keyword" | "semantic";

export interface SkillDoc {
  id: string;
  slug: string;
  name: string;
  summary: string;
  description: string;
  whenToUse: string;
  whenNotToUse: string;
  /** Task type (what kind of work the skill helps with). */
  category: string;
  /** Field/industry in which the work happens. */
  domain: string;
  tags: string[];
  tools: string[];
  triggers: string[];
  examples: SkillExample[];
  content: string;
  riskLevel: RiskLevel;
  status: SkillStatus;
  version: string;
  author: string | null;
  license: string | null;
  sourceUrl: string | null;
  sourceRepo: string | null;
  sourcePath: string | null;
  sourceCommit: string | null;
  source: string;
  contentHash: string;
  routeCount: number;
  positiveFeedback: number;
  negativeFeedback: number;
  feedbackCount: number;
  outcomeSolved: number;
  outcomePartial: number;
  outcomeFailed: number;
  wrongSkillCount: number;
  avgHelpfulness: number;
  qualityScore: number;
  lastRoutedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface SearchFilters {
  /** Task type name, e.g. "Debug & Fix". */
  category?: string;
  /** Field/domain name, e.g. "Game Development". */
  domain?: string;
  tags?: string[];
  tools?: string[];
  risks?: RiskLevel[];
}

export function skillRowToDoc(row: SkillRow): SkillDoc {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    summary: row.summary,
    description: row.description,
    whenToUse: row.whenToUse,
    whenNotToUse: row.whenNotToUse,
    category: row.category,
    domain: row.domain,
    tags: row.tags ?? [],
    tools: row.tools ?? [],
    triggers: row.triggers ?? [],
    examples: Array.isArray(row.examples) ? row.examples : [],
    content: row.content,
    riskLevel: row.riskLevel,
    status: row.status,
    version: row.version,
    author: row.author,
    license: row.license,
    sourceUrl: row.sourceUrl,
    sourceRepo: row.sourceRepo,
    sourcePath: row.sourcePath,
    sourceCommit: row.sourceCommit,
    source: row.source,
    contentHash: row.contentHash,
    routeCount: row.routeCount,
    positiveFeedback: row.positiveFeedback,
    negativeFeedback: row.negativeFeedback,
    feedbackCount: row.feedbackCount,
    outcomeSolved: row.outcomeSolved,
    outcomePartial: row.outcomePartial,
    outcomeFailed: row.outcomeFailed,
    wrongSkillCount: row.wrongSkillCount,
    avgHelpfulness: row.avgHelpfulness,
    qualityScore: row.qualityScore,
    lastRoutedAt: row.lastRoutedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export interface DocScore {
  retrievalScore: number;
  lexicalScore: number;
  triggerScore: number;
  conceptScore: number;
  fuzzyScore: number;
  tagToolScore: number;
  nameScore: number;
  exactName: number;
  matchedTerms: string[];
  matchedConcepts: string[];
  matchedFields: string[];
  triggerPhrase: number;
  /** Overlap of the query with the skill's explicit "when not to use" guidance. */
  negativeScore: number;
}

const FIELD_WEIGHTS = {
  name: 3.4,
  summary: 2.3,
  trigger: 2.15,
  tagTool: 1.35,
  content: 0.45,
} as const;

type FieldName = keyof typeof FIELD_WEIGHTS;

function clamp01(value: number): number {
  if (value < 0) return 0;
  if (value > 1) return 1;
  return value;
}

interface FieldSets {
  tokens: Set<string>;
  stems: Set<string>;
}

function buildSets(text: string): FieldSets {
  const tokens = contentTokens(text);
  return { tokens: new Set(tokens), stems: new Set(tokenStems(tokens)) };
}

export interface PreparedSkill {
  doc: SkillDoc;
  name: FieldSets;
  summary: FieldSets;
  trigger: FieldSets;
  tagTool: FieldSets;
  content: FieldSets;
  negative: FieldSets;
  allMetaStems: Set<string>;
  triggerStrings: string[];
  triggerGrams: Set<string>[];
  normName: string;
  normSummary: string;
  normTrigger: string;
  vocab: Array<{ token: string; grams: Set<string> }>;
  vocabByInitial: Map<string, Array<{ token: string; grams: Set<string> }>>;
  /** Precomputed concept coverage per concept id (direct term hit or expansion coverage). */
  conceptCoverage: Map<string, number>;
}

export function prepareSkill(doc: SkillDoc): PreparedSkill {
  const triggerText = [
    ...doc.triggers,
    ...doc.examples.map((ex) => `${ex.task} ${ex.context ?? ""}`),
  ].join(" ");
  const tagToolText = [...doc.tags, ...doc.tools, doc.category, doc.domain].join(" ");
  const name = buildSets(doc.name);
  const summary = buildSets(`${doc.summary} ${doc.whenToUse}`);
  const trigger = buildSets(triggerText);
  const tagTool = buildSets(tagToolText);
  // Deep body matches beyond the first 12k characters rarely influence routing;
  // capping keeps cold-start preparation fast even for 100 KB skills.
  const content = buildSets(doc.content.slice(0, 12_000));
  const negative = buildSets(doc.whenNotToUse);
  const allMetaStems = new Set<string>([
    ...name.stems,
    ...summary.stems,
    ...trigger.stems,
    ...tagTool.stems,
  ]);

  const triggerStrings = [...doc.triggers, ...doc.examples.map((ex) => ex.task)]
    .map((t) => normalizeText(t))
    .filter((t) => t.length >= 3)
    .slice(0, 14);

  const vocabTokens = new Set<string>();
  for (const token of [...name.tokens, ...trigger.tokens, ...tagTool.tokens, ...summary.tokens]) {
    if (token.length >= 3) vocabTokens.add(token);
  }
  const vocab = [...vocabTokens].slice(0, 60).map((token) => ({ token, grams: trigramSet(token) }));
  const vocabByInitial = new Map<string, Array<{ token: string; grams: Set<string> }>>();
  for (const entry of vocab) {
    const initial = entry.token[0] ?? "";
    const bucket = vocabByInitial.get(initial);
    if (bucket) bucket.push(entry);
    else vocabByInitial.set(initial, [entry]);
  }

  const conceptCoverage = new Map<string, number>();
  for (const concept of CONCEPTS) {
    const direct = concept.terms.some(
      (term) => allMetaStems.has(stemToken(term)) || allMetaStems.has(term),
    );
    let expandHits = 0;
    for (const term of concept.expand) {
      if (allMetaStems.has(stemToken(term)) || allMetaStems.has(term)) expandHits += 1;
    }
    conceptCoverage.set(concept.id, Math.max(direct ? 0.72 : 0, Math.min(1, expandHits / 3) * 0.8));
  }

  return {
    doc,
    name,
    summary,
    trigger,
    tagTool,
    content,
    negative,
    allMetaStems,
    triggerStrings,
    triggerGrams: triggerStrings.map((t) => trigramSet(t)),
    normName: normalizeText(doc.name),
    normSummary: normalizeText(`${doc.summary} ${doc.whenToUse}`),
    normTrigger: triggerStrings.join(" | "),
    vocab,
    vocabByInitial,
    conceptCoverage,
  };
}

function matchTerm(prepared: PreparedSkill, term: string, stem: string): FieldName | null {
  const has = (field: FieldSets) => field.tokens.has(term) || field.stems.has(stem);
  if (has(prepared.name)) return "name";
  if (has(prepared.summary)) return "summary";
  if (has(prepared.trigger)) return "trigger";
  if (has(prepared.tagTool)) return "tagTool";
  if (has(prepared.content)) return "content";
  return null;
}

const FIELD_LABELS: Record<FieldName, string> = {
  name: "Name",
  summary: "Description",
  trigger: "Triggers & examples",
  tagTool: "Task type, tags & tools",
  content: "Guide content",
};

function tokenSimilarity(token: string, tokenGrams: Set<string>, prepared: PreparedSkill): number {
  const initial = token[0] ?? "";
  const bucket = prepared.vocabByInitial.get(initial);
  if (!bucket || bucket.length === 0) return 0;
  const stem = stemToken(token);
  let best = 0;
  for (const entry of bucket) {
    if (entry.token === token || stemToken(entry.token) === stem) return 1;
    const sim = diceSets(tokenGrams, entry.grams);
    if (sim > best) best = sim;
  }
  return best;
}

export function scorePreparedSkill(
  prepared: PreparedSkill,
  analysis: QueryAnalysis,
  mode: SearchMode = "hybrid",
): DocScore {
  const originalTerms = analysis.terms.filter((t) => t.kind !== "concept");
  const conceptTerms = analysis.terms.filter((t) => t.kind === "concept");
  const totalWeight = originalTerms.reduce((sum, t) => sum + t.weight, 0) || 1;
  const conceptWeightSum = conceptTerms.reduce((sum, t) => sum + t.weight, 0);
  const totalConceptWeight = conceptWeightSum || 1;
  // Concept expansions count partially toward name/trigger/tag-tool coverage:
  // this lets a German task like "Gegner reagiert nicht auf Sichtkontakt" match
  // English triggers such as "enemy keeps chasing after losing sight".
  const combinedWeight = totalWeight + (conceptWeightSum > 0 ? 0.6 * conceptWeightSum : 0);

  let lexRaw = 0;
  // Term hits independent of precomputed concept coverage. Candidates that match
  // no query term at all only rank on coverage and must stay clearly below real matches.
  let termHitRaw = 0;
  let nameRaw = 0;
  let triggerRaw = 0;
  let tagToolRaw = 0;
  let conceptRaw = 0;
  let conceptNameRaw = 0;
  let conceptTriggerRaw = 0;
  let conceptTagToolRaw = 0;
  const matchedTerms: string[] = [];
  const matchedFields = new Set<FieldName>();

  for (const term of originalTerms) {
    const stem = stemToken(term.term);
    const field = matchTerm(prepared, term.term, stem);
    if (!field) continue;
    const weight = FIELD_WEIGHTS[field];
    lexRaw += weight * term.weight;
    termHitRaw += term.weight;
    if (field === "name") nameRaw += FIELD_WEIGHTS.name * term.weight;
    if (field === "summary") nameRaw += 0; // summary only counts toward lexical score
    if (field === "trigger") triggerRaw += FIELD_WEIGHTS.trigger * term.weight;
    if (field === "tagTool") tagToolRaw += FIELD_WEIGHTS.tagTool * term.weight;
    matchedFields.add(field);
    const label = term.kind === "stem" ? term.term : term.term;
    if (!matchedTerms.includes(label)) matchedTerms.push(label);
  }

  for (const term of conceptTerms) {
    const stem = stemToken(term.term);
    const field = matchTerm(prepared, term.term, stem);
    if (!field) continue;
    conceptRaw += FIELD_WEIGHTS[field] * term.weight;
    termHitRaw += term.weight;
    const inName = prepared.name.tokens.has(term.term) || prepared.name.stems.has(stem);
    const inTrigger = prepared.trigger.tokens.has(term.term) || prepared.trigger.stems.has(stem);
    const inTagTool = prepared.tagTool.tokens.has(term.term) || prepared.tagTool.stems.has(stem);
    if (inName) conceptNameRaw += FIELD_WEIGHTS.name * term.weight * 0.8;
    if (inTrigger) conceptTriggerRaw += FIELD_WEIGHTS.trigger * term.weight * 0.8;
    if (inTagTool) conceptTagToolRaw += FIELD_WEIGHTS.tagTool * term.weight * 0.8;
    if (inName || inTrigger || inTagTool) {
      // Expanded concept matches in metadata are meaningful even without an exact word hit.
      matchedFields.add(field);
    }
  }

  const lexicalScore = clamp01(lexRaw / (FIELD_WEIGHTS.name * totalWeight));
  const nameScoreBase = clamp01((nameRaw + conceptNameRaw) / (FIELD_WEIGHTS.name * combinedWeight));
  const triggerScore = clamp01((triggerRaw + conceptTriggerRaw) / (FIELD_WEIGHTS.trigger * combinedWeight));
  const tagToolScore = clamp01((tagToolRaw + conceptTagToolRaw) / (FIELD_WEIGHTS.tagTool * combinedWeight));
  const expandedFraction = clamp01(conceptRaw / (FIELD_WEIGHTS.name * totalConceptWeight));

  // Concept coverage is precomputed per skill; here we only aggregate detected concepts.
  let conceptCoverage = 0;
  if (analysis.concepts.length > 0) {
    for (const conceptId of analysis.concepts) {
      conceptCoverage += prepared.conceptCoverage.get(conceptId) ?? 0;
    }
    conceptCoverage /= analysis.concepts.length;
  }
  const conceptScore = clamp01(0.65 * conceptCoverage + 0.35 * expandedFraction);

  // Fuzzy similarity: exact/stem hits count as 1, unmatched tokens fall back to trigram Dice.
  const originalOnly = analysis.terms.filter((t) => t.kind === "original");
  const originalWeight = originalOnly.reduce((sum, t) => sum + t.weight, 0) || 1;
  let fuzzyRaw = 0;
  for (const term of originalOnly) {
    const stem = stemToken(term.term);
    if (matchTerm(prepared, term.term, stem)) {
      fuzzyRaw += term.weight;
    } else {
      const grams = trigramSet(term.term);
      const sim = tokenSimilarity(term.term, grams, prepared);
      fuzzyRaw += term.weight * sim;
    }
  }
  let fuzzyScore = clamp01(fuzzyRaw / originalWeight);
  // Down-weight weak coincidental character overlap.
  if (fuzzyScore < 0.35) fuzzyScore = 0;
  else fuzzyScore = clamp01((fuzzyScore - 0.25) / 0.75);

  // Phrase-level signals.
  const norm = analysis.normalized;
  const exactName =
    norm.length >= 3 &&
    (prepared.normName === norm ||
      (prepared.normName.length >= 4 && norm.startsWith(`${prepared.normName} `)) ||
      (prepared.normName.includes(" ") && prepared.normName.length >= 6 && norm.includes(prepared.normName)))
      ? 1
      : 0;
  const namePhrase =
    exactName === 0 && norm.length >= 7 && prepared.normName.length >= 4 && prepared.normName.includes(norm)
      ? 1
      : 0;
  const summaryPhrase =
    norm.length >= 10 && (prepared.normSummary.includes(norm) || prepared.normTrigger.includes(norm)) ? 1 : 0;

  let triggerPhrase = 0;
  if (norm.length >= 6) {
    const queryGrams = trigramSet(norm);
    for (const grams of prepared.triggerGrams) {
      const sim = diceSets(queryGrams, grams);
      if (sim > triggerPhrase) triggerPhrase = sim;
    }
  }

  const nameScore = clamp01(nameScoreBase + exactName * 0.25 + namePhrase * 0.1);
  const boost = exactName * 0.13 + namePhrase * 0.08 + summaryPhrase * 0.04 + triggerPhrase * 0.08;

  let base: number;
  if (mode === "keyword") {
    base =
      0.6 * lexicalScore +
      0.18 * nameScore +
      0.12 * triggerScore +
      0.06 * tagToolScore +
      0.04 * fuzzyScore;
  } else if (mode === "semantic") {
    base =
      0.38 * conceptScore +
      0.22 * lexicalScore +
      0.15 * triggerScore +
      0.13 * fuzzyScore +
      0.08 * nameScore +
      0.04 * tagToolScore;
  } else {
    base =
      0.34 * lexicalScore +
      0.16 * triggerScore +
      0.08 * tagToolScore +
      0.1 * nameScore +
      0.22 * conceptScore +
      0.1 * fuzzyScore;
  }
  let retrievalScore = clamp01(base + boost);
  // Concept coverage alone (no original, stem or expanded term matches any field)
  // is a weak signal: damp it so unrelated skills do not surface on broad concepts.
  if (termHitRaw === 0) retrievalScore *= 0.4;

  let negativeRaw = 0;
  for (const term of originalTerms) {
    const stem = stemToken(term.term);
    if (prepared.negative.tokens.has(term.term) || prepared.negative.stems.has(stem)) {
      negativeRaw += term.weight;
    }
  }
  for (const term of conceptTerms) {
    const stem = stemToken(term.term);
    if (prepared.negative.tokens.has(term.term) || prepared.negative.stems.has(stem)) {
      negativeRaw += term.weight * 0.5;
    }
  }
  const negativeScore = clamp01(negativeRaw / totalWeight);

  const fieldsOut = [...matchedFields].map((f) => FIELD_LABELS[f]);

  return {
    retrievalScore,
    lexicalScore,
    triggerScore,
    conceptScore,
    fuzzyScore,
    tagToolScore,
    nameScore,
    exactName,
    matchedTerms: matchedTerms.slice(0, 10),
    matchedConcepts: analysis.concepts.slice(0, 6),
    matchedFields: fieldsOut,
    triggerPhrase,
    negativeScore,
  };
}

export interface ScoredSkill {
  doc: SkillDoc;
  score: DocScore;
  rank: number;
}

export function sortScored(a: { doc: SkillDoc; score: DocScore }, b: { doc: SkillDoc; score: DocScore }): number {
  if (b.score.retrievalScore !== a.score.retrievalScore) return b.score.retrievalScore - a.score.retrievalScore;
  if (b.doc.routeCount !== a.doc.routeCount) return b.doc.routeCount - a.doc.routeCount;
  return a.doc.name.localeCompare(b.doc.name);
}

export interface SearchCoreResult {
  analysis: QueryAnalysis;
  hits: ScoredSkill[];
  candidatesScored: number;
}

/** Search a set of already-prepared skills. Used for small libraries and training. */
export function searchPreparedSkills(
  prepared: PreparedSkill[],
  query: string,
  options: { mode?: SearchMode; limit?: number } = {},
): SearchCoreResult {
  const analysis = analyzeQuery(query);
  const mode = options.mode ?? "hybrid";
  const limit = options.limit ?? 10;
  const hits = prepared
    .map((p) => ({ doc: p.doc, score: scorePreparedSkill(p, analysis, mode) }))
    .sort(sortScored)
    .slice(0, limit)
    .map((hit, index) => ({ ...hit, rank: index + 1 }));
  return { analysis, hits, candidatesScored: prepared.length };
}

export function passesFilters(doc: SkillDoc, filters?: SearchFilters): boolean {
  if (!filters) return true;
  if (filters.category && doc.category !== filters.category) return false;
  if (filters.domain && doc.domain !== filters.domain) return false;
  if (filters.risks?.length && !filters.risks.includes(doc.riskLevel)) return false;
  if (filters.tags?.length && !filters.tags.some((tag) => doc.tags.includes(tag))) return false;
  if (filters.tools?.length && !filters.tools.some((tool) => doc.tools.includes(tool))) return false;
  return true;
}

export function filterPrepared(prepared: PreparedSkill[], filters?: SearchFilters): PreparedSkill[] {
  if (!filters) return prepared;
  return prepared.filter((p) => passesFilters(p.doc, filters));
}

export function deriveTrigrams(input: string): Set<string> {
  return trigramSet(input);
}

export function keywordsOf(text: string): string[] {
  return rawTokens(text).slice(0, 20);
}
