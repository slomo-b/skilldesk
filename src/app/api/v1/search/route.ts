import { authenticateApiKey, checkRateLimit, rateLimitHeaders, touchApiKey } from "@/lib/api-keys";
import { apiError, apiJson } from "@/lib/http";
import type { RiskLevel } from "@/lib/schema";
import type { SearchFilters, SearchMode } from "@/lib/search-core";
import { searchLibrary } from "@/lib/search";

export const dynamic = "force-dynamic";

const RISKS: RiskLevel[] = ["low", "medium", "high"];

export async function GET(request: Request) {
  const auth = await authenticateApiKey(request, "search");
  if (!auth.ok) return auth.response;
  const limit = checkRateLimit(`search:${auth.key.id}`, auth.key.rateLimitPerMin);
  if (!limit.allowed) {
    return apiError(429, "rate_limited", "Rate-Limit erreicht. Bitte später erneut versuchen.", {
      retryAfterSeconds: limit.retryAfterSeconds,
    });
  }
  const url = new URL(request.url);
  const q = (url.searchParams.get("q") ?? "").trim();
  if (q.length < 2) return apiError(422, "validation_error", "Query-Parameter `q` fehlt oder ist zu kurz.");
  if (q.length > 600) return apiError(422, "validation_error", "Query-Parameter `q` ist zu lang (maximal 600 Zeichen).");
  const modeRaw = url.searchParams.get("mode") ?? "hybrid";
  if (!["hybrid", "keyword", "semantic"].includes(modeRaw)) {
    return apiError(422, "validation_error", "mode muss hybrid, keyword oder semantic sein.");
  }
  const mode = modeRaw as SearchMode;
  const limitParam = Number(url.searchParams.get("limit") ?? "8");
  const offsetParam = Number(url.searchParams.get("offset") ?? "0");
  const limitValue = Number.isFinite(limitParam) ? Math.min(30, Math.max(1, Math.trunc(limitParam))) : 8;
  const offset = Number.isFinite(offsetParam) ? Math.max(0, Math.trunc(offsetParam)) : 0;

  const filters: SearchFilters = {};
  const category = url.searchParams.get("category")?.trim();
  if (category) filters.category = category;
  const tag = url.searchParams.get("tag")?.trim();
  if (tag) filters.tags = [tag];
  const tool = url.searchParams.get("tool")?.trim();
  if (tool) filters.tools = [tool];
  const risks = (url.searchParams.get("risk") ?? "")
    .split(",")
    .map((r) => r.trim())
    .filter((r): r is RiskLevel => (RISKS as string[]).includes(r));
  if (risks.length > 0) filters.risks = risks;

  void touchApiKey(auth.key.id).catch(() => undefined);
  try {
    const response = await searchLibrary({ q, limit: limitValue, offset, mode, filters });
    const body = {
      query: response.query,
      mode: response.mode,
      tookMs: response.tookMs,
      total: response.totalRanked,
      candidatesScored: response.candidatesScored,
      interpreted: {
        language: response.analysis.language,
        tokens: response.analysis.tokens,
        concepts: response.analysis.concepts,
      },
      results: response.hits.map((hit) => ({
        rank: hit.rank,
        slug: hit.doc.slug,
        name: hit.doc.name,
        summary: hit.doc.summary,
        category: hit.doc.category,
        tags: hit.doc.tags,
        tools: hit.doc.tools,
        riskLevel: hit.doc.riskLevel,
        source: hit.doc.source,
        sourceRepo: hit.doc.sourceRepo,
        sourceUrl: hit.doc.sourceUrl,
        license: hit.doc.license,
        score: roundScore(hit.score.retrievalScore),
        scores: {
          retrieval: roundScore(hit.score.retrievalScore),
          lexical: roundScore(hit.score.lexicalScore),
          trigger: roundScore(hit.score.triggerScore),
          concept: roundScore(hit.score.conceptScore),
          fuzzy: roundScore(hit.score.fuzzyScore),
          name: roundScore(hit.score.nameScore),
          tagTool: roundScore(hit.score.tagToolScore),
        },
        matchedFields: hit.score.matchedFields,
        matchedTerms: hit.score.matchedTerms,
      })),
    };
    return apiJson(body, { headers: rateLimitHeaders(limit) });
  } catch (error) {
    console.error("search failed", error instanceof Error ? error.message : error);
    return apiError(500, "search_failed", "Die Suche ist fehlgeschlagen. Bitte später erneut versuchen.");
  }
}

function roundScore(value: number): number {
  return Math.round(value * 10000) / 10000;
}
