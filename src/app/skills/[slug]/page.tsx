import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpRight, BookOpen, CheckCircle2, GitBranch, Globe2, Route, ShieldAlert, Sparkles } from "lucide-react";

import { Logo } from "@/components/logo";
import { Markdown } from "@/components/markdown";
import { formatDate, formatNumber, riskLabel, shortSha } from "@/lib/format";
import { getSkillBySlug } from "@/lib/search";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const skill = await getSkillBySlug(slug);
  if (!skill) return { title: "Skill nicht gefunden" };
  return { title: skill.name, description: skill.summary };
}

export default async function PublicSkillPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const skill = await getSkillBySlug(slug);
  if (!skill) notFound();

  return (
    <div className="min-h-screen bg-paper">
      <header className="border-b border-line bg-white/70 backdrop-blur">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <Logo />
          <div className="flex items-center gap-2">
            <Link href="/" className="btn btn-ghost btn-sm">
              <ArrowLeft className="h-3.5 w-3.5" /> Startseite
            </Link>
            <Link href="/console/playground" className="btn btn-primary btn-sm">
              <Route className="h-3.5 w-3.5" /> Route testen
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl px-5 py-8 sm:px-8 sm:py-10">
        <div className="mb-6 flex flex-wrap items-center gap-2 text-xs font-bold text-muted">
          <Link href={`/?q=${encodeURIComponent(skill.category)}#suche`} className="badge badge-brand hover:bg-brand-100">
            {skill.category}
          </Link>
          <span>/</span>
          <span className="font-mono font-semibold text-muted/80">{skill.slug}</span>
        </div>

        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="min-w-0 space-y-6">
            <div className="card overflow-hidden">
              <div className="border-b border-line bg-gradient-to-br from-white via-white to-brand-50/60 px-6 py-7 sm:px-8">
                <h1 className="text-balance text-3xl font-extrabold leading-tight tracking-[-0.035em] sm:text-4xl">{skill.name}</h1>
                <p className="mt-3 max-w-3xl text-base leading-relaxed text-muted">{skill.summary}</p>
                <div className="mt-5 flex flex-wrap gap-2">
                  <span className="badge badge-neutral">
                    <ShieldAlert className="h-3 w-3" /> {riskLabel(skill.riskLevel)}
                  </span>
                  <span className="badge badge-neutral">v{skill.version}</span>
                  <span className="badge badge-neutral">{skill.source === "github" ? "GitHub-Katalog" : "SkillDesk Original"}</span>
                  {skill.routeCount > 0 && (
                    <span className="badge badge-mint">
                      <CheckCircle2 className="h-3 w-3" /> {formatNumber(skill.routeCount)}× geroutet
                    </span>
                  )}
                </div>
              </div>
              <div className="px-6 py-7 sm:px-8 sm:py-9">
                <Markdown content={skill.content} />
              </div>
            </div>
          </div>

          <aside className="space-y-5 lg:sticky lg:top-6">
            <div className="card p-5">
              <h2 className="flex items-center gap-2 text-sm font-extrabold">
                <Sparkles className="h-4 w-4 text-brand-600" /> Auf einen Blick
              </h2>
              <dl className="mt-4 space-y-3 text-sm">
                <div>
                  <dt className="text-[0.7rem] font-bold uppercase tracking-[0.12em] text-muted/75">Domäne</dt>
                  <dd className="mt-0.5 font-bold">{skill.category}</dd>
                </div>
                {skill.whenToUse && (
                  <div>
                    <dt className="text-[0.7rem] font-bold uppercase tracking-[0.12em] text-muted/75">Wann einsetzen?</dt>
                    <dd className="mt-1 text-[0.82rem] leading-relaxed text-muted">{skill.whenToUse}</dd>
                  </div>
                )}
                <div>
                  <dt className="text-[0.7rem] font-bold uppercase tracking-[0.12em] text-muted/75">Tags</dt>
                  <dd className="mt-1.5 flex flex-wrap gap-1.5">
                    {skill.tags.map((tag) => (
                      <span key={tag} className="rounded-md bg-paper-2 px-2 py-0.5 text-[0.7rem] font-semibold text-muted">
                        {tag}
                      </span>
                    ))}
                  </dd>
                </div>
                {skill.tools.length > 0 && (
                  <div>
                    <dt className="text-[0.7rem] font-bold uppercase tracking-[0.12em] text-muted/75">Tools &amp; Technologien</dt>
                    <dd className="mt-1.5 flex flex-wrap gap-1.5">
                      {skill.tools.map((tool) => (
                        <span key={tool} className="rounded-md border border-line bg-white px-2 py-0.5 text-[0.7rem] font-semibold text-ink">
                          {tool}
                        </span>
                      ))}
                    </dd>
                  </div>
                )}
              </dl>
            </div>

            {skill.triggers.length > 0 && (
              <div className="card p-5">
                <h2 className="flex items-center gap-2 text-sm font-extrabold">
                  <Route className="h-4 w-4 text-brand-600" /> Auslöser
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
              <h2 className="flex items-center gap-2 text-sm font-extrabold">
                {skill.source === "github" ? <GitBranch className="h-4 w-4 text-brand-600" /> : <BookOpen className="h-4 w-4 text-brand-600" />}
                Herkunft &amp; Lizenz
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
                    <dt className="text-[0.7rem] font-bold uppercase tracking-[0.12em] text-muted/75">Autor / Sammlung</dt>
                    <dd className="mt-0.5 font-semibold text-ink">{skill.author}</dd>
                  </div>
                )}
                <div>
                  <dt className="text-[0.7rem] font-bold uppercase tracking-[0.12em] text-muted/75">Lizenz</dt>
                  <dd className="mt-0.5 font-semibold text-ink">{skill.license ?? "MIT (SkillDesk Original)"}</dd>
                </div>
                {skill.sourceCommit && (
                  <div>
                    <dt className="text-[0.7rem] font-bold uppercase tracking-[0.12em] text-muted/75">Commit</dt>
                    <dd className="mt-0.5 font-mono text-[0.76rem] text-muted">{shortSha(skill.sourceCommit, 12)}</dd>
                  </div>
                )}
                <div>
                  <dt className="text-[0.7rem] font-bold uppercase tracking-[0.12em] text-muted/75">Zuletzt aktualisiert</dt>
                  <dd className="mt-0.5 text-muted">{formatDate(skill.updatedAt)}</dd>
                </div>
              </dl>
              {skill.sourceUrl && (
                <a href={skill.sourceUrl} target="_blank" rel="noreferrer noopener" className="btn btn-secondary btn-sm mt-4 w-full">
                  <Globe2 className="h-3.5 w-3.5" /> Original auf GitHub <ArrowUpRight className="h-3.5 w-3.5" />
                </a>
              )}
              <p className="mt-3 text-[0.7rem] leading-relaxed text-muted/80">
                Gespiegelt wird die SKILL.md; weiterführende Skripte und Referenzen liegen im Upstream-Repository.
              </p>
            </div>

            <Link href="/console/playground" className="btn btn-primary w-full">
              <Route className="h-4 w-4" /> Diesen Skill per Aufgabe finden
            </Link>
          </aside>
        </div>
      </main>
    </div>
  );
}
