import { client, getLibraryRevision } from "./db";
import {
  filterPrepared,
  prepareSkill,
  searchPreparedSkills,
  type PreparedSkill,
  type ScoredSkill,
  type SearchFilters,
  type SearchMode,
  type SkillDoc,
} from "./search-core";
import type { RiskLevel } from "./schema";
import { analyzeQuery, type QueryAnalysis } from "./text";

export interface SearchParams {
  q: string;
  limit?: number;
  offset?: number;
  mode?: SearchMode;
  filters?: SearchFilters;
}

export interface SearchResponse {
  query: string;
  mode: SearchMode;
  analysis: QueryAnalysis;
  hits: ScoredSkill[];
  totalRanked: number;
  candidatesScored: number;
  tookMs: number;
}

interface RawSkillRow {
  id: string;
  slug: string;
  name: string;
  summary: string;
  description: string;
  when_to_use: string;
  when_not_to_use: string;
  category: string;
  domain: string;
  tags: string[] | null;
  tools: string[] | null;
  triggers: string[] | null;
  examples: unknown;
  content?: string;
  risk_level: RiskLevel;
  status: SkillDoc["status"];
  version: string;
  author: string | null;
  license: string | null;
  source_url: string | null;
  source_repo: string | null;
  source_path: string | null;
  source_commit: string | null;
  source: string;
  content_hash: string;
  route_count: number;
  positive_feedback: number;
  negative_feedback: number;
  feedback_count: number;
  outcome_solved: number;
  outcome_partial: number;
  outcome_failed: number;
  wrong_skill_count: number;
  avg_helpfulness: number;
  quality_score: number;
  last_routed_at: Date | string | null;
  created_at: Date | string;
  updated_at: Date | string;
}

function toDate(value: Date | string | null | undefined): Date | null {
  if (!value) return null;
  return value instanceof Date ? value : new Date(value);
}

export function rawRowToSkillDoc(row: RawSkillRow): SkillDoc {
  const examples = Array.isArray(row.examples)
    ? (row.examples as Array<{ task?: unknown; context?: unknown }>).map((ex) => ({
        task: String(ex?.task ?? ""),
        ...(ex?.context ? { context: String(ex.context) } : {}),
      }))
    : [];
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    summary: row.summary,
    description: row.description ?? "",
    whenToUse: row.when_to_use ?? "",
    whenNotToUse: row.when_not_to_use ?? "",
    category: row.category,
    domain: row.domain ?? "General",
    tags: row.tags ?? [],
    tools: row.tools ?? [],
    triggers: row.triggers ?? [],
    examples,
    content: row.content ?? "",
    riskLevel: row.risk_level,
    status: row.status,
    version: row.version,
    author: row.author,
    license: row.license,
    sourceUrl: row.source_url,
    sourceRepo: row.source_repo,
    sourcePath: row.source_path,
    sourceCommit: row.source_commit,
    source: row.source,
    contentHash: row.content_hash,
    routeCount: Number(row.route_count ?? 0),
    positiveFeedback: Number(row.positive_feedback ?? 0),
    negativeFeedback: Number(row.negative_feedback ?? 0),
    feedbackCount: Number(row.feedback_count ?? 0),
    outcomeSolved: Number(row.outcome_solved ?? 0),
    outcomePartial: Number(row.outcome_partial ?? 0),
    outcomeFailed: Number(row.outcome_failed ?? 0),
    wrongSkillCount: Number(row.wrong_skill_count ?? 0),
    avgHelpfulness: Number(row.avg_helpfulness ?? 0),
    qualityScore: Number(row.quality_score ?? 0.55),
    lastRoutedAt: toDate(row.last_routed_at),
    createdAt: toDate(row.created_at) ?? new Date(),
    updatedAt: toDate(row.updated_at) ?? new Date(),
  };
}

function normalizeFilters(filters?: SearchFilters): SearchFilters | undefined {
  if (!filters) return undefined;
  const normalized: SearchFilters = {};
  if (filters.category?.trim()) normalized.category = filters.category.trim();
  if (filters.domain?.trim()) normalized.domain = filters.domain.trim();
  if (filters.risks?.length) normalized.risks = filters.risks;
  if (filters.tags?.length) normalized.tags = filters.tags.map((t) => t.trim()).filter(Boolean);
  if (filters.tools?.length) normalized.tools = filters.tools.map((t) => t.trim()).filter(Boolean);
  return Object.keys(normalized).length > 0 ? normalized : undefined;
}

type SqlFragment = ReturnType<typeof client>;

function buildWhere(filters?: SearchFilters): SqlFragment {
  const conditions: SqlFragment[] = [client`s.status = 'active'`];
  if (filters?.category) conditions.push(client`s.category = ${filters.category}`);
  if (filters?.domain) conditions.push(client`s.domain = ${filters.domain}`);
  if (filters?.risks?.length) conditions.push(client`s.risk_level::text = ANY(${filters.risks}::text[])`);
  if (filters?.tags?.length) conditions.push(client`s.tags && ${filters.tags}::text[]`);
  if (filters?.tools?.length) conditions.push(client`s.tools && ${filters.tools}::text[]`);
  return conditions.reduce((acc, condition) => client`${acc} AND ${condition}`);
}

// Candidate and list queries deliberately omit the large `content`, `search_text`
// and `search_vector` columns. A full skill body averages ~11 KB; loading it for
// every one of the ~35 candidates per route transferred hundreds of KB and made
// retrieval DB-bound. Content is fetched only for the final selected skill, and
// is still tokenized once into the warmed prepared cache for scoring.
const SKILL_METADATA_COLUMNS = client`s.id, s.slug, s.name, s.summary, s.description, s.when_to_use, s.when_not_to_use,
  s.category, s.domain, s.tags, s.tools, s.triggers, s.examples, s.risk_level, s.status, s.version,
  s.author, s.license, s.source_url, s.source_repo, s.source_path, s.source_commit, s.source,
  s.content_hash, s.route_count, s.positive_feedback, s.negative_feedback, s.feedback_count,
  s.outcome_solved, s.outcome_partial, s.outcome_failed, s.wrong_skill_count, s.avg_helpfulness,
  s.quality_score, s.last_routed_at, s.created_at, s.updated_at`;

export function buildTsQuery(analysis: QueryAnalysis): string {
  // Prefix terms (`'fix':*`) let the `simple` dictionary match inflections such as
  // "fixing" or "rigged" that an exact stem lookup misses. Candidates are still
  // ranked by search-core, so prefix over-matching only widens the candidate pool.
  const terms: string[] = [];
  const add = (term: string, prefix: boolean) => {
    if (!/^[a-z0-9]+$/.test(term)) return;
    if (term.length < 2) return;
    const token = prefix && term.length >= 3 ? `'${term}':*` : `'${term}'`;
    if (!terms.includes(token)) terms.push(token);
  };
  for (const term of analysis.terms) {
    if (term.kind === "stem") add(term.term, true);
  }
  for (const term of analysis.terms) {
    if (term.kind === "original") add(term.term, false);
  }
  for (const term of analysis.expanded) add(term, false);
  return terms.slice(0, 32).join(" | ");
}

async function fetchCandidates(query: string, analysis: QueryAnalysis, filters?: SearchFilters): Promise<SkillDoc[]> {
  const where = buildWhere(filters);
  const tsq = buildTsQuery(analysis);
  const normalized = analysis.normalized.slice(0, 300);
  const hasFuzzy = normalized.length >= 3;

  // ts_rank (not ts_rank_cd) keeps scoring cheap even with very long skill bodies.
  const ftsCte = tsq
    ? client`fts AS (
        SELECT s.id, ts_rank(s.search_vector, to_tsquery('simple', ${tsq})) AS fts_rank
        FROM skills s
        WHERE s.search_vector @@ to_tsquery('simple', ${tsq}) AND ${where}
        ORDER BY fts_rank DESC
        LIMIT 60
      )`
    : client`fts AS (SELECT NULL::uuid AS id WHERE false)`;

  // Fuzzy candidate generation only compares against the short name, which is
  // ~30x faster than searching the full metadata text and still catches typos.
  const fuzzyCte = hasFuzzy
    ? client`fuzzy AS (
        SELECT s.id, word_similarity(${normalized}, s.name) AS sim
        FROM skills s
        WHERE ${where}
        ORDER BY sim DESC, s.route_count DESC
        LIMIT 25
      )`
    : client`fuzzy AS (SELECT NULL::uuid AS id WHERE false)`;

  const popularCte = client`popular AS (
      SELECT s.id
      FROM skills s
      WHERE ${where}
      ORDER BY s.route_count DESC, s.updated_at DESC
      LIMIT 25
    )`;

  // Exact name/slug lookup keeps short or abbreviation-named skills (e.g. "PR")
  // in the candidate set even when long FTS queries rank them below the top 60.
  const nameTerms = [
    ...new Set(
      [...analysis.terms.map((t) => t.term), ...analysis.expanded]
        .map((term) => term.trim().toLowerCase())
        .filter((term) => term.length >= 2),
    ),
  ];
  const nameCte =
    nameTerms.length > 0
      ? client`name_match AS (
          SELECT s.id
          FROM skills s
          WHERE (lower(s.name) = ANY(${nameTerms}::text[]) OR lower(s.slug) = ANY(${nameTerms}::text[]))
            AND ${where}
          LIMIT 25
        )`
      : client`name_match AS (SELECT NULL::uuid AS id WHERE false)`;

  const rows = await client<RawSkillRow[]>`
    WITH ${ftsCte}, ${fuzzyCte}, ${popularCte}, ${nameCte},
    ids AS (
      SELECT id FROM fts
      UNION
      SELECT id FROM fuzzy
      UNION
      SELECT id FROM popular
      UNION
      SELECT id FROM name_match
    )
    SELECT ${SKILL_METADATA_COLUMNS}
    FROM skills s
    JOIN ids ON ids.id = s.id
  `;
  return rows.map(rawRowToSkillDoc);
}

interface PreparedCacheEntry {
  contentHash: string;
  prepared: PreparedSkill;
}

interface WarmState {
  started: boolean;
  running: boolean;
  revision: number | null;
  lastCheckAt: number;
  promise: Promise<void> | null;
}

const globalForSearch = globalThis as unknown as {
  __skilldeskPreparedCache?: Map<string, PreparedCacheEntry>;
  __skilldeskPreparedWarm?: WarmState;
};
const preparedCache = globalForSearch.__skilldeskPreparedCache ?? new Map<string, PreparedCacheEntry>();
globalForSearch.__skilldeskPreparedCache = preparedCache;
const warmState: WarmState =
  globalForSearch.__skilldeskPreparedWarm ?? { started: false, running: false, revision: null, lastCheckAt: 0, promise: null };
globalForSearch.__skilldeskPreparedWarm = warmState;

/**
 * Warms the per-skill prepared token sets once per library revision. The warm
 * pass loads full content (needed for the content token sets), but request-path
 * candidates only carry metadata; with a warm cache scoring stays identical
 * without transferring skill bodies from Postgres on every route.
 */
async function warmPreparedCache(): Promise<void> {
  if (warmState.running) return warmState.promise ?? Promise.resolve();
  warmState.running = true;
  warmState.promise = (async () => {
    try {
      const revision = await getLibraryRevision();
      if (warmState.revision === revision && preparedCache.size > 0) return;
      const rows = await client<RawSkillRow[]>`SELECT * FROM skills WHERE status = 'active' ORDER BY slug`;
      for (let i = 0; i < rows.length; i += 1) {
        getPreparedSkill(rawRowToSkillDoc(rows[i]));
        if (i % 50 === 49) await new Promise((resolve) => setImmediate(resolve));
      }
      warmState.revision = revision;
    } catch (error) {
      console.error("prepared cache warm failed", error instanceof Error ? error.message : error);
    } finally {
      warmState.running = false;
      warmState.promise = null;
    }
  })();
  return warmState.promise;
}

async function ensurePreparedCacheWarm(): Promise<void> {
  if (warmState.running) return warmState.promise ?? Promise.resolve();
  const now = Date.now();
  if (warmState.started && now - warmState.lastCheckAt < 10 * 60_000) return;
  const firstRun = !warmState.started || warmState.revision === null || preparedCache.size === 0;
  warmState.started = true;
  warmState.lastCheckAt = now;
  const run = warmPreparedCache();
  // The first warm pass must finish before scoring so every candidate is ranked
  // with the same content-token sets. Later revision checks run in the background.
  if (firstRun) await run;
  else void run;
}

/** Fire-and-forget warm trigger for health checks / worker startup. */
export function warmPreparedCacheInBackground(): void {
  void ensurePreparedCacheWarm();
}

/**
 * Preparing a skill tokenises its fields and builds trigram sets. That work is
 * cached per skill content hash; only the small mutable stats (route count,
 * feedback) are refreshed on every request.
 */
export function getPreparedSkill(doc: SkillDoc): PreparedSkill {
  const cached = preparedCache.get(doc.slug);
  if (cached && cached.contentHash === doc.contentHash) {
    return { ...cached.prepared, doc };
  }
  const prepared = prepareSkill(doc);
  preparedCache.set(doc.slug, { contentHash: doc.contentHash, prepared });
  if (preparedCache.size > 5000) {
    const oldest = preparedCache.keys().next().value;
    if (oldest && oldest !== doc.slug) preparedCache.delete(oldest);
  }
  return prepared;
}

export async function searchLibrary(params: SearchParams): Promise<SearchResponse> {
  const started = performance.now();
  const q = params.q.trim().slice(0, 600);
  const mode: SearchMode = params.mode ?? "hybrid";
  const limit = Math.min(200, Math.max(1, params.limit ?? 10));
  const offset = Math.max(0, params.offset ?? 0);
  const filters = normalizeFilters(params.filters);
  const analysis = analyzeQuery(q);
  if (!q) {
    return { query: q, mode, analysis, hits: [], totalRanked: 0, candidatesScored: 0, tookMs: 0 };
  }
  await ensurePreparedCacheWarm();
  const docs = await fetchCandidates(q, analysis, filters);
  const prepared = docs.map(getPreparedSkill);
  const ranked = searchPreparedSkills(prepared, q, { mode, limit: 500 }).hits.map((hit, index) => ({
    ...hit,
    rank: index + 1,
  }));
  const hits = ranked.slice(offset, offset + limit);
  return {
    query: q,
    mode,
    analysis,
    hits,
    totalRanked: ranked.length,
    candidatesScored: docs.length,
    tookMs: Math.round((performance.now() - started) * 10) / 10,
  };
}

export async function searchDocsInMemoryForTests(query: string, docs: SkillDoc[], limit = 10) {
  return searchPreparedSkills(docs.map(prepareSkill), query, { limit });
}

export async function getSkillBySlug(slug: string, options?: { includeArchived?: boolean }): Promise<SkillDoc | null> {
  const rows = await client<RawSkillRow[]>`
    SELECT * FROM skills WHERE slug = ${slug} ${options?.includeArchived ? client`` : client`AND status = 'active'`} LIMIT 1
  `;
  return rows[0] ? rawRowToSkillDoc(rows[0]) : null;
}

export async function getSkillBySlugAnyStatus(slug: string): Promise<SkillDoc | null> {
  const rows = await client<RawSkillRow[]>`SELECT * FROM skills WHERE slug = ${slug} LIMIT 1`;
  return rows[0] ? rawRowToSkillDoc(rows[0]) : null;
}

export async function getSkillDocsBySlugs(slugs: string[]): Promise<SkillDoc[]> {
  if (slugs.length === 0) return [];
  const rows = await client<RawSkillRow[]>`SELECT ${SKILL_METADATA_COLUMNS} FROM skills s WHERE s.slug = ANY(${slugs}::text[])`;
  return rows.map(rawRowToSkillDoc);
}

/** Fetch the body for a single skill only (used for the final route payload). */
export async function getSkillContentBySlug(slug: string): Promise<string> {
  const rows = await client<Array<{ content: string }>>`SELECT content FROM skills WHERE slug = ${slug} LIMIT 1`;
  return rows[0]?.content ?? "";
}

export async function loadActiveSkillDocs(limit = 5000): Promise<SkillDoc[]> {
  const rows = await client<RawSkillRow[]>`
    SELECT * FROM skills WHERE status = 'active' ORDER BY route_count DESC, name ASC LIMIT ${limit}
  `;
  return rows.map(rawRowToSkillDoc);
}

export async function loadActivePreparedSkills(limit = 5000): Promise<PreparedSkill[]> {
  const docs = await loadActiveSkillDocs(limit);
  return docs.map(prepareSkill);
}

export async function countActiveSkills(): Promise<number> {
  const [row] = await client<Array<{ count: number }>>`SELECT count(*)::int AS count FROM skills WHERE status = 'active'`;
  return row?.count ?? 0;
}

export interface FacetBucket {
  value: string;
  count: number;
}

export interface LibraryFacets {
  taskTypes: FacetBucket[];
  domains: FacetBucket[];
  tags: FacetBucket[];
  tools: FacetBucket[];
  risks: FacetBucket[];
}

export async function getLibraryFacets(): Promise<LibraryFacets> {
  const [taskTypes, domains, tags, tools, risks] = await Promise.all([
    client<FacetBucket[]>`SELECT category AS value, count(*)::int AS count FROM skills WHERE status = 'active' GROUP BY category ORDER BY count DESC, value ASC`,
    client<FacetBucket[]>`SELECT domain AS value, count(*)::int AS count FROM skills WHERE status = 'active' GROUP BY domain ORDER BY count DESC, value ASC`,
    client<FacetBucket[]>`SELECT tag AS value, count(*)::int AS count FROM skills, unnest(tags) AS tag WHERE status = 'active' GROUP BY tag ORDER BY count DESC, value ASC LIMIT 40`,
    client<FacetBucket[]>`SELECT tool AS value, count(*)::int AS count FROM skills, unnest(tools) AS tool WHERE status = 'active' GROUP BY tool ORDER BY count DESC, value ASC LIMIT 30`,
    client<FacetBucket[]>`SELECT risk_level::text AS value, count(*)::int AS count FROM skills WHERE status = 'active' GROUP BY risk_level ORDER BY value ASC`,
  ]);
  return {
    taskTypes: taskTypes.map((r) => ({ value: r.value, count: Number(r.count) })),
    domains: domains.map((r) => ({ value: r.value, count: Number(r.count) })),
    tags: tags.map((r) => ({ value: r.value, count: Number(r.count) })),
    tools: tools.map((r) => ({ value: r.value, count: Number(r.count) })),
    risks: risks.map((r) => ({ value: r.value, count: Number(r.count) })),
  };
}

export interface BrowseParams {
  filters?: SearchFilters;
  limit?: number;
  offset?: number;
  sort?: "popular" | "name" | "recent";
}

export async function browseSkills(params: BrowseParams = {}): Promise<{ docs: SkillDoc[]; total: number }> {
  const filters = normalizeFilters(params.filters);
  const where = buildWhere(filters);
  const limit = Math.min(60, Math.max(1, params.limit ?? 12));
  const offset = Math.max(0, params.offset ?? 0);
  const orderBy =
    params.sort === "name"
      ? client`s.name ASC`
      : params.sort === "recent"
        ? client`s.updated_at DESC, s.name ASC`
        : client`case when s.name like '/%' then 1 else 0 end, s.route_count DESC, s.feedback_count DESC, s.quality_score DESC, s.name ASC`;
  const [rows, countRows] = await Promise.all([
    client<RawSkillRow[]>`SELECT ${SKILL_METADATA_COLUMNS} FROM skills s WHERE ${where} ORDER BY ${orderBy} LIMIT ${limit} OFFSET ${offset}`,
    client<Array<{ count: number }>>`SELECT count(*)::int AS count FROM skills s WHERE ${where}`,
  ]);
  return { docs: rows.map(rawRowToSkillDoc), total: countRows[0]?.count ?? 0 };
}

/** Helper used by in-memory / script contexts where only a subset should be searched. */
export function searchPrepared(prepared: PreparedSkill[], query: string, mode: SearchMode, limit: number) {
  return searchPreparedSkills(filterPrepared(prepared), query, { mode, limit });
}
