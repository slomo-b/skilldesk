"use client";

import { useActionState, useState } from "react";
import { CheckCircle2, CircleCheck, CircleSlash, CircleX, Hourglass } from "lucide-react";

import { playgroundFeedbackAction, type PlaygroundFeedbackState } from "./actions";

const initialState: PlaygroundFeedbackState = {};

const OPTIONS = [
  { value: "solved", label: "Solved", icon: CircleCheck, hint: "The task was completed with this skill." },
  { value: "partially_solved", label: "Partially", icon: Hourglass, hint: "Useful, but needed extra work." },
  { value: "not_solved", label: "Not solved", icon: CircleX, hint: "Did not solve the task." },
  { value: "abandoned", label: "Abandoned", icon: CircleSlash, hint: "The task was dropped." },
] as const;

export interface FeedbackAlternative {
  slug: string;
  name: string;
}

export function FeedbackButtons({
  routeId,
  selectedSlug,
  alternatives = [],
  disabled = false,
}: {
  routeId: string;
  selectedSlug?: string | null;
  alternatives?: FeedbackAlternative[];
  disabled?: boolean;
}) {
  const [state, action, pending] = useActionState(playgroundFeedbackAction, initialState);
  const [showNote, setShowNote] = useState(false);
  const [outcome, setOutcome] = useState<string>("");
  const [correctSlug, setCorrectSlug] = useState<string>("");

  if (state.ok) {
    return (
      <div className="flex items-start gap-2 rounded-xl border border-mint-200 bg-mint-50 px-3 py-2 text-xs font-semibold text-mint-600">
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> {state.message}
      </div>
    );
  }
  const failed = outcome !== "" && outcome !== "solved";
  const hasAlternatives = alternatives.filter((alt) => alt.slug !== selectedSlug).length > 0;
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="routeId" value={routeId} />
      <input type="hidden" name="outcome" value={outcome} />
      {failed && correctSlug ? (
        <input type="hidden" name="correctSkillSlug" value={correctSlug} />
      ) : null}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-bold text-ink">Report the outcome of this route</span>
        <button
          type="button"
          onClick={() => setShowNote((value) => !value)}
          className="text-[0.7rem] font-semibold text-muted underline decoration-line-strong underline-offset-2 hover:text-ink"
        >
          {showNote ? "Hide note" : "Add a note"}
        </button>
      </div>
      {showNote && (
        <textarea
          name="note"
          rows={2}
          maxLength={2000}
          placeholder="What happened? Include evidence, failure mode or what would have helped."
          className="textarea text-xs"
        />
      )}
      <div className="flex flex-wrap gap-2">
        {OPTIONS.map((option) => (
          <button
            key={option.value}
            type="button"
            onClick={() => setOutcome(option.value)}
            disabled={pending || disabled}
            className={`btn btn-sm ${outcome === option.value ? "btn-primary" : "btn-secondary"}`}
            title={option.hint}
          >
            <option.icon className="h-3.5 w-3.5" /> {option.label}
          </button>
        ))}
      </div>
      {failed && hasAlternatives && (
        <label className="block text-xs text-muted">
          <span className="font-semibold text-ink">Which skill would have been right?</span>
          <select
            name="correctSkillSlug"
            value={correctSlug}
            onChange={(event) => setCorrectSlug(event.target.value)}
            className="select mt-1 w-full text-xs"
          >
            <option value="">— same skill / no better match —</option>
            {alternatives
              .filter((alt) => alt.slug !== selectedSlug)
              .map((alt) => (
                <option key={alt.slug} value={alt.slug}>
                  {alt.name} ({alt.slug})
                </option>
              ))}
          </select>
          <span className="mt-1 block text-[0.68rem]">
            Picking another skill records a high-weight correction for that skill.
          </span>
        </label>
      )}
      <div>
        <button type="submit" disabled={pending || disabled || outcome === ""} className="btn btn-primary btn-sm">
          {pending ? "Sending…" : "Send feedback"}
        </button>
      </div>
      <p className="text-[0.7rem] leading-relaxed text-muted">
        Full feedback (quality ratings, corrections, failure modes, execution metadata) is available through{" "}
        <span className="code-inline">POST /api/v1/feedback</span> and the CLI.
      </p>
      {state.error && <p className="text-xs font-semibold text-rose-ink">{state.error}</p>}
    </form>
  );
}
