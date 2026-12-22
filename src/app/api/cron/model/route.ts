import { apiError, apiJson } from "@/lib/http";
import { getModelAutomationStatus, runSchedulerCheck } from "@/lib/model/scheduler";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

function authorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  return request.headers.get("authorization") === `Bearer ${secret}`;
}

async function handle(request: Request) {
  if (!authorized(request)) return apiError(401, "unauthorized", "Missing or invalid cron secret.");
  const url = new URL(request.url);
  const force = url.searchParams.get("force") === "1" || url.searchParams.get("force") === "true";
  try {
    const result = await runSchedulerCheck({ force, trigger: force ? "cron_force" : undefined, reason: force ? "Forced retrain via /api/cron/model" : undefined });
    const status = await getModelAutomationStatus();
    return apiJson(
      {
        ok: !result.failed,
        ...result,
        status: {
          activeVersion: status.evaluation.details.activeVersion,
          eligible: status.evaluation.eligible,
          nextTrigger: status.evaluation.trigger,
          reason: status.evaluation.reason,
          feedbackSinceActive: status.evaluation.details.feedbackSinceActive,
          correctionsSinceActive: status.evaluation.details.correctionsSinceActive,
          libraryRevision: status.evaluation.details.libraryRevision,
          modelRevision: status.evaluation.details.modelRevision,
        },
      },
      { status: result.failed ? 500 : 200 },
    );
  } catch (error) {
    console.error("model cron failed", error instanceof Error ? error.message : error);
    return apiError(500, "model_cron_failed", "Model scheduler failed.");
  }
}

export async function GET(request: Request) {
  return handle(request);
}

export async function POST(request: Request) {
  return handle(request);
}
