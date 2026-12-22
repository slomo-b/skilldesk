"use server";

import { revalidatePath } from "next/cache";

import { db } from "@/lib/db";
import { isTrainingRunning, trainDecisionModel } from "@/lib/model/trainer";
import { auditLogs } from "@/lib/schema";
import { requireWorkspace } from "@/lib/workspaces";

export interface StartTrainingState {
  ok?: boolean;
  message?: string;
  error?: string;
}

/**
 * Starts training in the background so the request returns immediately and
 * proxies do not time out on large libraries. The training lock is acquired
 * synchronously before the first await inside trainDecisionModel().
 */
export async function startTrainingAction(_prev: StartTrainingState, _formData: FormData): Promise<StartTrainingState> {
  void _prev;
  void _formData;
  const { user, workspace } = await requireWorkspace();
  if (user.role !== "admin" || !workspace.isPlatform) {
    return { error: "Model training is restricted to the platform admin workspace." };
  }
  if (isTrainingRunning()) {
    return { error: "A training run is already in progress. Wait until it finishes." };
  }
  void trainDecisionModel({ trigger: "manual", reason: "manual via console" }).catch((error) => {
    console.error("background training failed", error instanceof Error ? error.message : error);
  });
  // Give the trainer a moment to insert its training_runs row so the UI can show live progress.
  await new Promise((resolve) => setTimeout(resolve, 450));
  await db.insert(auditLogs).values({
    userId: user.id,
    action: "model.train.start",
    entity: "model",
    entityId: null,
    metadata: { trigger: "manual", startedBy: user.email, workspaceId: workspace.id },
  });
  revalidatePath("/console/models");
  revalidatePath("/console");
  return { ok: true, message: "Training started. Progress updates automatically." };
}
