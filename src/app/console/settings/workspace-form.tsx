"use client";

import { useActionState } from "react";
import { CheckCircle2, LoaderCircle, Save } from "lucide-react";

import { updateWorkspaceAction, type SettingsState } from "./actions";

const initialState: SettingsState = {};

export function WorkspaceNameForm({ name }: { name: string }) {
  const [state, action, pending] = useActionState(updateWorkspaceAction, initialState);
  return (
    <form action={action} className="space-y-3">
      <div>
        <label htmlFor="workspace-name" className="label">
          Workspace name
        </label>
        <input id="workspace-name" name="name" type="text" required minLength={2} maxLength={80} defaultValue={name} className="input" />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending} className="btn btn-primary btn-sm">
          {pending ? <LoaderCircle className="h-3.5 w-3.5 spin" /> : <Save className="h-3.5 w-3.5" />}
          {pending ? "Saving…" : "Save name"}
        </button>
        {state.ok && state.message && (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-mint-600">
            <CheckCircle2 className="h-3.5 w-3.5" /> {state.message}
          </span>
        )}
        {state.error && <span className="text-xs font-semibold text-rose-ink">{state.error}</span>}
      </div>
    </form>
  );
}
