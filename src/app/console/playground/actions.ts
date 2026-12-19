"use server";

import { revalidatePath } from "next/cache";

import { requireUser } from "@/lib/auth";
import { submitRouteFeedback } from "@/lib/routing";

export interface PlaygroundFeedbackState {
  ok?: boolean;
  label?: string;
  message?: string;
  error?: string;
}

export async function playgroundFeedbackAction(
  _prev: PlaygroundFeedbackState,
  formData: FormData,
): Promise<PlaygroundFeedbackState> {
  await requireUser();
  const routeId = String(formData.get("routeId") ?? "");
  const helpful = String(formData.get("helpful") ?? "") === "1";
  if (!routeId) return { error: "Route-ID fehlt." };
  const result = await submitRouteFeedback({ routeId, helpful });
  if (!result.ok) return { error: result.message };
  revalidatePath("/console/playground");
  revalidatePath("/console/activity");
  revalidatePath("/console");
  return {
    ok: true,
    label: result.feedback,
    message: result.feedback === "helpful" ? "Danke! Positives Feedback fliesst ins nächste Training ein." : "Danke! Die Korrektur wird beim nächsten Training berücksichtigt.",
  };
}
