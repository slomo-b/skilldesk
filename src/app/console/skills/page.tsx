import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Filter,
  GitBranch,
  LibraryBig,
  Search,
  Sparkles,
  Upload,
  X,
} from "lucide-react";

import { CatalogImportButton } from "./catalog-import-button";
import { cn } from "@/lib/cn";
import { formatMs, formatNumber, riskLabel } from "@/lib/format";
import type { RiskLevel } from "@/lib/schema";
import { browseSkills, countActiveSkills, getLibraryFacets, searchLibrary } from "@/lib/search";
import type { SearchFilters, SkillDoc } from "@/lib/search-core";

export const dynamic = "force-dynamic";
export const metadata = { title: "Bibliothek" };

const PAGE_SIZE = 24;
const RISKS: RiskLevel[] = ["low", "medium", "high"];

interface LibrarySearchParams {
  q?: string;
  category?: string;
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
  const params = await searchParams;
  const q = (params.q ?? "").trim().slice(0, 400);
  const category = (params.category ?? "").trim() || undefined;
  const tag = (params.tag ?? "").trim() || undefined;
  const risk = RISKS.includes(params.risk as RiskLevel) ? (params.risk as RiskLevel) : undefined;
  const sort = params.sort === "name" || params.sort === "recent" ? params.sort : "popular";
  const page = Math.max(1, Math.trunc(Number(params.page) || 1));
  const offset = (page - 1) * PAGE_SIZE;

  const filters: SearchFilters = {};
  if (category) filters.category = category;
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

  const hasFilters = Boolean(q || category || tag || risk);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const firstIndex = total === 0 ? 0 : offset + 1;
  const lastIndex = Math.min(total, offset + PAGE_SIZE);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-600">Bibliothek</p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-[-0.035em] sm:text-4xl">Skills</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
            {formatNumber(totalActive)} aktive Skills in {facets.categories.length} Domänen. Suche hybrid, filtere nach
            Domäne, Tag oder Risiko und öffne jeden Skill mit vollständiger Anleitung, Quelle und Lizenz.
          </p>
        </div>
        <div className="flex flex-wrap items-start gap-2">
          <CatalogImportButton label="Katalog aktualisieren" showResult={false} />
          <Link href="/console/skills/import" className="btn btn-primary btn-sm">
            <Upload className="h-3.5 w-3.5" /> Skill importieren
          </Link>
        </div>
      </div>

      {totalActive === 0 ? (
        <div className="card relative overflow-hidden p-8 text-center sm:p-12">
          <div className="pointer-events-none absolute inset-0">
            <div className="orb -left-20 -top-24 h-72 w-72 bg-brand-200/50" />
            <div className="orb -bottom-28 -right-20 h-72 w-72 bg-violet-200/50" />
          </div>
          <div className="relative z-10 mx-auto max-w-xl">
            <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
              <LibraryBig className="h-8 w-8" />
            </span>
            <h2 className="mt-5 text-2xl font-extrabold tracking-[-0.03em]">Die Bibliothek ist noch leer</h2>
            <p className="mt-3 text-sm leading-relaxed text-muted">
              Lade den mitgelieferten Katalog mit hunderten kuratierten GitHub-Skills – klar sortiert nach Domänen. Der
              Import ist idempotent und dauert nur wenige Sekunden.
            </p>
            <div className="mt-6 flex flex-col items-center gap-3">
              <CatalogImportButton label="Katalog jetzt laden" className="items-center" />
              <Link href="/console/skills/import" className="text-xs font-bold text-brand-700 hover:underline">
                oder einzelnen Skill per SKILL.md importieren
              </Link>
            </div>
            <p className="mt-6 text-[0.72rem] leading-relaxed text-muted/80">
              GitHub-Aktualisierung: <span className="code-inline">npm run catalog:sync</span> lädt die neuesten Stände der
              Quell-Repositories nach <span className="code-inline">content/catalog/</span>.
            </p>
          </div>
        </div>
      ) : (
        <>
          {/* Search & filters */}
          <div className="card p-4 sm:p-5">
            <form action="/console/skills" method="get" className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_220px_150px_150px_auto]">
              {tag && <input type="hidden" name="tag" value={tag} />}
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted/60" />
                <input
                  type="search"
                  name="q"
                  defaultValue={q}
                  placeholder="Suche nach Aufgabe, Technologie oder Konzept …"
                  className="input input-icon"
                  aria-label="Bibliothek durchsuchen"
                />
              </div>
              <select name="category" defaultValue={category ?? ""} className="select" aria-label="Domäne filtern">
                <option value="">Alle Domänen</option>
                {facets.categories.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.value} ({item.count})
                  </option>
                ))}
              </select>
              <select name="risk" defaultValue={risk ?? ""} className="select" aria-label="Risiko filtern">
                <option value="">Alle Risiken</option>
                <option value="low">Niedrig</option>
                <option value="medium">Mittel</option>
                <option value="high">Hoch</option>
              </select>
              <select name="sort" defaultValue={sort} className="select" aria-label="Sortierung">
                <option value="popular">Beliebteste</option>
                <option value="name">Name A–Z</option>
                <option value="recent">Zuletzt geändert</option>
              </select>
              <div className="flex gap-2">
                <button type="submit" className="btn btn-primary flex-1">
                  <Search className="h-4 w-4" /> Suchen
                </button>
                {hasFilters && (
                  <Link href="/console/skills" className="btn btn-secondary" aria-label="Filter zurücksetzen">
                    <X className="h-4 w-4" />
                  </Link>
                )}
              </div>
            </form>

            <div className="mt-4 flex flex-wrap gap-1.5 border-t border-line pt-4">
              <Link
                href={hrefWith({ category: undefined, page: undefined })}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition-colors",
                  !category ? "bg-ink-950 text-white" : "bg-paper text-muted hover:bg-paper-2 hover:text-ink",
                )}
              >
                Alle <span className="opacity-60">{formatNumber(totalActive)}</span>
              </Link>
              {facets.categories.map((item) => (
                <Link
                  key={item.value}
                  href={hrefWith({ category: item.value, page: undefined })}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition-colors",
                    category === item.value ? "bg-ink-950 text-white" : "bg-paper text-muted hover:bg-paper-2 hover:text-ink",
                  )}
                >
                  {item.value} <span className="opacity-60">{item.count}</span>
                </Link>
              ))}
            </div>
          </div>

          {/* Result header / active filters */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold tracking-[-0.02em]">
                {q ? `Suchergebnisse für „${q}“` : category ? category : "Alle Skills"}
              </h2>
              <p className="mt-0.5 text-xs text-muted">
                {total > 0 ? `${formatNumber(firstIndex)}–${formatNumber(lastIndex)} von ${formatNumber(total)}` : "0 Treffer"}
                {tookMs !== null && <> · {formatMs(tookMs)}</>}
                {q && concepts.length > 0 && <> · Konzepte: {concepts.map((c) => `#${c}`).join(", ")}</>}
              </p>
            </div>
            {(tag || risk) && (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <Filter className="h-3.5 w-3.5 text-muted" />
                {tag && (
                  <Link href={hrefWith({ tag: undefined, page: undefined })} className="badge badge-brand gap-1.5 hover:bg-brand-100">
                    Tag: {tag} <X className="h-3 w-3" />
                  </Link>
                )}
                {risk && (
                  <Link href={hrefWith({ risk: undefined, page: undefined })} className="badge badge-amber gap-1.5">
                    Risiko: {riskLabel(risk)} <X className="h-3 w-3" />
                  </Link>
                )}
              </div>
            )}
          </div>

          {items.length === 0 ? (
            <div className="card px-6 py-12 text-center">
              <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-paper-2 text-muted">
                <Search className="h-6 w-6" />
              </span>
              <h3 className="mt-4 text-lg font-extrabold">Keine Skills gefunden</h3>
              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted">
                {q
                  ? "Versuche eine andere Formulierung, entferne Filter oder wähle eine andere Domäne."
                  : "Für diese Filterkombination gibt es keine aktiven Skills."}
              </p>
              <Link href="/console/skills" className="btn btn-secondary btn-sm mt-5">
                Filter zurücksetzen
              </Link>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
              {items.map(({ doc, score, matchedFields }) => (
                <Link
                  key={doc.slug}
                  href={`/console/skills/${doc.slug}`}
                  className="card group flex flex-col p-5 transition-all hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-[0_18px_40px_-24px_rgba(112,26,117,0.45)]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="badge badge-brand max-w-[70%] truncate">{doc.category}</span>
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
                  <h3 className="mt-3 text-[1.05rem] font-extrabold leading-snug tracking-[-0.02em] text-ink transition-colors group-hover:text-brand-700">
                    {doc.name}
                  </h3>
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
                    {doc.tags.length > 4 && <span className="px-1 py-0.5 text-[0.67rem] font-semibold text-muted/60">+{doc.tags.length - 4}</span>}
                  </div>
                  <div className="mt-4 flex items-center justify-between gap-2 border-t border-line pt-3 text-[0.72rem] font-semibold text-muted">
                    <span className="flex min-w-0 items-center gap-1.5 truncate">
                      {doc.source === "github" ? <GitBranch className="h-3.5 w-3.5 shrink-0" /> : <Sparkles className="h-3.5 w-3.5 shrink-0 text-brand-600" />}
                      <span className="truncate">{doc.source === "github" ? doc.sourceRepo : "SkillDesk Original"}</span>
                    </span>
                    <span className="inline-flex shrink-0 items-center gap-1 font-bold text-brand-700">
                      Details <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}

          {totalPages > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <p className="text-xs text-muted">
                Seite <strong className="font-bold text-ink">{page}</strong> von {totalPages}
              </p>
              <div className="flex items-center gap-2">
                {page > 1 ? (
                  <Link href={hrefWith({ page: page - 1 > 1 ? String(page - 1) : undefined })} className="btn btn-secondary btn-sm">
                    <ArrowLeft className="h-3.5 w-3.5" /> Zurück
                  </Link>
                ) : (
                  <span className="btn btn-secondary btn-sm pointer-events-none opacity-45">
                    <ArrowLeft className="h-3.5 w-3.5" /> Zurück
                  </span>
                )}
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-ink-950 text-xs font-extrabold text-white">{page}</span>
                {page < totalPages ? (
                  <Link href={hrefWith({ page: String(page + 1) })} className="btn btn-secondary btn-sm">
                    Weiter <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                ) : (
                  <span className="btn btn-secondary btn-sm pointer-events-none opacity-45">
                    Weiter <ArrowRight className="h-3.5 w-3.5" />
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
