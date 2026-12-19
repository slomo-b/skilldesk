import { redirect } from "next/navigation";
import { Activity, Clock3, KeyRound, ShieldCheck, Trash2 } from "lucide-react";

import { revokeKeyAction } from "./actions";
import { CreateKeyForm } from "./create-key-form";
import { SCOPE_LABELS, isApiScope, listApiKeys } from "@/lib/api-keys";
import { requireUser } from "@/lib/auth";
import { cn } from "@/lib/cn";
import { formatDateTime, formatNumber, formatRelative } from "@/lib/format";
import { getApiKeyUsage } from "@/lib/queries";

export const dynamic = "force-dynamic";
export const metadata = { title: "API-Keys" };

export default async function KeysPage() {
  const user = await requireUser();
  if (user.role !== "admin") redirect("/console");
  const [keys, usage] = await Promise.all([listApiKeys(), getApiKeyUsage()]);
  const activeKeys = keys.filter((key) => !key.revokedAt);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-600">Zugriff</p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-[-0.035em] sm:text-4xl">API-Keys</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
          Agents und CLI authentifizieren sich mit Bearer-Keys. Jeder Key hat eigene Scopes und ein Rate-Limit. Gespeichert
          wird nur ein SHA-256-Hash – der Klartext-Key erscheint genau einmal bei der Erstellung.
        </p>
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.25fr)]">
        <div className="card p-5 sm:p-6">
          <div className="mb-5 flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
              <KeyRound className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-base font-extrabold">Neuen Key erstellen</h2>
              <p className="text-xs text-muted">Scope-Prinzip: so wenig Rechte wie nötig.</p>
            </div>
          </div>
          <CreateKeyForm />
        </div>

        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-extrabold">
              Vorhandene Keys <span className="ml-1 text-sm font-bold text-muted">({activeKeys.length} aktiv / {keys.length} gesamt)</span>
            </h2>
            <span className="inline-flex items-center gap-1.5 text-xs text-muted">
              <ShieldCheck className="h-3.5 w-3.5 text-mint-600" /> Keys mit Ingest/Manage nur für Admin-Tools
            </span>
          </div>

          {keys.length === 0 ? (
            <div className="card px-6 py-12 text-center">
              <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-paper-2 text-muted">
                <KeyRound className="h-6 w-6" />
              </span>
              <h3 className="mt-4 text-base font-extrabold">Noch keine API-Keys</h3>
              <p className="mx-auto mt-1.5 max-w-sm text-sm leading-relaxed text-muted">
                Erstelle links den ersten Key mit den Scopes <span className="code-inline">route</span>,{" "}
                <span className="code-inline">search</span> und <span className="code-inline">read</span> für deine Agenten.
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
                          <h3 className="truncate text-base font-extrabold">{key.name}</h3>
                          <span className={revoked ? "badge badge-rose" : "badge badge-mint"}>
                            <span className={cn("h-1.5 w-1.5 rounded-full", revoked ? "bg-rose-500" : "bg-mint-500")} />
                            {revoked ? "Widerrufen" : "Aktiv"}
                          </span>
                        </div>
                        <p className="mt-1 font-mono text-xs text-muted">{key.keyPrefix}…</p>
                      </div>
                      {!revoked && (
                        <form action={revokeKeyAction}>
                          <input type="hidden" name="id" value={key.id} />
                          <button type="submit" className="btn btn-danger btn-sm">
                            <Trash2 className="h-3.5 w-3.5" /> Widerrufen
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
                        <p className="flex items-center gap-1.5 font-bold uppercase tracking-wider text-muted/70">
                          <Activity className="h-3.5 w-3.5" /> Routen
                        </p>
                        <p className="mt-1 font-extrabold text-ink">
                          {formatNumber(stats.routes)} <span className="font-semibold text-muted">· {formatNumber(stats.routes7d)} in 7 T.</span>
                        </p>
                      </div>
                      <div>
                        <p className="flex items-center gap-1.5 font-bold uppercase tracking-wider text-muted/70">
                          <Clock3 className="h-3.5 w-3.5" /> Zuletzt genutzt
                        </p>
                        <p className="mt-1 font-extrabold text-ink" title={formatDateTime(key.lastUsedAt)}>{key.lastUsedAt ? formatRelative(key.lastUsedAt) : "noch nie"}</p>
                      </div>
                      <div>
                        <p className="font-bold uppercase tracking-wider text-muted/70">Limit</p>
                        <p className="mt-1 font-extrabold text-ink">{formatNumber(key.rateLimitPerMin)} / Min.</p>
                      </div>
                      <div>
                        <p className="font-bold uppercase tracking-wider text-muted/70">Erstellt</p>
                        <p className="mt-1 font-extrabold text-ink">{formatDateTime(key.createdAt)}</p>
                      </div>
                    </div>
                    {revoked && key.revokedAt && (
                      <p className="mt-2.5 text-[0.7rem] text-muted">Widerrufen am {formatDateTime(key.revokedAt)} – alle Anfragen mit diesem Key werden abgelehnt.</p>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          <div className="card-flat flex items-start gap-2.5 p-4 text-xs leading-relaxed text-muted">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-mint-600" />
            <p>
              <strong className="font-bold text-ink">Sicher aufbewahren:</strong> Keys gehören in Coolify-Env-Variablen oder
              den Secret-Store deines Agents, nie in Git, Tickets oder Chatverläufe. Bei Verdacht auf Leak: Key widerrufen und
              einen neuen erstellen. Zusätzlich schützt Cloudflare/Traefik mit Rate-Limits.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
