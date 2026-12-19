import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  BrainCircuit,
  CheckCircle2,
  LibraryBig,
  MessageSquareText,
  Route,
  Sparkles,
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
import { TASK_TYPE_BY_NAME } from "@/lib/taxonomy";
import { getWorkspaceUsage, requireWorkspace } from "@/lib/workspaces";

export const dynamic = "force-dynamic";
export const metadata = { title: "Overview" };

function decisionBadge(decision: string) {
  if (decision === "routed") return "badge badge-mint";
  if (decision === "review") return "badge badge-amber";
  return "badge badge-rose";
}

const OUTCOME_LABELS: Record<string, string> = {
  solved: "Solved",
  partially_solved: "Partial",
  not_solved: "Not solved",
  abandoned: "Abandoned",
};

export default async function ConsoleOverviewPage() {
  const { workspace } = await requireWorkspace();
  const [data, usage] = await Promise.all([getDashboardData(workspace.id), getWorkspaceUsage(workspace.id)]);
  const { library, routes, feedback, daily, topSkills, recentRoutes, activeModel, runningTraining } = data;
  const maxDaily = Math.max(1, ...daily.map((d) => d.routes));
  const maxTop = Math.max(1, ...topSkills.map((s) => s.routeCount));
  const maxTaskType = Math.max(1, ...library.byTaskType.map((c) => c.count));
  const stale = Boolean(activeModel && activeModel.libraryRevision !== data.libraryRevision);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-600">Console</p>
          <h1 className="mt-1 text-3xl font-bold tracking-[-0.035em] sm:text-4xl">Overview</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
            Routes, outcomes and library health for <span className="font-semibold text-ink">{workspace.name}</span>.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/console/playground" className="btn btn-primary btn-sm">
            <Sparkles className="h-3.5 w-3.5" /> Test a route
          </Link>
          <Link href="/console/intel" className="btn btn-secondary btn-sm">
            <MessageSquareText className="h-3.5 w-3.5" /> Feedback intel
          </Link>
        </div>
      </div>

      {runningTraining && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand-200 bg-brand-50 px-4 py-3 text-sm font-semibold text-brand-800">
          <span className="flex items-center gap-2.5">
            <span className="h-2 w-2 animate-pulse-dot rounded-full bg-brand-500" />
            Training in progress · stage: {runningTraining.stage} · started {formatRelative(runningTraining.startedAt)}
          </span>
          <Link href="/console/models" className="btn btn-secondary btn-sm">
            View progress <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}
      {!runningTraining && !activeModel && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#ecd9b7] bg-amber-soft px-4 py-3 text-sm font-semibold text-amber-ink">
          <span className="flex items-center gap-2.5">
            <AlertTriangle className="h-4 w-4 shrink-0" /> No decision model is active yet — hybrid retrieval fallback is handling routes.
          </span>
          <Link href="/console/models" className="btn btn-secondary btn-sm">
            Train model <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}
      {!runningTraining && activeModel && stale && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#ecd9b7] bg-amber-soft px-4 py-3 text-sm font-semibold text-amber-ink">
          <span className="flex items-center gap-2.5">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            Library changed since the last training (revision {activeModel.libraryRevision} → {data.libraryRevision}). New or edited skills
            use retrieval fallback until the next training run.
          </span>
          <Link href="/console/models" className="btn btn-secondary btn-sm">
            Update model <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="card p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[0.7rem] font-bold uppercase tracking-[0.14em] text-muted/80">Routes this month</p>
              <p className="mt-2 text-3xl font-bold tracking-[-0.04em]">{formatNumber(usage.routesUsed)}</p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
              <Route className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-muted">
            {usage.planName} plan · <strong className="font-semibold text-ink">{formatNumber(usage.routesRemaining)}</strong> left of{" "}
            {formatNumber(usage.routeLimit)} · resets {usage.resetsAt.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
          </p>
        </div>

        <div className="card p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[0.7rem] font-bold uppercase tracking-[0.14em] text-muted/80">Routes · 7 days</p>
              <p className="mt-2 text-3xl font-bold tracking-[-0.04em]">{formatNumber(routes.last7d)}</p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-sky-soft text-sky-ink">
              <Timer className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-muted">
            {routes.last24h} in the last 24 h · avg <strong className="font-semibold text-ink">{formatMs(routes.avgMs7d)}</strong> response
          </p>
        </div>

        <div className="card p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[0.7rem] font-bold uppercase tracking-[0.14em] text-muted/80">Outcome feedback</p>
              <p className="mt-2 text-3xl font-bold tracking-[-0.04em]">
                {feedback.total > 0 ? formatPercent(feedback.solvedRate) : "—"}
              </p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-mint-50 text-mint-600">
              <CheckCircle2 className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-muted">
            {feedback.total > 0
              ? `${formatNumber(feedback.solved)} solved · ${formatNumber(feedback.partial)} partial · ${formatNumber(feedback.failed)} failed · avg ${feedback.avgHelpfulness.toFixed(1)}/5`
              : "No feedback yet — every outcome improves the next route."}
          </p>
        </div>

        <div className="card p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[0.7rem] font-bold uppercase tracking-[0.14em] text-muted/80">Decision model</p>
              <p className="mt-2 truncate text-xl font-bold tracking-[-0.02em]" title={activeModel?.version}>
                {activeModel ? activeModel.version.split("-")[0] : "Retrieval fallback"}
              </p>
            </div>
            <span className={cn("flex h-10 w-10 items-center justify-center rounded-lg", activeModel ? "bg-brand-50 text-brand-700" : "bg-amber-soft text-amber-ink")}>
              <BrainCircuit className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-muted">
            {activeModel ? (
              <>
                Top-1 <strong className="font-semibold text-ink">{formatPercent(activeModel.metrics.validation?.top1 ?? 0, 1)}</strong> · Top-3{" "}
                {formatPercent(activeModel.metrics.validation?.top3 ?? 0, 1)} · {formatNumber(activeModel.classCount)} classes
                {stale ? " · stale" : ""}
              </>
            ) : (
              "Train the model once the library is imported."
            )}
          </p>
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.65fr_1fr]">
        <div className="card p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold tracking-[-0.01em]">Routing volume</h2>
              <p className="mt-0.5 text-xs text-muted">Last 14 days · API, CLI and Playground</p>
            </div>
            <div className="flex items-center gap-3 text-[0.7rem] font-semibold text-muted">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-sm bg-ink" /> Routed
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-sm bg-brand-400" /> Review / no match
              </span>
            </div>
          </div>
          <div className="mt-5 flex h-72 items-end gap-1.5 sm:gap-2.5">
            {daily.map((point) => {
              const totalHeight = point.routes === 0 ? 4 : Math.max(8, Math.round((point.routes / maxDaily) * 100));
              const otherShare = point.routes > 0 ? (point.other / point.routes) * 100 : 0;
              return (
                <div key={point.day} className="group flex h-full flex-1 flex-col items-center justify-end gap-2" title={`${point.day}: ${point.routes} routes (${point.routed} routed, ${point.other} review/no match)`}>
                  <div className="relative flex w-full flex-1 items-end justify-center">
                    <div
                      className={cn("relative flex w-full max-w-[34px] flex-col overflow-hidden rounded-t-md", point.routes === 0 ? "bg-line" : "bg-ink")}
                      style={{ height: `${totalHeight}%` }}
                    >
                      {otherShare > 0 && <div className="w-full bg-brand-400" style={{ height: `${otherShare}%` }} />}
                    </div>
                    {point.routes > 0 && (
                      <span className="pointer-events-none absolute -top-1 rounded-md bg-ink px-1.5 py-0.5 text-[0.62rem] font-bold text-white opacity-0 transition-opacity group-hover:opacity-100">
                        {point.routes}
                      </span>
                    )}
                  </div>
                  <span className="text-[0.62rem] font-semibold tabular-nums text-muted/70">{point.day.slice(8, 10)}</span>
                </div>
              );
            })}
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-xs text-muted">
            <span>
              Total: <strong className="font-semibold text-ink">{formatNumber(routes.total)}</strong> routes
            </span>
            {routes.total > 0 && (
              <span className="inline-flex items-center gap-1.5">
                <Timer className="h-3.5 w-3.5" /> Avg confidence (7 d): <strong className="font-semibold text-ink">{formatPercent(routes.avgConfidence7d, 1)}</strong>
              </span>
            )}
          </div>
        </div>

        <div className="card p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold tracking-[-0.01em]">Most routed skills</h2>
              <p className="mt-0.5 text-xs text-muted">By routing decisions in the last 30 days</p>
            </div>
            <Link href="/console/skills" className="text-xs font-semibold text-brand-700 hover:underline">
              View all
            </Link>
          </div>
          {topSkills.length === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed border-line-strong bg-paper/60 px-4 py-8 text-center">
              <p className="text-sm font-bold text-ink">No routes yet</p>
              <p className="mx-auto mt-1.5 max-w-xs text-xs leading-relaxed text-muted">
                Start in the playground or call the API; top skills will appear here.
              </p>
              <Link href="/console/playground" className="btn btn-secondary btn-sm mt-4">
                Open playground
              </Link>
            </div>
          ) : (
            <ul className="mt-5 space-y-4">
              {topSkills.map((skill, index) => (
                <li key={skill.slug}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-2.5">
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-paper-2 text-[0.65rem] font-bold text-muted">
                        {index + 1}
                      </span>
                      <div className="min-w-0">
                        <Link href={`/console/skills/${skill.slug}`} className="block truncate text-sm font-semibold text-ink hover:text-brand-700">
                          {skill.name}
                        </Link>
                        <p className="truncate text-[0.7rem] text-muted">
                          {skill.taskType} · {skill.domain}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 text-sm font-bold tabular-nums text-ink">{formatNumber(skill.routeCount)}</span>
                  </div>
                  <div className="ml-[1.85rem] mt-2 h-1.5 overflow-hidden rounded-full bg-paper-2">
                    <div className="h-full rounded-full bg-ink" style={{ width: `${Math.max(6, (skill.routeCount / maxTop) * 100)}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.65fr_1fr]">
        <div className="card overflow-hidden">
          <div className="flex items-center justify-between gap-2 border-b border-line px-5 py-4 sm:px-6">
            <div>
              <h2 className="text-base font-bold tracking-[-0.01em]">Recent routing decisions</h2>
              <p className="mt-0.5 text-xs text-muted">Live from the routing log</p>
            </div>
            <Link href="/console/activity" className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline">
              View all <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {recentRoutes.length === 0 ? (
            <div className="px-5 py-10 text-center text-sm text-muted sm:px-6">
              Decisions appear here as soon as an agent or the playground sends a task.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-line text-[0.68rem] font-bold uppercase tracking-[0.1em] text-muted/75">
                    <th className="px-5 py-2.5 font-bold sm:px-6">Time</th>
                    <th className="px-3 py-2.5 font-bold">Task</th>
                    <th className="px-3 py-3 font-bold">Skill</th>
                    <th className="px-3 py-2.5 font-bold">Decision</th>
                    <th className="px-3 py-2.5 font-bold">Outcome</th>
                    <th className="px-5 py-2.5 text-right font-bold sm:px-6">Confidence</th>
                  </tr>
                </thead>
                <tbody>
                  {recentRoutes.map((event) => (
                    <tr key={event.requestId} className="border-b border-line/70 last:border-0 hover:bg-paper/60">
                      <td className="whitespace-nowrap px-5 py-3 text-xs text-muted sm:px-6" title={formatDateTime(event.createdAt)}>
                        {formatTime(event.createdAt)}
                      </td>
                      <td className="max-w-[240px] px-3 py-3">
                        <span className="block truncate text-[0.83rem] font-semibold text-ink" title={event.task}>
                          {truncateText(event.task, 70)}
                        </span>
                      </td>
                      <td className="max-w-[190px] px-3 py-3">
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
                      <td className="px-3 py-3 text-xs text-muted">
                        {event.outcome ? `${OUTCOME_LABELS[event.outcome] ?? event.outcome} · ${event.helpfulness}/5` : "—"}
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
              <h2 className="text-base font-bold tracking-[-0.01em]">Task types</h2>
              <p className="mt-0.5 text-xs text-muted">Active skills by what the work is</p>
            </div>
            <LibraryBig className="h-4 w-4 text-brand-600" />
          </div>
          <ul className="mt-5 space-y-3.5">
            {library.byTaskType.slice(0, 8).map((item) => (
              <li key={item.value}>
                <div className="flex items-center justify-between gap-3 text-xs">
                  <Link href={`/console/skills?category=${encodeURIComponent(item.value)}`} className="truncate font-semibold text-ink hover:text-brand-700">
                    {item.value}
                  </Link>
                  <span className="shrink-0 font-mono font-semibold text-muted">{formatNumber(item.count)}</span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-paper-2">
                  <div className="h-full rounded-full bg-brand-500" style={{ width: `${Math.max(4, (item.count / maxTaskType) * 100)}%` }} />
                </div>
              </li>
            ))}
          </ul>
          <div className="mt-5 border-t border-line pt-4 text-[0.72rem] leading-relaxed text-muted">
            {formatNumber(library.active)} active skills across {library.taskTypes} task types and {library.domains} fields.
            {library.archived > 0 ? ` ${formatNumber(library.archived)} archived.` : ""}
          </div>
        </div>
      </div>
    </div>
  );
}
