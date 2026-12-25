import { authenticateApiKey, checkRateLimit, rateLimitHeaders, touchApiKey } from "@/lib/api-keys";
import { apiError, apiJson } from "@/lib/http";
import { TrainingInProgressError, trainDecisionModel } from "@/lib/model/trainer";
import { isPlatformWorkspace } from "@/lib/workspaces";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function POST(request: Request) {
  const auth = await authenticateApiKey(request, "manage");
  if (!auth.ok) return auth.response;
  if (!(await isPlatformWorkspace(auth.key.workspaceId))) {
    return apiError(403, "platform_scope_required", "Model training is reserved for the platform admin workspace.");
  }
  const limitResult = await checkRateLimit(`train:${auth.key.id}`, 10);
  if (!limitResult.allowed) {
    return apiError(429, "rate_limited", "Too many training requests. Try again later.", { retryAfterSeconds: limitResult.retryAfterSeconds });
  }
  void touchApiKey(auth.key.id).catch(() => undefined);
  try {
    const trigger = new URL(request.url).searchParams.get("trigger") === "feedback" ? "feedback" : "api";
    const trained = await trainDecisionModel({ trigger, reason: "manual via API" });
    return apiJson(
      { ok: true, ...trained, active: trained.activated, rejected: !trained.activated },
      { headers: rateLimitHeaders(limitResult) },
    );
  } catch (error) {
    if (error instanceof TrainingInProgressError) return apiError(409, "training_in_progress", "A training run is already in progress.");
    console.error("api training failed", error instanceof Error ? error.message : error);
    return apiError(500, "training_failed", "Training failed. Details are in the training history.");
  }
}
