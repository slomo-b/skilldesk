import Link from "next/link";
import { Activity, ArrowUpRight, History, ListChecks, MessageSquareText } from "lucide-react";

import {
  decisionLabel,
  feedbackLabel,
  formatDateTime,
  formatMs,
  formatPercent,
  formatRelative,
  truncateText,
} from "@/lib/format";
import { getRecentAuditLogs, getRecentRouteEvents } from "@/lib/queries";

export const dynamic = "force-dynamic";
export const metadata = { title: "Aktivität" };

function decisionBadge(decision: string) {
  if (decision === "routed") return "badge badge-mint";
  if (decision === "review") return "badge badge-amber";
  return "badge badge-rose";
}

function feedbackBadge(feedback: string | null) {
  if (feedback === "helpful") return "badge badge-mint";
  if (feedback === "wrong_skill") return "badge badge-rose";
  if (feedback === "not_helpful") return "badge badge-amber";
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
  const [events, audits] = await Promise.all([getRecentRouteEvents(120), getRecentAuditLogs(18)]);
  const routed = events.filter((e) => e.decision === "routed").length;
  const withFeedback = events.filter((e) => e.feedback !== null).length;
  const helpful = events.filter((e) => e.feedback === "helpful").length;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-600">Protokoll</p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-[-0.035em] sm:text-4xl">Aktivität</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
          Die letzten Routing-Entscheidungen aller Agents, CLI-Aufrufe und Playground-Tests – inklusive Feedback, Latenz
          und eingesetztem Modell. Aufbewahrung: standardmässig 90 Tage (per Cron bereinigt).
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="card flex items-center gap-4 p-5">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
            <Activity className="h-5 w-5" />
          </span>
          <div>
            <p className="text-[0.68rem] font-bold uppercase tracking-[0.12em] text-muted/75">Routen im Log</p>
            <p className="mt-0.5 text-2xl font-extrabold tracking-[-0.03em]">{events.length}</p>
          </div>
        </div>
        <div className="card flex items-center gap-4 p-5">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-mint-50 text-mint-600">
            <ListChecks className="h-5 w-5" />
          </span>
          <div>
            <p className="text-[0.68rem] font-bold uppercase tracking-[0.12em] text-muted/75">Geroutet</p>
            <p className="mt-0.5 text-2xl font-extrabold tracking-[-0.03em]">
              {routed} <span className="text-sm font-bold text-muted">/ {events.length}</span>
            </p>
          </div>
        </div>
        <div className="card flex items-center gap-4 p-5">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-100 text-violet-700">
            <MessageSquareText className="h-5 w-5" />
          </span>
          <div>
            <p className="text-[0.68rem] font-bold uppercase tracking-[0.12em] text-muted/75">Feedback</p>
            <p className="mt-0.5 text-2xl font-extrabold tracking-[-0.03em]">
              {withFeedback} <span className="text-sm font-bold text-muted">· {helpful} hilfreich</span>
            </p>
          </div>
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-4 sm:px-6">
          <div>
            <h2 className="text-base font-extrabold tracking-[-0.01em]">Routing-Entscheidungen</h2>
            <p className="mt-0.5 text-xs text-muted">Neueste zuerst · maximal 120 Einträge</p>
          </div>
          <Link href="/console/playground" className="btn btn-secondary btn-sm">
            Neue Route testen <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        {events.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-paper-2 text-muted">
              <Activity className="h-6 w-6" />
            </span>
            <h3 className="mt-4 text-base font-extrabold">Noch keine Routen protokolliert</h3>
            <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-muted">
              Sobald ein Agent die API aufruft oder du im Playground eine Aufgabe routest, erscheint die Entscheidung hier.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1000px] text-left text-sm">
              <thead>
                <tr className="border-b border-line text-[0.66rem] font-bold uppercase tracking-[0.1em] text-muted/75">
                  <th className="px-5 py-2.5 font-bold sm:px-6">Zeit</th>
                  <th className="px-3 py-2.5 font-bold">Quelle</th>
                  <th className="px-3 py-2.5 font-bold">Aufgabe</th>
                  <th className="px-3 py-2.5 font-bold">Skill</th>
                  <th className="px-3 py-2.5 font-bold">Entscheidung</th>
                  <th className="px-3 py-2.5 font-bold">Feedback</th>
                  <th className="px-3 py-2.5 text-right font-bold">Konfidenz</th>
                  <th className="px-3 py-2.5 text-right font-bold">Latenz</th>
                  <th className="px-5 py-2.5 font-bold sm:px-6">Key / Modell</th>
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
                          → korrekt: {event.correctSkillSlug}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3.5">
                      <span className={decisionBadge(event.decision)}>{decisionLabel(event.decision)}</span>
                      <span className="mt-1 block text-[0.66rem] font-semibold text-muted/75">
                        {event.decisionMode === "model" ? "Decision-Modell" : "Retrieval"}
                      </span>
                    </td>
                    <td className="max-w-[150px] px-3 py-3.5">
                      <span className={feedbackBadge(event.feedback)}>{feedbackLabel(event.feedback)}</span>
                      {event.feedbackNote && (
                        <span className="mt-1 block text-[0.68rem] leading-snug text-muted" title={event.feedbackNote}>
                          {truncateText(event.feedbackNote, 52)}
                        </span>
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

      <div className="card overflow-hidden">
        <div className="border-b border-line px-5 py-4 sm:px-6">
          <h2 className="flex items-center gap-2 text-base font-extrabold tracking-[-0.01em]">
            <History className="h-4 w-4 text-brand-600" /> Audit-Log
          </h2>
          <p className="mt-0.5 text-xs text-muted">Admin-Aktionen der letzten Zeit</p>
        </div>
        {audits.length === 0 ? (
          <div className="px-5 py-8 text-center text-sm text-muted sm:px-6">Noch keine Admin-Aktionen protokolliert.</div>
        ) : (
          <ul className="divide-y divide-line/70">
            {audits.map((entry) => (
              <li key={entry.id} className="flex flex-wrap items-start justify-between gap-3 px-5 py-3.5 sm:px-6">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="badge badge-neutral font-mono">{entry.action}</span>
                    <span className="text-xs font-bold text-ink">{entry.entity}{entry.entityId ? ` · ${truncateText(entry.entityId, 48)}` : ""}</span>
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
    </div>
  );
}
