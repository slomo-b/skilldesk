import { authenticateApiKey, checkRateLimit, rateLimitHeaders, touchApiKey } from "@/lib/api-keys";
import { apiError, apiJson } from "@/lib/http";
import { TrainingInProgressError, trainDecisionModel } from "@/lib/model/trainer";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function POST(request: Request) {
  const auth = await authenticateApiKey(request, "manage");
  if (!auth.ok) return auth.response;
  const limitResult = checkRateLimit(`train:${auth.key.id}`, 10);
  if (!limitResult.allowed) {
    return apiError(429, "rate_limited", "Zu viele Trainingsanfragen. Bitte später erneut versuchen.", {
      retryAfterSeconds: limitResult.retryAfterSeconds,
    });
  }
  void touchApiKey(auth.key.id).catch(() => undefined);
  try {
    const trigger = new URL(request.url).searchParams.get("trigger") === "feedback" ? "feedback" : "api";
    const trained = await trainDecisionModel({ trigger });
    return apiJson(
      { ok: true, ...trained, active: true },
      { headers: rateLimitHeaders(limitResult) },
    );
  } catch (error) {
    if (error instanceof TrainingInProgressError) {
      return apiError(409, "training_in_progress", "Es läuft bereits ein Trainingslauf.");
    }
    console.error("api training failed", error instanceof Error ? error.message : error);
    return apiError(500, "training_failed", "Das Training ist fehlgeschlagen. Details stehen im Trainingsprotokoll.");
  }
}
