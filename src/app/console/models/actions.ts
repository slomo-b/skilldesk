"use server";

import { revalidatePath } from "next/cache";

import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { isTrainingRunning, trainDecisionModel } from "@/lib/model/trainer";
import { auditLogs } from "@/lib/schema";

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
  const user = await requireAdmin();
  if (isTrainingRunning()) {
    return { error: "Es läuft bereits ein Trainingslauf. Bitte warte, bis er abgeschlossen ist." };
  }
  void trainDecisionModel({ trigger: "manual" }).catch((error) => {
    console.error("background training failed", error instanceof Error ? error.message : error);
  });
  // Give the trainer a moment to insert its training_runs row so the UI can show live progress.
  await new Promise((resolve) => setTimeout(resolve, 450));
  await db.insert(auditLogs).values({
    userId: user.id,
    action: "model.train.start",
    entity: "model",
    entityId: null,
    metadata: { trigger: "manual", startedBy: user.email },
  });
  revalidatePath("/console/models");
  revalidatePath("/console");
  return { ok: true, message: "Training gestartet. Der Fortschritt aktualisiert sich automatisch." };
}
