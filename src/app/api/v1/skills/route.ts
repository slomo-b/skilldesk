import { z } from "zod";

import { authenticateApiKey, checkRateLimit, rateLimitHeaders, touchApiKey } from "@/lib/api-keys";
import { apiError, apiJson, readJsonBody, zodDetails } from "@/lib/http";
import type { RiskLevel } from "@/lib/schema";
import { serializeSkillSummary } from "@/lib/serializers";
import { SKILL_LIMITS, SkillFormatError, parseSkillJson, parseSkillMarkdown, upsertSkill } from "@/lib/skills";
import type { SearchFilters } from "@/lib/search-core";
import { browseSkills, searchLibrary } from "@/lib/search";
import { skillRowToDoc } from "@/lib/search-core";
import { isPlatformWorkspace } from "@/lib/workspaces";

export const dynamic = "force-dynamic";

const RISKS: RiskLevel[] = ["low", "medium", "high"];

function parseFilters(url: URL): SearchFilters {
  const filters: SearchFilters = {};
  const category = url.searchParams.get("category")?.trim();
  if (category) filters.category = category;
  const domain = url.searchParams.get("domain")?.trim();
  if (domain) filters.domain = domain;
  const tag = url.searchParams.get("tag")?.trim();
  if (tag) filters.tags = [tag];
  const tool = url.searchParams.get("tool")?.trim();
  if (tool) filters.tools = [tool];
  const risk = url.searchParams.get("risk")?.trim();
  if (risk && (RISKS as string[]).includes(risk)) filters.risks = [risk as RiskLevel];
  return filters;
}

export async function GET(request: Request) {
  const auth = await authenticateApiKey(request, "read");
  if (!auth.ok) return auth.response;
  const limitResult = await checkRateLimit(`skills:${auth.key.id}`, auth.key.rateLimitPerMin);
  if (!limitResult.allowed) {
    return apiError(429, "rate_limited", "Rate limit reached.", { retryAfterSeconds: limitResult.retryAfterSeconds });
  }
  const url = new URL(request.url);
  const q = (url.searchParams.get("q") ?? "").trim();
  const limitParam = Number(url.searchParams.get("limit") ?? "20");
  const offsetParam = Number(url.searchParams.get("offset") ?? "0");
  const limit = Number.isFinite(limitParam) ? Math.min(50, Math.max(1, Math.trunc(limitParam))) : 20;
  const offset = Number.isFinite(offsetParam) ? Math.max(0, Math.trunc(offsetParam)) : 0;
  const filters = parseFilters(url);
  void touchApiKey(auth.key.id).catch(() => undefined);
  try {
    if (q.length >= 2) {
      const response = await searchLibrary({ q, limit, offset, filters });
      return apiJson(
        {
          query: q,
          total: response.totalRanked,
          limit,
          offset,
          results: response.hits.map((hit) => ({
            ...serializeSkillSummary(hit.doc),
            score: Math.round(hit.score.retrievalScore * 10000) / 10000,
            matchedFields: hit.score.matchedFields,
          })),
        },
        { headers: rateLimitHeaders(limitResult) },
      );
    }
    const sortRaw = url.searchParams.get("sort");
    const sort = sortRaw === "name" || sortRaw === "recent" ? sortRaw : "popular";
    const { docs, total } = await browseSkills({ filters, limit, offset, sort });
    return apiJson({ total, limit, offset, results: docs.map(serializeSkillSummary) }, { headers: rateLimitHeaders(limitResult) });
  } catch (error) {
    console.error("skill list failed", error instanceof Error ? error.message : error);
    return apiError(500, "list_failed", "Skills could not be loaded.");
  }
}

const markdownEnvelopeSchema = z.object({ markdown: z.string().min(20).max(SKILL_LIMITS.maxMarkdownBytes) });

export async function POST(request: Request) {
  const auth = await authenticateApiKey(request, "ingest");
  if (!auth.ok) return auth.response;
  if (!(await isPlatformWorkspace(auth.key.workspaceId))) {
    return apiError(403, "platform_scope_required", "Skill ingestion is reserved for the platform admin workspace.");
  }
  const limitResult = await checkRateLimit(`ingest:${auth.key.id}`, auth.key.rateLimitPerMin);
  if (!limitResult.allowed) {
    return apiError(429, "rate_limited", "Rate limit reached.", { retryAfterSeconds: limitResult.retryAfterSeconds });
  }
  const body = await readJsonBody(request, SKILL_LIMITS.maxMarkdownBytes + 16 * 1024);
  if (!body.ok) return body.response;
  void touchApiKey(auth.key.id).catch(() => undefined);
  try {
    let input;
    const envelope = markdownEnvelopeSchema.safeParse(body.value);
    if (envelope.success) {
      input = parseSkillMarkdown(envelope.data.markdown);
    } else if (body.value && typeof body.value === "object" && typeof (body.value as Record<string, unknown>).markdown === "string") {
      return apiError(422, "validation_error", "markdown is invalid.", zodDetails(envelope.error));
    } else {
      input = parseSkillJson(body.value);
    }
    const { skill, created } = await upsertSkill({ ...input, source: "api" }, { audit: true, userId: null });
    return apiJson(
      { created, skill: serializeSkillSummary(skillRowToDoc(skill)), indexed: true },
      { status: created ? 201 : 200, headers: rateLimitHeaders(limitResult) },
    );
  } catch (error) {
    if (error instanceof SkillFormatError) return apiError(422, "invalid_skill", error.message, error.issues);
    console.error("skill upsert failed", error instanceof Error ? error.message : error);
    return apiError(500, "upsert_failed", "Skill could not be saved.");
  }
}
