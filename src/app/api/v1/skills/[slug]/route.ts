import { z } from "zod";

import { authenticateApiKey, checkRateLimit, rateLimitHeaders, touchApiKey } from "@/lib/api-keys";
import { apiError, apiJson, readJsonBody, zodDetails } from "@/lib/http";
import { serializeSkillFull, serializeSkillSummary } from "@/lib/serializers";
import { SKILL_LIMITS, SkillFormatError, parseSkillJson, parseSkillMarkdown, setSkillStatus, upsertSkill } from "@/lib/skills";
import { getSkillBySlug, getSkillBySlugAnyStatus } from "@/lib/search";
import { skillRowToDoc } from "@/lib/search-core";
import { isPlatformWorkspace } from "@/lib/workspaces";

export const dynamic = "force-dynamic";

const SLUG_RE = /^[a-z0-9][a-z0-9-]{1,79}$/;

async function slugFromContext(context: { params: Promise<{ slug: string }> }): Promise<string | null> {
  const { slug } = await context.params;
  return SLUG_RE.test(slug) ? slug : null;
}

export async function GET(request: Request, context: { params: Promise<{ slug: string }> }) {
  const auth = await authenticateApiKey(request, "read");
  if (!auth.ok) return auth.response;
  const slug = await slugFromContext(context);
  if (!slug) return apiError(422, "validation_error", "Invalid skill slug.");
  const limitResult = await checkRateLimit(`skills:${auth.key.id}`, auth.key.rateLimitPerMin);
  if (!limitResult.allowed) {
    return apiError(429, "rate_limited", "Rate limit reached.", { retryAfterSeconds: limitResult.retryAfterSeconds });
  }
  void touchApiKey(auth.key.id).catch(() => undefined);
  const includeArchived = new URL(request.url).searchParams.get("includeArchived") === "true";
  const doc = includeArchived ? await getSkillBySlugAnyStatus(slug) : await getSkillBySlug(slug);
  if (!doc) return apiError(404, "not_found", `Skill "${slug}" was not found.`);
  return apiJson(serializeSkillFull(doc, true), { headers: rateLimitHeaders(limitResult) });
}

const markdownEnvelopeSchema = z.object({ markdown: z.string().min(20).max(SKILL_LIMITS.maxMarkdownBytes) });

export async function PUT(request: Request, context: { params: Promise<{ slug: string }> }) {
  const auth = await authenticateApiKey(request, "ingest");
  if (!auth.ok) return auth.response;
  if (!(await isPlatformWorkspace(auth.key.workspaceId))) {
    return apiError(403, "platform_scope_required", "Skill ingestion is reserved for the platform admin workspace.");
  }
  const slug = await slugFromContext(context);
  if (!slug) return apiError(422, "validation_error", "Invalid skill slug.");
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
    const { skill, created } = await upsertSkill({ ...input, slug, source: "api" }, { audit: true, userId: null });
    return apiJson(
      { created, replaced: true, skill: serializeSkillSummary(skillRowToDoc(skill)), indexed: true },
      { status: created ? 201 : 200, headers: rateLimitHeaders(limitResult) },
    );
  } catch (error) {
    if (error instanceof SkillFormatError) return apiError(422, "invalid_skill", error.message, error.issues);
    console.error("skill replace failed", error instanceof Error ? error.message : error);
    return apiError(500, "upsert_failed", "Skill could not be saved.");
  }
}

export async function DELETE(request: Request, context: { params: Promise<{ slug: string }> }) {
  const auth = await authenticateApiKey(request, "ingest");
  if (!auth.ok) return auth.response;
  if (!(await isPlatformWorkspace(auth.key.workspaceId))) {
    return apiError(403, "platform_scope_required", "Skill management is reserved for the platform admin workspace.");
  }
  const slug = await slugFromContext(context);
  if (!slug) return apiError(422, "validation_error", "Invalid skill slug.");
  const limitResult = await checkRateLimit(`ingest:${auth.key.id}`, auth.key.rateLimitPerMin);
  if (!limitResult.allowed) {
    return apiError(429, "rate_limited", "Rate limit reached.", { retryAfterSeconds: limitResult.retryAfterSeconds });
  }
  void touchApiKey(auth.key.id).catch(() => undefined);
  const updated = await setSkillStatus(slug, "archived", null);
  if (!updated) return apiError(404, "not_found", `Skill "${slug}" was not found.`);
  return apiJson({ archived: true, slug }, { headers: rateLimitHeaders(limitResult) });
}
