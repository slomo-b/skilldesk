import { client, setAppState } from "@/lib/db";
import { apiError, apiJson } from "@/lib/http";
import { TrainingInProgressError, trainDecisionModel } from "@/lib/model/trainer";
import { getActiveModelSummary } from "@/lib/queries";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

function authorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  return request.headers.get("authorization") === `Bearer ${secret}`;
}

async function runMaintenance() {
  const started = Date.now();
  const retentionDaysRaw = Number(process.env.ACTIVITY_RETENTION_DAYS ?? 90);
  const retentionDays = Number.isFinite(retentionDaysRaw) ? Math.min(3650, Math.max(1, Math.trunc(retentionDaysRaw))) : 90;

  const deleted = await client`DELETE FROM route_events WHERE created_at < now() - (${retentionDays} * interval '1 day')`;
  const prunedEvents = Number(deleted.count ?? 0);
  const expiredCache = await client`DELETE FROM route_cache WHERE expires_at < now()`;
  const prunedCache = Number(expiredCache.count ?? 0);

  const activeModel = await getActiveModelSummary();
  const thresholdRaw = Number(process.env.AUTO_RETRAIN_FEEDBACK_THRESHOLD ?? 25);
  const threshold = Number.isFinite(thresholdRaw) ? Math.max(1, Math.trunc(thresholdRaw)) : 25;
  const autoRetrainEnabled = process.env.AUTO_RETRAIN !== "false";

  let feedbackSinceActive = 0;
  if (activeModel) {
    const since = activeModel.activatedAt ?? activeModel.createdAt;
    const rows = await client<Array<{ count: number }>>`
      SELECT count(*)::int AS count FROM skill_feedback WHERE created_at > ${since.toISOString()}::timestamptz
    `;
    feedbackSinceActive = rows[0]?.count ?? 0;
  }

  let retrain: { ran: boolean; reason: string; version?: string; error?: string } = { ran: false, reason: "auto-retrain disabled" };
  if (!autoRetrainEnabled) {
    retrain = { ran: false, reason: "AUTO_RETRAIN=false" };
  } else if (!activeModel) {
    retrain = { ran: false, reason: "no active model yet" };
  } else if (feedbackSinceActive < threshold) {
    retrain = { ran: false, reason: `only ${feedbackSinceActive}/${threshold} new feedback events since last training` };
  } else {
    try {
      const trained = await trainDecisionModel({ trigger: "cron" });
      retrain = { ran: true, reason: `${feedbackSinceActive} new feedback events`, version: trained.version };
    } catch (error) {
      retrain = { ran: false, reason: "training failed or already running", error: error instanceof TrainingInProgressError ? "training_in_progress" : "training_failed" };
      console.error("cron auto-retrain failed", error instanceof Error ? error.message : error);
    }
  }

  await setAppState("last_maintenance", { at: new Date().toISOString(), prunedEvents, prunedCache, retentionDays, feedbackSinceActive, autoRetrain: retrain });
  const latestModel = retrain.ran ? await getActiveModelSummary() : activeModel;
  return apiJson({
    ok: true,
    prunedEvents,
    prunedCache,
    retentionDays,
    activeModel: latestModel ? { version: latestModel.version, skillCount: latestModel.skillCount } : null,
    feedbackSinceActive,
    autoRetrainThreshold: threshold,
    autoRetrain: retrain,
    tookMs: Date.now() - started,
  });
}

export async function GET(request: Request) {
  if (!authorized(request)) return apiError(401, "unauthorized", "Missing or invalid cron secret.");
  try {
    return await runMaintenance();
  } catch (error) {
    console.error("maintenance cron failed", error instanceof Error ? error.message : error);
    return apiError(500, "maintenance_failed", "Maintenance failed.");
  }
}

export async function POST(request: Request) {
  return GET(request);
}
