import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  BrainCircuit,
  CheckCircle2,
  LibraryBig,
  Route,
  Sparkles,
  ThumbsUp,
  Timer,
} from "lucide-react";

import {
  formatDateTime,
  formatMs,
  formatNumber,
  formatPercent,
  formatRelative,
  formatTime,
  decisionLabel,
  truncateText,
} from "@/lib/format";
import { cn } from "@/lib/cn";
import { getDashboardData } from "@/lib/queries";

export const dynamic = "force-dynamic";
export const metadata = { title: "Übersicht" };

function decisionBadge(decision: string) {
  if (decision === "routed") return "badge badge-mint";
  if (decision === "review") return "badge badge-amber";
  return "badge badge-rose";
}

export default async function ConsoleOverviewPage() {
  const data = await getDashboardData();
  const { library, routes, daily, topSkills, recentRoutes, activeModel, runningTraining } = data;
  const maxDaily = Math.max(1, ...daily.map((d) => d.routes));
  const maxTop = Math.max(1, ...topSkills.map((s) => s.routeCount));
  const maxDomain = Math.max(1, ...library.byCategory.map((c) => c.count));
  const stale = Boolean(activeModel && activeModel.libraryRevision !== data.libraryRevision);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-600">Konsole</p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-[-0.035em] sm:text-4xl">Übersicht</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
            Bibliothek, Routing-Entscheidungen und Decision-Modell auf einen Blick. Alles läuft lokal auf deiner motherhost-VPS.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/console/playground" className="btn btn-primary btn-sm">
            <Sparkles className="h-3.5 w-3.5" /> Route testen
          </Link>
          <Link href="/console/skills" className="btn btn-secondary btn-sm">
            <LibraryBig className="h-3.5 w-3.5" /> Bibliothek
          </Link>
        </div>
      </div>

      {runningTraining && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand-200 bg-brand-50 px-4 py-3.5">
          <div className="flex items-center gap-2.5 text-sm font-bold text-brand-800">
            <span className="h-2 w-2 animate-pulse-dot rounded-full bg-brand-500" />
            Training läuft · Phase: {runningTraining.stage} · {formatRelative(runningTraining.startedAt)}
          </div>
          <Link href="/console/models" className="btn btn-secondary btn-sm">
            Fortschritt ansehen <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}
      {!runningTraining && !activeModel && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-soft px-4 py-3.5">
          <div className="flex items-center gap-2.5 text-sm font-bold text-amber-ink">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            Noch kein Decision-Modell trainiert – der Hybrid-Retrieval-Fallback ist aktiv.
          </div>
          <Link href="/console/models" className="btn btn-secondary btn-sm">
            Jetzt trainieren <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}
      {!runningTraining && activeModel && stale && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-soft px-4 py-3.5">
          <div className="flex items-center gap-2.5 text-sm font-bold text-amber-ink">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            Die Bibliothek wurde seit dem letzten Training geändert (Revision {activeModel.libraryRevision} → {data.libraryRevision}).
            Neue oder geänderte Skills werden bis zum nächsten Training per Retrieval-Fallback behandelt.
          </div>
          <Link href="/console/models" className="btn btn-secondary btn-sm">
            Modell aktualisieren <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}

      {/* Stat cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="card p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[0.7rem] font-bold uppercase tracking-[0.14em] text-muted/80">Aktive Skills</p>
              <p className="mt-2 text-3xl font-extrabold tracking-[-0.04em]">{formatNumber(library.active)}</p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
              <LibraryBig className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-muted">
            <strong className="font-bold text-ink">{formatNumber(library.githubSourced)}</strong> aus GitHub ·{" "}
            {library.categories} Domänen{library.archived > 0 ? ` · ${library.archived} archiviert` : ""}
          </p>
        </div>

        <div className="card p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[0.7rem] font-bold uppercase tracking-[0.14em] text-muted/80">Routen · 7 Tage</p>
              <p className="mt-2 text-3xl font-extrabold tracking-[-0.04em]">{formatNumber(routes.last7d)}</p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-soft text-sky-ink">
              <Route className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-muted">
            {routes.last24h} in den letzten 24 h · Ø{" "}
            <strong className="font-bold text-ink">{formatMs(routes.avgMs7d)}</strong> Antwortzeit
          </p>
        </div>

        <div className="card p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[0.7rem] font-bold uppercase tracking-[0.14em] text-muted/80">Feedback-Quote</p>
              <p className="mt-2 text-3xl font-extrabold tracking-[-0.04em]">
                {routes.feedbackTotal > 0 ? formatPercent(routes.feedbackRate) : "—"}
              </p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-mint-50 text-mint-600">
              <ThumbsUp className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-muted">
            {routes.feedbackTotal > 0
              ? `${routes.helpful} hilfreich · ${routes.negative} nicht hilfreich/falsch · ${routes.feedbackTotal} Bewertungen`
              : "Noch kein Feedback – Bewertungen verbessern das nächste Training."}
          </p>
        </div>

        <div className="card p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[0.7rem] font-bold uppercase tracking-[0.14em] text-muted/80">Decision-Modell</p>
              <p className="mt-2 truncate text-xl font-extrabold tracking-[-0.02em]" title={activeModel?.version}>
                {activeModel ? activeModel.version.split("-")[0] : "Retrieval-Fallback"}
              </p>
            </div>
            <span className={cn("flex h-10 w-10 items-center justify-center rounded-xl", activeModel ? "bg-violet-100 text-violet-700" : "bg-amber-soft text-amber-ink")}>
              <BrainCircuit className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-muted">
            {activeModel ? (
              <>
                Top-1 <strong className="font-bold text-ink">{formatPercent(activeModel.metrics.validation?.top1 ?? 0, 1)}</strong> · Top-3{" "}
                {formatPercent(activeModel.metrics.validation?.top3 ?? 0, 1)} · {activeModel.classCount} Klassen
                {stale ? " · veraltet" : ""}
              </>
            ) : (
              "Trainiere das Modell, sobald die Bibliothek vollständig ist."
            )}
          </p>
        </div>
      </div>

      {/* Chart + top skills */}
      <div className="grid gap-5 xl:grid-cols-[1.65fr_1fr]">
        <div className="card p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-extrabold tracking-[-0.01em]">Routing-Volumen</h2>
              <p className="mt-0.5 text-xs text-muted">Letzte 14 Tage · API, CLI und Playground</p>
            </div>
            <div className="flex items-center gap-3 text-[0.7rem] font-semibold text-muted">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-sm bg-brand-500" /> Routed
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-sm bg-amber-300" /> Review / No-Match
              </span>
            </div>
          </div>
          <div className="mt-5 flex h-72 items-end gap-1.5 sm:gap-2.5">
            {daily.map((point) => {
              const totalHeight = point.routes === 0 ? 4 : Math.max(8, Math.round((point.routes / maxDaily) * 100));
              const otherShare = point.routes > 0 ? (point.other / point.routes) * 100 : 0;
              return (
                <div key={point.day} className="group flex h-full flex-1 flex-col items-center justify-end gap-2" title={`${point.day}: ${point.routes} Routen (${point.routed} routed, ${point.other} review/no-match)`}>
                  <div className="relative flex w-full flex-1 items-end justify-center">
                    <div
                      className={cn(
                        "relative flex w-full max-w-[34px] flex-col overflow-hidden rounded-t-lg transition-all",
                        point.routes === 0 ? "bg-line" : "bg-gradient-to-t from-brand-600 to-brand-400 shadow-[0_-4px_16px_-8px_rgba(192,38,211,0.7)] group-hover:from-brand-700 group-hover:to-brand-400",
                      )}
                      style={{ height: `${totalHeight}%` }}
                    >
                      {otherShare > 0 && <div className="w-full bg-amber-300" style={{ height: `${otherShare}%` }} />}
                    </div>
                    {point.routes > 0 && (
                      <span className="pointer-events-none absolute -top-1 rounded-md bg-ink-950 px-1.5 py-0.5 text-[0.62rem] font-bold text-white opacity-0 shadow transition-opacity group-hover:opacity-100">
                        {point.routes}
                      </span>
                    )}
                  </div>
                  <span className="text-[0.62rem] font-semibold tabular-nums text-muted/70">{point.day.slice(8, 10)}.</span>
                </div>
              );
            })}
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-xs text-muted">
            <span>
              Gesamt: <strong className="font-bold text-ink">{formatNumber(routes.total)}</strong> Routen
            </span>
            {routes.total > 0 && (
              <span className="inline-flex items-center gap-1.5">
                <Timer className="h-3.5 w-3.5" /> Ø Konfidenz 7 Tage: <strong className="font-bold text-ink">{formatPercent(routes.avgConfidence7d, 1)}</strong>
              </span>
            )}
          </div>
        </div>

        <div className="card p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-extrabold tracking-[-0.01em]">Meistgeroutete Skills</h2>
              <p className="mt-0.5 text-xs text-muted">Nach Anzahl Routing-Entscheidungen</p>
            </div>
            <Link href="/console/skills" className="text-xs font-bold text-brand-700 hover:underline">
              Alle ansehen
            </Link>
          </div>
          {topSkills.length === 0 ? (
            <div className="mt-6 rounded-2xl border border-dashed border-line bg-paper/60 px-4 py-8 text-center">
              <p className="text-sm font-bold text-ink">Noch keine Routen</p>
              <p className="mx-auto mt-1.5 max-w-xs text-xs leading-relaxed text-muted">
                Starte im Playground oder über die API mit dem ersten Routing – danach erscheinen hier die Top-Skills.
              </p>
              <Link href="/console/playground" className="btn btn-secondary btn-sm mt-4">
                Playground öffnen
              </Link>
            </div>
          ) : (
            <ul className="mt-5 space-y-4">
              {topSkills.map((skill, index) => (
                <li key={skill.slug}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-2.5">
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-paper-2 text-[0.65rem] font-extrabold text-muted">
                        {index + 1}
                      </span>
                      <div className="min-w-0">
                        <Link href={`/console/skills/${skill.slug}`} className="block truncate text-sm font-bold text-ink hover:text-brand-700">
                          {skill.name}
                        </Link>
                        <p className="truncate text-[0.7rem] text-muted">{skill.category}</p>
                      </div>
                    </div>
                    <span className="shrink-0 text-sm font-extrabold tabular-nums text-ink">{formatNumber(skill.routeCount)}</span>
                  </div>
                  <div className="mt-2 ml-[1.85rem] h-1.5 overflow-hidden rounded-full bg-paper-2">
                    <div className="h-full rounded-full bg-gradient-to-r from-brand-500 to-violet-500" style={{ width: `${Math.max(6, (skill.routeCount / maxTop) * 100)}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Recent routes + domains */}
      <div className="grid gap-5 xl:grid-cols-[1.65fr_1fr]">
        <div className="card overflow-hidden">
          <div className="flex items-center justify-between gap-2 border-b border-line px-5 py-4 sm:px-6">
            <div>
              <h2 className="text-base font-extrabold tracking-[-0.01em]">Letzte Routing-Entscheidungen</h2>
              <p className="mt-0.5 text-xs text-muted">Live aus dem Routing-Protokoll</p>
            </div>
            <Link href="/console/activity" className="inline-flex items-center gap-1 text-xs font-bold text-brand-700 hover:underline">
              Alle ansehen <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {recentRoutes.length === 0 ? (
            <div className="px-5 py-10 text-center text-sm text-muted sm:px-6">
              Sobald ein Agent oder du im Playground routet, erscheinen die Entscheidungen hier.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-line text-[0.68rem] font-bold uppercase tracking-[0.1em] text-muted/75">
                    <th className="px-5 py-2.5 font-bold sm:px-6">Zeit</th>
                    <th className="px-3 py-2.5 font-bold">Aufgabe</th>
                    <th className="px-3 py-2.5 font-bold">Skill</th>
                    <th className="px-3 py-2.5 font-bold">Entscheidung</th>
                    <th className="px-5 py-2.5 text-right font-bold sm:px-6">Konfidenz</th>
                  </tr>
                </thead>
                <tbody>
                  {recentRoutes.map((event) => (
                    <tr key={event.requestId} className="border-b border-line/70 last:border-0 hover:bg-paper/60">
                      <td className="whitespace-nowrap px-5 py-3 text-xs text-muted sm:px-6" title={formatDateTime(event.createdAt)}>
                        {formatTime(event.createdAt)}
                      </td>
                      <td className="max-w-[260px] px-3 py-3">
                        <span className="block truncate text-[0.83rem] font-semibold text-ink" title={event.task}>
                          {truncateText(event.task, 70)}
                        </span>
                      </td>
                      <td className="max-w-[210px] px-3 py-3">
                        {event.skillSlug ? (
                          <Link href={`/console/skills/${event.skillSlug}`} className="block truncate font-mono text-[0.72rem] font-semibold text-brand-700 hover:underline">
                            {event.skillSlug}
                          </Link>
                        ) : (
                          <span className="text-xs text-muted">—</span>
                        )}
                      </td>
                      <td className="px-3 py-3">
                        <span className={decisionBadge(event.decision)}>{decisionLabel(event.decision)}</span>
                      </td>
                      <td className="px-5 py-3 text-right font-mono text-xs font-bold tabular-nums sm:px-6">{formatPercent(event.confidence)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="card p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-extrabold tracking-[-0.01em]">Domänenverteilung</h2>
              <p className="mt-0.5 text-xs text-muted">Aktive Skills nach Domäne</p>
            </div>
            <CheckCircle2 className="h-4 w-4 text-mint-600" />
          </div>
          <ul className="mt-5 space-y-3.5">
            {library.byCategory.slice(0, 7).map((item) => (
              <li key={item.category}>
                <div className="flex items-center justify-between gap-3 text-xs">
                  <Link href={`/console/skills?category=${encodeURIComponent(item.category)}`} className="truncate font-bold text-ink hover:text-brand-700">
                    {item.category}
                  </Link>
                  <span className="shrink-0 font-mono font-bold text-muted">{item.count}</span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-paper-2">
                  <div className="h-full rounded-full bg-gradient-to-r from-violet-500 to-brand-400" style={{ width: `${Math.max(4, (item.count / maxDomain) * 100)}%` }} />
                </div>
              </li>
            ))}
          </ul>
          {library.byCategory.length > 7 && (
            <p className="mt-4 text-[0.7rem] text-muted">… und {library.byCategory.length - 7} weitere Domänen in der Bibliothek.</p>
          )}
        </div>
      </div>
    </div>
  );
}
