import { NextResponse } from "next/server";

import { pingDatabase } from "@/lib/db";
import { warmEmbeddingRuntime } from "@/lib/embeddings";
import { getActiveModel } from "@/lib/model/store";
import { getActiveModelSummary } from "@/lib/queries";
import { countActiveSkills, warmPreparedCacheInBackground } from "@/lib/search";

export const dynamic = "force-dynamic";

export async function GET() {
  const started = Date.now();
  try {
    const dbOk = await pingDatabase();
    if (!dbOk) throw new Error("database unreachable");
    // Warm the prepared-skill cache and compiled decision model in each worker
    // as soon as health checks / the server launcher hit the endpoint.
    warmPreparedCacheInBackground();
    void getActiveModel().catch(() => undefined);
    warmEmbeddingRuntime();
    const [skills, model] = await Promise.all([countActiveSkills(), getActiveModelSummary()]);
    return NextResponse.json(
      {
        status: "ok",
        service: "skilldesk",
        database: "ok",
        skills,
        model: model ? { version: model.version, active: true, skillCount: model.skillCount } : null,
        uptimeSeconds: Math.round(process.uptime()),
        tookMs: Date.now() - started,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("health check failed", error instanceof Error ? error.message : error);
    return NextResponse.json(
      { status: "degraded", service: "skilldesk", database: "error", skills: 0, model: null, tookMs: Date.now() - started },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
