"use server";

import { revalidatePath } from "next/cache";

import { submitRouteFeedback } from "@/lib/routing";
import type { FeedbackOutcome } from "@/lib/schema";
import { requireWorkspace } from "@/lib/workspaces";

export interface PlaygroundFeedbackState {
  ok?: boolean;
  outcome?: string;
  message?: string;
  error?: string;
}

const OUTCOMES: FeedbackOutcome[] = ["solved", "partially_solved", "not_solved", "abandoned"];

const MESSAGES: Record<FeedbackOutcome, string> = {
  solved: "Recorded as solved. This outcome strengthens the skill's quality score and training data.",
  partially_solved: "Recorded as partially solved. It will be weighted as a partial success in training.",
  not_solved: "Recorded as not solved. Negative signals help the reranker avoid this mistake.",
  abandoned: "Recorded as abandoned. The outcome count is kept for quality statistics.",
};

export async function playgroundFeedbackAction(
  _prev: PlaygroundFeedbackState,
  formData: FormData,
): Promise<PlaygroundFeedbackState> {
  const { workspace } = await requireWorkspace();
  const routeId = String(formData.get("routeId") ?? "");
  const rawOutcome = String(formData.get("outcome") ?? "");
  if (!routeId) return { error: "Route ID is missing." };
  if (!OUTCOMES.includes(rawOutcome as FeedbackOutcome)) return { error: "Choose a valid outcome." };
  const outcome = rawOutcome as FeedbackOutcome;
  const defaultRating: Record<FeedbackOutcome, number> = { solved: 5, partially_solved: 3, not_solved: 2, abandoned: 1 };
  const ratingRaw = Number(formData.get("helpfulness"));
  const helpfulness = Number.isFinite(ratingRaw) && ratingRaw >= 1 && ratingRaw <= 5 ? Math.round(ratingRaw) : defaultRating[outcome];
  const note = String(formData.get("note") ?? "").trim() || undefined;
  const correctSkillSlug = String(formData.get("correctSkillSlug") ?? "").trim() || undefined;
  const result = await submitRouteFeedback({
    routeId,
    workspaceId: workspace.id,
    outcome,
    helpfulness,
    note: note ? note.slice(0, 2000) : undefined,
    ...(correctSkillSlug ? { correctSkillSlug, failureMode: "wrong_skill" as const } : {}),
  });
  if (!result.ok) return { error: result.message };
  revalidatePath("/console/playground");
  revalidatePath("/console/activity");
  revalidatePath("/console/intel");
  revalidatePath("/console");
  return { ok: true, outcome: result.feedback.outcome, message: MESSAGES[result.feedback.outcome] };
}
