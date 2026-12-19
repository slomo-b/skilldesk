import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  BrainCircuit,
  CheckCircle2,
  Code2,
  Gauge,
  Layers,
  Search,
  Server,
  ShieldCheck,
  Sparkles,
  Terminal,
  Waypoints,
  Zap,
} from "lucide-react";

import { CopyButton } from "@/components/copy-button";
import { Logo } from "@/components/logo";
import { formatMs, formatNumber, formatPercent } from "@/lib/format";
import { getDashboardData } from "@/lib/queries";
import { getLibraryFacets, searchLibrary } from "@/lib/search";

export const dynamic = "force-dynamic";

const POPULAR_QUERIES = [
  "Godot 4 Input System mit Gamepad",
  "WCAG Accessibility Audit",
  "Postgres Migration ohne Ausfall",
  "RAG Pipeline mit Quellenangaben",
  "React Performance Optimization",
  "SEO Content Brief",
];

const DOMAIN_META: Record<string, { icon: typeof Code2; accent: string }> = {
  "Web Development": { icon: Code2, accent: "from-sky-500/15 to-blue-500/5 text-sky-ink" },
  "Game Development": { icon: Sparkles, accent: "from-fuchsia-500/15 to-violet-500/5 text-brand-700" },
  "Software Engineering": { icon: Layers, accent: "from-indigo-500/15 to-violet-500/5 text-indigo-700" },
  "Backend & Data": { icon: Server, accent: "from-emerald-500/15 to-teal-500/5 text-mint-600" },
  "DevOps & Cloud": { icon: Gauge, accent: "from-orange-500/15 to-amber-500/5 text-amber-ink" },
  "AI & Agents": { icon: BrainCircuit, accent: "from-purple-500/15 to-fuchsia-500/5 text-purple-700" },
  "Security & Compliance": { icon: ShieldCheck, accent: "from-rose-500/15 to-red-500/5 text-rose-ink" },
  "Design & UX": { icon: Waypoints, accent: "from-pink-500/15 to-rose-500/5 text-pink-700" },
  "Mobile & App Development": { icon: Zap, accent: "from-cyan-500/15 to-sky-500/5 text-cyan-700" },
  "Product & Business": { icon: Layers, accent: "from-amber-500/15 to-yellow-500/5 text-amber-ink" },
  "Marketing & Growth": { icon: Gauge, accent: "from-lime-500/15 to-green-500/5 text-lime-700" },
  "Content & Communication": { icon: Code2, accent: "from-teal-500/15 to-emerald-500/5 text-teal-700" },
  "Office & Productivity": { icon: Layers, accent: "from-slate-500/15 to-gray-500/5 text-slate-700" },
  "Science & Research": { icon: BrainCircuit, accent: "from-blue-500/15 to-indigo-500/5 text-blue-700" },
};

const DOMAIN_ORDER = [
  "Web Development",
  "Game Development",
  "Software Engineering",
  "Backend & Data",
  "DevOps & Cloud",
  "AI & Agents",
  "Security & Compliance",
  "Design & UX",
  "Mobile & App Development",
  "Product & Business",
  "Marketing & Growth",
  "Content & Communication",
  "Office & Productivity",
  "Science & Research",
];

const API_SAMPLE = `curl -sS https://skilldesk.example.ch/api/v1/route \\
  -H "Authorization: Bearer $SKILLDESK_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"task": "NPC-Gegner reagiert nicht auf Sichtkontakt in Godot 4"}'`;

const CLI_SAMPLE = `# Aufgabe routen und Skill direkt installieren
skilldesk route "NPC-Gegner reagiert nicht auf Sichtkontakt" --install .skills

# Nur den Slug für Skripte erhalten
skilldesk route "WCAG Audit für Buchungsformular" --slug
# → addyosmani-accessibility-engineering`;

export default async function LandingPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const params = await searchParams;
  const q = (params.q ?? "").trim().slice(0, 300);
  const [dashboard, facets, search] = await Promise.all([
    getDashboardData(),
    getLibraryFacets(),
    q.length >= 2 ? searchLibrary({ q, limit: 6 }) : Promise.resolve(null),
  ]);
  const model = dashboard.activeModel;
  const categoryCounts = new Map(facets.categories.map((c) => [c.value, c.count]));
  const domains = DOMAIN_ORDER.map((name) => ({ name, count: categoryCounts.get(name) ?? 0 })).filter((d) => d.count > 0);
  const skillCount = dashboard.library.active;
  const sourceCount = new Set(search?.hits.map((h) => h.doc.sourceRepo).filter(Boolean)).size;
  void sourceCount;

  return (
    <div className="min-h-screen bg-paper">
      <header className="mx-auto flex w-full max-w-7xl items-center justify-between px-5 py-5 sm:px-8">
        <Logo />
        <nav className="hidden items-center gap-7 text-sm font-semibold text-muted md:flex">
          <a href="#domaenen" className="transition-colors hover:text-ink">
            Domänen
          </a>
          <a href="#so-funktioniert-es" className="transition-colors hover:text-ink">
            So funktioniert&apos;s
          </a>
          <a href="#integration" className="transition-colors hover:text-ink">
            API &amp; CLI
          </a>
        </nav>
        <Link href="/console" className="btn btn-primary btn-sm sm:px-4">
          Konsole öffnen <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </header>

      <main>
        {/* Hero */}
        <section className="mx-auto w-full max-w-7xl px-5 sm:px-8">
          <div className="relative overflow-hidden rounded-[2rem] bg-ink-950 px-6 py-10 text-white shadow-[0_40px_100px_-40px_rgba(18,11,34,0.8)] sm:px-10 sm:py-14 lg:px-14 lg:py-16">
            <div className="pointer-events-none absolute inset-0 grid-lines opacity-80" />
            <div className="orb -left-20 -top-24 h-96 w-96 bg-brand-600/40" />
            <div className="orb -bottom-32 right-[-4rem] h-[28rem] w-[28rem] bg-violet-600/35" />
            <div className="relative z-10 grid items-center gap-12 lg:grid-cols-[1.08fr_0.92fr]">
              <div>
                <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-white/10 bg-white/6 px-3 py-1.5 text-xs font-bold text-white/75 backdrop-blur">
                  <span className="h-1.5 w-1.5 animate-pulse-dot rounded-full bg-mint-400" />
                  {formatNumber(skillCount)} Skills · {domains.length} Domänen · {dashboard.library.categories} klar sortiert
                </div>
                <h1 className="mt-6 text-balance text-4xl font-extrabold leading-[1.04] tracking-[-0.045em] sm:text-5xl lg:text-[3.6rem]">
                  Der perfekte Skill für jede Aufgabe.{" "}
                  <span className="bg-gradient-to-r from-brand-300 via-fuchsia-300 to-violet-300 bg-clip-text text-transparent">
                    In Millisekunden.
                  </span>
                </h1>
                <p className="mt-5 max-w-xl text-base leading-relaxed text-white/65 sm:text-lg">
                  SkillDesk bündelt kuratierte Agent-Skills aus offiziellen und hochbewerteten GitHub-Repositories – klar
                  nach Domänen sortiert. Deine Agenten fragen per API oder CLI und bekommen den passenden Skill samt
                  Anleitung, Konfidenz und Alternativen.
                </p>

                <form action="/" method="get" className="mt-7" role="search">
                  <div className="flex flex-col gap-2.5 rounded-2xl border border-white/10 bg-white/8 p-2 backdrop-blur sm:flex-row sm:items-center">
                    <div className="flex flex-1 items-center gap-2.5 px-3">
                      <Search className="h-5 w-5 shrink-0 text-white/45" />
                      <input
                        type="search"
                        name="q"
                        defaultValue={q}
                        placeholder="Beschreibe deine Aufgabe, z. B. „Godot Input System“ oder „DSGVO Check“"
                        className="h-11 w-full bg-transparent text-sm font-medium text-white outline-none placeholder:text-white/35"
                        aria-label="Skills durchsuchen"
                      />
                    </div>
                    <button type="submit" className="btn btn-primary h-11 px-5">
                      Skill finden <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="mt-3.5 flex flex-wrap items-center gap-2">
                    <span className="text-[0.7rem] font-bold uppercase tracking-[0.14em] text-white/35">Beliebt</span>
                    {POPULAR_QUERIES.slice(0, 4).map((query) => (
                      <Link
                        key={query}
                        href={`/?q=${encodeURIComponent(query)}#suche`}
                        className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-semibold text-white/60 transition-colors hover:border-white/25 hover:bg-white/10 hover:text-white"
                      >
                        {query}
                      </Link>
                    ))}
                  </div>
                </form>

                <dl className="mt-9 grid max-w-xl grid-cols-3 gap-5 border-t border-white/10 pt-6">
                  <div>
                    <dt className="text-[0.68rem] font-bold uppercase tracking-[0.14em] text-white/35">Aktive Skills</dt>
                    <dd className="mt-1 text-2xl font-extrabold tracking-tight">{formatNumber(skillCount)}</dd>
                  </div>
                  <div>
                    <dt className="text-[0.68rem] font-bold uppercase tracking-[0.14em] text-white/35">Domänen</dt>
                    <dd className="mt-1 text-2xl font-extrabold tracking-tight">{domains.length}</dd>
                  </div>
                  <div>
                    <dt className="text-[0.68rem] font-bold uppercase tracking-[0.14em] text-white/35">
                      {model ? "Modell Top-1" : "Routen insgesamt"}
                    </dt>
                    <dd className="mt-1 text-2xl font-extrabold tracking-tight">
                      {model ? formatPercent(model.metrics.validation?.top1 ?? 0, 1) : formatNumber(dashboard.routes.total)}
                    </dd>
                  </div>
                </dl>
              </div>

              {/* Routing terminal preview */}
              <div className="relative">
                <div className="absolute -inset-6 rounded-[2rem] bg-gradient-to-br from-brand-500/20 to-violet-500/10 blur-2xl" />
                <div className="relative rounded-[1.4rem] border border-white/12 bg-[#0e081d]/85 p-5 shadow-2xl backdrop-blur-xl sm:p-6">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-rose-400/80" />
                      <span className="h-2.5 w-2.5 rounded-full bg-amber-300/80" />
                      <span className="h-2.5 w-2.5 rounded-full bg-mint-400/80" />
                    </div>
                    <span className="font-mono text-[0.68rem] text-white/35">POST /api/v1/route</span>
                  </div>
                  <div className="mt-5 rounded-xl border border-white/8 bg-white/[0.04] p-3.5 font-mono text-[0.74rem] leading-relaxed text-white/70">
                    <span className="text-brand-300">task</span>: &quot;Gegner in Godot reagiert nicht auf Sichtkontakt&quot;
                  </div>
                  <div className="mt-4 flex items-center gap-2 text-[0.7rem] font-bold uppercase tracking-[0.14em] text-white/35">
                    <span className="h-px flex-1 bg-white/10" /> Router-Entscheidung <span className="h-px flex-1 bg-white/10" />
                  </div>
                  <div className="mt-4 rounded-xl border border-mint-400/20 bg-mint-500/10 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-[0.68rem] font-bold uppercase tracking-[0.14em] text-mint-300">Geroutet · 94 % Konfidenz</p>
                        <p className="mt-1 text-lg font-extrabold tracking-tight text-white">Godot Behavior Trees &amp; Utility AI</p>
                        <p className="mt-1 font-mono text-[0.7rem] text-white/40">gamedev-skills-godot-gdscript · Game Development</p>
                      </div>
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-mint-400/50 bg-mint-500/15 text-sm font-extrabold text-mint-300">
                        94
                      </span>
                    </div>
                    <div className="mt-3.5 flex flex-wrap gap-1.5">
                      {["Game Development", "Godot", "GDScript", "Triggert 5 Kandidaten"].map((tag) => (
                        <span key={tag} className="rounded-md bg-white/8 px-2 py-0.5 text-[0.65rem] font-semibold text-white/55">
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="mt-4 grid grid-cols-3 gap-2.5 text-center">
                    {[
                      { label: "Retrieval", value: "12 ms" },
                      { label: "Decision-MLP", value: "0,4 ms" },
                      { label: "Kandidaten", value: "14" },
                    ].map((item) => (
                      <div key={item.label} className="rounded-xl border border-white/8 bg-white/[0.03] px-2 py-2.5">
                        <p className="text-[0.62rem] font-bold uppercase tracking-wider text-white/30">{item.label}</p>
                        <p className="mt-0.5 font-mono text-sm font-bold text-white/85">{item.value}</p>
                      </div>
                    ))}
                  </div>
                  <div className="mt-4 flex items-center gap-2 text-[0.72rem] text-white/40">
                    <CheckCircle2 className="h-3.5 w-3.5 text-mint-400" />
                    Antwort enthält vollständige Skill-Anleitung, Alternativen &amp; Feedback-Token.
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Search results */}
        {search && (
          <section id="suche" className="mx-auto w-full max-w-7xl scroll-mt-8 px-5 pt-12 sm:px-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-600">Hybridsuche live</p>
                <h2 className="mt-1 text-2xl font-extrabold tracking-[-0.03em] sm:text-3xl">
                  {search.totalRanked > 0 ? `${search.totalRanked} Treffer` : "Keine Treffer"} für „{search.query}“
                </h2>
                <p className="mt-2 text-sm text-muted">
                  {formatMs(search.tookMs)} · {search.candidatesScored} Kandidaten geprüft · Modus {search.mode}
                  {search.analysis.concepts.length > 0 && (
                    <> · erkannte Konzepte: {search.analysis.concepts.map((c) => `#${c}`).join(", ")}</>
                  )}
                </p>
              </div>
              <Link href="/console/skills" className="btn btn-secondary btn-sm">
                Gesamte Bibliothek <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            {search.hits.length === 0 ? (
              <div className="card mt-6 p-8 text-center">
                <p className="font-bold text-ink">Kein Skill passt zu dieser Beschreibung.</p>
                <p className="mt-1.5 text-sm text-muted">
                  Versuche eine genauere Aufgabe, einen Technologie-Namen oder stöbere unten durch die Domänen.
                </p>
              </div>
            ) : (
              <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {search.hits.map((hit) => (
                  <Link
                    key={hit.doc.slug}
                    href={`/skills/${hit.doc.slug}`}
                    className="card group flex flex-col p-5 transition-all hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-[0_18px_40px_-24px_rgba(112,26,117,0.45)]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="badge badge-brand">{hit.doc.category}</span>
                      <span className="font-mono text-[0.7rem] font-bold text-muted">
                        Score {hit.score.retrievalScore.toFixed(3)}
                      </span>
                    </div>
                    <h3 className="mt-3 text-lg font-extrabold leading-snug tracking-[-0.02em] text-ink transition-colors group-hover:text-brand-700">
                      {hit.doc.name}
                    </h3>
                    <p className="mt-2 line-clamp-3 flex-1 text-sm leading-relaxed text-muted">{hit.doc.summary}</p>
                    <div className="mt-4 flex flex-wrap items-center gap-1.5">
                      {hit.doc.tags.slice(0, 4).map((tag) => (
                        <span key={tag} className="rounded-md bg-paper-2 px-2 py-0.5 text-[0.68rem] font-semibold text-muted">
                          {tag}
                        </span>
                      ))}
                    </div>
                    <div className="mt-4 flex items-center justify-between border-t border-line pt-3 text-xs font-semibold text-muted">
                      <span className="truncate">
                        {hit.doc.source === "github" ? `GitHub · ${hit.doc.sourceRepo}` : "SkillDesk Original"}
                      </span>
                      <span className="inline-flex shrink-0 items-center gap-1 font-bold text-brand-700">
                        Ansehen <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Domains */}
        <section id="domaenen" className="mx-auto w-full max-w-7xl scroll-mt-8 px-5 pt-16 sm:px-8 sm:pt-20">
          <div className="flex flex-wrap items-end justify-between gap-5">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-600">Bibliothek nach Domänen</p>
              <h2 className="mt-2 text-balance text-3xl font-extrabold tracking-[-0.035em] sm:text-4xl">
                Klar sortiert statt Skill-Wildwuchs.
              </h2>
              <p className="mt-3 text-base leading-relaxed text-muted">
                Jeder Skill gehört zu genau einer Domäne, nennt Quelle, Commit und Lizenz und ist mit Tags, Tools,
                Auslösern und Beispielen anreicherbar. So findet dein Agent nicht irgendeinen, sondern den richtigen Skill.
              </p>
            </div>
            <div className="flex items-center gap-2 rounded-2xl border border-line bg-white px-4 py-3 text-sm text-muted shadow-sm">
              <CheckCircle2 className="h-4 w-4 text-mint-600" />
              <span>
                <strong className="font-bold text-ink">{formatNumber(dashboard.library.githubSourced)}</strong> aus GitHub ·
                geklont mit Commit-Pin &amp; Lizenz
              </span>
            </div>
          </div>
          <div className="mt-8 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {domains.map((domain) => {
              const meta = DOMAIN_META[domain.name] ?? DOMAIN_META["Software Engineering"]!;
              const Icon = meta.icon;
              return (
                <Link key={domain.name} href={`/?q=${encodeURIComponent(domain.name)}#suche`} className="domain-tile group">
                  <div className="relative z-10 flex items-start justify-between gap-3">
                    <span className={`flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br ${meta.accent}`}>
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="rounded-full border border-line bg-white/80 px-2.5 py-0.5 text-xs font-extrabold text-ink">
                      {domain.count}
                    </span>
                  </div>
                  <h3 className="relative z-10 mt-4 text-[0.98rem] font-extrabold tracking-[-0.01em] text-ink group-hover:text-brand-700">
                    {domain.name}
                  </h3>
                  <p className="relative z-10 mt-1 text-xs leading-relaxed text-muted">
                    {facets.categories.length > 0 ? `${domain.count} kuratierte Skills durchsuchbar` : "Skills werden geladen"}
                  </p>
                </Link>
              );
            })}
          </div>
        </section>

        {/* How it works */}
        <section id="so-funktioniert-es" className="mx-auto w-full max-w-7xl scroll-mt-8 px-5 pt-20 sm:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-600">So funktioniert&apos;s</p>
            <h2 className="mt-2 text-balance text-3xl font-extrabold tracking-[-0.035em] sm:text-4xl">
              Hybridsuche trifft auf ein kleines, trainiertes Decision-Modell.
            </h2>
            <p className="mt-3 text-base leading-relaxed text-muted">
              Kein LLM-Call pro Routing. Keine externen Abhängigkeiten. Ein deterministischer, auf deiner VPS trainierter
              SkillRank-Klassifikator plus ein winziges listwise-Reranker-MLP entscheiden in unter 100 Millisekunden.
            </p>
          </div>
          <div className="mt-8 grid gap-4 lg:grid-cols-3">
            <div className="card p-6 lg:col-span-2">
              <div className="flex flex-wrap items-center gap-2.5 text-sm font-extrabold text-ink">
                <span className="rounded-xl bg-paper-2 px-3 py-2">Aufgabe</span>
                <ArrowRight className="h-4 w-4 text-muted" />
                <span className="rounded-xl bg-sky-soft px-3 py-2 text-sky-ink">Postgres FTS + Trigram + Konzepte</span>
                <ArrowRight className="h-4 w-4 text-muted" />
                <span className="rounded-xl bg-brand-50 px-3 py-2 text-brand-700">SkillRank Intent-Klassifikator</span>
                <ArrowRight className="h-4 w-4 text-muted" />
                <span className="rounded-xl bg-mint-50 px-3 py-2 text-mint-600">Listenwise MLP-Reranker</span>
                <ArrowRight className="h-4 w-4 text-muted" />
                <span className="rounded-xl bg-ink-950 px-3 py-2 text-white">Skill + Konfidenz</span>
              </div>
              <p className="mt-5 text-sm leading-relaxed text-muted">
                Die Kandidatensuche kombiniert gewichtete Volltextsuche, Trigram-Ähnlichkeit für Tippfehler und eine
                deutsch/englische Konzeptschicht. Das Decision-Modell bewertet Kandidaten mit 12 Features aus Suche,
                Klassifikator, Feedback-Qualität und Popularität. Bei zu tiefer Konfidenz antwortet die API transparent mit
                <span className="code-inline"> review</span> oder <span className="code-inline">no_match</span> statt blind zu raten.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
              {[
                { icon: Gauge, title: "Schnell", text: "Antworten im zweistelligen Millisekundenbereich – ohne externen Modell-API-Call." },
                { icon: BrainCircuit, title: "Lernfähig", text: "Positives Feedback und Korrekturen fliessen ins nächste Training ein." },
              ].map((item) => (
                <div key={item.title} className="card p-5">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                    <item.icon className="h-5 w-5" />
                  </span>
                  <h3 className="mt-3 text-base font-extrabold">{item.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted">{item.text}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { icon: Search, title: "Hybridsuche", text: "Volltext, Trigramme, Konzepte, Feld-Boosts und Tippfehlertoleranz – Deutsch & Englisch." },
              { icon: BrainCircuit, title: "SkillRank-Modell", text: "Hat-Winkler-Klassifikator + 12-Feature-MLP, trainiert aus Metadaten, Katalog und Feedback." },
              { icon: Terminal, title: "API & CLI", text: "Route, Search, Get, Install, Feedback, Ingest und Training – als REST-API und dependency-freie CLI." },
              { icon: Server, title: "VPS-ready", text: "Next.js standalone, Postgres, Dockerfile, Healthcheck und Cron für motherhost/Coolify." },
            ].map((item) => (
              <div key={item.title} className="card-flat p-5">
                <item.icon className="h-5 w-5 text-brand-600" />
                <h3 className="mt-3 text-[0.95rem] font-extrabold">{item.title}</h3>
                <p className="mt-1.5 text-[0.82rem] leading-relaxed text-muted">{item.text}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Integration */}
        <section id="integration" className="mx-auto w-full max-w-7xl scroll-mt-8 px-5 pt-20 sm:px-8">
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="card overflow-hidden p-0">
              <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
                <div className="flex items-center gap-2 text-sm font-extrabold">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                    <Code2 className="h-4 w-4" />
                  </span>
                  API-Router
                </div>
                <CopyButton text={API_SAMPLE} label="curl kopieren" />
              </div>
              <pre className="code-block code-block-wrap m-4">{API_SAMPLE}</pre>
              <div className="border-t border-line px-5 py-4 text-xs leading-relaxed text-muted">
                Antwort: <span className="code-inline">decision</span>, <span className="code-inline">skill.content</span>,{" "}
                <span className="code-inline">confidence</span>, <span className="code-inline">alternatives</span>,{" "}
                <span className="code-inline">signals</span>, <span className="code-inline">timings</span> und{" "}
                <span className="code-inline">feedbackToken</span>.
              </div>
            </div>
            <div className="card overflow-hidden p-0">
              <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
                <div className="flex items-center gap-2 text-sm font-extrabold">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                    <Terminal className="h-4 w-4" />
                  </span>
                  CLI für Agenten &amp; Terminals
                </div>
                <CopyButton text={CLI_SAMPLE} label="CLI kopieren" />
              </div>
              <pre className="code-block code-block-wrap m-4">{CLI_SAMPLE}</pre>
              <div className="border-t border-line px-5 py-4 text-xs leading-relaxed text-muted">
                <span className="code-inline">skilldesk route &quot;…&quot; --slug</span> liefert nur den Slug für Skripte;{" "}
                <span className="code-inline">--install .skills</span> legt die <span className="code-inline">SKILL.md</span> direkt im Projekt ab.
              </div>
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="mx-auto w-full max-w-7xl px-5 pt-20 sm:px-8">
          <div className="card-dark relative overflow-hidden px-7 py-10 sm:px-12 sm:py-12">
            <div className="orb -right-20 -top-24 h-80 w-80 bg-brand-500/40" />
            <div className="relative z-10 flex flex-col items-start justify-between gap-7 lg:flex-row lg:items-center">
              <div className="max-w-2xl">
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-300">Bereit für den nächsten Agenten?</p>
                <h2 className="mt-2 text-balance text-3xl font-extrabold tracking-[-0.035em] sm:text-4xl">
                  Bibliothek erkunden, Key erstellen, routed loslegen.
                </h2>
                <p className="mt-3 text-base leading-relaxed text-white/60">
                  In der Konsole erstellst du API-Keys mit Scopes, testest Aufgaben im Playground, trainierst das
                  Decision-Modell und siehst jede Entscheidung deiner Agenten.
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap gap-3">
                <Link href="/console" className="btn btn-primary px-5 py-3">
                  Konsole öffnen <ArrowRight className="h-4 w-4" />
                </Link>
                <Link href="/console/playground" className="btn btn-dark px-5 py-3">
                  Routing testen
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="mx-auto mt-16 flex w-full max-w-7xl flex-col items-start justify-between gap-4 border-t border-line px-5 py-7 text-xs text-muted sm:flex-row sm:items-center sm:px-8">
        <div className="flex items-center gap-3">
          <Logo compact />
          <span>Skill Routing API · v1.0.0</span>
        </div>
        <div className="flex flex-wrap items-center gap-5">
          <a href="#domaenen" className="hover:text-ink">
            Domänen
          </a>
          <a href="#integration" className="hover:text-ink">
            API &amp; CLI
          </a>
          <Link href="/login" className="hover:text-ink">
            Login
          </Link>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-mint-500" /> läuft auf motherhost
          </span>
        </div>
      </footer>
    </div>
  );
}
