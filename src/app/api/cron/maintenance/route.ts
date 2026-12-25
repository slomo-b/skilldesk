import { client, setAppState } from "@/lib/db";
import { apiError, apiJson } from "@/lib/http";
import { getAutoRetrainConfig, runSchedulerCheck } from "@/lib/model/scheduler";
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
  const staleRateLimits = await client`DELETE FROM rate_limit_windows WHERE window_start < now() - interval '1 day'`;
  const prunedRateLimits = Number(staleRateLimits.count ?? 0);

  // The daily maintenance task also runs one scheduler check, so libraries or
  // feedback that arrive overnight are picked up even if the frequent model
  // cron is not configured yet.
  const config = getAutoRetrainConfig();
  const scheduled = await runSchedulerCheck();
  const feedbackSinceActive = scheduled.evaluation.details.feedbackSinceActive;
  const retrain = scheduled.ran
    ? {
        ran: true,
        reason: scheduled.reason,
        version: scheduled.version,
        activated: scheduled.activated,
        gate: scheduled.gate,
      }
    : {
        ran: false,
        reason: scheduled.reason,
        skipped: scheduled.skipped ?? false,
        busy: scheduled.busy ?? false,
        failed: scheduled.failed ?? false,
        error: scheduled.error,
      };

  await setAppState("last_maintenance", {
    at: new Date().toISOString(),
    prunedEvents,
    prunedCache,
    prunedRateLimits,
    retentionDays,
    feedbackSinceActive,
    autoRetrain: config,
    retrain,
  });
  const activeModel = await getActiveModelSummary();
  return apiJson({
    ok: true,
    prunedEvents,
    prunedCache,
    prunedRateLimits,
    retentionDays,
    activeModel: activeModel ? { version: activeModel.version, skillCount: activeModel.skillCount } : null,
    feedbackSinceActive,
    autoRetrainThreshold: config.feedbackThreshold,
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
