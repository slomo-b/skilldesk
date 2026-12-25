"use client";

import { useActionState } from "react";
import { AlertTriangle, CheckCircle2, KeyRound, LoaderCircle } from "lucide-react";

import { createKeyAction, type CreateKeyState } from "./actions";
import { CopyButton } from "@/components/copy-button";
import { formatNumber } from "@/lib/format";
import { SCOPE_LABELS, type ApiScope } from "@/lib/scopes";

const initialState: CreateKeyState = {};
const AGENT_SCOPES: ApiScope[] = ["route", "search", "read"];
const PLATFORM_SCOPES: ApiScope[] = ["ingest", "manage"];

const SCOPE_HINTS: Record<ApiScope, string> = {
  route: "POST /api/v1/route & /api/v1/feedback",
  search: "GET /api/v1/search",
  read: "GET /api/v1/skills, fetch a skill & read models",
  ingest: "Create, replace and archive skills via API (platform admin)",
  manage: "Start model training via API (platform admin)",
};

export function CreateKeyForm({
  canManagePlatform = false,
  limitReached = false,
  limitNote,
  rateLimitPerMin = 20,
  requestsPerMonth = 3000,
  planName = "Free",
}: {
  canManagePlatform?: boolean;
  limitReached?: boolean;
  limitNote?: string;
  rateLimitPerMin?: number;
  requestsPerMonth?: number;
  planName?: string;
}) {
  const [state, action, pending] = useActionState(createKeyAction, initialState);
  const curlExample = state.secret
    ? `curl -sS "$SKILLDESK_URL/api/v1/route" \\\n  -H "Authorization: Bearer ${state.secret}" \\\n  -H "Content-Type: application/json" \\\n  -d '{"task": "My agent task"}'`
    : "";

  return (
    <div className="space-y-4">
      {state.secret && (
        <div className="rounded-xl border border-mint-200 bg-mint-50 p-4">
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-mint-600" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-mint-600">API key “{state.name}” created</p>
              <p className="mt-1 text-xs leading-relaxed text-mint-600/85">
                Copy the key now — it is shown only once. Only its SHA-256 hash is stored in the database.
              </p>
              <div className="mt-3 flex items-start gap-2 rounded-lg border border-mint-200 bg-white px-3 py-2.5">
                <code className="min-w-0 flex-1 break-all font-mono text-[0.76rem] font-bold text-ink">{state.secret}</code>
                <CopyButton text={state.secret} label="Copy key" />
              </div>
              <details className="mt-3">
                <summary className="cursor-pointer text-xs font-bold text-mint-600">Show curl example</summary>
                <pre className="code-block mt-2 whitespace-pre-wrap break-all">{curlExample}</pre>
              </details>
            </div>
          </div>
        </div>
      )}

      {limitReached && (
        <div className="flex items-start gap-2 rounded-xl border border-[#ecd9b7] bg-amber-soft px-3.5 py-2.5 text-xs font-semibold text-amber-ink">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          {limitNote ?? "You have reached the API key limit for your plan. Revoke an unused key or request an upgrade."}
        </div>
      )}

      <form action={action} className="space-y-4">
        {state.error && (
          <div className="flex items-start gap-2 rounded-xl border border-[#f0cdd2] bg-rose-soft px-3.5 py-2.5 text-xs font-semibold text-rose-ink">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {state.error}
          </div>
        )}
        <div>
          <label htmlFor="key-name" className="label">
            Name
          </label>
          <input id="key-name" name="name" type="text" required maxLength={60} className="input" placeholder="e.g. OpenCode agent, CI pipeline, n8n" />
        </div>
        <fieldset>
          <legend className="label">Scopes</legend>
          <div className="space-y-2">
            {AGENT_SCOPES.map((scope) => (
              <label key={scope} className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-line bg-paper/40 px-3 py-2.5 transition-colors hover:border-line-strong">
                <input type="checkbox" name="scopes" value={scope} defaultChecked className="mt-0.5 h-4 w-4 accent-brand-600" />
                <span className="min-w-0">
                  <span className="block text-xs font-bold text-ink">
                    {SCOPE_LABELS[scope]} <span className="ml-1 font-mono text-[0.68rem] font-semibold text-brand-700">{scope}</span>
                  </span>
                  <span className="mt-0.5 block text-[0.7rem] leading-snug text-muted">{SCOPE_HINTS[scope]}</span>
                </span>
              </label>
            ))}
            {canManagePlatform && (
              <>
                <p className="pt-1 text-[0.68rem] font-bold uppercase tracking-[0.12em] text-muted">Platform admin only</p>
                {PLATFORM_SCOPES.map((scope) => (
                  <label key={scope} className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-line bg-paper/40 px-3 py-2.5 transition-colors hover:border-line-strong">
                    <input type="checkbox" name="scopes" value={scope} className="mt-0.5 h-4 w-4 accent-brand-600" />
                    <span className="min-w-0">
                      <span className="block text-xs font-bold text-ink">
                        {SCOPE_LABELS[scope]} <span className="ml-1 font-mono text-[0.68rem] font-semibold text-brand-700">{scope}</span>
                      </span>
                      <span className="mt-0.5 block text-[0.7rem] leading-snug text-muted">{SCOPE_HINTS[scope]}</span>
                    </span>
                  </label>
                ))}
              </>
            )}
          </div>
        </fieldset>
        <div className="rounded-lg border border-line bg-paper/45 px-3.5 py-3">
          <p className="text-xs font-bold text-ink">
            {formatNumber(rateLimitPerMin)} requests/min · {formatNumber(requestsPerMonth)} API requests/month
          </p>
          <p className="mt-1 text-[0.7rem] leading-relaxed text-muted">
            Fixed by the <span className="font-semibold text-ink">{planName}</span> plan. The rate limit is shared across every key and
            endpoint in this workspace; the monthly request budget includes routes, search, reads and feedback. Upgrade the plan to raise it.
          </p>
        </div>
        <button type="submit" disabled={pending || limitReached} className="btn btn-primary w-full py-2.5">
          {pending ? <LoaderCircle className="h-4 w-4 spin" /> : <KeyRound className="h-4 w-4" />}
          {pending ? "Creating key…" : "Create API key"}
        </button>
      </form>
    </div>
  );
}
