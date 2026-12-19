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
  ThumbsDown,
  ThumbsUp,
  WandSparkles,
} from "lucide-react";

import { setSkillStatusAction } from "../actions";
import { Markdown } from "@/components/markdown";
import { requireUser } from "@/lib/auth";
import { formatDate, formatDateTime, formatNumber, riskLabel, shortSha } from "@/lib/format";
import { getSkillFeedbackStats } from "@/lib/queries";
import { getSkillBySlugAnyStatus } from "@/lib/search";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const skill = await getSkillBySlugAnyStatus(slug);
  return { title: skill ? skill.name : "Skill nicht gefunden" };
}

export default async function ConsoleSkillDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [user, skill] = await Promise.all([requireUser(), getSkillBySlugAnyStatus(slug)]);
  if (!skill) notFound();
  const stats = await getSkillFeedbackStats(skill.slug);
  const nextStatus = skill.status === "active" ? "archived" : "active";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/console/skills" className="inline-flex items-center gap-1.5 text-xs font-bold text-muted hover:text-ink">
          <ArrowLeft className="h-3.5 w-3.5" /> Zur Bibliothek
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <Link href={`/console/playground?task=${encodeURIComponent(`Wende ${skill.name} auf meine aktuelle Aufgabe an.`)}`} className="btn btn-secondary btn-sm">
            <WandSparkles className="h-3.5 w-3.5" /> Im Playground testen
          </Link>
          <Link href={`/skills/${skill.slug}`} className="btn btn-secondary btn-sm" target="_blank">
            <Globe2 className="h-3.5 w-3.5" /> Öffentliche Ansicht
          </Link>
          {user.role === "admin" && (
            <form action={setSkillStatusAction}>
              <input type="hidden" name="slug" value={skill.slug} />
              <input type="hidden" name="status" value={nextStatus} />
              <button type="submit" className={skill.status === "active" ? "btn btn-danger btn-sm" : "btn btn-primary btn-sm"}>
                {skill.status === "active" ? <Archive className="h-3.5 w-3.5" /> : <RotateCcw className="h-3.5 w-3.5" />}
                {skill.status === "active" ? "Archivieren" : "Wieder aktivieren"}
              </button>
            </form>
          )}
        </div>
      </div>

      {skill.status !== "active" && (
        <div className="flex items-center gap-2.5 rounded-2xl border border-amber-200 bg-amber-soft px-4 py-3.5 text-sm font-bold text-amber-ink">
          <ShieldAlert className="h-4 w-4 shrink-0" />
          Dieser Skill ist {skill.status === "archived" ? "archiviert" : "ein Entwurf"} und wird bei der Suche und beim Routing nicht berücksichtigt.
        </div>
      )}

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-6">
          <div className="card overflow-hidden">
            <div className="border-b border-line bg-gradient-to-br from-white via-white to-brand-50/60 px-6 py-7 sm:px-8">
              <div className="flex flex-wrap items-center gap-2">
                <span className="badge badge-brand">{skill.category}</span>
                <span className="badge badge-neutral">{skill.source === "github" ? "GitHub-Katalog" : skill.source === "api" ? "API" : "SkillDesk"}</span>
                {skill.status !== "active" && <span className="badge badge-amber">{skill.status === "archived" ? "Archiviert" : "Entwurf"}</span>}
              </div>
              <h1 className="mt-4 text-balance text-3xl font-extrabold leading-tight tracking-[-0.035em] sm:text-4xl">{skill.name}</h1>
              <p className="mt-2 font-mono text-xs text-muted">{skill.slug}</p>
              <p className="mt-3 max-w-3xl text-base leading-relaxed text-muted">{skill.summary}</p>
              <div className="mt-5 flex flex-wrap gap-2">
                <span className="badge badge-neutral">
                  <ShieldAlert className="h-3 w-3" /> {riskLabel(skill.riskLevel)}
                </span>
                <span className="badge badge-neutral">v{skill.version}</span>
                <span className="badge badge-neutral">Aktualisiert {formatDate(skill.updatedAt)}</span>
                {stats && stats.routeCount > 0 && (
                  <span className="badge badge-mint">
                    <CheckCircle2 className="h-3 w-3" /> {formatNumber(stats.routeCount)}× geroutet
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
            <h2 className="flex items-center gap-2 text-sm font-extrabold">
              <Sparkles className="h-4 w-4 text-brand-600" /> Nutzung &amp; Feedback
            </h2>
            <div className="mt-4 grid grid-cols-3 gap-2.5 text-center">
              <div className="rounded-xl border border-line bg-paper/50 px-2 py-3">
                <Route className="mx-auto h-4 w-4 text-brand-600" />
                <p className="mt-1.5 text-lg font-extrabold leading-none">{formatNumber(stats?.routeCount ?? 0)}</p>
                <p className="mt-1 text-[0.62rem] font-bold uppercase tracking-wider text-muted/70">Routen</p>
              </div>
              <div className="rounded-xl border border-line bg-paper/50 px-2 py-3">
                <ThumbsUp className="mx-auto h-4 w-4 text-mint-600" />
                <p className="mt-1.5 text-lg font-extrabold leading-none">{formatNumber(stats?.positive ?? 0)}</p>
                <p className="mt-1 text-[0.62rem] font-bold uppercase tracking-wider text-muted/70">Hilfreich</p>
              </div>
              <div className="rounded-xl border border-line bg-paper/50 px-2 py-3">
                <ThumbsDown className="mx-auto h-4 w-4 text-rose-ink" />
                <p className="mt-1.5 text-lg font-extrabold leading-none">{formatNumber(stats?.negative ?? 0)}</p>
                <p className="mt-1 text-[0.62rem] font-bold uppercase tracking-wider text-muted/70">Negativ</p>
              </div>
            </div>
            {skill.lastRoutedAt && (
              <p className="mt-3 text-[0.72rem] text-muted">Zuletzt geroutet: {formatDateTime(skill.lastRoutedAt)}</p>
            )}
          </div>

          <div className="card p-5">
            <h2 className="flex items-center gap-2 text-sm font-extrabold">
              <BookOpen className="h-4 w-4 text-brand-600" /> Metadaten
            </h2>
            <dl className="mt-4 space-y-3 text-sm">
              {skill.whenToUse && (
                <div>
                  <dt className="text-[0.68rem] font-bold uppercase tracking-[0.12em] text-muted/75">Wann einsetzen?</dt>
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
                <dt className="text-[0.68rem] font-bold uppercase tracking-[0.12em] text-muted/75">Content-Hash</dt>
                <dd className="mt-0.5 font-mono text-[0.7rem] text-muted">{shortSha(skill.contentHash, 16)}</dd>
              </div>
            </dl>
          </div>

          {skill.triggers.length > 0 && (
            <div className="card p-5">
              <h2 className="flex items-center gap-2 text-sm font-extrabold">
                <History className="h-4 w-4 text-brand-600" /> Auslöser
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
                  <dt className="text-[0.68rem] font-bold uppercase tracking-[0.12em] text-muted/75">Repository</dt>
                  <dd className="mt-0.5 font-mono text-[0.76rem] font-semibold text-ink">{skill.sourceRepo}</dd>
                </div>
              )}
              {skill.sourcePath && (
                <div>
                  <dt className="text-[0.68rem] font-bold uppercase tracking-[0.12em] text-muted/75">Pfad</dt>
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
                <dt className="text-[0.68rem] font-bold uppercase tracking-[0.12em] text-muted/75">Lizenz</dt>
                <dd className="mt-0.5 font-semibold text-ink">{skill.license ?? "MIT (SkillDesk Original)"}</dd>
              </div>
              {skill.author && (
                <div>
                  <dt className="text-[0.68rem] font-bold uppercase tracking-[0.12em] text-muted/75">Autor</dt>
                  <dd className="mt-0.5 font-semibold text-ink">{skill.author}</dd>
                </div>
              )}
            </dl>
            {skill.sourceUrl && (
              <a href={skill.sourceUrl} target="_blank" rel="noreferrer noopener" className="btn btn-secondary btn-sm mt-4 w-full">
                <Globe2 className="h-3.5 w-3.5" /> Original auf GitHub <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
