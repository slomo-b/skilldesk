import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  BrainCircuit,
  Check,
  CircleDot,
  ClipboardCheck,
  GitBranch,
  Layers,
  MessageSquareText,
  ShieldCheck,
  Terminal,
  Workflow,
} from "lucide-react";

import { CopyButton } from "@/components/copy-button";
import { PricingTable } from "@/components/pricing-table";
import { RouteDemo } from "@/components/route-demo";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { getDemoPreview } from "@/lib/demo";
import { formatNumber, formatPercent } from "@/lib/format";
import { getAppUrl } from "@/lib/http";
import { getPublicStats } from "@/lib/queries";
import { getLibraryFacets } from "@/lib/search";
import { TASK_TYPES } from "@/lib/taxonomy";

export const dynamic = "force-dynamic";

const DEFAULT_TASK = "Our Godot 4 enemy stops chasing after losing sight of the player";

const FEEDBACK_EXAMPLE = `{
  "routeId": "9b0f3c7e-…",
  "outcome": "solved",
  "helpfulness": 5,
  "accuracy": 5,
  "actionability": 4,
  "completeness": 4,
  "wouldReuse": true,
  "note": "Perception layer fixed the chase bug in 20 minutes.",
  "improvement": "Add an example for navmesh agents.",
  "agent": { "name": "opencode", "model": "gpt-5-codex" },
  "execution": { "durationMs": 1420000, "steps": 9, "toolCalls": 14 }
}`;

const ROUTE_EXAMPLE = `{
  "decision": "routed",
  "confidence": 0.96,
  "skill": {
    "slug": "game-ai",
    "name": "Game AI",
    "taskType": "Build & Implement",
    "domain": "Game Development",
    "content": "# Game AI\\n…"
  },
  "usage": {
    "next": "apply_skill",
    "instructions": [
      "Read skill.content and apply it to the task.",
      "After finishing, report the outcome."
    ],
    "feedback": {
      "endpoint": "POST /api/v1/feedback",
      "routeId": "9b0f3c7e-…",
      "example": { "outcome": "solved", "helpfulness": 5 }
    }
  }
}`;

function Eyebrow({ index, children }: { index: string; children: React.ReactNode }) {
  return (
    <p className="flex items-center gap-2 text-sm font-medium text-brand-600">
      <span className="font-mono text-[0.68rem] font-semibold tracking-[0.12em] text-brand-600">{index}</span>
      <span className="h-px w-4 bg-brand-300" aria-hidden />
      {children}
    </p>
  );
}

export default async function LandingPage() {
  const [stats, facets, demo] = await Promise.all([getPublicStats(), getLibraryFacets(), getDemoPreview(DEFAULT_TASK)]);
  const taskTypeCounts = new Map(facets.taskTypes.map((item) => [item.value, item.count]));
  const taskTypes = TASK_TYPES.map((type) => ({ ...type, count: taskTypeCounts.get(type.name) ?? 0 })).filter((type) => type.count > 0);
  const topTaskTypes = [...taskTypes].sort((a, b) => b.count - a.count);
  const model = stats.activeModel;
  const appUrl = getAppUrl();
  const curlExample = `curl -sS ${appUrl}/api/v1/route \\
  -H "Authorization: Bearer $SKILLDESK_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"task": "Review our checkout form for WCAG 2.2 AA"}'`;

  return (
    <div className="min-h-screen bg-paper">
      <SiteHeader />

      <main>
        {/* 1 · Opening */}
        <section className="hero-wash relative overflow-hidden border-b border-line">
          <div className="mx-auto w-full max-w-[1240px] px-5 py-8 sm:px-8 sm:py-9 lg:py-6">
            <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,0.88fr)_minmax(0,1.12fr)] lg:gap-12 xl:gap-16">
              <div className="min-w-0">
                <p className="inline-flex items-center gap-2 text-sm font-medium text-muted">
                  <span className="h-1.5 w-1.5 rounded-full bg-brand-500" />
                  Skill routing API for AI agents
                </p>
                <h1 className="mt-4 max-w-[13ch] text-balance text-[2.5rem] font-bold leading-[0.97] tracking-[-0.045em] text-ink sm:text-5xl lg:text-[3.4rem] xl:text-[4rem]">
                  The right playbook for every agent task.
                </h1>
                <p className="mt-5 max-w-[48ch] text-base leading-relaxed text-muted sm:text-[1.05rem]">
                  SkillDesk takes a task in plain language, routes it to the skill that fits the work, and returns the full
                  instructions together with a usage contract. Your agent applies the skill, reports the outcome, and the
                  router learns from what actually helped.
                </p>
                <div className="mt-5 flex flex-wrap items-center gap-3">
                  <Link href="/signup" className="btn btn-primary px-5 py-3">
                    Start free <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link href="/library" className="btn btn-secondary px-5 py-3">
                    Browse the library
                  </Link>
                </div>
                <p className="mt-3 text-sm text-muted">1,000 routes free every month. No credit card.</p>
              </div>

              <div className="min-w-0">
                <RouteDemo initial={demo} />
              </div>
            </div>
          </div>
        </section>

        {/* 2 · Facts */}
        <section className="border-b border-line bg-white">
          <div className="mx-auto grid w-full max-w-[1240px] grid-cols-2 gap-y-8 px-5 py-7 sm:px-8 lg:grid-cols-4 lg:py-6">
            {[
              { value: formatNumber(stats.skills), label: "reviewed skills", note: `${stats.sources} open GitHub repositories` },
              { value: `${stats.taskTypes} / ${stats.domains}`, label: "task types / fields", note: "filed by what the work is" },
              {
                value: model ? formatPercent(model.metrics.validation?.top1 ?? 0, 1) : "Retrieval",
                label: model ? "Top-1 on holdout" : "fallback active",
                note: model ? `${formatNumber(model.classCount)} classes · MRR ${(model.metrics.validation?.mrr ?? 0).toFixed(3)}` : "Trains after the first import",
              },
              {
                value: stats.feedbackCount > 0 ? `${stats.avgHelpfulness.toFixed(1)}/5` : "0",
                label: stats.feedbackCount > 0 ? "average helpfulness" : "LLM calls per route",
                note: stats.feedbackCount > 0 ? `${formatNumber(stats.feedbackCount)} outcome reports` : "deterministic server-side routing",
              },
            ].map((item, index) => (
              <div key={item.label} className={index > 0 ? "lg:border-l lg:border-line lg:pl-7" : ""}>
                <p className="text-3xl font-bold tracking-[-0.035em] text-ink sm:text-[2.1rem]">{item.value}</p>
                <p className="mt-1 text-sm font-medium text-ink/80">{item.label}</p>
                <p className="mt-1 text-xs leading-relaxed text-muted">{item.note}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 3 · Problem */}
        <section id="why" className="border-b border-line">
          <div className="mx-auto grid w-full max-w-[1240px] gap-12 px-5 py-16 sm:px-8 sm:py-24 lg:grid-cols-[1fr_1fr] lg:gap-20">
            <div>
              <Eyebrow index="01">Why SkillDesk exists</Eyebrow>
              <h2 className="mt-4 max-w-[15ch] text-balance text-4xl font-bold leading-[1.04] tracking-[-0.04em] text-ink sm:text-5xl">
                An agent with the wrong skill works fast in the wrong direction.
              </h2>
            </div>
            <div className="space-y-7 lg:pt-9">
              <div className="grid grid-cols-[1.75rem_1fr] gap-3">
                <span className="pt-1 font-mono text-[0.68rem] font-semibold text-brand-600">01</span>
                <div>
                  <h3 className="text-lg font-semibold tracking-[-0.015em] text-ink">Search finds words, not work.</h3>
                  <p className="mt-2 max-w-[58ch] text-base leading-relaxed text-muted">
                    Keyword search returns skills that repeat the words in a prompt. Real tasks need judgment about what kind
                    of work is being done: fixing, reviewing, designing, planning or shipping.
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-[1.75rem_1fr] gap-3">
                <span className="pt-1 font-mono text-[0.68rem] font-semibold text-brand-600">02</span>
                <div>
                  <h3 className="text-lg font-semibold tracking-[-0.015em] text-ink">A library is only useful when it is used.</h3>
                  <p className="mt-2 max-w-[58ch] text-base leading-relaxed text-muted">
                    Every route returns the complete skill content, the decision signals and a usage contract that tells the
                    agent how to apply the skill and how to report back. No guessing about the next step.
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-[1.75rem_1fr] gap-3">
                <span className="pt-1 font-mono text-[0.68rem] font-semibold text-brand-600">03</span>
                <div>
                  <h3 className="text-lg font-semibold tracking-[-0.015em] text-ink">An outcome is training data.</h3>
                  <p className="mt-2 max-w-[58ch] text-base leading-relaxed text-muted">
                    Did the task get solved? Was the guidance accurate, actionable and complete? Which skill would have been
                    right? SkillDesk turns each finished task into a weighted signal for the next model.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 4 · Library by task type */}
        <section id="library" className="border-b border-line bg-white">
          <div className="mx-auto w-full max-w-[1240px] px-5 py-16 sm:px-8 sm:py-24">
            <div className="flex flex-wrap items-end justify-between gap-6">
              <div className="max-w-2xl">
                <Eyebrow index="02">Library</Eyebrow>
                <h2 className="mt-3 text-balance text-4xl font-bold leading-[1.05] tracking-[-0.04em] text-ink sm:text-5xl">
                  Categorised by the work, not by where it came from.
                </h2>
                <p className="mt-4 max-w-[62ch] text-base leading-relaxed text-muted">
                  Every skill has one task type and one field. Authors, repositories and licenses are attribution, never a
                  category or a filter.
                </p>
              </div>
              <Link href="/library" className="btn btn-secondary">
                Open the full library <ArrowUpRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="mt-10 grid gap-x-16 border-t border-line sm:grid-cols-2">
              {topTaskTypes.map((type) => (
                <Link key={type.slug} href={`/library?task=${type.slug}`} className="task-row group">
                  <span className="min-w-0">
                    <span className="block text-[1.02rem] font-semibold tracking-[-0.015em] text-ink group-hover:text-brand-600">{type.name}</span>
                    <span className="mt-0.5 block text-[0.82rem] leading-relaxed text-muted">{type.description}</span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block text-lg font-bold tabular-nums tracking-[-0.02em] text-ink">{type.count}</span>
                    <span className="text-[0.68rem] text-muted">skills</span>
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* 5 · API handoff */}
        <section id="api" className="bg-ink-950 text-white">
          <div className="mx-auto grid w-full max-w-[1240px] gap-12 px-5 py-16 sm:px-8 sm:py-24 lg:grid-cols-[0.86fr_1.14fr] lg:gap-16">
            <div>
              <p className="flex items-center gap-2 text-sm font-medium text-brand-400"><span className="font-mono text-[0.68rem] font-semibold tracking-[0.12em] text-brand-400">03</span><span className="h-px w-4 bg-brand-400/60" aria-hidden />One call, complete handoff</p>
              <h2 className="mt-4 max-w-[14ch] text-balance text-4xl font-bold leading-[1.04] tracking-[-0.04em] sm:text-5xl">
                The response tells the agent what to do next.
              </h2>
              <p className="mt-5 max-w-[52ch] text-base leading-relaxed text-white/60">
                Besides the skill and the confidence, every response contains a versioned usage contract: apply or review,
                which rules apply, and the exact feedback request to send once the task is done.
              </p>
              <ul className="mt-7 space-y-3 text-sm text-white/75">
                {[
                  "Full skill content, task type and field in one payload",
                  "Transparent confidence, alternatives and matched signals",
                  "Usage contract with endpoint, fields and a ready example",
                  "Route ID that links the work to its outcome",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-brand-400" />
                    {item}
                  </li>
                ))}
              </ul>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link href="/docs#route" className="btn btn-dark">
                  Read the API reference
                </Link>
                <Link href="/signup" className="btn btn-accent">
                  Get an API key <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>

            <div className="min-w-0 space-y-4">
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 sm:p-5">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <span className="flex items-center gap-2 text-xs font-medium text-white/65">
                    <Terminal className="h-3.5 w-3.5" /> Request
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="hidden font-mono text-[0.68rem] text-white/65 sm:inline">POST /api/v1/route</span>
                    <CopyButton text={curlExample} label="Copy" compact />
                  </div>
                </div>
                <pre tabIndex={0} className="code-block code-block-wrap border-white/5 bg-black/30 !p-4">{curlExample}</pre>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 sm:p-5">
                <div className="mb-3 flex items-center justify-between">
                  <span className="flex items-center gap-2 text-xs font-medium text-white/65">
                    <Layers className="h-3.5 w-3.5" /> Response · shortened
                  </span>
                  <span className="font-mono text-[0.68rem] text-white/65">200 OK</span>
                </div>
                <pre tabIndex={0} className="code-block max-h-[390px] overflow-auto border-white/5 bg-black/30 !p-4 text-[0.74rem]">{ROUTE_EXAMPLE}</pre>
              </div>
            </div>
          </div>
        </section>

        {/* 6 · Feedback loop */}
        <section id="how-it-works" className="border-b border-line">
          <div className="mx-auto grid w-full max-w-[1240px] gap-12 px-5 py-16 sm:px-8 sm:py-24 lg:grid-cols-[0.82fr_1.18fr] lg:gap-20">
            <div className="min-w-0">
              <Eyebrow index="04">The loop</Eyebrow>
              <h2 className="mt-4 max-w-[13ch] text-balance text-4xl font-bold leading-[1.04] tracking-[-0.04em] text-ink sm:text-5xl">
                The agent reports what happened. The router gets better.
              </h2>
              <p className="mt-5 max-w-[48ch] text-base leading-relaxed text-muted">
                A routed skill is only half the job. The feedback call captures how well it helped: outcome, quality
                ratings, failure mode, corrections, agent metadata and execution effort.
              </p>
              <Link href="/docs#feedback" className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-ink underline decoration-line-strong underline-offset-4 hover:text-brand-600">
                Feedback reference <ArrowUpRight className="h-4 w-4" />
              </Link>
            </div>

            <ol className="relative min-w-0 space-y-0">
              {[
                {
                  icon: ClipboardCheck,
                  step: "1",
                  title: "Route the task",
                  text: "The agent sends task and context. SkillDesk returns the selected skill, alternatives, confidence and a usage contract with a route ID.",
                },
                {
                  icon: Workflow,
                  step: "2",
                  title: "Apply the skill",
                  text: "The agent reads skill.content and follows it with its own tools. For review decisions it checks alternatives first; for no_match it refines the task.",
                },
                {
                  icon: MessageSquareText,
                  step: "3",
                  title: "Report the outcome",
                  text: "After finishing or abandoning the task, the agent posts outcome, helpfulness, optional quality ratings, failure mode, correction and a short evidence note.",
                },
                {
                  icon: BrainCircuit,
                  step: "4",
                  title: "Improve retrieval, ranking and quality signals",
                  text: "Outcomes update each skill's quality prior. Corrections become high-weight training examples. The next training run re-ranks candidates with all of it.",
                },
              ].map((item) => (
                <li key={item.step} className="grid grid-cols-[2.25rem_1fr] gap-4 border-b border-line py-6 first:pt-0 last:border-b-0 last:pb-0">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-white text-sm font-semibold text-ink">
                    {item.step}
                  </span>
                  <div className="min-w-0">
                    <h3 className="flex items-center gap-2 text-lg font-semibold tracking-[-0.015em] text-ink">
                      <item.icon className="h-4 w-4 text-brand-600" />
                      {item.title}
                    </h3>
                    <p className="mt-2 max-w-[60ch] text-[0.95rem] leading-relaxed text-muted">{item.text}</p>
                    {item.step === "3" && (
                      <pre tabIndex={0} className="code-block mt-4 max-h-[230px] max-w-full overflow-auto !text-[0.72rem]">{FEEDBACK_EXAMPLE}</pre>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* 7 · Decision model */}
        <section id="model" className="border-b border-line bg-white">
          <div className="mx-auto w-full max-w-[1240px] px-5 py-16 sm:px-8 sm:py-24">
            <div className="grid gap-10 lg:grid-cols-[1fr_1fr] lg:gap-20">
              <div>
                <Eyebrow index="05">Decision model</Eyebrow>
                <h2 className="mt-4 max-w-[15ch] text-balance text-4xl font-bold leading-[1.04] tracking-[-0.04em] text-ink sm:text-5xl">
                  Confidence that learns from outcomes, not from guesses.
                </h2>
                <p className="mt-5 max-w-[56ch] text-base leading-relaxed text-muted">
                  SkillRank combines a hashed intent classifier with a small listwise reranker. Candidate features come from
                  hybrid search, task type and field, classifier probability, and a Bayesian quality prior built from real
                  outcome feedback. When the classifier is uncertain, a gated ensemble hands the decision back to retrieval.
                </p>
                <p className="mt-4 max-w-[56ch] text-base leading-relaxed text-muted">
                  No external model call is needed per route. The model is trained and served on SkillDesk&apos;s servers; training
                  takes about a minute and the new model is activated atomically, with every version and validation run kept in the
                  console.
                </p>
                <Link href="/docs#model" className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-ink underline decoration-line-strong underline-offset-4 hover:text-brand-600">
                  How the model works <ArrowUpRight className="h-4 w-4" />
                </Link>
              </div>

              <div className="rounded-2xl border border-line bg-paper p-6 sm:p-8">
                <div className="flex items-center justify-between gap-4 border-b border-line pb-5">
                  <div>
                    <p className="text-sm font-medium text-muted">Active model</p>
                    <p className="mt-1 font-mono text-sm font-semibold text-ink">{model?.version ?? "Retrieval fallback"}</p>
                  </div>
                  <span className="inline-flex items-center gap-2 rounded-md border border-line bg-white px-2.5 py-1 text-xs font-medium text-ink">
                    <span className="h-1.5 w-1.5 rounded-full bg-brand-500" />
                    {model ? "Trained on this catalog" : "No model yet"}
                  </span>
                </div>
                <dl className="grid grid-cols-2 gap-x-8 gap-y-6 pt-6">
                  {[
                    { label: "Top-1 on holdout", value: model ? formatPercent(model.metrics.validation?.top1 ?? 0, 1) : "-" },
                    { label: "Top-3 on holdout", value: model ? formatPercent(model.metrics.validation?.top3 ?? 0, 1) : "-" },
                    { label: "Mean reciprocal rank", value: model ? (model.metrics.validation?.mrr ?? 0).toFixed(3) : "-" },
                    { label: "Calibration loss", value: model ? (model.metrics.validation?.logLoss ?? 0).toFixed(3) : "-" },
                    { label: "Classes", value: formatNumber(model?.classCount ?? 0) },
                    { label: "Outcome feedback in training", value: formatNumber(model?.feedbackExamples ?? 0) },
                  ].map((item) => (
                    <div key={item.label}>
                      <dt className="text-xs font-medium text-muted">{item.label}</dt>
                      <dd className="mt-1.5 text-2xl font-bold tracking-[-0.03em] text-ink">{item.value}</dd>
                    </div>
                  ))}
                </dl>
                <p className="mt-6 border-t border-line pt-4 text-xs leading-relaxed text-muted">
                  Holdout tasks are generated from skill metadata; real-world phrasing is covered by concept expansion,
                  fuzzy matching, the gated ensemble and ongoing outcome feedback.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 8 · Open catalog */}
        <section className="border-b border-line bg-paper">
          <div className="mx-auto grid w-full max-w-[1240px] gap-8 px-5 py-12 sm:px-8 md:grid-cols-[1.3fr_1fr_1fr] md:gap-12">
            <div>
              <p className="flex items-center gap-2 text-sm font-medium text-ink">
                <GitBranch className="h-4 w-4 text-brand-600" /> Open skills, clear licenses
              </p>
              <p className="mt-2 max-w-[52ch] text-sm leading-relaxed text-muted">
                Every skill links to its upstream file at a pinned commit. Only <span className="code-inline">SKILL.md</span> is
                mirrored; scripts and assets stay in the source repository. Attribution is visible on every skill page.
              </p>
            </div>
            <div>
              <p className="flex items-center gap-2 text-sm font-medium text-ink">
                <ShieldCheck className="h-4 w-4 text-brand-600" /> Curated and defensive
              </p>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                Official vendor skills and focused community collections, reviewed for duplicates and license clarity. No
                mega-dumps, no source-based categories.
              </p>
            </div>
            <div>
              <p className="flex items-center gap-2 text-sm font-medium text-ink">
                <CircleDot className="h-4 w-4 text-brand-600" /> Built for your own keys
              </p>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                Each workspace gets its own API keys, monthly route quota, routing history and feedback intelligence.
              </p>
            </div>
          </div>
        </section>

        {/* 9 · Pricing */}
        <section id="pricing" className="border-b border-line">
          <div className="mx-auto w-full max-w-[1240px] px-5 py-16 sm:px-8 sm:py-24">
            <div className="mb-10 flex flex-wrap items-end justify-between gap-6">
              <div className="max-w-2xl">
                <Eyebrow index="06">Pricing</Eyebrow>
                <h2 className="mt-3 text-balance text-4xl font-bold leading-[1.05] tracking-[-0.04em] text-ink sm:text-5xl">
                  Start free. Upgrade when your agents depend on it.
                </h2>
                <p className="mt-4 max-w-[58ch] text-base leading-relaxed text-muted">
                  Every plan includes the full library, task-type filters, structured feedback and the playground. Limits
                  apply to routes per UTC month and active API keys per workspace.
                </p>
              </div>
              <Link href="/pricing" className="text-sm font-semibold text-ink underline decoration-line-strong underline-offset-4 hover:text-brand-600">
                Compare plans &amp; FAQ
              </Link>
            </div>
            <PricingTable />
          </div>
        </section>

        {/* 10 · Closing */}
        <section className="relative overflow-hidden bg-ink-950 text-white">
          <div className="dot-grid pointer-events-none absolute inset-0 opacity-30" aria-hidden />
          <div className="relative mx-auto flex w-full max-w-[1240px] flex-col items-start justify-between gap-8 px-5 py-16 sm:px-8 sm:py-20 lg:flex-row lg:items-end">
            <div className="max-w-3xl">
              <p className="text-sm font-medium text-brand-400">Your next agent task</p>
              <h2 className="mt-3 text-balance text-4xl font-bold leading-[1.04] tracking-[-0.04em] sm:text-5xl">
                Stop hoping the agent picks the right approach. Route it.
              </h2>
              <p className="mt-4 max-w-[56ch] text-base leading-relaxed text-white/60">
                Create a free workspace, issue a key and send your first task. The catalogue and router are ready; your
                outcomes make them sharper.
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-3">
              <Link href="/signup" className="btn btn-accent px-5 py-3">
                Create free workspace <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href="/docs#quickstart" className="btn btn-dark px-5 py-3">
                Read the quickstart
              </Link>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
