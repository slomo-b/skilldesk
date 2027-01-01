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
import { TaskTypeIcon } from "@/components/task-icon";
import { decisionLabel, formatMs, formatPercent } from "@/lib/format";
import { getAppUrl } from "@/lib/http";
import { routeTask } from "@/lib/routing";
import { getLibraryFacets } from "@/lib/search";
import { TASK_TYPE_BY_NAME } from "@/lib/taxonomy";
import { requireWorkspace } from "@/lib/workspaces";

export const dynamic = "force-dynamic";
export const metadata = { title: "Playground" };

const EXAMPLES = [
  { label: "Game dev", task: "Our Godot 4 enemy stops chasing after losing sight of the player." },
  { label: "Web audit", task: "Review our checkout form for WCAG 2.2 AA issues and propose concrete fixes." },
  { label: "Database", task: "Plan a zero-downtime Postgres migration for a 5 million row table." },
  { label: "Marketing", task: "Create an SEO content brief for our new time-tracking product page." },
  { label: "Security", task: "Hardening review for our Docker container before production launch." },
];

function decisionBadge(decision: string) {
  if (decision === "routed") return "badge badge-mint";
  if (decision === "review") return "badge badge-amber";
  return "badge badge-rose";
}

export default async function PlaygroundPage({
  searchParams,
}: {
  searchParams: Promise<{ task?: string; context?: string; category?: string; domain?: string; topK?: string }>;
}) {
  const { workspace } = await requireWorkspace();
  const params = await searchParams;
  const task = (params.task ?? "").trim().slice(0, 2000);
  const context = (params.context ?? "").trim().slice(0, 4000);
  const taskType = (params.category ?? "").trim() || undefined;
  const domain = (params.domain ?? "").trim() || undefined;
  const topK = Math.min(6, Math.max(1, Number(params.topK) || 3));
  const facets = await getLibraryFacets();

  let result = null;
  let error: string | null = null;
  if (task.length >= 3) {
    try {
      const filters = taskType || domain ? { ...(taskType ? { category: taskType } : {}), ...(domain ? { domain } : {}) } : undefined;
      result = await routeTask({
        task,
        context: context || undefined,
        topK,
        includeContent: true,
        filters,
        source: "playground",
        apiKeyId: null,
        workspaceId: workspace.id,
      });
    } catch (err) {
      console.error("playground route failed", err instanceof Error ? err.message : err);
      error = "Routing failed. Check the logs or try again.";
    }
  }

  const appUrl = getAppUrl();
  const curlSnippet = `curl -sS ${appUrl}/api/v1/route \\
  -H "Authorization: Bearer $SKILLDESK_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '${JSON.stringify({ task: task || "Your task…", ...(context ? { context } : {}), topK })}'`;
  const cliSnippet = `skilldesk route ${JSON.stringify(task || "Your task…")}${taskType ? ` --category "${taskType}"` : ""}${domain ? ` --domain "${domain}"` : ""} --top ${topK}`;
  const feedbackCurl = result
    ? `curl -sS ${appUrl}/api/v1/feedback \\
  -H "Authorization: Bearer $SKILLDESK_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '${JSON.stringify({ routeId: result.feedbackToken, outcome: "solved", helpfulness: 5, accuracy: 5, actionability: 4, wouldReuse: true })}'`
    : "";

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-600">Playground</p>
        <h1 className="mt-1 text-3xl font-bold tracking-[-0.035em] sm:text-4xl">Test a route</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
          Describe a task the way your agent would. SkillDesk searches the library, runs the decision model and returns the skill with
          a usage contract, confidence and alternatives. Every route is logged to your workspace.
        </p>
      </div>

      <div className="card p-5 sm:p-6">
        <form action="/console/playground" method="get" className="space-y-4">
          <div>
            <label htmlFor="task" className="label">
              Task
            </label>
            <textarea
              id="task"
              name="task"
              rows={3}
              required
              minLength={3}
              maxLength={2000}
              defaultValue={task}
              placeholder="e.g. “Our checkout throws a 500 for some users — find the cause and suggest a fix.”"
              className="textarea"
            />
          </div>
          <div className="grid gap-4 md:grid-cols-[1fr_210px_210px_150px]">
            <div>
              <label htmlFor="context" className="label">
                Context <span className="font-medium text-muted">(optional)</span>
              </label>
              <input
                id="context"
                name="context"
                type="text"
                maxLength={4000}
                defaultValue={context}
                placeholder="Stack, constraints, what you already tried…"
                className="input"
              />
            </div>
            <div>
              <label htmlFor="category" className="label">
                Task type
              </label>
              <select id="category" name="category" defaultValue={taskType ?? ""} className="select">
                <option value="">All task types</option>
                {facets.taskTypes.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.value} ({item.count})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="domain" className="label">
                Field
              </label>
              <select id="domain" name="domain" defaultValue={domain ?? ""} className="select">
                <option value="">All fields</option>
                {facets.domains.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.value} ({item.count})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="topK" className="label">
                Alternatives
              </label>
              <select id="topK" name="topK" defaultValue={String(topK)} className="select">
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <option key={n} value={n}>
                    {n - 1}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[0.7rem] font-bold uppercase tracking-[0.12em] text-muted">Examples</span>
              {EXAMPLES.map((example) => (
                <Link
                  key={example.label}
                  href={`/console/playground?task=${encodeURIComponent(example.task)}`}
                  className="rounded-lg border border-line bg-paper/60 px-3 py-1 text-xs font-semibold text-muted transition-colors hover:border-line-strong hover:text-ink"
                >
                  {example.label}
                </Link>
              ))}
            </div>
            <button type="submit" className="btn btn-primary">
              <WandSparkles className="h-4 w-4" /> Route task
            </button>
          </div>
        </form>
      </div>

      {error && (
        <div className="flex items-center gap-2.5 rounded-xl border border-[#f0cdd2] bg-rose-soft px-4 py-3.5 text-sm font-semibold text-rose-ink">
          <AlertTriangle className="h-4 w-4 shrink-0" /> {error}
        </div>
      )}

      {!result && !error && (
        <div className="card flex flex-col items-center px-6 py-12 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
            <FlaskConical className="h-7 w-7" />
          </span>
          <h2 className="mt-4 text-lg font-bold">No task routed yet</h2>
          <p className="mt-2 max-w-md text-sm leading-relaxed text-muted">
            Enter a task above or pick an example. Every route is saved to your activity log and can be rated to improve the next model.
          </p>
        </div>
      )}

      {result && (
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 xl:grid-cols-[minmax(0,430px)_minmax(0,1fr)]">
          <div className="min-w-0 space-y-5">
            <div className="card overflow-hidden">
              <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-5 sm:px-6">
                <div className="min-w-0">
                  <span className={decisionBadge(result.decision)}>{decisionLabel(result.decision)}</span>
                  <h2 className="mt-2.5 text-balance text-xl font-bold leading-tight tracking-[-0.025em]">
                    {result.skill ? result.skill.name : result.decision === "no_match" ? "No sufficiently confident match" : "No skill"}
                  </h2>
                  {result.skill && (
                    <p className="mt-1 truncate font-mono text-[0.72rem] text-muted" title={result.skill.slug}>
                      {result.skill.slug}
                    </p>
                  )}
                  {result.skill && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      <span className="badge badge-brand">
                        {(() => {
                          const def = TASK_TYPE_BY_NAME.get(result.skill.taskType);
                          return def ? <TaskTypeIcon slug={def.slug} className="h-3 w-3" /> : null;
                        })()}
                        {result.skill.taskType}
                      </span>
                      <span className="badge badge-neutral">{result.skill.domain}</span>
                      {result.skill.feedbackCount > 0 && (
                        <span className="badge badge-mint">
                          {Math.round(result.skill.qualityScore * 100)}% quality · {result.skill.feedbackCount} outcomes
                        </span>
                      )}
                    </div>
                  )}
                </div>
                <div
                  className="relative flex h-[74px] w-[74px] shrink-0 items-center justify-center rounded-full"
                  style={{ background: `conic-gradient(#141619 ${Math.round(result.confidence * 360)}deg, #e9e9e4 0deg)` }}
                  aria-label={`Confidence ${formatPercent(result.confidence)}`}
                >
                  <div className="flex h-[58px] w-[58px] flex-col items-center justify-center rounded-full bg-white">
                    <span className="text-lg font-bold leading-none tracking-tight">{Math.round(result.confidence * 100)}%</span>
                    <span className="mt-0.5 text-[0.56rem] font-bold uppercase tracking-wider text-muted">Confidence</span>
                  </div>
                </div>
              </div>

              <div className="space-y-4 px-5 py-5 sm:px-6">
                {result.warnings.length > 0 && (
                  <div className="rounded-lg border border-[#ecd9b7] bg-amber-soft px-3.5 py-2.5 text-xs font-semibold leading-relaxed text-amber-ink">
                    {result.warnings.map((warning) => (
                      <p key={warning}>{warning}</p>
                    ))}
                  </div>
                )}
                <p className="text-sm leading-relaxed text-ink/85">{result.reason}</p>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="rounded-lg border border-line bg-paper/50 px-3 py-2.5">
                    <p className="flex items-center gap-1.5 text-[0.65rem] font-bold uppercase tracking-wider text-muted">
                      <Gauge className="h-3.5 w-3.5" /> Mode
                    </p>
                    <p className="mt-1 text-sm font-bold">{result.signals.mode === "decision_model" ? "Decision model" : "Retrieval fallback"}</p>
                  </div>
                  <div className="rounded-lg border border-line bg-paper/50 px-3 py-2.5">
                    <p className="flex items-center gap-1.5 text-[0.65rem] font-bold uppercase tracking-wider text-muted">
                      <BrainCircuit className="h-3.5 w-3.5" /> Class probability
                    </p>
                    <p className="mt-1 text-sm font-bold">
                      {result.signals.modelClassProbability !== null ? formatPercent(result.signals.modelClassProbability) : "—"}
                    </p>
                  </div>
                  <div className="rounded-lg border border-line bg-paper/50 px-3 py-2.5">
                    <p className="flex items-center gap-1.5 text-[0.65rem] font-bold uppercase tracking-wider text-muted">
                      <Search className="h-3.5 w-3.5" /> Candidates
                    </p>
                    <p className="mt-1 text-sm font-bold">{result.signals.candidatesEvaluated} evaluated</p>
                  </div>
                  <div className="rounded-lg border border-line bg-paper/50 px-3 py-2.5">
                    <p className="flex items-center gap-1.5 text-[0.65rem] font-bold uppercase tracking-wider text-muted">
                      <Clock3 className="h-3.5 w-3.5" /> Latency
                    </p>
                    <p className="mt-1 text-sm font-bold">{formatMs(result.timings.totalMs)}</p>
                  </div>
                </div>

                {result.signals.matchedFields.length > 0 && (
                  <div>
                    <p className="text-[0.65rem] font-bold uppercase tracking-wider text-muted">Matched signals</p>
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
                  <FeedbackButtons
                    routeId={result.feedbackToken}
                    selectedSlug={result.skill?.slug ?? null}
                    alternatives={result.alternatives.map((alt) => ({ slug: alt.slug, name: alt.name }))}
                  />
                </div>
              </div>
            </div>

            {result.alternatives.length > 0 && (
              <div className="card p-5">
                <h3 className="text-sm font-bold">Alternatives</h3>
                <ul className="mt-3 space-y-3">
                  {result.alternatives.map((alt) => (
                    <li key={alt.slug}>
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <Link href={`/console/skills/${alt.slug}`} className="block truncate text-sm font-semibold text-ink hover:text-brand-700">
                            {alt.name}
                          </Link>
                          <p className="truncate text-[0.7rem] text-muted">
                            {alt.taskType} · {alt.domain}
                          </p>
                        </div>
                        <span className="shrink-0 font-mono text-xs font-bold text-muted">{formatPercent(alt.confidence)}</span>
                      </div>
                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-paper-2">
                        <div className="h-full rounded-full bg-ink" style={{ width: `${Math.max(4, alt.confidence * 100)}%` }} />
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="card overflow-hidden">
              <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
                <p className="flex items-center gap-2 text-xs font-bold">
                  <Terminal className="h-3.5 w-3.5 text-brand-600" /> As an API call
                </p>
                <CopyButton text={curlSnippet} label="Copy" />
              </div>
              <pre className="code-block code-block-wrap m-3">{curlSnippet}</pre>
              <div className="flex items-center justify-between gap-2 border-t border-line px-4 py-2.5">
                <code className="min-w-0 flex-1 truncate font-mono text-[0.7rem] text-muted">{cliSnippet}</code>
                <CopyButton text={cliSnippet} label="CLI" />
              </div>
              <div className="flex items-center justify-between gap-2 border-t border-line px-4 py-2.5">
                <p className="text-[0.7rem] font-semibold text-muted">Report the outcome</p>
                <CopyButton text={feedbackCurl} label="Copy feedback" />
              </div>
              <pre className="code-block code-block-wrap m-3 !text-[0.7rem]">{feedbackCurl}</pre>
            </div>
          </div>

          <div className="min-w-0">
            {result.skill?.content ? (
              <div className="card overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-4 sm:px-6">
                  <div className="flex items-center gap-2">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                      <FileText className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="text-sm font-bold">Skill instructions</p>
                      <p className="text-[0.7rem] text-muted">What your agent receives as skill.content</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <CopyButton text={`skilldesk install ${result.skill.slug}`} label="Install command" />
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
                <span className="flex h-14 w-14 items-center justify-center rounded-xl bg-amber-soft text-amber-ink">
                  <AlertTriangle className="h-7 w-7" />
                </span>
                <h2 className="mt-4 text-lg font-bold">
                  {result.decision === "no_match" ? "Confidence was too low to deliver a skill" : "No skill content"}
                </h2>
                <p className="mt-2 max-w-md text-sm leading-relaxed text-muted">
                  Describe the task more specifically (technology, goal, constraints) or filter by task type or field. The API intentionally
                  withholds a skill below the confidence threshold so agents do not take the wrong path.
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
