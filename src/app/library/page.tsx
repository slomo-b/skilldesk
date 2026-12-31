import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  Search,
  SlidersHorizontal,
  Sparkles,
  Terminal,
  X,
} from "lucide-react";

import { CopyButton } from "@/components/copy-button";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { TaskTypeIcon } from "@/components/task-icon";
import { cn } from "@/lib/cn";
import { formatMs, formatNumber, riskLabel } from "@/lib/format";
import { getAppUrl } from "@/lib/http";
import { browseSkills, getLibraryFacets, searchLibrary } from "@/lib/search";
import type { DocScore, SearchFilters, SearchMode, SkillDoc } from "@/lib/search-core";
import { CONCEPT_BY_ID, type QueryAnalysis } from "@/lib/text";
import { TASK_TYPE_BY_NAME, TASK_TYPE_BY_SLUG, taskTypeSlug } from "@/lib/taxonomy";
import { LibrarySearchForm, LibrarySortSelect } from "./library-controls";

export const dynamic = "force-dynamic";
export const metadata = { title: "Skill library", description: "Browse reviewed AI agent skills by task type and field." };

const PAGE_SIZE = 24;
const MIN_RELEVANCE = 0.05;
const RISKS = ["low", "medium", "high"] as const;
type Risk = (typeof RISKS)[number];
const SORTS = ["popular", "name", "recent"] as const;
type Sort = (typeof SORTS)[number];

const MODES: Array<{ value: SearchMode; label: string; hint: string }> = [
  { value: "hybrid", label: "Hybrid", hint: "Balances wording, concepts and triggers" },
  { value: "keyword", label: "Keyword", hint: "Exact words and stemmed terms" },
  { value: "semantic", label: "Semantic", hint: "Leans on concepts and related meaning" },
];

const SORT_OPTIONS: Array<{ value: Sort; label: string }> = [
  { value: "popular", label: "Most routed" },
  { value: "name", label: "Name A–Z" },
  { value: "recent", label: "Recently updated" },
];

const SUGGESTIONS = [
  "Godot enemy AI",
  "zero downtime Postgres",
  "accessibility audit",
  "Docker deployment",
  "React testing",
];

interface LibraryParams {
  q?: string;
  task?: string;
  domain?: string;
  tag?: string;
  tool?: string;
  risk?: string;
  mode?: string;
  sort?: string;
  page?: string;
}

interface LibraryItem {
  doc: SkillDoc;
  score: DocScore | null;
  matchedFields: string[];
  matchedTerms: string[];
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function Highlight({ text, terms }: { text: string; terms: string[] }) {
  const clean = [...new Set(terms.map((term) => term.trim().toLowerCase()).filter((term) => term.length >= 2))];
  if (clean.length === 0) return <>{text}</>;
  clean.sort((a, b) => b.length - a.length);
  const pattern = clean
    .slice(0, 12)
    .map((term) => (term.length <= 2 ? `\\b${escapeRegExp(term)}\\b` : escapeRegExp(term)))
    .join("|");
  const regex = new RegExp(`(${pattern})`, "gi");
  const parts = text.split(regex);
  const termSet = new Set(clean);
  return (
    <>
      {parts.map((part, index) =>
        termSet.has(part.toLowerCase()) ? (
          <mark key={index} className="rounded-[3px] bg-brand-100 px-0.5 text-ink">
            {part}
          </mark>
        ) : (
          <span key={index}>{part}</span>
        ),
      )}
    </>
  );
}

function FilterRow({
  href,
  active,
  label,
  count,
  title,
  icon,
}: {
  href: string;
  active: boolean;
  label: string;
  count?: number;
  title?: string;
  icon?: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "true" : undefined}
      title={title ?? label}
      className={cn(
        "flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-[0.82rem] font-medium transition-colors",
        active ? "bg-ink text-white" : "text-muted hover:bg-paper-2 hover:text-ink",
      )}
    >
      <span className="flex min-w-0 items-center gap-2">
        {icon}
        <span className="truncate">{label}</span>
      </span>
      {count !== undefined && (
        <span className={cn("shrink-0 font-mono text-[0.66rem] tabular-nums", active ? "text-white/70" : "text-muted/80")}>
          {formatNumber(count)}
        </span>
      )}
    </Link>
  );
}

function pageNumbers(current: number, total: number): Array<number | "gap"> {
  if (total <= 7) return Array.from({ length: total }, (_, index) => index + 1);
  const pages: Array<number | "gap"> = [1];
  if (current > 4) pages.push("gap");
  const start = Math.max(2, current - 2);
  const end = Math.min(total - 1, current + 2);
  for (let page = start; page <= end; page += 1) {
    if (!pages.includes(page)) pages.push(page);
  }
  if (current < total - 3) pages.push("gap");
  if (!pages.includes(total)) pages.push(total);
  return pages;
}

export default async function PublicLibraryPage({ searchParams }: { searchParams: Promise<LibraryParams> }) {
  const params = await searchParams;
  const q = (params.q ?? "").trim().slice(0, 300);
  const taskSlug = params.task ? taskTypeSlug(params.task) : undefined;
  const taskDef = taskSlug ? TASK_TYPE_BY_SLUG.get(taskSlug) : undefined;
  const facets = await getLibraryFacets();

  const domainParam = (params.domain ?? "").trim();
  const domain = facets.domains.some((item) => item.value === domainParam) ? domainParam : undefined;
  const tagParam = (params.tag ?? "").trim();
  const tag = facets.tags.some((item) => item.value === tagParam) ? tagParam : undefined;
  const toolParam = (params.tool ?? "").trim();
  const tool = facets.tools.some((item) => item.value === toolParam) ? toolParam : undefined;
  const risk = RISKS.includes(params.risk as Risk) ? (params.risk as Risk) : undefined;
  const mode: SearchMode = params.mode === "keyword" || params.mode === "semantic" ? params.mode : "hybrid";
  const sort: Sort = SORTS.includes(params.sort as Sort) ? (params.sort as Sort) : "popular";
  let page = Math.max(1, Math.trunc(Number(params.page) || 1));
  let offset = (page - 1) * PAGE_SIZE;

  const filters: SearchFilters = {};
  if (taskDef) filters.category = taskDef.name;
  if (domain) filters.domain = domain;
  if (tag) filters.tags = [tag];
  if (tool) filters.tools = [tool];
  if (risk) filters.risks = [risk];

  const makeHref = (overrides: Record<string, string | undefined>) => {
    const merged: Record<string, string | undefined> = {
      q: q || undefined,
      task: taskSlug,
      domain,
      tag,
      tool,
      risk,
      mode: mode !== "hybrid" ? mode : undefined,
      sort: sort !== "popular" ? sort : undefined,
      ...overrides,
    };
    const sp = new URLSearchParams();
    for (const [key, value] of Object.entries(merged)) if (value) sp.set(key, value);
    const qs = sp.toString();
    return qs ? `/library?${qs}` : "/library";
  };

  const tooShort = q.length === 1;
  const hasQuery = q.length >= 2;

  interface PageData {
    items: LibraryItem[];
    total: number;
    tookMs: number | null;
    analysis: QueryAnalysis | null;
    candidatesScored: number;
  }

  async function loadPage(): Promise<PageData> {
    if (tooShort) return { items: [], total: 0, tookMs: null, analysis: null, candidatesScored: 0 };
    if (hasQuery) {
      const res = await searchLibrary({ q, limit: 200, offset: 0, mode, filters });
      const relevant = res.hits.filter((hit) => hit.score.retrievalScore >= MIN_RELEVANCE);
      return {
        items: relevant.slice(offset, offset + PAGE_SIZE).map((hit) => ({
          doc: hit.doc,
          score: hit.score,
          matchedFields: hit.score.matchedFields,
          matchedTerms: hit.score.matchedTerms,
        })),
        total: relevant.length,
        tookMs: res.tookMs,
        analysis: res.analysis,
        candidatesScored: res.candidatesScored,
      };
    }
    const res = await browseSkills({ filters, limit: PAGE_SIZE, offset, sort });
    return {
      items: res.docs.map((doc) => ({
        doc,
        score: null,
        matchedFields: [],
        matchedTerms: [],
      })),
      total: res.total,
      tookMs: null,
      analysis: null,
      candidatesScored: 0,
    };
  }

  let data = await loadPage();
  let totalPages = Math.max(1, Math.ceil(data.total / PAGE_SIZE));
  if (page > totalPages && data.total > 0) {
    page = totalPages;
    offset = (page - 1) * PAGE_SIZE;
    data = await loadPage();
    totalPages = Math.max(1, Math.ceil(data.total / PAGE_SIZE));
  }
  const { items, total, tookMs, analysis, candidatesScored } = data;

  const totalSkills = facets.taskTypes.reduce((sum, item) => sum + item.count, 0);
  const taskTypes = [...facets.taskTypes].sort((a, b) => {
    const order = [...TASK_TYPE_BY_NAME.keys()];
    return order.indexOf(a.value) - order.indexOf(b.value);
  });
  const firstIndex = total === 0 ? 0 : offset + 1;
  const lastIndex = Math.min(total, offset + PAGE_SIZE);
  const modeDef = MODES.find((item) => item.value === mode) ?? MODES[0];
  const conceptLabels = (analysis?.concepts ?? []).map((id) => CONCEPT_BY_ID.get(id)?.label ?? id);
  const highlightTerms = analysis
    ? [...analysis.tokens, ...analysis.terms.filter((term) => term.kind === "original").map((term) => term.term)]
    : [];

  const activeFilterCount = [taskDef, domain, tag, tool, risk].filter(Boolean).length;
  const hasAnyFilter = Boolean(q || taskDef || domain || tag || tool || risk);
  const riskCount = (value: string) => facets.risks.find((item) => item.value === value)?.count ?? 0;

  const activeFilters: Array<{ key: string; label: string; value: string; removeHref: string }> = [];
  if (taskDef) activeFilters.push({ key: "task", label: "Task", value: taskDef.name, removeHref: makeHref({ task: undefined, page: undefined }) });
  if (domain) activeFilters.push({ key: "domain", label: "Field", value: domain, removeHref: makeHref({ domain: undefined, page: undefined }) });
  if (tag) activeFilters.push({ key: "tag", label: "Tag", value: `#${tag}`, removeHref: makeHref({ tag: undefined, page: undefined }) });
  if (tool) activeFilters.push({ key: "tool", label: "Tool", value: tool, removeHref: makeHref({ tool: undefined, page: undefined }) });
  if (risk) activeFilters.push({ key: "risk", label: "Risk", value: riskLabel(risk), removeHref: makeHref({ risk: undefined, page: undefined }) });

  const visibleTag = tag ?? null;
  const visibleTool = tool ?? null;

  const renderFilterGroups = () => (
    <>
      <div>
        <p className="mb-2 font-mono text-[0.64rem] font-semibold uppercase tracking-[0.14em] text-muted">Field</p>
        <div className="scroll-slim max-h-60 space-y-0.5 overflow-y-auto pr-1.5">
          <FilterRow
            href={makeHref({ domain: undefined, page: undefined })}
            active={!domain}
            label="All fields"
            count={totalSkills}
          />
          {facets.domains.map((item) => (
            <FilterRow
              key={item.value}
              href={makeHref({ domain: domain === item.value ? undefined : item.value, page: undefined })}
              active={domain === item.value}
              label={item.value}
              count={item.count}
            />
          ))}
        </div>
      </div>

      <div>
        <p className="mb-2 font-mono text-[0.64rem] font-semibold uppercase tracking-[0.14em] text-muted">Risk level</p>
        <div className="flex flex-wrap gap-1.5">
          {RISKS.map((value) => {
            const active = risk === value;
            return (
              <Link
                key={value}
                href={makeHref({ risk: active ? undefined : value, page: undefined })}
                aria-current={active ? "true" : undefined}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[0.74rem] font-semibold transition-colors",
                  active
                    ? "border-ink bg-ink text-white"
                    : "border-line bg-white text-muted hover:border-line-strong hover:text-ink",
                )}
              >
                {riskLabel(value)}
                <span className={cn("font-mono text-[0.62rem]", active ? "text-white/70" : "text-muted/80")}>
                  {formatNumber(riskCount(value))}
                </span>
              </Link>
            );
          })}
        </div>
      </div>

      <details open={Boolean(visibleTool)} className="group border-t border-line pt-4">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-[0.78rem] font-semibold text-ink">
          <span className="flex items-center gap-2">
            <span className="font-mono text-[0.64rem] font-semibold uppercase tracking-[0.14em] text-muted">Tools</span>
            {visibleTool && <span className="badge badge-brand">{visibleTool}</span>}
          </span>
          <ChevronDown className="h-3.5 w-3.5 text-muted transition-transform group-open:rotate-180" />
        </summary>
        <div className="scroll-slim mt-2 max-h-52 space-y-0.5 overflow-y-auto pr-1.5">
          {facets.tools.map((item) => (
            <FilterRow
              key={item.value}
              href={makeHref({ tool: tool === item.value ? undefined : item.value, page: undefined })}
              active={tool === item.value}
              label={item.value}
              count={item.count}
            />
          ))}
        </div>
      </details>

      <details open={Boolean(visibleTag)} className="group border-t border-line pt-4">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-[0.78rem] font-semibold text-ink">
          <span className="flex items-center gap-2">
            <span className="font-mono text-[0.64rem] font-semibold uppercase tracking-[0.14em] text-muted">Tags</span>
            {visibleTag && <span className="badge badge-brand">#{visibleTag}</span>}
          </span>
          <ChevronDown className="h-3.5 w-3.5 text-muted transition-transform group-open:rotate-180" />
        </summary>
        <div className="scroll-slim mt-2 max-h-52 space-y-0.5 overflow-y-auto pr-1.5">
          {facets.tags.map((item) => (
            <FilterRow
              key={item.value}
              href={makeHref({ tag: tag === item.value ? undefined : item.value, page: undefined })}
              active={tag === item.value}
              label={`#${item.value}`}
              count={item.count}
            />
          ))}
        </div>
      </details>
    </>
  );

  const heading = q
    ? `Results for “${q}”`
    : taskDef
      ? taskDef.name
      : domain
        ? domain
        : tag
          ? `Tagged “#${tag}”`
          : tool
            ? `Built with ${tool}`
            : risk
              ? `${riskLabel(risk)} skills`
              : "All skills";

  const sortOptions = SORT_OPTIONS.map((option) => ({
    ...option,
    href: makeHref({ sort: option.value === "popular" ? undefined : option.value, page: undefined }),
  }));

  const apiParams = new URLSearchParams();
  apiParams.set("q", q || "postgres migration");
  apiParams.set("limit", "8");
  if (taskDef) apiParams.set("category", taskDef.name);
  if (domain) apiParams.set("domain", domain);
  if (tag) apiParams.set("tag", tag);
  if (tool) apiParams.set("tool", tool);
  if (risk) apiParams.set("risk", risk);
  if (mode !== "hybrid") apiParams.set("mode", mode);
  const apiCurl = `curl -sS "${getAppUrl()}/api/v1/search?${apiParams.toString()}" \\\n  -H "Authorization: Bearer $SKILLDESK_API_KEY"`;

  return (
    <div className="min-h-screen bg-paper">
      <SiteHeader active="library" />
      <main>
        <section className="hero-wash border-b border-line">
          <div className="mx-auto w-full max-w-[1240px] px-5 py-10 sm:px-8 sm:py-14">
            <div className="flex flex-wrap items-end justify-between gap-8">
              <div className="min-w-0 max-w-[64ch]">
                <p className="flex items-center gap-2 font-mono text-[0.68rem] font-semibold uppercase tracking-[0.14em] text-brand-600">
                  <span className="h-1.5 w-1.5 rounded-full bg-brand-500" />
                  Skill library
                </p>
                <h1 className="mt-3 text-balance text-4xl font-bold leading-[1.03] tracking-[-0.04em] text-ink sm:text-5xl">
                  Find the skill for the work.
                </h1>
                <p className="mt-4 text-base leading-relaxed text-muted">
                  {formatNumber(totalSkills)} reviewed skills, filed by task type and field. Search in plain language or
                  browse the catalogue — every entry links to its source, commit and license.
                </p>
              </div>
              <div className="grid grid-cols-3 gap-5 rounded-xl border border-line bg-white/80 px-5 py-4 backdrop-blur-sm">
                {[
                  { value: formatNumber(totalSkills), label: "skills" },
                  { value: formatNumber(facets.taskTypes.length), label: "task types" },
                  { value: formatNumber(facets.domains.length), label: "fields" },
                ].map((stat) => (
                  <div key={stat.label}>
                    <p className="text-2xl font-bold tracking-[-0.03em] text-ink">{stat.value}</p>
                    <p className="mt-0.5 text-xs font-medium text-muted">{stat.label}</p>
                  </div>
                ))}
              </div>
            </div>

            <LibrarySearchForm
              q={q}
              clearHref={makeHref({ q: undefined, page: undefined })}
              hidden={[
                taskSlug ? { name: "task", value: taskSlug } : null,
                domain ? { name: "domain", value: domain } : null,
                tag ? { name: "tag", value: tag } : null,
                tool ? { name: "tool", value: tool } : null,
                risk ? { name: "risk", value: risk } : null,
                mode !== "hybrid" ? { name: "mode", value: mode } : null,
                sort !== "popular" ? { name: "sort", value: sort } : null,
              ].filter((param): param is { name: string; value: string } => param !== null)}
            />

            <div className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1.5 text-xs text-muted">
              <span className="font-mono text-[0.64rem] font-semibold uppercase tracking-[0.12em] text-muted/80">Try</span>
              {SUGGESTIONS.map((suggestion) => (
                <Link
                  key={suggestion}
                  href={`/library?q=${encodeURIComponent(suggestion)}`}
                  className="rounded-full border border-line bg-white px-2.5 py-1 text-[0.74rem] font-medium text-muted transition-colors hover:border-line-strong hover:text-ink"
                >
                  {suggestion}
                </Link>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto w-full max-w-[1240px] px-5 py-8 sm:px-8 sm:py-10">
          <div className="mb-7">
            <div className="mb-2 flex items-center gap-3 font-mono text-[0.64rem] font-semibold uppercase tracking-[0.14em] text-muted">
              <span>Browse by task type</span>
              <span className="h-px flex-1 bg-line" />
            </div>
            <div className="flex snap-x gap-1.5 overflow-x-auto pb-1 md:flex-wrap md:overflow-visible md:pb-0">
              <Link
                href={makeHref({ task: undefined, page: undefined })}
                aria-current={!taskSlug ? "true" : undefined}
                className={cn(
                  "inline-flex shrink-0 snap-start items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[0.8rem] font-semibold transition-colors",
                  !taskSlug
                    ? "border-ink bg-ink text-white"
                    : "border-line bg-white text-muted hover:border-line-strong hover:text-ink",
                )}
              >
                All tasks
                <span className={cn("font-mono text-[0.66rem]", !taskSlug ? "text-white/70" : "text-muted/80")}>
                  {formatNumber(totalSkills)}
                </span>
              </Link>
              {taskTypes.map((item) => {
                const def = TASK_TYPE_BY_NAME.get(item.value);
                const slug = def?.slug ?? "";
                const active = taskSlug === slug;
                return (
                  <Link
                    key={item.value}
                    href={makeHref({ task: active ? undefined : slug, page: undefined })}
                    aria-current={active ? "true" : undefined}
                    className={cn(
                      "inline-flex shrink-0 snap-start items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[0.8rem] font-semibold transition-colors",
                      active
                        ? "border-ink bg-ink text-white"
                        : "border-line bg-white text-muted hover:border-line-strong hover:text-ink",
                    )}
                  >
                    <TaskTypeIcon slug={slug} className="h-3.5 w-3.5" />
                    {item.value}
                    <span className={cn("font-mono text-[0.66rem]", active ? "text-white/70" : "text-muted/80")}>
                      {formatNumber(item.count)}
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>

          <div className="grid items-start gap-8 lg:grid-cols-[240px_minmax(0,1fr)]">
            <aside className="hidden lg:sticky lg:top-24 lg:block">
              <div className="card overflow-hidden">
                <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
                  <p className="flex items-center gap-2 text-sm font-bold">
                    <SlidersHorizontal className="h-4 w-4 text-brand-600" />
                    Filters
                    {activeFilterCount > 0 && <span className="badge badge-brand">{activeFilterCount}</span>}
                  </p>
                  {hasAnyFilter && (
                    <Link href="/library" className="text-xs font-semibold text-muted transition-colors hover:text-ink">
                      Reset
                    </Link>
                  )}
                </div>
                <div className="scroll-slim max-h-[calc(100vh-11rem)] space-y-5 overflow-y-auto p-4">{renderFilterGroups()}</div>
              </div>
            </aside>

            <div className="min-w-0">
              <details className="card group mb-5 lg:hidden">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-bold">
                  <span className="flex items-center gap-2">
                    <SlidersHorizontal className="h-4 w-4 text-brand-600" />
                    Filters
                    {activeFilterCount > 0 && <span className="badge badge-brand">{activeFilterCount}</span>}
                  </span>
                  <ChevronDown className="h-4 w-4 text-muted transition-transform group-open:rotate-180" />
                </summary>
                <div className="space-y-5 border-t border-line p-4">{renderFilterGroups()}</div>
              </details>

              <div className="flex flex-wrap items-end justify-between gap-4">
                <div className="min-w-0">
                  <h2 className="text-balance text-2xl font-bold tracking-[-0.03em] text-ink">{heading}</h2>
                  <p className="mt-1.5 text-sm text-muted">
                    {taskDef && !q ? `${taskDef.description} ` : ""}
                    {tooShort
                      ? "Type at least 2 characters to search."
                      : total > 0
                        ? `${formatNumber(firstIndex)}–${formatNumber(lastIndex)} of ${formatNumber(total)}`
                        : "No matches"}
                    {tookMs !== null ? ` · ${formatMs(tookMs)}` : ""}
                    {totalPages > 1 ? ` · page ${page} of ${totalPages}` : ""}
                  </p>
                </div>
                {hasQuery ? (
                  <div className="flex items-center gap-1 rounded-lg border border-line bg-white p-1" role="group" aria-label="Search mode">
                    {MODES.map((item) => {
                      const active = mode === item.value;
                      return (
                        <Link
                          key={item.value}
                          href={makeHref({ mode: item.value === "hybrid" ? undefined : item.value, page: undefined })}
                          title={item.hint}
                          aria-current={active ? "true" : undefined}
                          className={cn(
                            "rounded-md px-2.5 py-1 text-xs font-semibold transition-colors",
                            active ? "bg-ink text-white" : "text-muted hover:bg-paper-2 hover:text-ink",
                          )}
                        >
                          {item.label}
                        </Link>
                      );
                    })}
                  </div>
                ) : !tooShort ? (
                  <LibrarySortSelect value={sort} options={sortOptions} />
                ) : null}
              </div>

              {hasQuery && analysis && (
                <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-line bg-white px-3.5 py-2.5 text-xs text-muted">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
                    <Sparkles className="h-3.5 w-3.5 text-brand-600" />
                    {modeDef.label} match
                  </span>
                  <span className="hidden h-3 w-px bg-line sm:block" />
                  {conceptLabels.length > 0 ? (
                    <span className="flex flex-wrap items-center gap-1.5">
                      <span>Understood as</span>
                      {conceptLabels.slice(0, 6).map((label) => (
                        <span
                          key={label}
                          className="rounded-md border border-brand-200 bg-brand-50 px-1.5 py-0.5 text-[0.68rem] font-semibold text-brand-700"
                        >
                          {label}
                        </span>
                      ))}
                    </span>
                  ) : (
                    <span>No concept expansion matched</span>
                  )}
                  <span className="ml-auto font-mono text-[0.64rem] uppercase tracking-[0.1em] text-muted/80">
                    {formatNumber(candidatesScored)} scored
                  </span>
                </div>
              )}

              {activeFilters.length > 0 && (
                <div className="mt-4 flex flex-wrap items-center gap-1.5">
                  {activeFilters.map((filter) => (
                    <Link
                      key={filter.key}
                      href={filter.removeHref}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-line-strong bg-white px-2.5 py-1 text-[0.74rem] font-semibold text-ink transition-colors hover:border-ink"
                    >
                      <span className="text-muted/80">{filter.label}:</span>
                      {filter.value}
                      <X className="h-3 w-3 text-muted" />
                    </Link>
                  ))}
                  {activeFilters.length > 1 && (
                    <Link
                      href={makeHref({ task: undefined, domain: undefined, tag: undefined, tool: undefined, risk: undefined, page: undefined })}
                      className="px-1.5 text-[0.74rem] font-semibold text-muted transition-colors hover:text-ink"
                    >
                      Clear filters
                    </Link>
                  )}
                </div>
              )}

              {items.length === 0 ? (
                <div className="mt-6 rounded-2xl border border-dashed border-line-strong bg-white px-6 py-12 text-center">
                  <span className="mx-auto inline-flex h-11 w-11 items-center justify-center rounded-full bg-paper-2 text-muted">
                    <Search className="h-5 w-5" />
                  </span>
                  <h3 className="mt-4 text-lg font-semibold text-ink">
                    {tooShort ? "Almost there" : "No skills match these filters"}
                  </h3>
                  <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted">
                    {tooShort
                      ? "Add one more character — search needs at least two characters to analyse the task."
                      : "Try a shorter task description, a technology name, or remove a task type or field filter."}
                  </p>
                  <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                    {hasAnyFilter && (
                      <Link href="/library" className="btn btn-primary btn-sm">
                        Reset library filters
                      </Link>
                    )}
                  </div>
                  <div className="mt-6 flex flex-wrap items-center justify-center gap-1.5">
                    <span className="font-mono text-[0.64rem] font-semibold uppercase tracking-[0.12em] text-muted">
                      Popular searches
                    </span>
                    {SUGGESTIONS.slice(0, 4).map((suggestion) => (
                      <Link
                        key={suggestion}
                        href={`/library?q=${encodeURIComponent(suggestion)}`}
                        className="rounded-full border border-line bg-paper px-2.5 py-1 text-[0.74rem] font-medium text-muted transition-colors hover:border-line-strong hover:text-ink"
                      >
                        {suggestion}
                      </Link>
                    ))}
                  </div>
                </div>
              ) : (
                <ol className="mt-5 overflow-hidden rounded-2xl border border-line bg-white shadow-card">
                  {items.map(({ doc, score, matchedFields, matchedTerms }, index) => {
                    const def = TASK_TYPE_BY_NAME.get(doc.category);
                    return (
                      <li key={doc.slug} className="border-b border-line last:border-b-0">
                        <Link
                          href={`/skills/${doc.slug}`}
                          className="group grid gap-4 px-4 py-5 transition-colors hover:bg-paper/70 sm:grid-cols-[2.3rem_minmax(0,1fr)_168px] sm:gap-5 sm:px-6"
                        >
                          <span className="hidden pt-1 font-mono text-[0.68rem] font-semibold text-muted/80 sm:block">
                            {String(offset + index + 1).padStart(2, "0")}
                          </span>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
                              <h3 className="text-[1.06rem] font-semibold leading-snug tracking-[-0.022em] text-ink transition-colors group-hover:text-brand-600">
                                <Highlight text={doc.name} terms={highlightTerms} />
                              </h3>
                              {hasQuery && page === 1 && index === 0 && score !== null && (
                                <span className="badge badge-brand">
                                  <Sparkles className="h-3 w-3" /> Best match
                                </span>
                              )}
                            </div>
                            <p className="mt-1.5 line-clamp-2 max-w-[80ch] text-sm leading-relaxed text-muted">
                              <Highlight text={doc.summary} terms={highlightTerms} />
                            </p>
                            <div className="mt-3 flex flex-wrap items-center gap-1.5">
                              <span className="badge badge-brand">
                                {def && <TaskTypeIcon slug={def.slug} className="h-3 w-3" />}
                                {doc.category}
                              </span>
                              <span className="badge badge-neutral">{doc.domain}</span>
                              {doc.tools.slice(0, 2).map((item) => (
                                <span
                                  key={`tool-${item}`}
                                  className="rounded-md border border-line bg-paper px-1.5 py-0.5 text-[0.68rem] font-medium text-muted"
                                >
                                  {item}
                                </span>
                              ))}
                              {doc.tags.slice(0, 2).map((item) => (
                                <span
                                  key={`tag-${item}`}
                                  className="rounded-md bg-paper-2 px-1.5 py-0.5 text-[0.68rem] font-medium text-muted"
                                >
                                  #{item}
                                </span>
                              ))}
                            </div>
                            {score !== null && (matchedFields.length > 0 || matchedTerms.length > 0) && (
                              <p className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.7rem] text-muted">
                                {matchedFields.length > 0 && (
                                  <span>Matched in {matchedFields.slice(0, 3).join(", ").toLowerCase()}</span>
                                )}
                                {matchedTerms.length > 0 && (
                                  <span className="font-mono text-[0.64rem] text-muted/80">
                                    {matchedTerms.slice(0, 4).map((term) => `“${term}”`).join(" ")}
                                  </span>
                                )}
                              </p>
                            )}
                          </div>
                          <div className="flex items-start justify-between gap-3 sm:flex-col sm:items-end sm:justify-between">
                            <div className="min-w-0 text-left sm:w-full sm:text-right">
                              {score !== null ? (
                                <div className="sm:ml-auto sm:w-[130px]">
                                  <div className="flex items-baseline justify-between gap-2 sm:justify-end">
                                    <span className="text-sm font-semibold tabular-nums text-ink">
                                      {Math.round(score.retrievalScore * 100)}%
                                    </span>
                                    <span className="font-mono text-[0.64rem] text-muted">match</span>
                                  </div>
                                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-paper-2" aria-hidden>
                                    <div
                                      className="h-full rounded-full bg-brand-500 transition-[width] duration-300"
                                      style={{
                                        width: `${Math.max(6, Math.min(100, Math.round(score.retrievalScore * 100)))}%`,
                                      }}
                                    />
                                  </div>
                                </div>
                              ) : (
                                <>
                                  <p className="text-sm font-semibold tabular-nums text-ink">
                                    {doc.routeCount > 0 ? `${formatNumber(doc.routeCount)} routes` : riskLabel(doc.riskLevel)}
                                  </p>
                                  <p className="mt-0.5 text-[0.7rem] leading-relaxed text-muted">
                                    {doc.feedbackCount > 0
                                      ? `${Math.round(doc.qualityScore * 100)}% quality · ${formatNumber(doc.feedbackCount)} outcome${doc.feedbackCount === 1 ? "" : "s"}`
                                      : doc.routeCount > 0
                                        ? riskLabel(doc.riskLevel)
                                        : "New in library"}
                                  </p>
                                </>
                              )}
                              {score !== null && doc.feedbackCount > 0 && (
                                <p className="mt-1.5 text-[0.68rem] text-muted">
                                  {Math.round(doc.qualityScore * 100)}% quality · {formatNumber(doc.feedbackCount)} outcome
                                  {doc.feedbackCount === 1 ? "" : "s"}
                                </p>
                              )}
                            </div>
                            <span className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-ink group-hover:text-brand-600">
                              Open
                              <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                            </span>
                          </div>
                        </Link>
                      </li>
                    );
                  })}
                </ol>
              )}

              {totalPages > 1 && items.length > 0 && (
                <nav className="mt-6 flex flex-wrap items-center justify-between gap-3" aria-label="Pagination">
                  <p className="text-xs text-muted">
                    Page <span className="font-semibold text-ink">{page}</span> of {totalPages}
                  </p>
                  <div className="flex items-center gap-1.5">
                    {page > 1 ? (
                      <Link
                        href={makeHref({ page: page > 2 ? String(page - 1) : undefined })}
                        className="btn btn-secondary btn-sm"
                        aria-label="Previous page"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">Previous</span>
                      </Link>
                    ) : (
                      <span className="btn btn-secondary btn-sm pointer-events-none border-dashed text-muted" aria-disabled="true">
                        <ArrowLeft className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">Previous</span>
                      </span>
                    )}
                    <div className="hidden items-center gap-1 sm:flex">
                      {pageNumbers(page, totalPages).map((entry, index) =>
                        entry === "gap" ? (
                          <span key={`gap-${index}`} className="px-1 text-xs text-muted">
                            …
                          </span>
                        ) : (
                          <Link
                            key={entry}
                            href={makeHref({ page: entry === 1 ? undefined : String(entry) })}
                            aria-current={entry === page ? "page" : undefined}
                            className={cn(
                              "inline-flex h-8 min-w-8 items-center justify-center rounded-lg border px-2 text-xs font-semibold tabular-nums transition-colors",
                              entry === page
                                ? "border-ink bg-ink text-white"
                                : "border-line-strong bg-white text-ink hover:border-ink",
                            )}
                          >
                            {entry}
                          </Link>
                        ),
                      )}
                    </div>
                    {page < totalPages ? (
                      <Link
                        href={makeHref({ page: String(page + 1) })}
                        className="btn btn-secondary btn-sm"
                        aria-label="Next page"
                      >
                        <span className="hidden sm:inline">Next</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    ) : (
                      <span className="btn btn-secondary btn-sm pointer-events-none border-dashed text-muted" aria-disabled="true">
                        <span className="hidden sm:inline">Next</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </span>
                    )}
                  </div>
                </nav>
              )}

              <section className="card-dark mt-8 overflow-hidden p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="max-w-[58ch]">
                    <p className="flex items-center gap-2 font-mono text-[0.64rem] font-semibold uppercase tracking-[0.14em] text-brand-300">
                      <Terminal className="h-3.5 w-3.5" />
                      Search API
                    </p>
                    <h2 className="mt-2 text-lg font-bold text-white">The same ranker, one HTTP call away.</h2>
                    <p className="mt-1.5 text-sm leading-relaxed text-white/60">
                      This page runs on the same hybrid index behind{" "}
                      <code className="font-mono text-[0.78em] text-white/80">GET /api/v1/search</code>. Pass the query and
                      filters from any agent or script.
                    </p>
                  </div>
                  <Link href="/docs#search" className="btn btn-dark btn-sm">
                    Search API docs <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
                <div className="relative mt-4">
                  <pre className="code-block code-block-wrap m-0 pr-24 text-[0.72rem]">{apiCurl}</pre>
                  <div className="absolute right-2 top-2">
                    <CopyButton text={apiCurl} label="Copy curl" compact />
                  </div>
                </div>
              </section>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
