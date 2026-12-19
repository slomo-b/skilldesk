"use client";

import { useActionState } from "react";
import { AlertTriangle, CheckCircle2, KeyRound, LoaderCircle } from "lucide-react";

import { createKeyAction, type CreateKeyState } from "./actions";
import { CopyButton } from "@/components/copy-button";
import { SCOPE_LABELS, type ApiScope } from "@/lib/scopes";

const initialState: CreateKeyState = {};
const ALL_SCOPES: ApiScope[] = ["route", "search", "read", "ingest", "manage"];
const DEFAULT_SCOPES: ApiScope[] = ["route", "search", "read"];

const SCOPE_HINTS: Record<ApiScope, string> = {
  route: "POST /api/v1/route & /api/v1/feedback",
  search: "GET /api/v1/search",
  read: "GET /api/v1/skills, Skill abrufen & Modelle lesen",
  ingest: "Skills per API anlegen, ersetzen, archivieren",
  manage: "Training per API starten (POST /api/v1/models/train)",
};

export function CreateKeyForm() {
  const [state, action, pending] = useActionState(createKeyAction, initialState);
  const curlExample = state.secret
    ? `curl -sS "$SKILLDESK_URL/api/v1/route" \\\n  -H "Authorization: Bearer ${state.secret}" \\\n  -H "Content-Type: application/json" \\\n  -d '{"task": "Meine Aufgabe"}'`
    : "";

  return (
    <div className="space-y-4">
      {state.secret && (
        <div className="rounded-2xl border border-mint-200 bg-mint-50 p-4">
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-mint-600" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-extrabold text-mint-600">API-Key «{state.name}» erstellt</p>
              <p className="mt-1 text-xs leading-relaxed text-mint-600/85">
                Kopiere den Schlüssel jetzt – er wird nur einmal angezeigt. In der Datenbank liegt nur sein SHA-256-Hash.
              </p>
              <div className="mt-3 flex items-start gap-2 rounded-xl border border-mint-200 bg-white px-3 py-2.5">
                <code className="min-w-0 flex-1 break-all font-mono text-[0.76rem] font-bold text-ink">{state.secret}</code>
                <CopyButton text={state.secret} label="Key kopieren" />
              </div>
              <details className="mt-3">
                <summary className="cursor-pointer text-xs font-bold text-mint-600">curl-Beispiel anzeigen</summary>
                <pre className="code-block mt-2 whitespace-pre-wrap break-all">{curlExample}</pre>
              </details>
            </div>
          </div>
        </div>
      )}

      <form action={action} className="space-y-4">
        {state.error && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-soft px-3.5 py-2.5 text-xs font-semibold text-rose-ink">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {state.error}
          </div>
        )}
        <div>
          <label htmlFor="key-name" className="label">
            Name
          </label>
          <input id="key-name" name="name" type="text" required maxLength={60} className="input" placeholder="z. B. OpenCode Agent, CI-Pipeline, n8n" />
        </div>
        <fieldset>
          <legend className="label">Scopes</legend>
          <div className="space-y-2">
            {ALL_SCOPES.map((scope) => (
              <label key={scope} className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-line bg-paper/40 px-3 py-2.5 transition-colors hover:border-brand-200 hover:bg-brand-50/40">
                <input type="checkbox" name="scopes" value={scope} defaultChecked={DEFAULT_SCOPES.includes(scope)} className="mt-0.5 h-4 w-4 accent-brand-600" />
                <span className="min-w-0">
                  <span className="block text-xs font-extrabold text-ink">
                    {SCOPE_LABELS[scope]} <span className="ml-1 font-mono text-[0.68rem] font-semibold text-brand-700">{scope}</span>
                  </span>
                  <span className="mt-0.5 block text-[0.7rem] leading-snug text-muted">{SCOPE_HINTS[scope]}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <div>
          <label htmlFor="key-rate" className="label">
            Rate-Limit pro Minute
          </label>
          <select id="key-rate" name="rateLimitPerMin" defaultValue="240" className="select">
            <option value="60">60 Anfragen / Minute</option>
            <option value="120">120 Anfragen / Minute</option>
            <option value="240">240 Anfragen / Minute (empfohlen)</option>
            <option value="600">600 Anfragen / Minute</option>
            <option value="1200">1&apos;200 Anfragen / Minute</option>
          </select>
        </div>
        <button type="submit" disabled={pending} className="btn btn-primary w-full py-2.5">
          {pending ? <LoaderCircle className="h-4 w-4 spin" /> : <KeyRound className="h-4 w-4" />}
          {pending ? "Erstelle Key …" : "API-Key erstellen"}
        </button>
      </form>
    </div>
  );
}
