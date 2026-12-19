import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ArrowUpRight,
  Archive,
  BookOpen,
  CheckCircle2,
  GitBranch,
  Globe2,
  History,
  RotateCcw,
  Route,
  ShieldAlert,
  Sparkles,
  XCircle,
} from "lucide-react";

import { setSkillStatusAction } from "../actions";
import { Markdown } from "@/components/markdown";
import { TaskTypeIcon } from "@/components/task-icon";
import { formatDate, formatDateTime, formatNumber, riskLabel, shortSha } from "@/lib/format";
import { getSkillFeedbackStats } from "@/lib/queries";
import { getSkillBySlugAnyStatus } from "@/lib/search";
import { TASK_TYPE_BY_NAME } from "@/lib/taxonomy";
import { requireWorkspace } from "@/lib/workspaces";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const skill = await getSkillBySlugAnyStatus(slug);
  return { title: skill ? skill.name : "Skill not found" };
}

export default async function ConsoleSkillDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [{ user, workspace }, skill] = await Promise.all([requireWorkspace(), getSkillBySlugAnyStatus(slug)]);
  if (!skill) notFound();
  const platformAdmin = user.role === "admin" && workspace.isPlatform;
  const stats = await getSkillFeedbackStats(skill.slug);
  const nextStatus = skill.status === "active" ? "archived" : "active";
  const taskDef = TASK_TYPE_BY_NAME.get(skill.category);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/console/skills" className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-ink">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to library
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <Link href={`/console/playground?task=${encodeURIComponent(`Apply the ${skill.name} approach to my current task.`)}`} className="btn btn-secondary btn-sm">
            <Sparkles className="h-3.5 w-3.5" /> Test in playground
          </Link>
          <Link href={`/skills/${skill.slug}`} className="btn btn-secondary btn-sm" target="_blank">
            <Globe2 className="h-3.5 w-3.5" /> Public page
          </Link>
          {platformAdmin && (
            <form action={setSkillStatusAction}>
              <input type="hidden" name="slug" value={skill.slug} />
              <input type="hidden" name="status" value={nextStatus} />
              <button type="submit" className={skill.status === "active" ? "btn btn-danger btn-sm" : "btn btn-primary btn-sm"}>
                {skill.status === "active" ? <Archive className="h-3.5 w-3.5" /> : <RotateCcw className="h-3.5 w-3.5" />}
                {skill.status === "active" ? "Archive" : "Reactivate"}
              </button>
            </form>
          )}
        </div>
      </div>

      {skill.status !== "active" && (
        <div className="flex items-center gap-2.5 rounded-xl border border-[#ecd9b7] bg-amber-soft px-4 py-3.5 text-sm font-semibold text-amber-ink">
          <ShieldAlert className="h-4 w-4 shrink-0" />
          This skill is {skill.status === "archived" ? "archived" : "a draft"} and is excluded from search and routing.
        </div>
      )}

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-6">
          <div className="card overflow-hidden">
            <div className="border-b border-line px-6 py-7 sm:px-8">
              <div className="flex flex-wrap items-center gap-2">
                <span className="badge badge-brand">
                  {taskDef && <TaskTypeIcon slug={taskDef.slug} className="h-3 w-3" />}
                  {skill.category}
                </span>
                <span className="badge badge-neutral">{skill.domain}</span>
                <span className="badge badge-neutral">{skill.source === "github" ? "GitHub catalog" : skill.source === "api" ? "API" : skill.source}</span>
                {skill.status !== "active" && <span className="badge badge-amber">{skill.status === "archived" ? "Archived" : "Draft"}</span>}
              </div>
              <h1 className="mt-4 text-balance text-3xl font-bold leading-tight tracking-[-0.035em] sm:text-4xl">{skill.name}</h1>
              <p className="mt-2 font-mono text-xs text-muted">{skill.slug}</p>
              <p className="mt-3 max-w-3xl text-base leading-relaxed text-muted">{skill.summary}</p>
              <div className="mt-5 flex flex-wrap gap-2">
                <span className="badge badge-neutral">
                  <ShieldAlert className="h-3 w-3" /> {riskLabel(skill.riskLevel)}
                </span>
                <span className="badge badge-neutral">v{skill.version}</span>
                <span className="badge badge-neutral">Updated {formatDate(skill.updatedAt)}</span>
                {stats && stats.routeCount > 0 && (
                  <span className="badge badge-mint">
                    <CheckCircle2 className="h-3 w-3" /> {formatNumber(stats.routeCount)} routes
                  </span>
                )}
              </div>
            </div>
            <div className="px-6 py-7 sm:px-8 sm:py-9">
              <Markdown content={skill.content} />
            </div>
          </div>
        </div>

        <aside className="space-y-5">
          <div className="card p-5">
            <h2 className="flex items-center gap-2 text-sm font-bold">
              <Sparkles className="h-4 w-4 text-brand-600" /> Usage &amp; outcomes
            </h2>
            <div className="mt-4 grid grid-cols-3 gap-2.5 text-center">
              <div className="rounded-lg border border-line bg-paper/50 px-2 py-3">
                <Route className="mx-auto h-4 w-4 text-brand-600" />
                <p className="mt-1.5 text-lg font-bold leading-none">{formatNumber(stats?.routeCount ?? 0)}</p>
                <p className="mt-1 text-[0.62rem] font-bold uppercase tracking-wider text-muted/70">Routes</p>
              </div>
              <div className="rounded-lg border border-line bg-paper/50 px-2 py-3">
                <CheckCircle2 className="mx-auto h-4 w-4 text-mint-600" />
                <p className="mt-1.5 text-lg font-bold leading-none">{formatNumber(stats?.solved ?? 0)}</p>
                <p className="mt-1 text-[0.62rem] font-bold uppercase tracking-wider text-muted/70">Solved</p>
              </div>
              <div className="rounded-lg border border-line bg-paper/50 px-2 py-3">
                <XCircle className="mx-auto h-4 w-4 text-rose-ink" />
                <p className="mt-1.5 text-lg font-bold leading-none">{formatNumber(stats?.failed ?? 0)}</p>
                <p className="mt-1 text-[0.62rem] font-bold uppercase tracking-wider text-muted/70">Failed</p>
              </div>
            </div>
            <div className="mt-3 flex items-center justify-between text-[0.72rem] text-muted">
              <span>{formatNumber(stats?.feedbackCount ?? 0)} outcome reports</span>
              <span className="font-semibold text-ink">{Math.round((stats?.qualityScore ?? 0.55) * 100)}% quality prior</span>
            </div>
            {skill.lastRoutedAt && (
              <p className="mt-2 text-[0.72rem] text-muted">Last routed: {formatDateTime(skill.lastRoutedAt)}</p>
            )}
          </div>

          <div className="card p-5">
            <h2 className="flex items-center gap-2 text-sm font-bold">
              <BookOpen className="h-4 w-4 text-brand-600" /> Metadata
            </h2>
            <dl className="mt-4 space-y-3 text-sm">
              {skill.whenToUse && (
                <div>
                  <dt className="text-[0.68rem] font-bold uppercase tracking-[0.12em] text-muted/75">When to use</dt>
                  <dd className="mt-1 text-[0.82rem] leading-relaxed text-muted">{skill.whenToUse}</dd>
                </div>
              )}
              <div>
                <dt className="text-[0.68rem] font-bold uppercase tracking-[0.12em] text-muted/75">Tags</dt>
                <dd className="mt-1.5 flex flex-wrap gap-1.5">
                  {skill.tags.map((tag) => (
                    <Link key={tag} href={`/console/skills?tag=${encodeURIComponent(tag)}`} className="rounded-md bg-paper-2 px-2 py-0.5 text-[0.7rem] font-semibold text-muted hover:bg-brand-50 hover:text-brand-700">
                      {tag}
                    </Link>
                  ))}
                </dd>
              </div>
              {skill.tools.length > 0 && (
                <div>
                  <dt className="text-[0.68rem] font-bold uppercase tracking-[0.12em] text-muted/75">Tools</dt>
                  <dd className="mt-1.5 flex flex-wrap gap-1.5">
                    {skill.tools.map((tool) => (
                      <span key={tool} className="rounded-md border border-line bg-white px-2 py-0.5 text-[0.7rem] font-semibold text-ink">
                        {tool}
                      </span>
                    ))}
                  </dd>
                </div>
              )}
              <div>
                <dt className="text-[0.68rem] font-bold uppercase tracking-[0.12em] text-muted/75">Content hash</dt>
                <dd className="mt-0.5 font-mono text-[0.7rem] text-muted">{shortSha(skill.contentHash, 16)}</dd>
              </div>
            </dl>
          </div>

          {skill.triggers.length > 0 && (
            <div className="card p-5">
              <h2 className="flex items-center gap-2 text-sm font-bold">
                <History className="h-4 w-4 text-brand-600" /> Triggers
              </h2>
              <ul className="mt-3 space-y-2 text-[0.82rem] leading-relaxed text-muted">
                {skill.triggers.slice(0, 6).map((trigger) => (
                  <li key={trigger} className="flex gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-400" />
                    <span>{trigger}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="card p-5">
            <h2 className="flex items-center gap-2 text-sm font-bold">
              <GitBranch className="h-4 w-4 text-brand-600" /> Attribution &amp; license
            </h2>
            <dl className="mt-4 space-y-3 text-[0.82rem]">
              {skill.sourceRepo && (
                <div>
                  <dt className="text-[0.68rem] font-bold uppercase tracking-[0.12em] text-muted/75">Repository</dt>
                  <dd className="mt-0.5 font-mono text-[0.76rem] font-semibold text-ink">{skill.sourceRepo}</dd>
                </div>
              )}
              {skill.sourcePath && (
                <div>
                  <dt className="text-[0.68rem] font-bold uppercase tracking-[0.12em] text-muted/75">Path</dt>
                  <dd className="mt-0.5 break-all font-mono text-[0.7rem] text-muted">{skill.sourcePath}</dd>
                </div>
              )}
              {skill.sourceCommit && (
                <div>
                  <dt className="text-[0.68rem] font-bold uppercase tracking-[0.12em] text-muted/75">Commit</dt>
                  <dd className="mt-0.5 font-mono text-[0.72rem] text-muted">{shortSha(skill.sourceCommit, 12)}</dd>
                </div>
              )}
              <div>
                <dt className="text-[0.68rem] font-bold uppercase tracking-[0.12em] text-muted/75">License</dt>
                <dd className="mt-0.5 font-semibold text-ink">{skill.license ?? "See source repository"}</dd>
              </div>
              {skill.author && (
                <div>
                  <dt className="text-[0.68rem] font-bold uppercase tracking-[0.12em] text-muted/75">Author</dt>
                  <dd className="mt-0.5 font-semibold text-ink">{skill.author}</dd>
                </div>
              )}
            </dl>
            {skill.sourceUrl && (
              <a href={skill.sourceUrl} target="_blank" rel="noreferrer noopener" className="btn btn-secondary btn-sm mt-4 w-full">
                <Globe2 className="h-3.5 w-3.5" /> Original on GitHub <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
