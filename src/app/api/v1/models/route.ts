import { desc, eq } from "drizzle-orm";

import { authenticateApiKey, checkRateLimit, rateLimitHeaders } from "@/lib/api-keys";
import { db } from "@/lib/db";
import { apiError, apiJson } from "@/lib/http";
import { models } from "@/lib/schema";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await authenticateApiKey(request, "read");
  if (!auth.ok) return auth.response;
  const limitResult = checkRateLimit(`models:${auth.key.id}`, auth.key.rateLimitPerMin);
  if (!limitResult.allowed) {
    return apiError(429, "rate_limited", "Rate-Limit erreicht.", { retryAfterSeconds: limitResult.retryAfterSeconds });
  }
  const rows = await db
    .select({
      id: models.id,
      version: models.version,
      kind: models.kind,
      status: models.status,
      skillCount: models.skillCount,
      classCount: models.classCount,
      feedbackExamples: models.feedbackExamples,
      sizeBytes: models.sizeBytes,
      metrics: models.metrics,
      libraryRevision: models.libraryRevision,
      activatedAt: models.activatedAt,
      createdAt: models.createdAt,
    })
    .from(models)
    .orderBy(desc(models.createdAt))
    .limit(10);
  const active = rows.find((row) => row.status === "active") ?? null;
  const current = await db.query.appState.findFirst({ where: (t, { eq: eqFn }) => eqFn(t.key, "library_revision") });
  const libraryRevision = typeof current?.value === "number" ? current.value : 0;
  return apiJson(
    {
      active: active
        ? {
            ...active,
            stale: active.libraryRevision !== libraryRevision,
            thresholdsNote: "Konfidenzschwellen sind im Modell-Artefakt gespeichert.",
          }
        : null,
      libraryRevision,
      recent: rows,
    },
    { headers: rateLimitHeaders(limitResult) },
  );
}

export const runtime = "nodejs";
void eq;
