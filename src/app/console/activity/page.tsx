import Link from "next/link";
import { Activity, ArrowUpRight, History, ListChecks, MessageSquareText } from "lucide-react";

import {
  decisionLabel,
  formatDateTime,
  formatMs,
  formatPercent,
  formatRelative,
  truncateText,
} from "@/lib/format";
import { getRecentAuditLogs, getRecentRouteEvents } from "@/lib/queries";
import { requireWorkspace } from "@/lib/workspaces";

export const dynamic = "force-dynamic";
export const metadata = { title: "Activity" };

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

function outcomeBadge(outcome: string | null) {
  if (outcome === "solved") return "badge badge-mint";
  if (outcome === "partially_solved") return "badge badge-amber";
  if (outcome === "not_solved" || outcome === "abandoned") return "badge badge-rose";
  return "badge badge-neutral";
}

function sourceLabel(source: string) {
  if (source === "cli") return "CLI";
  if (source === "playground") return "Playground";
  return "API";
}

function auditSummary(metadata: Record<string, unknown>): string {
  const entries = Object.entries(metadata).filter(([, value]) => value !== null && value !== undefined && value !== "");
  if (entries.length === 0) return "—";
  return entries
    .slice(0, 3)
    .map(([key, value]) => `${key}: ${typeof value === "object" ? JSON.stringify(value) : String(value)}`)
    .join(" · ");
}

export default async function ActivityPage() {
  const { user, workspace } = await requireWorkspace();
  const [events, audits] = await Promise.all([
    getRecentRouteEvents(workspace.id, 120),
    user.role === "admin" ? getRecentAuditLogs(18) : Promise.resolve([]),
  ]);
  const routed = events.filter((e) => e.decision === "routed").length;
  const withFeedback = events.filter((e) => e.outcome !== null).length;
  const solved = events.filter((e) => e.outcome === "solved").length;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-600">Log</p>
        <h1 className="mt-1 text-3xl font-bold tracking-[-0.035em] sm:text-4xl">Activity</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
          Recent routing decisions from your agents, the CLI and the playground — with outcomes, latency and model version.
          Events are retained for 90 days by default and pruned by the maintenance cron.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="card flex items-center gap-4 p-5">
          <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
            <Activity className="h-5 w-5" />
          </span>
          <div>
            <p className="text-[0.68rem] font-bold uppercase tracking-[0.12em] text-muted/75">Routes in log</p>
            <p className="mt-0.5 text-2xl font-bold tracking-[-0.03em]">{events.length}</p>
          </div>
        </div>
        <div className="card flex items-center gap-4 p-5">
          <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-mint-50 text-mint-600">
            <ListChecks className="h-5 w-5" />
          </span>
          <div>
            <p className="text-[0.68rem] font-bold uppercase tracking-[0.12em] text-muted/75">Routed</p>
            <p className="mt-0.5 text-2xl font-bold tracking-[-0.03em]">
              {routed} <span className="text-sm font-semibold text-muted">/ {events.length}</span>
            </p>
          </div>
        </div>
        <div className="card flex items-center gap-4 p-5">
          <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
            <MessageSquareText className="h-5 w-5" />
          </span>
          <div>
            <p className="text-[0.68rem] font-bold uppercase tracking-[0.12em] text-muted/75">Outcome feedback</p>
            <p className="mt-0.5 text-2xl font-bold tracking-[-0.03em]">
              {withFeedback} <span className="text-sm font-semibold text-muted">· {solved} solved</span>
            </p>
          </div>
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-4 sm:px-6">
          <div>
            <h2 className="text-base font-bold tracking-[-0.01em]">Routing decisions</h2>
            <p className="mt-0.5 text-xs text-muted">Newest first · up to 120 entries</p>
          </div>
          <Link href="/console/playground" className="btn btn-secondary btn-sm">
            Test a new route <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        {events.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-paper-2 text-muted">
              <Activity className="h-6 w-6" />
            </span>
            <h3 className="mt-4 text-base font-bold">No routes logged yet</h3>
            <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-muted">
              Once an agent calls the API or you route a task in the playground, the decision appears here.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1040px] text-left text-sm">
              <thead>
                <tr className="border-b border-line text-[0.66rem] font-bold uppercase tracking-[0.1em] text-muted/75">
                  <th className="px-5 py-2.5 font-bold sm:px-6">Time</th>
                  <th className="px-3 py-2.5 font-bold">Source</th>
                  <th className="px-3 py-2.5 font-bold">Task</th>
                  <th className="px-3 py-2.5 font-bold">Skill</th>
                  <th className="px-3 py-2.5 font-bold">Decision</th>
                  <th className="px-3 py-2.5 font-bold">Outcome</th>
                  <th className="px-3 py-2.5 text-right font-bold">Confidence</th>
                  <th className="px-3 py-2.5 text-right font-bold">Latency</th>
                  <th className="px-5 py-2.5 font-bold sm:px-6">Key / model</th>
                </tr>
              </thead>
              <tbody>
                {events.map((event) => (
                  <tr key={event.id} className="border-b border-line/70 align-top last:border-0 hover:bg-paper/60">
                    <td className="whitespace-nowrap px-5 py-3.5 text-xs text-muted sm:px-6" title={formatDateTime(event.createdAt)}>
                      <span className="block font-semibold text-ink">{formatRelative(event.createdAt)}</span>
                      <span className="text-[0.68rem]">{formatDateTime(event.createdAt)}</span>
                    </td>
                    <td className="px-3 py-3.5">
                      <span className="badge badge-neutral">{sourceLabel(event.source)}</span>
                    </td>
                    <td className="max-w-[280px] px-3 py-3.5">
                      <span className="block text-[0.82rem] font-semibold leading-snug text-ink" title={event.task}>
                        {truncateText(event.task, 96)}
                      </span>
                    </td>
                    <td className="max-w-[210px] px-3 py-3.5">
                      {event.skillSlug ? (
                        <Link href={`/console/skills/${event.skillSlug}`} className="block truncate font-mono text-[0.72rem] font-semibold text-brand-700 hover:underline" title={event.skillSlug}>
                          {event.skillSlug}
                        </Link>
                      ) : (
                        <span className="text-xs text-muted">—</span>
                      )}
                      {event.correctSkillSlug && (
                        <span className="mt-0.5 block truncate font-mono text-[0.66rem] text-mint-600" title={event.correctSkillSlug}>
                          → correct: {event.correctSkillSlug}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3.5">
                      <span className={decisionBadge(event.decision)}>{decisionLabel(event.decision)}</span>
                      <span className="mt-1 block text-[0.66rem] font-semibold text-muted/75">
                        {event.decisionMode === "model" ? "Decision model" : "Retrieval"}
                      </span>
                    </td>
                    <td className="max-w-[190px] px-3 py-3.5">
                      {event.outcome ? (
                        <>
                          <span className={outcomeBadge(event.outcome)}>{OUTCOME_LABELS[event.outcome] ?? event.outcome}</span>
                          <span className="mt-1 block text-[0.68rem] font-semibold text-muted">
                            {event.helpfulness}/5{event.failureMode ? ` · ${event.failureMode}` : ""}
                          </span>
                          {event.feedbackNote && (
                            <span className="mt-0.5 block text-[0.68rem] leading-snug text-muted" title={event.feedbackNote}>
                              {truncateText(event.feedbackNote, 52)}
                            </span>
                          )}
                        </>
                      ) : (
                        <span className="badge badge-neutral">Pending</span>
                      )}
                    </td>
                    <td className="px-3 py-3.5 text-right">
                      <span className="font-mono text-xs font-bold tabular-nums">{formatPercent(event.confidence)}</span>
                      <span className="ml-1 text-[0.65rem] text-muted/70">±{formatPercent(event.margin)}</span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3.5 text-right font-mono text-xs tabular-nums text-muted">{formatMs(event.totalMs)}</td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-[0.7rem] text-muted sm:px-6">
                      <span className="block font-semibold text-ink/80">{event.keyName ?? "Playground"}</span>
                      <span className="font-mono text-[0.66rem]">{event.modelVersion ? truncateText(event.modelVersion, 22) : "retrieval"}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {user.role === "admin" && (
        <div className="card overflow-hidden">
          <div className="border-b border-line px-5 py-4 sm:px-6">
            <h2 className="flex items-center gap-2 text-base font-bold tracking-[-0.01em]">
              <History className="h-4 w-4 text-brand-600" /> Audit log
            </h2>
            <p className="mt-0.5 text-xs text-muted">Recent platform admin actions</p>
          </div>
          {audits.length === 0 ? (
            <div className="px-5 py-8 text-center text-sm text-muted sm:px-6">No admin actions logged yet.</div>
          ) : (
            <ul className="divide-y divide-line/70">
              {audits.map((entry) => (
                <li key={entry.id} className="flex flex-wrap items-start justify-between gap-3 px-5 py-3.5 sm:px-6">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="badge badge-neutral font-mono">{entry.action}</span>
                      <span className="text-xs font-semibold text-ink">{entry.entity}{entry.entityId ? ` · ${truncateText(entry.entityId, 48)}` : ""}</span>
                    </div>
                    <p className="mt-1 break-words text-[0.72rem] leading-relaxed text-muted">{auditSummary(entry.metadata)}</p>
                  </div>
                  <div className="shrink-0 text-right text-[0.7rem] text-muted">
                    <span className="block font-semibold text-ink/75">{entry.userName ?? "System"}</span>
                    <span title={formatDateTime(entry.createdAt)}>{formatDateTime(entry.createdAt)}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
