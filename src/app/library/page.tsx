import Link from "next/link";
import { ArrowLeft, ArrowRight, ArrowUpRight, Search, X } from "lucide-react";

import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { TaskTypeIcon } from "@/components/task-icon";
import { cn } from "@/lib/cn";
import { formatMs, formatNumber, riskLabel } from "@/lib/format";
import { browseSkills, getLibraryFacets, searchLibrary } from "@/lib/search";
import type { SearchFilters, SkillDoc } from "@/lib/search-core";
import { TASK_TYPE_BY_NAME, TASK_TYPE_BY_SLUG, taskTypeSlug } from "@/lib/taxonomy";

export const dynamic = "force-dynamic";
export const metadata = { title: "Skill library", description: "Browse reviewed AI agent skills by task type and field." };

const PAGE_SIZE = 24;

interface LibraryParams {
  q?: string;
  task?: string;
  domain?: string;
  page?: string;
}

export default async function PublicLibraryPage({ searchParams }: { searchParams: Promise<LibraryParams> }) {
  const params = await searchParams;
  const q = (params.q ?? "").trim().slice(0, 300);
  const taskSlug = params.task ? taskTypeSlug(params.task) : undefined;
  const taskDef = taskSlug ? TASK_TYPE_BY_SLUG.get(taskSlug) : undefined;
  const facets = await getLibraryFacets();
  const domainParam = (params.domain ?? "").trim();
  const domain = facets.domains.some((d) => d.value === domainParam) ? domainParam : undefined;
  const page = Math.max(1, Math.trunc(Number(params.page) || 1));
  const offset = (page - 1) * PAGE_SIZE;

  const filters: SearchFilters = {};
  if (taskDef) filters.category = taskDef.name;
  if (domain) filters.domain = domain;

  let items: Array<{ doc: SkillDoc; score: number | null; matchedFields: string[] }> = [];
  let total = 0;
  let tookMs: number | null = null;
  let concepts: string[] = [];
  if (q.length >= 2) {
    const res = await searchLibrary({ q, limit: PAGE_SIZE, offset, filters });
    items = res.hits.map((hit) => ({ doc: hit.doc, score: hit.score.retrievalScore, matchedFields: hit.score.matchedFields }));
    total = res.totalRanked;
    tookMs = res.tookMs;
    concepts = res.analysis.concepts;
  } else {
    const res = await browseSkills({ filters, limit: PAGE_SIZE, offset });
    items = res.docs.map((doc) => ({ doc, score: null, matchedFields: [] }));
    total = res.total;
  }

  const makeHref = (overrides: Record<string, string | undefined>) => {
    const merged: Record<string, string | undefined> = { q: q || undefined, task: taskSlug, domain, ...overrides };
    const sp = new URLSearchParams();
    for (const [key, value] of Object.entries(merged)) if (value) sp.set(key, value);
    const qs = sp.toString();
    return qs ? `/library?${qs}` : "/library";
  };

  const totalSkills = facets.taskTypes.reduce((sum, t) => sum + t.count, 0);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const firstIndex = total === 0 ? 0 : offset + 1;
  const lastIndex = Math.min(total, offset + PAGE_SIZE);
  const taskTypes = [...facets.taskTypes].sort((a, b) => {
    const order = [...TASK_TYPE_BY_NAME.keys()];
    return order.indexOf(a.value) - order.indexOf(b.value);
  });

  return (
    <div className="min-h-screen bg-paper">
      <SiteHeader active="library" />
      <main>
        <section className="border-b border-line bg-white">
          <div className="mx-auto w-full max-w-[1240px] px-5 py-12 sm:px-8 sm:py-16">
            <p className="text-sm font-medium text-brand-600">Library</p>
            <div className="mt-3 flex flex-wrap items-end justify-between gap-6">
              <div>
                <h1 className="text-balance text-4xl font-bold leading-[1.03] tracking-[-0.04em] text-ink sm:text-5xl">Find the skill for the work.</h1>
                <p className="mt-4 max-w-[64ch] text-base leading-relaxed text-muted">
                  {formatNumber(totalSkills)} reviewed skills, filed by task type and field. Every entry links to its source,
                  commit and license. Origin never decides the category.
                </p>
              </div>
              <div className="rounded-xl border border-line bg-paper px-4 py-3 text-sm text-muted">
                <span className="font-semibold text-ink">{formatNumber(totalSkills)}</span> skills ·{" "}
                <span className="font-semibold text-ink">{facets.taskTypes.length}</span> task types ·{" "}
                <span className="font-semibold text-ink">{facets.domains.length}</span> fields
              </div>
            </div>

            <form action="/library" method="get" className="mt-8 grid gap-3 md:grid-cols-[minmax(0,1fr)_220px_auto]">
              {taskSlug && <input type="hidden" name="task" value={taskSlug} />}
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                <input
                  type="search"
                  name="q"
                  defaultValue={q}
                  placeholder="Search by task, tool or problem, e.g. “Godot behavior tree” or “zero downtime Postgres”"
                  className="input input-icon"
                  aria-label="Search skills"
                />
              </div>
              <select name="domain" defaultValue={domain ?? ""} className="select" aria-label="Filter by field">
                <option value="">All fields</option>
                {facets.domains.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.value} ({item.count})
                  </option>
                ))}
              </select>
              <div className="flex gap-2">
                <button type="submit" className="btn btn-primary flex-1 md:flex-none">
                  Search
                </button>
                {(q || taskSlug || domain) && (
                  <Link href="/library" className="btn btn-secondary" aria-label="Reset filters">
                    <X className="h-4 w-4" />
                  </Link>
                )}
              </div>
            </form>

            <div className="mt-6 flex flex-wrap gap-1.5">
              <Link
                href={makeHref({ task: undefined, page: undefined })}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[0.8rem] font-medium transition-colors",
                  !taskSlug ? "bg-ink text-white" : "bg-paper text-muted hover:bg-paper-2 hover:text-ink",
                )}
              >
                All tasks <span className="text-[0.72rem]">{formatNumber(totalSkills)}</span>
              </Link>
              {taskTypes.map((item) => {
                const def = TASK_TYPE_BY_NAME.get(item.value);
                const slug = def?.slug ?? "";
                return (
                  <Link
                    key={item.value}
                    href={makeHref({ task: slug, page: undefined })}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[0.8rem] font-medium transition-colors",
                      taskSlug === slug ? "bg-ink text-white" : "bg-paper text-muted hover:bg-paper-2 hover:text-ink",
                    )}
                  >
                    <TaskTypeIcon slug={slug} className="h-3.5 w-3.5" />
                    {item.value} <span className="text-[0.72rem]">{item.count}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>

        <section className="mx-auto w-full max-w-[1240px] px-5 py-10 sm:px-8 sm:py-12">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold tracking-[-0.03em] text-ink">
                {q ? `Results for “${q}”` : taskDef ? taskDef.name : domain ?? "All skills"}
              </h2>
              <p className="mt-1.5 text-sm text-muted">
                {taskDef && !q ? `${taskDef.description} ` : ""}
                {total > 0 ? `${formatNumber(firstIndex)}–${formatNumber(lastIndex)} of ${formatNumber(total)}` : "No matches"}
                {tookMs !== null ? ` · ${formatMs(tookMs)}` : ""}
                {concepts.length > 0 ? ` · concepts: ${concepts.map((c) => `#${c}`).join(", ")}` : ""}
              </p>
            </div>
            {domain && (
              <Link href={makeHref({ domain: undefined, page: undefined })} className="badge badge-neutral gap-1.5 hover:bg-paper-2">
                Field: {domain} <X className="h-3 w-3" />
              </Link>
            )}
          </div>

          {items.length === 0 ? (
            <div className="mt-8 rounded-2xl border border-dashed border-line-strong bg-white px-6 py-14 text-center">
              <h3 className="text-lg font-semibold text-ink">No skills match these filters</h3>
              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted">
                Try a shorter task description, a technology name, or reset the task type and field filters.
              </p>
              <Link href="/library" className="btn btn-secondary btn-sm mt-5">
                Reset library filters
              </Link>
            </div>
          ) : (
            <ol className="mt-6 overflow-hidden rounded-2xl border border-line bg-white">
              {items.map(({ doc, score, matchedFields }, index) => {
                const def = TASK_TYPE_BY_NAME.get(doc.category);
                return (
                  <li key={doc.slug} className="border-b border-line last:border-b-0">
                    <Link href={`/skills/${doc.slug}`} className="group grid gap-3 px-5 py-5 transition-colors hover:bg-paper/60 sm:grid-cols-[2.2rem_minmax(0,1fr)_210px] sm:gap-5 sm:px-6">
                      <span className="hidden pt-0.5 font-mono text-xs text-muted sm:block">{String(offset + index + 1).padStart(2, "0")}</span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <h3 className="text-[1.06rem] font-semibold leading-snug tracking-[-0.02em] text-ink transition-colors group-hover:text-brand-600">{doc.name}</h3>
                          {score !== null && <span className="font-mono text-[0.7rem] text-muted">match {score.toFixed(3)}</span>}
                        </div>
                        <p className="mt-1.5 line-clamp-2 max-w-[78ch] text-sm leading-relaxed text-muted">{doc.summary}</p>
                        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                          <span className="badge badge-brand">
                            {def && <TaskTypeIcon slug={def.slug} className="h-3 w-3" />}
                            {doc.category}
                          </span>
                          <span className="badge badge-neutral">{doc.domain}</span>
                          {matchedFields.slice(0, 2).map((field) => (
                            <span key={field} className="text-[0.7rem] text-muted">· {field}</span>
                          ))}
                        </div>
                      </div>
                      <div className="flex items-start justify-between gap-3 sm:flex-col sm:items-end sm:justify-between">
                        <div className="text-left sm:text-right">
                          {doc.feedbackCount > 0 ? (
                            <>
                              <p className="text-sm font-semibold tabular-nums text-ink">{Math.round(doc.qualityScore * 100)}% quality</p>
                              <p className="text-xs text-muted">{doc.feedbackCount} outcome{doc.feedbackCount === 1 ? "" : "s"}</p>
                            </>
                          ) : (
                            <p className="text-xs text-muted">{riskLabel(doc.riskLevel)}</p>
                          )}
                        </div>
                        <span className="inline-flex items-center gap-1 text-sm font-semibold text-ink group-hover:text-brand-600">
                          Open <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                        </span>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ol>
          )}

          {totalPages > 1 && (
            <div className="mt-6 flex items-center justify-between gap-3">
              <p className="text-xs text-muted">
                Page {page} of {totalPages}
              </p>
              <div className="flex items-center gap-2">
                {page > 1 ? (
                  <Link href={makeHref({ page: page > 2 ? String(page - 1) : undefined })} className="btn btn-secondary btn-sm">
                    <ArrowLeft className="h-3.5 w-3.5" /> Previous
                  </Link>
                ) : (
                  <span className="btn btn-secondary btn-sm pointer-events-none border-dashed text-muted"><ArrowLeft className="h-3.5 w-3.5" /> Previous</span>
                )}
                {page < totalPages ? (
                  <Link href={makeHref({ page: String(page + 1) })} className="btn btn-secondary btn-sm">
                    Next <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                ) : (
                  <span className="btn btn-secondary btn-sm pointer-events-none border-dashed text-muted">Next <ArrowRight className="h-3.5 w-3.5" /></span>
                )}
              </div>
            </div>
          )}
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
