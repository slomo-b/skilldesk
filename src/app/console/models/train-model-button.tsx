"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { BrainCircuit, LoaderCircle } from "lucide-react";

import { startTrainingAction, type StartTrainingState } from "./actions";

const initialState: StartTrainingState = {};

export function TrainModelButton({ running, disabled = false }: { running: boolean; disabled?: boolean }) {
  const [state, action, pending] = useActionState(startTrainingAction, initialState);
  const router = useRouter();

  useEffect(() => {
    if (!state.ok) return;
    const id = window.setTimeout(() => router.refresh(), 1200);
    return () => window.clearTimeout(id);
  }, [state.ok, router]);

  return (
    <div className="space-y-2.5">
      <form action={action}>
        <button type="submit" disabled={pending || running || disabled} className="btn btn-primary w-full py-3">
          {pending || running ? <LoaderCircle className="h-4 w-4 spin" /> : <BrainCircuit className="h-4 w-4" />}
          {running ? "Training läuft …" : pending ? "Starte Training …" : "Decision-Modell trainieren"}
        </button>
      </form>
      {state.message && !state.error && <p className="text-xs font-semibold leading-relaxed text-mint-600">{state.message}</p>}
      {state.error && <p className="text-xs font-semibold leading-relaxed text-rose-ink">{state.error}</p>}
    </div>
  );
}
