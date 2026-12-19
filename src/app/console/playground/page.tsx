import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  BrainCircuit,
  Clock3,
  FileText,
  FlaskConical,
  Gauge,
  Search,
  Terminal,
  WandSparkles,
} from "lucide-react";

import { FeedbackButtons } from "./feedback-buttons";
import { CopyButton } from "@/components/copy-button";
import { Markdown } from "@/components/markdown";
import { decisionLabel, formatMs, formatPercent } from "@/lib/format";
import { getAppUrl } from "@/lib/http";
import { routeTask } from "@/lib/routing";
import { getLibraryFacets } from "@/lib/search";

export const dynamic = "force-dynamic";
export const metadata = { title: "Playground" };

const EXAMPLES = [
  { label: "Game Dev", task: "NPC-Gegner reagiert nicht auf Sichtkontakt in Godot 4 und bleibt einfach stehen." },
  { label: "Web Audit", task: "Prüfe unser Buchungsformular auf WCAG-2.2-AA-Barrieren und schlage konkrete Fixes vor." },
  { label: "Datenbank", task: "Zero-Downtime-Migration für eine 5-Millionen-Zeilen-Tabelle in Postgres planen." },
  { label: "Marketing", task: "Erstelle einen SEO-Content-Brief für unsere neue Produktseite zum Thema Zeiterfassung." },
  { label: "Security", task: "Hardening-Review für unseren Docker-Container vor dem Produktivbetrieb." },
];

function decisionBadge(decision: string) {
  if (decision === "routed") return "badge badge-mint";
  if (decision === "review") return "badge badge-amber";
  return "badge badge-rose";
}

export default async function PlaygroundPage({
  searchParams,
}: {
  searchParams: Promise<{ task?: string; context?: string; category?: string; topK?: string }>;
}) {
  const params = await searchParams;
  const task = (params.task ?? "").trim().slice(0, 2000);
  const context = (params.context ?? "").trim().slice(0, 4000);
  const category = (params.category ?? "").trim() || undefined;
  const topK = Math.min(6, Math.max(1, Number(params.topK) || 3));
  const facets = await getLibraryFacets();

  let result = null;
  let error: string | null = null;
  if (task.length >= 3) {
    try {
      result = await routeTask({
        task,
        context: context || undefined,
        topK,
        includeContent: true,
        filters: category ? { category } : undefined,
        source: "playground",
        apiKeyId: null,
      });
    } catch (err) {
      console.error("playground route failed", err instanceof Error ? err.message : err);
      error = "Das Routing ist fehlgeschlagen. Bitte prüfe die Logs oder versuche es erneut.";
    }
  }

  const appUrl = getAppUrl();
  const curlSnippet = `curl -sS ${appUrl}/api/v1/route \\
  -H "Authorization: Bearer $SKILLDESK_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '${JSON.stringify({ task: task || "Deine Aufgabe …", ...(context ? { context } : {}), topK })}'`;
  const cliSnippet = `skilldesk route ${JSON.stringify(task || "Deine Aufgabe …")}${category ? ` --category "${category}"` : ""} --top ${topK}`;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-600">Playground</p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-[-0.035em] sm:text-4xl">Route testen</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
          Beschreibe eine Aufgabe wie ein Agent – SkillDesk durchsucht die Bibliothek, lässt das Decision-Modell
          entscheiden und liefert den Skill samt Anleitung, Konfidenz und Alternativen.
        </p>
      </div>

      <div className="card p-5 sm:p-6">
        <form action="/console/playground" method="get" className="space-y-4">
          <div>
            <label htmlFor="task" className="label">
              Aufgabe
            </label>
            <textarea
              id="task"
              name="task"
              rows={3}
              required
              minLength={3}
              maxLength={2000}
              defaultValue={task}
              placeholder="z. B. „Unser Checkout zeigt bei manchen Nutzern einen 500er – finde die Ursache und schlage einen Fix vor.“"
              className="textarea"
            />
          </div>
          <div className="grid gap-4 md:grid-cols-[1fr_210px_165px]">
            <div>
              <label htmlFor="context" className="label">
                Kontext <span className="font-medium text-muted/70">(optional)</span>
              </label>
              <input
                id="context"
                name="context"
                type="text"
                maxLength={4000}
                defaultValue={context}
                placeholder="Stack, Rahmenbedingungen, bisherige Versuche …"
                className="input"
              />
            </div>
            <div>
              <label htmlFor="category" className="label">
                Domäne <span className="font-medium text-muted/70">(optional)</span>
              </label>
              <select id="category" name="category" defaultValue={category ?? ""} className="select">
                <option value="">Alle Domänen</option>
                {facets.categories.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.value} ({item.count})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="topK" className="label">
                Alternativen
              </label>
              <select id="topK" name="topK" defaultValue={String(topK)} className="select">
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <option key={n} value={n}>
                    {n - 1} Alternative{n === 2 ? "" : "n"}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[0.7rem] font-bold uppercase tracking-[0.12em] text-muted/70">Beispiele</span>
              {EXAMPLES.map((example) => (
                <Link
                  key={example.label}
                  href={`/console/playground?task=${encodeURIComponent(example.task)}`}
                  className="rounded-full border border-line bg-paper/60 px-3 py-1 text-xs font-semibold text-muted transition-colors hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700"
                >
                  {example.label}
                </Link>
              ))}
            </div>
            <button type="submit" className="btn btn-primary">
              <WandSparkles className="h-4 w-4" /> Skill routen
            </button>
          </div>
        </form>
      </div>

      {error && (
        <div className="flex items-center gap-2.5 rounded-2xl border border-rose-200 bg-rose-soft px-4 py-3.5 text-sm font-bold text-rose-ink">
          <AlertTriangle className="h-4 w-4 shrink-0" /> {error}
        </div>
      )}

      {!result && !error && (
        <div className="card flex flex-col items-center px-6 py-12 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
            <FlaskConical className="h-7 w-7" />
          </span>
          <h2 className="mt-4 text-lg font-extrabold">Noch keine Aufgabe geroutet</h2>
          <p className="mt-2 max-w-md text-sm leading-relaxed text-muted">
            Gib oben eine Aufgabe ein oder wähle ein Beispiel. Jede Route wird im Aktivitätsprotokoll gespeichert und kann
            mit Feedback das nächste Modelltraining verbessern.
          </p>
        </div>
      )}

      {result && (
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 xl:grid-cols-[minmax(0,430px)_minmax(0,1fr)]">
          {/* Result summary */}
          <div className="min-w-0 space-y-5">
            <div className="card overflow-hidden">
              <div className="flex items-start justify-between gap-4 border-b border-line bg-gradient-to-br from-white via-white to-brand-50/50 px-5 py-5 sm:px-6">
                <div className="min-w-0">
                  <span className={decisionBadge(result.decision)}>{decisionLabel(result.decision)}</span>
                  <h2 className="mt-2.5 text-balance text-xl font-extrabold leading-tight tracking-[-0.025em]">
                    {result.skill ? result.skill.name : result.decision === "no_match" ? "Kein ausreichend sicherer Treffer" : "Kein Skill"}
                  </h2>
                  {result.skill && (
                    <p className="mt-1 truncate font-mono text-[0.72rem] text-muted" title={result.skill.slug}>
                      {result.skill.slug}
                    </p>
                  )}
                  {result.skill && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      <span className="badge badge-brand">{result.skill.category}</span>
                      {result.skill.tags.slice(0, 3).map((tag) => (
                        <span key={tag} className="badge badge-neutral">
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <div
                  className="relative flex h-[74px] w-[74px] shrink-0 items-center justify-center rounded-full"
                  style={{ background: `conic-gradient(#c026d3 ${Math.round(result.confidence * 360)}deg, #ece5f5 0deg)` }}
                  aria-label={`Konfidenz ${formatPercent(result.confidence)}`}
                >
                  <div className="flex h-[58px] w-[58px] flex-col items-center justify-center rounded-full bg-white">
                    <span className="text-lg font-extrabold leading-none tracking-tight">{Math.round(result.confidence * 100)}%</span>
                    <span className="mt-0.5 text-[0.56rem] font-bold uppercase tracking-wider text-muted/70">Konfidenz</span>
                  </div>
                </div>
              </div>

              <div className="space-y-4 px-5 py-5 sm:px-6">
                {result.warnings.length > 0 && (
                  <div className="rounded-xl border border-amber-200 bg-amber-soft px-3.5 py-2.5 text-xs font-semibold leading-relaxed text-amber-ink">
                    {result.warnings.map((warning) => (
                      <p key={warning}>{warning}</p>
                    ))}
                  </div>
                )}
                <p className="text-sm leading-relaxed text-ink/85">{result.reason}</p>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="rounded-xl border border-line bg-paper/50 px-3 py-2.5">
                    <p className="flex items-center gap-1.5 text-[0.65rem] font-bold uppercase tracking-wider text-muted/75">
                      <Gauge className="h-3.5 w-3.5" /> Modus
                    </p>
                    <p className="mt-1 text-sm font-extrabold">{result.signals.mode === "decision_model" ? "Decision-Modell" : "Retrieval-Fallback"}</p>
                  </div>
                  <div className="rounded-xl border border-line bg-paper/50 px-3 py-2.5">
                    <p className="flex items-center gap-1.5 text-[0.65rem] font-bold uppercase tracking-wider text-muted/75">
                      <BrainCircuit className="h-3.5 w-3.5" /> Klassen-Prob.
                    </p>
                    <p className="mt-1 text-sm font-extrabold">
                      {result.signals.modelClassProbability !== null ? formatPercent(result.signals.modelClassProbability) : "—"}
                    </p>
                  </div>
                  <div className="rounded-xl border border-line bg-paper/50 px-3 py-2.5">
                    <p className="flex items-center gap-1.5 text-[0.65rem] font-bold uppercase tracking-wider text-muted/75">
                      <Search className="h-3.5 w-3.5" /> Kandidaten
                    </p>
                    <p className="mt-1 text-sm font-extrabold">{result.signals.candidatesEvaluated} geprüft</p>
                  </div>
                  <div className="rounded-xl border border-line bg-paper/50 px-3 py-2.5">
                    <p className="flex items-center gap-1.5 text-[0.65rem] font-bold uppercase tracking-wider text-muted/75">
                      <Clock3 className="h-3.5 w-3.5" /> Latenz
                    </p>
                    <p className="mt-1 text-sm font-extrabold">{formatMs(result.timings.totalMs)}</p>
                  </div>
                </div>

                {result.signals.matchedFields.length > 0 && (
                  <div>
                    <p className="text-[0.65rem] font-bold uppercase tracking-wider text-muted/75">Treffer-Signale</p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {result.signals.matchedFields.map((field) => (
                        <span key={field} className="rounded-md bg-sky-soft px-2 py-0.5 text-[0.7rem] font-semibold text-sky-ink">
                          {field}
                        </span>
                      ))}
                      {result.signals.matchedConcepts.map((concept) => (
                        <span key={concept} className="rounded-md bg-brand-50 px-2 py-0.5 text-[0.7rem] font-semibold text-brand-700">
                          #{concept}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="border-t border-line pt-4">
                  <FeedbackButtons routeId={result.feedbackToken} />
                </div>
              </div>
            </div>

            {result.alternatives.length > 0 && (
              <div className="card p-5">
                <h3 className="text-sm font-extrabold">Alternativen</h3>
                <ul className="mt-3 space-y-3">
                  {result.alternatives.map((alt) => (
                    <li key={alt.slug}>
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <Link href={`/console/skills/${alt.slug}`} className="block truncate text-sm font-bold text-ink hover:text-brand-700">
                            {alt.name}
                          </Link>
                          <p className="truncate text-[0.7rem] text-muted">{alt.category}</p>
                        </div>
                        <span className="shrink-0 font-mono text-xs font-bold text-muted">{formatPercent(alt.confidence)}</span>
                      </div>
                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-paper-2">
                        <div className="h-full rounded-full bg-gradient-to-r from-violet-400 to-brand-400" style={{ width: `${Math.max(4, alt.confidence * 100)}%` }} />
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="card overflow-hidden">
              <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
                <p className="flex items-center gap-2 text-xs font-extrabold">
                  <Terminal className="h-3.5 w-3.5 text-brand-600" /> Als API-Aufruf
                </p>
                <CopyButton text={curlSnippet} label="Kopieren" />
              </div>
              <pre className="code-block code-block-wrap m-3">{curlSnippet}</pre>
              <div className="flex items-center justify-between gap-2 border-t border-line px-4 py-2.5">
                <code className="min-w-0 flex-1 truncate font-mono text-[0.7rem] text-muted">{cliSnippet}</code>
                <CopyButton text={cliSnippet} label="CLI" />
              </div>
            </div>
          </div>

          {/* Content */}
          <div className="min-w-0">
            {result.skill?.content ? (
              <div className="card overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-4 sm:px-6">
                  <div className="flex items-center gap-2">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                      <FileText className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="text-sm font-extrabold">Skill-Anleitung</p>
                      <p className="text-[0.7rem] text-muted">Das würde dein Agent als Nächstes laden</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <CopyButton text={`skilldesk install ${result.skill.slug}`} label="Install-Befehl" />
                    <Link href={`/console/skills/${result.skill.slug}`} className="btn btn-primary btn-sm">
                      Details <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
                <div className="px-5 py-6 sm:px-8 sm:py-8">
                  <Markdown content={result.skill.content} />
                </div>
              </div>
            ) : (
              <div className="card flex flex-col items-center px-6 py-14 text-center">
                <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-soft text-amber-ink">
                  <AlertTriangle className="h-7 w-7" />
                </span>
                <h2 className="mt-4 text-lg font-extrabold">
                  {result.decision === "no_match" ? "Die Konfidenz war zu tief für eine Auslieferung" : "Kein Skill-Inhalt"}
                </h2>
                <p className="mt-2 max-w-md text-sm leading-relaxed text-muted">
                  Formuliere die Aufgabe konkreter (Technologie, Ziel, Rahmenbedingungen) oder wähle eine Domäne. Die API
                  liefert bei zu tiefer Konfidenz bewusst keinen Skill, damit Agenten nicht den falschen Weg einschlagen.
                </p>
                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  {result.alternatives.slice(0, 3).map((alt) => (
                    <Link key={alt.slug} href={`/console/skills/${alt.slug}`} className="btn btn-secondary btn-sm">
                      {alt.name} <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
