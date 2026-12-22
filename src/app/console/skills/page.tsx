import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Filter,
  GitBranch,
  LibraryBig,
  Search,
  Upload,
  X,
} from "lucide-react";

import { CatalogImportButton } from "./catalog-import-button";
import { TaskTypeIcon } from "@/components/task-icon";
import { cn } from "@/lib/cn";
import { formatMs, formatNumber, riskLabel } from "@/lib/format";
import type { RiskLevel } from "@/lib/schema";
import { browseSkills, countActiveSkills, getLibraryFacets, searchLibrary } from "@/lib/search";
import type { SearchFilters, SkillDoc } from "@/lib/search-core";
import { TASK_TYPE_BY_NAME } from "@/lib/taxonomy";
import { requireWorkspace } from "@/lib/workspaces";

export const dynamic = "force-dynamic";
export const metadata = { title: "Library" };

const PAGE_SIZE = 24;
const RISKS: RiskLevel[] = ["low", "medium", "high"];

interface LibrarySearchParams {
  q?: string;
  category?: string;
  domain?: string;
  tag?: string;
  risk?: string;
  sort?: string;
  page?: string;
}

interface LibraryItem {
  doc: SkillDoc;
  score: number | null;
  matchedFields: string[];
}

export default async function LibraryPage({ searchParams }: { searchParams: Promise<LibrarySearchParams> }) {
  const { user, workspace } = await requireWorkspace();
  const platformAdmin = user.role === "admin" && workspace.isPlatform;
  const params = await searchParams;
  const q = (params.q ?? "").trim().slice(0, 400);
  const category = (params.category ?? "").trim() || undefined;
  const domain = (params.domain ?? "").trim() || undefined;
  const tag = (params.tag ?? "").trim() || undefined;
  const risk = RISKS.includes(params.risk as RiskLevel) ? (params.risk as RiskLevel) : undefined;
  const sort = params.sort === "name" || params.sort === "recent" ? params.sort : "popular";
  const page = Math.max(1, Math.trunc(Number(params.page) || 1));
  const offset = (page - 1) * PAGE_SIZE;

  const filters: SearchFilters = {};
  if (category) filters.category = category;
  if (domain) filters.domain = domain;
  if (tag) filters.tags = [tag];
  if (risk) filters.risks = [risk];

  const [totalActive, facets] = await Promise.all([countActiveSkills(), getLibraryFacets()]);

  let items: LibraryItem[] = [];
  let total = 0;
  let tookMs: number | null = null;
  let concepts: string[] = [];
  if (totalActive > 0) {
    if (q.length >= 2) {
      const result = await searchLibrary({ q, limit: PAGE_SIZE, offset, filters, mode: "hybrid" });
      items = result.hits.map((hit) => ({ doc: hit.doc, score: hit.score.retrievalScore, matchedFields: hit.score.matchedFields }));
      total = result.totalRanked;
      tookMs = result.tookMs;
      concepts = result.analysis.concepts;
    } else {
      const result = await browseSkills({ filters, limit: PAGE_SIZE, offset, sort });
      items = result.docs.map((doc) => ({ doc, score: null, matchedFields: [] }));
      total = result.total;
    }
  }

  const baseParams: Record<string, string | undefined> = {
    q: q || undefined,
    category,
    domain,
    tag,
    risk,
    sort: sort !== "popular" ? sort : undefined,
  };
  const hrefWith = (overrides: Record<string, string | undefined>): string => {
    const merged = { ...baseParams, ...overrides };
    const sp = new URLSearchParams();
    for (const [key, value] of Object.entries(merged)) if (value) sp.set(key, value);
    const qs = sp.toString();
    return qs ? `/console/skills?${qs}` : "/console/skills";
  };

  const hasFilters = Boolean(q || category || domain || tag || risk);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const firstIndex = total === 0 ? 0 : offset + 1;
  const lastIndex = Math.min(total, offset + PAGE_SIZE);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-600">Library</p>
          <h1 className="mt-1 text-3xl font-bold tracking-[-0.035em] sm:text-4xl">Skills</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
            {formatNumber(totalActive)} active skills across {facets.taskTypes.length} task types and {facets.domains.length} fields.
            Search hybrid, filter by task type, field or risk, and open any skill with full instructions, source and license.
          </p>
        </div>
        {platformAdmin && (
          <div className="flex flex-wrap items-start gap-2">
            <CatalogImportButton label="Refresh catalog" showResult={false} />
            <Link href="/console/skills/import" className="btn btn-primary btn-sm">
              <Upload className="h-3.5 w-3.5" /> Import skill
            </Link>
          </div>
        )}
      </div>

      {totalActive === 0 ? (
        <div className="card p-8 text-center sm:p-12">
          <div className="mx-auto max-w-xl">
            <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
              <LibraryBig className="h-8 w-8" />
            </span>
            <h2 className="mt-5 text-2xl font-bold tracking-[-0.03em]">The library is empty</h2>
            <p className="mt-3 text-sm leading-relaxed text-muted">
              Load the bundled catalog of reviewed GitHub skills, filed by task type and field. The import is idempotent and takes a
              few seconds.
            </p>
            {platformAdmin ? (
              <div className="mt-6 flex flex-col items-center gap-3">
                <CatalogImportButton label="Load catalog now" className="items-center" />
                <Link href="/console/skills/import" className="text-xs font-semibold text-brand-700 hover:underline">
                  or import a single SKILL.md
                </Link>
              </div>
            ) : (
              <p className="mt-4 text-sm text-muted">The platform admin has not loaded the catalog yet.</p>
            )}
            <p className="mt-6 text-[0.72rem] leading-relaxed text-muted">
              GitHub refresh: <span className="code-inline">npm run catalog:sync</span> pulls the latest snapshots into{" "}
              <span className="code-inline">content/catalog/</span>.
            </p>
          </div>
        </div>
      ) : (
        <>
          <div className="card p-4 sm:p-5">
            <form action="/console/skills" method="get" className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_200px_200px_140px_150px_auto]">
              {tag && <input type="hidden" name="tag" value={tag} />}
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                <input
                  type="search"
                  name="q"
                  defaultValue={q}
                  placeholder="Search by task, technology or concept…"
                  className="input input-icon"
                  aria-label="Search library"
                />
              </div>
              <select name="category" defaultValue={category ?? ""} className="select" aria-label="Filter by task type">
                <option value="">All task types</option>
                {facets.taskTypes.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.value} ({item.count})
                  </option>
                ))}
              </select>
              <select name="domain" defaultValue={domain ?? ""} className="select" aria-label="Filter by field">
                <option value="">All fields</option>
                {facets.domains.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.value} ({item.count})
                  </option>
                ))}
              </select>
              <select name="risk" defaultValue={risk ?? ""} className="select" aria-label="Filter by risk">
                <option value="">Any risk</option>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
              <select name="sort" defaultValue={sort} className="select" aria-label="Sort">
                <option value="popular">Most used</option>
                <option value="name">Name A–Z</option>
                <option value="recent">Recently changed</option>
              </select>
              <div className="flex gap-2">
                <button type="submit" className="btn btn-primary flex-1">
                  <Search className="h-4 w-4" />
                </button>
                {hasFilters && (
                  <Link href="/console/skills" className="btn btn-secondary" aria-label="Reset filters">
                    <X className="h-4 w-4" />
                  </Link>
                )}
              </div>
            </form>

            <div className="mt-4 flex flex-wrap gap-1.5 border-t border-line pt-4">
              <Link
                href={hrefWith({ category: undefined, page: undefined })}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
                  !category ? "bg-ink text-white" : "bg-paper text-muted hover:bg-paper-2 hover:text-ink",
                )}
              >
                All <span className="text-[0.72rem]">{formatNumber(totalActive)}</span>
              </Link>
              {facets.taskTypes.map((item) => {
                const def = TASK_TYPE_BY_NAME.get(item.value);
                return (
                  <Link
                    key={item.value}
                    href={hrefWith({ category: item.value, page: undefined })}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
                      category === item.value ? "bg-ink text-white" : "bg-paper text-muted hover:bg-paper-2 hover:text-ink",
                    )}
                  >
                    {def && <TaskTypeIcon slug={def.slug} className="h-3.5 w-3.5" />}
                    {item.value} <span className="text-[0.72rem]">{item.count}</span>
                  </Link>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold tracking-[-0.02em]">
                {q ? `Results for “${q}”` : category ? category : domain ? domain : "All skills"}
              </h2>
              <p className="mt-0.5 text-xs text-muted">
                {total > 0 ? `${formatNumber(firstIndex)}–${formatNumber(lastIndex)} of ${formatNumber(total)}` : "0 results"}
                {tookMs !== null && <> · {formatMs(tookMs)}</>}
                {q && concepts.length > 0 && <> · concepts: {concepts.map((c) => `#${c}`).join(", ")}</>}
              </p>
            </div>
            {(tag || risk || domain) && (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <Filter className="h-3.5 w-3.5 text-muted" />
                {domain && (
                  <Link href={hrefWith({ domain: undefined, page: undefined })} className="badge badge-brand gap-1.5">
                    Field: {domain} <X className="h-3 w-3" />
                  </Link>
                )}
                {tag && (
                  <Link href={hrefWith({ tag: undefined, page: undefined })} className="badge badge-brand gap-1.5">
                    Tag: {tag} <X className="h-3 w-3" />
                  </Link>
                )}
                {risk && (
                  <Link href={hrefWith({ risk: undefined, page: undefined })} className="badge badge-amber gap-1.5">
                    Risk: {riskLabel(risk)} <X className="h-3 w-3" />
                  </Link>
                )}
              </div>
            )}
          </div>

          {items.length === 0 ? (
            <div className="card px-6 py-12 text-center">
              <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-paper-2 text-muted">
                <Search className="h-6 w-6" />
              </span>
              <h3 className="mt-4 text-lg font-bold">No skills found</h3>
              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted">
                {q ? "Try another phrasing, remove filters or choose a different task type." : "No active skills match these filters."}
              </p>
              <Link href="/console/skills" className="btn btn-secondary btn-sm mt-5">
                Reset filters
              </Link>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
              {items.map(({ doc, score, matchedFields }) => {
                const def = TASK_TYPE_BY_NAME.get(doc.category);
                return (
                  <Link
                    key={doc.slug}
                    href={`/console/skills/${doc.slug}`}
                    className="card group flex flex-col p-5 transition-colors hover:border-line-strong"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="badge badge-brand max-w-[70%] truncate">
                        {def && <TaskTypeIcon slug={def.slug} className="h-3 w-3" />}
                        {doc.category}
                      </span>
                      {score !== null ? (
                        <span className="font-mono text-[0.7rem] font-bold text-muted">Score {score.toFixed(3)}</span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[0.7rem] font-bold text-muted">
                          <span
                            className={cn(
                              "h-1.5 w-1.5 rounded-full",
                              doc.riskLevel === "high" ? "bg-rose-500" : doc.riskLevel === "medium" ? "bg-amber-500" : "bg-mint-500",
                            )}
                          />
                          {riskLabel(doc.riskLevel)}
                        </span>
                      )}
                    </div>
                    <h3 className="mt-3 text-[1.05rem] font-bold leading-snug tracking-[-0.02em] text-ink transition-colors group-hover:text-brand-700">
                      {doc.name}
                    </h3>
                    <p className="mt-1 text-[0.72rem] font-semibold text-muted">{doc.domain}</p>
                    <p className="mt-2 line-clamp-3 flex-1 text-[0.86rem] leading-relaxed text-muted">{doc.summary}</p>
                    {matchedFields.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-1">
                        {matchedFields.slice(0, 3).map((field) => (
                          <span key={field} className="rounded-md bg-sky-soft px-1.5 py-0.5 text-[0.65rem] font-semibold text-sky-ink">
                            {field}
                          </span>
                        ))}
                      </div>
                    )}
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {doc.tags.slice(0, 4).map((item) => (
                        <span key={item} className="rounded-md bg-paper-2 px-2 py-0.5 text-[0.67rem] font-semibold text-muted">
                          {item}
                        </span>
                      ))}
                      {doc.tags.length > 4 && <span className="px-1 py-0.5 text-[0.67rem] font-semibold text-muted">+{doc.tags.length - 4}</span>}
                    </div>
                    <div className="mt-4 flex items-center justify-between gap-2 border-t border-line pt-3 text-[0.72rem] font-semibold text-muted">
                      <span className="flex min-w-0 items-center gap-1.5 truncate">
                        <GitBranch className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{doc.sourceRepo ?? doc.source}</span>
                      </span>
                      <span className="inline-flex shrink-0 items-center gap-1 font-bold text-brand-700">
                        Details <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}

          {totalPages > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <p className="text-xs text-muted">
                Page <strong className="font-bold text-ink">{page}</strong> of {totalPages}
              </p>
              <div className="flex items-center gap-2">
                {page > 1 ? (
                  <Link href={hrefWith({ page: page - 1 > 1 ? String(page - 1) : undefined })} className="btn btn-secondary btn-sm">
                    <ArrowLeft className="h-3.5 w-3.5" /> Previous
                  </Link>
                ) : (
                  <span className="btn btn-secondary btn-sm pointer-events-none border-dashed text-muted">
                    <ArrowLeft className="h-3.5 w-3.5" /> Previous
                  </span>
                )}
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-ink text-xs font-bold text-white">{page}</span>
                {page < totalPages ? (
                  <Link href={hrefWith({ page: String(page + 1) })} className="btn btn-secondary btn-sm">
                    Next <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                ) : (
                  <span className="btn btn-secondary btn-sm pointer-events-none border-dashed text-muted">
                    Next <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
