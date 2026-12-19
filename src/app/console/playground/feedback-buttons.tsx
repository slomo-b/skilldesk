"use client";

import { useActionState } from "react";
import { CheckCircle2, ThumbsDown, ThumbsUp } from "lucide-react";

import { playgroundFeedbackAction, type PlaygroundFeedbackState } from "./actions";

const initialState: PlaygroundFeedbackState = {};

export function FeedbackButtons({ routeId, disabled = false }: { routeId: string; disabled?: boolean }) {
  const [state, action, pending] = useActionState(playgroundFeedbackAction, initialState);
  if (state.ok) {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-mint-200 bg-mint-50 px-3 py-2 text-xs font-bold text-mint-600">
        <CheckCircle2 className="h-4 w-4 shrink-0" /> {state.message}
      </div>
    );
  }
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-bold text-muted">War das der richtige Skill?</span>
        <form action={action}>
          <input type="hidden" name="routeId" value={routeId} />
          <input type="hidden" name="helpful" value="1" />
          <button type="submit" disabled={pending || disabled} className="btn btn-secondary btn-sm">
            <ThumbsUp className="h-3.5 w-3.5 text-mint-600" /> Hilfreich
          </button>
        </form>
        <form action={action}>
          <input type="hidden" name="routeId" value={routeId} />
          <input type="hidden" name="helpful" value="0" />
          <button type="submit" disabled={pending || disabled} className="btn btn-secondary btn-sm">
            <ThumbsDown className="h-3.5 w-3.5 text-rose-ink" /> Nicht hilfreich
          </button>
        </form>
      </div>
      {state.error && <p className="text-xs font-semibold text-rose-ink">{state.error}</p>}
    </div>
  );
}
