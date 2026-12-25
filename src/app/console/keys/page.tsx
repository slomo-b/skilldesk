import { Activity, Clock3, KeyRound, ShieldCheck, Trash2 } from "lucide-react";

import { revokeKeyAction } from "./actions";
import { CreateKeyForm } from "./create-key-form";
import { SCOPE_LABELS, isApiScope, listApiKeys } from "@/lib/api-keys";
import { cn } from "@/lib/cn";
import { formatDateTime, formatNumber, formatRelative } from "@/lib/format";
import { getPlan } from "@/lib/plans";
import { getApiKeyUsage } from "@/lib/queries";
import { getWorkspaceUsage, requireWorkspace } from "@/lib/workspaces";

export const dynamic = "force-dynamic";
export const metadata = { title: "API keys" };

export default async function KeysPage() {
  const { user, workspace } = await requireWorkspace();
  const [keys, usage, workspaceUsage] = await Promise.all([
    listApiKeys(workspace.id),
    getApiKeyUsage(workspace.id),
    getWorkspaceUsage(workspace.id),
  ]);
  const activeKeys = keys.filter((key) => !key.revokedAt);
  const limitReached = activeKeys.length >= workspaceUsage.apiKeysLimit;
  const plan = getPlan(workspace.plan);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-600">Access</p>
        <h1 className="mt-1 text-3xl font-bold tracking-[-0.035em] sm:text-4xl">API keys</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
          Agents and the CLI authenticate with bearer keys scoped to <span className="font-semibold text-ink">{workspace.name}</span>.
          Each key has its own scopes; the <span className="font-semibold text-ink">{workspaceUsage.planName}</span> plan fixes the limits at{" "}
          {formatNumber(plan.rateLimitPerMin)} requests/minute and {formatNumber(plan.requestsPerMonth)} API requests/month for the whole
          workspace. Only a SHA-256 hash is stored — the plaintext key is shown once at creation.
        </p>
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.25fr)]">
        <div className="card p-5 sm:p-6">
          <div className="mb-5 flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
              <KeyRound className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-base font-bold">Create a new key</h2>
              <p className="text-xs text-muted">
                {activeKeys.length} of {workspaceUsage.apiKeysLimit} active keys used on the {workspaceUsage.planName} plan.
              </p>
            </div>
          </div>
          <CreateKeyForm
            canManagePlatform={user.role === "admin"}
            limitReached={limitReached}
            limitNote={`This workspace already has ${workspaceUsage.apiKeysLimit} active API keys (${workspaceUsage.planName} plan limit). Revoke an unused key or request a plan upgrade.`}
            rateLimitPerMin={plan.rateLimitPerMin}
            requestsPerMonth={plan.requestsPerMonth}
            planName={workspaceUsage.planName}
          />
        </div>

        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold">
              Existing keys <span className="ml-1 text-sm font-semibold text-muted">({activeKeys.length} active / {keys.length} total)</span>
            </h2>
            <span className="inline-flex items-center gap-1.5 text-xs text-muted">
              <ShieldCheck className="h-3.5 w-3.5 text-mint-600" /> Ingest and manage are platform admin scopes
            </span>
          </div>

          {keys.length === 0 ? (
            <div className="card px-6 py-12 text-center">
              <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-paper-2 text-muted">
                <KeyRound className="h-6 w-6" />
              </span>
              <h3 className="mt-4 text-base font-bold">No API keys yet</h3>
              <p className="mx-auto mt-1.5 max-w-sm text-sm leading-relaxed text-muted">
                Create your first key on the left with the scopes <span className="code-inline">route</span>,{" "}
                <span className="code-inline">search</span> and <span className="code-inline">read</span> for your agents.
              </p>
            </div>
          ) : (
            <div className="space-y-3.5">
              {keys.map((key) => {
                const stats = usage[key.id] ?? { routes: 0, routes7d: 0 };
                const revoked = Boolean(key.revokedAt);
                return (
                  <div key={key.id} className={cn("card p-5 transition-opacity", revoked && "opacity-65")}>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="truncate text-base font-bold">{key.name}</h3>
                          <span className={revoked ? "badge badge-rose" : "badge badge-mint"}>
                            <span className={cn("h-1.5 w-1.5 rounded-full", revoked ? "bg-rose-500" : "bg-mint-500")} />
                            {revoked ? "Revoked" : "Active"}
                          </span>
                        </div>
                        <p className="mt-1 font-mono text-xs text-muted">{key.keyPrefix}…</p>
                      </div>
                      {!revoked && (
                        <form action={revokeKeyAction}>
                          <input type="hidden" name="id" value={key.id} />
                          <button type="submit" className="btn btn-danger btn-sm">
                            <Trash2 className="h-3.5 w-3.5" /> Revoke
                          </button>
                        </form>
                      )}
                    </div>

                    <div className="mt-3.5 flex flex-wrap gap-1.5">
                      {key.scopes.map((scope) => (
                        <span key={scope} className={isApiScope(scope) && (scope === "ingest" || scope === "manage") ? "badge badge-amber" : "badge badge-brand"}>
                          {isApiScope(scope) ? SCOPE_LABELS[scope] : scope}
                          <span className="font-mono font-semibold opacity-65">{scope}</span>
                        </span>
                      ))}
                    </div>

                    <div className="mt-4 grid gap-2.5 border-t border-line pt-3.5 text-xs sm:grid-cols-2 lg:grid-cols-4">
                      <div>
                        <p className="flex items-center gap-1.5 font-bold uppercase tracking-wider text-muted">
                          <Activity className="h-3.5 w-3.5" /> Routes
                        </p>
                        <p className="mt-1 font-bold text-ink">
                          {formatNumber(stats.routes)} <span className="font-semibold text-muted">· {formatNumber(stats.routes7d)} in 7 d</span>
                        </p>
                      </div>
                      <div>
                        <p className="flex items-center gap-1.5 font-bold uppercase tracking-wider text-muted">
                          <Clock3 className="h-3.5 w-3.5" /> Last used
                        </p>
                        <p className="mt-1 font-bold text-ink" title={formatDateTime(key.lastUsedAt)}>{key.lastUsedAt ? formatRelative(key.lastUsedAt) : "never"}</p>
                      </div>
                      <div>
                        <p className="font-bold uppercase tracking-wider text-muted">Limit</p>
                        <p className="mt-1 font-bold text-ink">{formatNumber(plan.rateLimitPerMin)} / min</p>
                        <p className="text-[0.68rem] font-medium text-muted">{formatNumber(plan.requestsPerMonth)} / month</p>
                      </div>
                      <div>
                        <p className="font-bold uppercase tracking-wider text-muted">Created</p>
                        <p className="mt-1 font-bold text-ink">{formatDateTime(key.createdAt)}</p>
                      </div>
                    </div>
                    {revoked && key.revokedAt && (
                      <p className="mt-2.5 text-[0.7rem] text-muted">Revoked {formatDateTime(key.revokedAt)} — requests using this key are rejected.</p>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          <div className="card-flat flex items-start gap-2.5 p-4 text-xs leading-relaxed text-muted">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-mint-600" />
            <p>
              <strong className="font-semibold text-ink">Keep keys safe:</strong> store them in environment variables or your
              agent&apos;s secret store, never in Git, tickets or chat. If a key leaks, revoke it and create a new one. Rate limits are
              fixed by your plan and apply to every key at the edge.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
