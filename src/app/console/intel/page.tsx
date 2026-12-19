import Link from "next/link";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  Gauge,
  MessageSquareText,
  Sparkles,
  ThumbsUp,
  TrendingDown,
  TrendingUp,
} from "lucide-react";

import { cn } from "@/lib/cn";
import { formatDateTime, formatNumber, formatPercent, truncateText } from "@/lib/format";
import { getIntelData } from "@/lib/queries";
import { requireWorkspace } from "@/lib/workspaces";

export const dynamic = "force-dynamic";
export const metadata = { title: "Feedback intel" };

const OUTCOME_LABELS: Record<string, string> = {
  solved: "Solved",
  partially_solved: "Partial",
  not_solved: "Not solved",
  abandoned: "Abandoned",
};

function outcomeBadge(outcome: string) {
  if (outcome === "solved") return "badge badge-mint";
  if (outcome === "partially_solved") return "badge badge-amber";
  return "badge badge-rose";
}

function failureLabel(value: string): string {
  if (value === "none") return "No failure mode";
  return value
    .replace(/_/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

export default async function IntelPage() {
  const { workspace } = await requireWorkspace();
  const data = await getIntelData(workspace.id);
  const { totals, helpfulnessDistribution, failureModes, byTaskType, weakestSkills, strongestSkills, recent } = data;
  const maxHelpfulness = Math.max(1, ...helpfulnessDistribution.map((d) => d.count));
  const maxFailure = Math.max(1, ...failureModes.map((f) => f.count));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-600">Intelligence</p>
          <h1 className="mt-1 text-3xl font-bold tracking-[-0.035em] sm:text-4xl">Feedback intel</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
            What agents report after applying a skill: outcomes, helpfulness, quality dimensions, failure modes and corrections.
            These signals update each skill&apos;s quality prior and become weighted training examples for the next model.
          </p>
        </div>
        <Link href="/console/playground" className="btn btn-primary btn-sm">
          <Sparkles className="h-3.5 w-3.5" /> Route a task
        </Link>
      </div>

      {totals.feedbackCount === 0 ? (
        <div className="card px-6 py-14 text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
            <MessageSquareText className="h-7 w-7" />
          </span>
          <h2 className="mt-4 text-lg font-bold">No outcome feedback yet</h2>
          <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-muted">
            Every route response includes a usage contract with the feedback endpoint and route ID. Have your agent call{" "}
            <span className="code-inline">POST /api/v1/feedback</span> or <span className="code-inline">skilldesk feedback</span> after
            the task finishes — then the analysis appears here.
          </p>
          <Link href="/docs#feedback" className="btn btn-secondary btn-sm mt-5">
            Read the feedback contract
          </Link>
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="card p-5">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-[0.7rem] font-bold uppercase tracking-[0.14em] text-muted/80">Weighted solve rate</p>
                  <p className="mt-2 text-3xl font-bold tracking-[-0.04em]">{formatPercent(totals.solvedRate)}</p>
                </div>
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-mint-50 text-mint-600">
                  <CheckCircle2 className="h-5 w-5" />
                </span>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-muted">
                {formatNumber(totals.solved)} solved · {formatNumber(totals.partial)} partial · {formatNumber(totals.failed)} not solved ·{" "}
                {formatNumber(totals.abandoned)} abandoned
              </p>
            </div>
            <div className="card p-5">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-[0.7rem] font-bold uppercase tracking-[0.14em] text-muted/80">Helpfulness</p>
                  <p className="mt-2 text-3xl font-bold tracking-[-0.04em]">{totals.avgHelpfulness.toFixed(2)} / 5</p>
                </div>
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                  <ThumbsUp className="h-5 w-5" />
                </span>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-muted">
                Would reuse: <strong className="font-semibold text-ink">{formatPercent(totals.wouldReuseRate)}</strong> · {formatNumber(totals.feedbackCount)} reports
              </p>
            </div>
            <div className="card p-5">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-[0.7rem] font-bold uppercase tracking-[0.14em] text-muted/80">Quality dimensions</p>
                  <p className="mt-2 text-3xl font-bold tracking-[-0.04em]">{totals.avgAccuracy.toFixed(1)} / 5</p>
                </div>
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-sky-soft text-sky-ink">
                  <Gauge className="h-5 w-5" />
                </span>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-muted">
                Accuracy {totals.avgAccuracy.toFixed(1)} · actionability {totals.avgActionability.toFixed(1)} · completeness {totals.avgCompleteness.toFixed(1)}
              </p>
            </div>
            <div className="card p-5">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-[0.7rem] font-bold uppercase tracking-[0.14em] text-muted/80">Learning signals</p>
                  <p className="mt-2 text-3xl font-bold tracking-[-0.04em]">{formatNumber(totals.corrections)}</p>
                </div>
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-soft text-amber-ink">
                  <ArrowUpRight className="h-5 w-5" />
                </span>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-muted">
                Wrong-skill corrections · {formatNumber(totals.improvements)} improvement notes
              </p>
            </div>
          </div>

          <div className="grid gap-5 xl:grid-cols-[1fr_1fr]">
            <div className="card p-5 sm:p-6">
              <h2 className="text-base font-bold tracking-[-0.01em]">Helpfulness distribution</h2>
              <p className="mt-0.5 text-xs text-muted">1 = not helpful, 5 = solved easily</p>
              <div className="mt-5 space-y-3">
                {[...helpfulnessDistribution].reverse().map((item) => (
                  <div key={item.rating} className="flex items-center gap-3">
                    <span className="w-4 font-mono text-xs font-bold text-muted">{item.rating}</span>
                    <div className="h-6 flex-1 overflow-hidden rounded-md bg-paper-2">
                      <div
                        className={cn("h-full rounded-md", item.rating >= 4 ? "bg-mint-500" : item.rating === 3 ? "bg-brand-400" : "bg-rose-ink/70")}
                        style={{ width: `${Math.max(item.count > 0 ? 4 : 0, (item.count / maxHelpfulness) * 100)}%` }}
                      />
                    </div>
                    <span className="w-8 text-right font-mono text-xs font-bold tabular-nums">{item.count}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="card p-5 sm:p-6">
              <h2 className="text-base font-bold tracking-[-0.01em]">Failure modes</h2>
              <p className="mt-0.5 text-xs text-muted">Reported by agents after using a routed skill</p>
              <div className="mt-5 space-y-3">
                {failureModes.slice(0, 8).map((item) => (
                  <div key={item.value}>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-ink">{failureLabel(item.value)}</span>
                      <span className="font-mono font-bold text-muted">{formatNumber(item.count)}</span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-paper-2">
                      <div className={cn("h-full rounded-full", item.value === "wrong_skill" ? "bg-rose-ink/70" : item.value === "none" ? "bg-mint-500" : "bg-brand-500")} style={{ width: `${Math.max(3, (item.count / maxFailure) * 100)}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {byTaskType.length > 0 && (
            <div className="card overflow-hidden">
              <div className="border-b border-line px-5 py-4 sm:px-6">
                <h2 className="text-base font-bold tracking-[-0.01em]">Outcomes by task type</h2>
                <p className="mt-0.5 text-xs text-muted">Where skills solve work and where they fall short</p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-line text-[0.68rem] font-bold uppercase tracking-[0.1em] text-muted/75">
                      <th className="px-5 py-2.5 font-bold sm:px-6">Task type</th>
                      <th className="px-3 py-2.5 text-right font-bold">Reports</th>
                      <th className="px-3 py-2.5 text-right font-bold">Solved rate</th>
                      <th className="px-5 py-2.5 text-right font-bold sm:px-6">Avg helpfulness</th>
                    </tr>
                  </thead>
                  <tbody>
                    {byTaskType.map((row) => (
                      <tr key={row.taskType} className="border-b border-line/70 last:border-0 hover:bg-paper/60">
                        <td className="px-5 py-3 font-semibold text-ink sm:px-6">{row.taskType}</td>
                        <td className="px-3 py-3 text-right font-mono text-xs tabular-nums">{formatNumber(row.feedbackCount)}</td>
                        <td className="px-3 py-3 text-right font-mono text-xs font-bold tabular-nums">{formatPercent(row.solvedRate)}</td>
                        <td className="px-5 py-3 text-right font-mono text-xs tabular-nums sm:px-6">{row.avgHelpfulness.toFixed(2)} / 5</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="grid gap-5 xl:grid-cols-2">
            <div className="card p-5 sm:p-6">
              <h2 className="flex items-center gap-2 text-base font-bold tracking-[-0.01em]">
                <TrendingUp className="h-4 w-4 text-mint-600" /> Strongest skills
              </h2>
              <p className="mt-0.5 text-xs text-muted">Highest Bayesian quality prior from outcomes</p>
              <ul className="mt-4 space-y-3">
                {strongestSkills.map((skill) => (
                  <li key={skill.slug} className="flex items-start justify-between gap-3 border-b border-line pb-3 last:border-0 last:pb-0">
                    <div className="min-w-0">
                      <Link href={`/console/skills/${skill.slug}`} className="block truncate text-sm font-semibold text-ink hover:text-brand-700">
                        {skill.name}
                      </Link>
                      <p className="truncate text-[0.7rem] text-muted">
                        {skill.taskType} · {skill.domain} · {formatNumber(skill.feedbackCount)} reports
                      </p>
                    </div>
                    <span className="shrink-0 font-mono text-sm font-bold text-mint-600">{Math.round(skill.qualityScore * 100)}%</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="card p-5 sm:p-6">
              <h2 className="flex items-center gap-2 text-base font-bold tracking-[-0.01em]">
                <TrendingDown className="h-4 w-4 text-rose-ink" /> Needs attention
              </h2>
              <p className="mt-0.5 text-xs text-muted">Lowest quality prior — candidates for review or replacement</p>
              <ul className="mt-4 space-y-3">
                {weakestSkills.map((skill) => (
                  <li key={skill.slug} className="flex items-start justify-between gap-3 border-b border-line pb-3 last:border-0 last:pb-0">
                    <div className="min-w-0">
                      <Link href={`/console/skills/${skill.slug}`} className="block truncate text-sm font-semibold text-ink hover:text-brand-700">
                        {skill.name}
                      </Link>
                      <p className="truncate text-[0.7rem] text-muted">
                        {skill.taskType} · {skill.domain} · {formatNumber(skill.failed)} failed of {formatNumber(skill.feedbackCount)}
                      </p>
                    </div>
                    <span className="shrink-0 font-mono text-sm font-bold text-rose-ink">{Math.round(skill.qualityScore * 100)}%</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="card overflow-hidden">
            <div className="border-b border-line px-5 py-4 sm:px-6">
              <h2 className="flex items-center gap-2 text-base font-bold tracking-[-0.01em]">
                <MessageSquareText className="h-4 w-4 text-brand-600" /> Recent feedback
              </h2>
              <p className="mt-0.5 text-xs text-muted">Latest 30 outcome reports in this workspace</p>
            </div>
            <div className="divide-y divide-line/70">
              {recent.map((row) => (
                <div key={row.id} className="px-5 py-4 sm:px-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={outcomeBadge(row.outcome)}>{OUTCOME_LABELS[row.outcome] ?? row.outcome}</span>
                      <span className="font-mono text-xs font-bold text-ink">{row.helpfulness}/5</span>
                      {row.accuracy !== null && <span className="text-[0.7rem] text-muted">accuracy {row.accuracy}</span>}
                      {row.actionability !== null && <span className="text-[0.7rem] text-muted">actionability {row.actionability}</span>}
                      {row.completeness !== null && <span className="text-[0.7rem] text-muted">completeness {row.completeness}</span>}
                      {row.failureMode && (
                        <span className="badge badge-amber">
                          <AlertTriangle className="h-3 w-3" /> {failureLabel(row.failureMode)}
                        </span>
                      )}
                    </div>
                    <span className="text-[0.68rem] text-muted">{formatDateTime(row.createdAt)}</span>
                  </div>
                  <p className="mt-2 text-sm font-semibold text-ink" title={row.task}>
                    {truncateText(row.task, 140)}
                  </p>
                  <p className="mt-0.5 text-xs text-muted">
                    {row.skillName ? (
                      <Link href={`/console/skills/${row.skillSlug}`} className="font-semibold text-brand-700 hover:underline">
                        {row.skillName}
                      </Link>
                    ) : (
                      "No skill routed"
                    )}
                    {row.correctSkillSlug && (
                      <>
                        {" "}→ should have been{" "}
                        <Link href={`/console/skills/${row.correctSkillSlug}`} className="font-mono font-semibold text-mint-600 hover:underline">
                          {row.correctSkillSlug}
                        </Link>
                      </>
                    )}
                    {row.agentName && <span> · agent {row.agentName}{row.agentModel ? ` (${row.agentModel})` : ""}</span>}
                  </p>
                  {row.note && <p className="mt-1.5 border-l-2 border-line-strong pl-2.5 text-[0.8rem] leading-relaxed text-muted">{row.note}</p>}
                  {row.improvement && (
                    <p className="mt-1 flex items-start gap-1.5 text-[0.78rem] leading-relaxed text-brand-700">
                      <ArrowDownRight className="mt-0.5 h-3.5 w-3.5 shrink-0" /> Improvement: {row.improvement}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
