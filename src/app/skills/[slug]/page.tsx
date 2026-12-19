import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpRight, CheckCircle2, GitBranch, Globe2, Route, ShieldAlert, Sparkles } from "lucide-react";

import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { Markdown } from "@/components/markdown";
import { TaskTypeIcon } from "@/components/task-icon";
import { formatDate, formatNumber, riskLabel, shortSha } from "@/lib/format";
import { getSkillBySlug } from "@/lib/search";
import { TASK_TYPE_BY_NAME } from "@/lib/taxonomy";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const skill = await getSkillBySlug(slug);
  if (!skill) return { title: "Skill not found" };
  return { title: `${skill.name} — ${skill.category}`, description: skill.summary };
}

export default async function PublicSkillPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const skill = await getSkillBySlug(slug);
  if (!skill) notFound();
  const taskDef = TASK_TYPE_BY_NAME.get(skill.category);

  return (
    <div className="min-h-screen bg-paper">
      <SiteHeader active="library" />

      <main className="mx-auto w-full max-w-[1240px] px-5 py-8 sm:px-8 sm:py-10">
        <div className="mb-6 flex flex-wrap items-center gap-2 text-xs font-semibold text-muted">
          <Link href="/library" className="inline-flex items-center gap-1.5 hover:text-ink">
            <ArrowLeft className="h-3.5 w-3.5" /> Library
          </Link>
          <span className="text-line-strong">/</span>
          <Link href={`/library?task=${taskDef?.slug ?? ""}`} className="inline-flex items-center gap-1.5 text-ink hover:text-brand-600">
            {taskDef && <TaskTypeIcon slug={taskDef.slug} className="h-3.5 w-3.5 text-brand-600" />}
            {skill.category}
          </Link>
          <span className="text-line-strong">/</span>
          <Link href={`/library?domain=${encodeURIComponent(skill.domain)}`} className="hover:text-ink">
            {skill.domain}
          </Link>
        </div>

        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_330px]">
          <div className="min-w-0 space-y-6">
            <div className="card overflow-hidden">
              <div className="border-b border-line px-6 py-7 sm:px-8">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="badge badge-brand">
                    {taskDef && <TaskTypeIcon slug={taskDef.slug} className="h-3 w-3" />}
                    {skill.category}
                  </span>
                  <span className="badge badge-neutral">{skill.domain}</span>
                  <span className="badge badge-neutral">
                    <ShieldAlert className="h-3 w-3" /> {riskLabel(skill.riskLevel)}
                  </span>
                  <span className="badge badge-neutral">v{skill.version}</span>
                </div>
                <h1 className="mt-4 text-balance text-3xl font-bold leading-tight tracking-[-0.035em] sm:text-4xl">{skill.name}</h1>
                <p className="mt-2 font-mono text-xs text-muted">{skill.slug}</p>
                <p className="mt-3 max-w-3xl text-base leading-relaxed text-muted">{skill.summary}</p>
                {skill.feedbackCount > 0 && (
                  <div className="mt-5 inline-flex items-center gap-2 rounded-lg border border-mint-200 bg-mint-50 px-3 py-1.5 text-xs font-semibold text-mint-600">
                    <CheckCircle2 className="h-3.5 w-3.5" /> {Math.round(skill.qualityScore * 100)}% quality prior from{" "}
                    {formatNumber(skill.feedbackCount)} outcome report{skill.feedbackCount === 1 ? "" : "s"}
                  </div>
                )}
              </div>
              <div className="px-6 py-7 sm:px-8 sm:py-9">
                <Markdown content={skill.content} />
              </div>
            </div>
          </div>

          <aside className="space-y-5 lg:sticky lg:top-24">
            <div className="card p-5">
              <h2 className="flex items-center gap-2 text-sm font-bold">
                <Sparkles className="h-4 w-4 text-brand-600" /> At a glance
              </h2>
              <dl className="mt-4 space-y-3 text-sm">
                <div>
                  <dt className="text-[0.7rem] font-bold uppercase tracking-[0.12em] text-muted/75">Task type</dt>
                  <dd className="mt-0.5 font-semibold text-ink">{skill.category}</dd>
                </div>
                <div>
                  <dt className="text-[0.7rem] font-bold uppercase tracking-[0.12em] text-muted/75">Field</dt>
                  <dd className="mt-0.5 font-semibold text-ink">{skill.domain}</dd>
                </div>
                {skill.whenToUse && (
                  <div>
                    <dt className="text-[0.7rem] font-bold uppercase tracking-[0.12em] text-muted/75">When to use</dt>
                    <dd className="mt-1 text-[0.82rem] leading-relaxed text-muted">{skill.whenToUse}</dd>
                  </div>
                )}
                {skill.tags.length > 0 && (
                  <div>
                    <dt className="text-[0.7rem] font-bold uppercase tracking-[0.12em] text-muted/75">Tags</dt>
                    <dd className="mt-1.5 flex flex-wrap gap-1.5">
                      {skill.tags.slice(0, 12).map((tag) => (
                        <span key={tag} className="rounded-md bg-paper-2 px-2 py-0.5 text-[0.7rem] font-semibold text-muted">
                          {tag}
                        </span>
                      ))}
                    </dd>
                  </div>
                )}
                {skill.tools.length > 0 && (
                  <div>
                    <dt className="text-[0.7rem] font-bold uppercase tracking-[0.12em] text-muted/75">Tools &amp; technologies</dt>
                    <dd className="mt-1.5 flex flex-wrap gap-1.5">
                      {skill.tools.slice(0, 12).map((tool) => (
                        <span key={tool} className="rounded-md border border-line bg-white px-2 py-0.5 text-[0.7rem] font-semibold text-ink">
                          {tool}
                        </span>
                      ))}
                    </dd>
                  </div>
                )}
                {skill.routeCount > 0 && (
                  <div>
                    <dt className="text-[0.7rem] font-bold uppercase tracking-[0.12em] text-muted/75">Routing</dt>
                    <dd className="mt-0.5 flex items-center gap-1.5 text-[0.82rem] font-semibold text-ink">
                      <Route className="h-3.5 w-3.5 text-brand-600" /> Routed {formatNumber(skill.routeCount)} times
                    </dd>
                  </div>
                )}
              </dl>
            </div>

            {skill.triggers.length > 0 && (
              <div className="card p-5">
                <h2 className="flex items-center gap-2 text-sm font-bold">
                  <Route className="h-4 w-4 text-brand-600" /> Example triggers
                </h2>
                <ul className="mt-3 space-y-2 text-[0.82rem] leading-relaxed text-muted">
                  {skill.triggers.slice(0, 7).map((trigger) => (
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
                    <dt className="text-[0.7rem] font-bold uppercase tracking-[0.12em] text-muted/75">Repository</dt>
                    <dd className="mt-0.5 font-mono text-[0.76rem] font-semibold text-ink">{skill.sourceRepo}</dd>
                  </div>
                )}
                {skill.author && (
                  <div>
                    <dt className="text-[0.7rem] font-bold uppercase tracking-[0.12em] text-muted/75">Author / collection</dt>
                    <dd className="mt-0.5 font-semibold text-ink">{skill.author}</dd>
                  </div>
                )}
                <div>
                  <dt className="text-[0.7rem] font-bold uppercase tracking-[0.12em] text-muted/75">License</dt>
                  <dd className="mt-0.5 font-semibold text-ink">{skill.license ?? "See source repository"}</dd>
                </div>
                {skill.sourceCommit && (
                  <div>
                    <dt className="text-[0.7rem] font-bold uppercase tracking-[0.12em] text-muted/75">Commit</dt>
                    <dd className="mt-0.5 font-mono text-[0.76rem] text-muted">{shortSha(skill.sourceCommit, 12)}</dd>
                  </div>
                )}
                <div>
                  <dt className="text-[0.7rem] font-bold uppercase tracking-[0.12em] text-muted/75">Last updated</dt>
                  <dd className="mt-0.5 text-muted">{formatDate(skill.updatedAt)}</dd>
                </div>
              </dl>
              {skill.sourceUrl && (
                <a href={skill.sourceUrl} target="_blank" rel="noreferrer noopener" className="btn btn-secondary btn-sm mt-4 w-full">
                  <Globe2 className="h-3.5 w-3.5" /> Original on GitHub <ArrowUpRight className="h-3.5 w-3.5" />
                </a>
              )}
              <p className="mt-3 text-[0.7rem] leading-relaxed text-muted/80">
                SkillDesk mirrors the SKILL.md only; scripts and references stay in the upstream repository. Attribution never affects
                the skill&apos;s task type or field.
              </p>
            </div>

            <div className="card-dark p-5">
              <p className="text-sm font-bold text-white">Route a task to this skill</p>
              <p className="mt-1.5 text-xs leading-relaxed text-white/60">
                Send your task to the API and get the full skill plus a usage contract.
              </p>
              <div className="mt-4 flex flex-col gap-2">
                <Link href="/signup" className="btn btn-accent w-full">
                  Start free
                </Link>
                <Link href="/console/playground" className="btn btn-dark w-full">
                  <Route className="h-4 w-4" /> Open playground
                </Link>
              </div>
            </div>
          </aside>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
