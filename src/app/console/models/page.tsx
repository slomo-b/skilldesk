import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BrainCircuit,
  CheckCircle2,
  Clock3,
  Database,
  GitBranch,
  Layers,
  RefreshCw,
  Scale,
  Sparkles,
  ThumbsUp,
  Zap,
} from "lucide-react";

import { TrainModelButton } from "./train-model-button";
import { TrainingAutoRefresh } from "@/components/training-auto-refresh";
import { cn } from "@/lib/cn";
import { formatBytes, formatDateTime, formatNumber, formatPercent, formatRelative, truncateText } from "@/lib/format";
import { getModelAutomationStatus } from "@/lib/model/scheduler";
import { getModelsPageData } from "@/lib/queries";
import type { ModelMetrics } from "@/lib/model/types";
import { requireWorkspace } from "@/lib/workspaces";

export const dynamic = "force-dynamic";
export const metadata = { title: "Decision model" };

function runBadge(status: string) {
  if (status === "succeeded") return "badge badge-mint";
  if (status === "running") return "badge badge-brand";
  if (status === "queued") return "badge badge-sky";
  if (status === "rejected") return "badge badge-amber";
  return "badge badge-rose";
}

function runLabel(status: string): string {
  if (status === "succeeded") return "Succeeded";
  if (status === "running") return "Running";
  if (status === "queued") return "Queued";
  if (status === "rejected") return "Gate rejected";
  return "Failed";
}

function modelStatusBadge(status: string): string {
  if (status === "active") return "badge badge-mint";
  if (status === "candidate") return "badge badge-sky";
  if (status === "rejected") return "badge badge-amber";
  return "badge badge-neutral";
}

function modelStatusLabel(status: string): string {
  if (status === "active") return "Active";
  if (status === "candidate") return "Candidate";
  if (status === "rejected") return "Rejected";
  return "Archived";
}

function triggerLabel(trigger: string): string {
  if (trigger === "seed") return "Seed";
  if (trigger === "cli") return "CLI";
  if (trigger === "cron" || trigger === "cron_force") return "Auto-retrain";
  if (trigger === "api") return "API";
  if (trigger === "feedback" || trigger === "feedback_threshold") return "Feedback";
  if (trigger === "skill_change") return "Skill change";
  if (trigger === "max_age") return "Max age";
  if (trigger === "full_refresh") return "Scheduled refresh";
  if (trigger === "initial") return "Initial";
  return "Manual";
}

export default async function ModelsPage() {
  const { user, workspace } = await requireWorkspace();
  const platformAdmin = user.role === "admin" && workspace.isPlatform;
  const [data, automation] = await Promise.all([
    getModelsPageData(workspace.id, platformAdmin),
    platformAdmin ? getModelAutomationStatus() : Promise.resolve(null),
  ]);
  const { activeModel, models, runs, runningTraining, stale } = data;
  const metrics = activeModel?.metrics as Partial<ModelMetrics> | undefined;
  const autoRetrainEnabled = process.env.AUTO_RETRAIN !== "false";
  const autoRetrainThreshold = Number(process.env.AUTO_RETRAIN_FEEDBACK_THRESHOLD ?? 25) || 25;
  const latestSucceeded = runs.find((run) => run.status === "succeeded") ?? null;
  const hasRunning = Boolean(runningTraining);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-600">Decision model</p>
          <h1 className="mt-1 text-3xl font-bold tracking-[-0.035em] sm:text-4xl">SkillRank</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
            A small model trained and served on SkillDesk&apos;s servers: a hashed linear intent classifier plus a listwise-trained
            reranker that scores candidates from hybrid search, task type, domain and outcome quality signals. It is shared across
            workspaces; training is managed by the platform admin.
          </p>
        </div>
        {activeModel && (
          <span className={cn("badge", stale ? "badge-amber" : "badge-mint")}>
            <span className={cn("h-1.5 w-1.5 rounded-full", stale ? "bg-[#81530f]" : "bg-mint-500")} />
            {stale ? "Model stale — library changed" : "Model current"}
          </span>
        )}
      </div>

      {runningTraining && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand-200 bg-brand-50 px-4 py-3.5">
          <div className="flex flex-wrap items-center gap-3">
            <TrainingAutoRefresh stage={runningTraining.stage} />
            <span className="text-xs font-semibold text-brand-800/75">
              {runningTraining.skillCount > 0 ? `${runningTraining.skillCount} classes · ` : ""}
              started {formatRelative(runningTraining.startedAt)}
            </span>
          </div>
          <span className="text-xs text-brand-800/65">This page refreshes automatically when the run completes.</span>
        </div>
      )}

      {!hasRunning && stale && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#ecd9b7] bg-amber-soft px-4 py-3.5 text-sm font-semibold text-amber-ink">
          <span className="flex items-center gap-2.5">
            <AlertTriangle className="h-4 w-4 shrink-0" /> Library revision {activeModel?.libraryRevision} ≠ {data.libraryRevision}.
            New or edited skills use retrieval fallback until the next training run.
          </span>
          {platformAdmin && (
            <a href="#training" className="btn btn-secondary btn-sm">
              Train now <ArrowRight className="h-3.5 w-3.5" />
            </a>
          )}
        </div>
      )}

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <div className="card overflow-hidden">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line px-5 py-5 sm:px-6">
            <div>
              <p className="text-[0.68rem] font-bold uppercase tracking-[0.14em] text-muted">Active model</p>
              <h2 className="mt-1.5 text-2xl font-bold tracking-[-0.03em]">
                {activeModel ? activeModel.version : "Retrieval fallback"}
              </h2>
              <p className="mt-1.5 text-xs text-muted">
                {activeModel
                  ? `Activated ${formatDateTime(activeModel.activatedAt ?? activeModel.createdAt)} · ${activeModel.kind}`
                  : "No model trained yet — hybrid search decides routes."}
              </p>
            </div>
            <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-ink text-white">
              <BrainCircuit className="h-6 w-6" />
            </span>
          </div>

          {activeModel ? (
            <div className="px-5 py-5 sm:px-6">
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                {[
                  { label: "Top-1 accuracy", value: formatPercent(metrics?.validation?.top1 ?? 0, 1), hint: "Holdout tasks" },
                  { label: "Top-3 accuracy", value: formatPercent(metrics?.validation?.top3 ?? 0, 1), hint: "True skill in top 3" },
                  { label: "MRR", value: (metrics?.validation?.mrr ?? 0).toFixed(3), hint: "Mean reciprocal rank" },
                  { label: "LogLoss", value: (metrics?.validation?.logLoss ?? 0).toFixed(3), hint: "Calibration loss" },
                ].map((item) => (
                  <div key={item.label} className="rounded-xl border border-line bg-paper/45 p-4">
                    <p className="text-[0.64rem] font-bold uppercase tracking-[0.12em] text-muted">{item.label}</p>
                    <p className="mt-2 text-2xl font-bold tracking-[-0.03em]">{item.value}</p>
                    <p className="mt-1 text-[0.68rem] text-muted">{item.hint}</p>
                  </div>
                ))}
              </div>

              <dl className="mt-5 grid gap-x-6 gap-y-3 border-t border-line pt-5 text-sm sm:grid-cols-2 lg:grid-cols-3">
                {[
                  { icon: Layers, label: "Classes", value: formatNumber(activeModel.classCount) },
                  { icon: Database, label: "Training examples", value: formatNumber(metrics?.train?.examples ?? 0) },
                  { icon: ThumbsUp, label: "Feedback examples", value: formatNumber(activeModel.feedbackExamples) },
                  { icon: Scale, label: "Classifier Top-1", value: formatPercent(metrics?.classifierValidation?.top1 ?? 0, 1) },
                  { icon: Sparkles, label: "Temperature", value: String(metrics?.temperature ?? 1) },
                  { icon: Zap, label: "Avg candidates", value: String(metrics?.averageCandidates ?? "—") },
                  { icon: Database, label: "Model size", value: formatBytes(activeModel.sizeBytes) },
                  { icon: GitBranch, label: "Library revision", value: `${activeModel.libraryRevision}${stale ? ` → ${data.libraryRevision}` : ""}` },
                  { icon: Clock3, label: "Epochs", value: String(metrics?.train?.epochs ?? "—") },
                  ...(metrics?.realFeedbackHoldout && metrics.realFeedbackHoldout.examples > 0
                    ? [
                        {
                          icon: Activity,
                          label: "Real feedback Top-1",
                          value: `${formatPercent(metrics.realFeedbackHoldout.top1, 1)} (${metrics.realFeedbackHoldout.examples})`,
                        },
                      ]
                    : []),
                ].map((item) => (
                  <div key={item.label} className="flex items-center justify-between gap-3">
                    <dt className="flex items-center gap-1.5 text-xs text-muted">
                      <item.icon className="h-3.5 w-3.5" /> {item.label}
                    </dt>
                    <dd className="font-mono text-xs font-bold">{item.value}</dd>
                  </div>
                ))}
              </dl>

              <div className="mt-5 rounded-xl border border-line bg-paper/45 p-4">
                <p className="text-[0.68rem] font-bold uppercase tracking-[0.12em] text-muted">How a decision is made</p>
                <p className="mt-1.5 text-[0.82rem] leading-relaxed text-muted">
                  Candidates from Postgres full-text search, trigram matching and concept expansion are merged with the top classes
                  of the intent classifier. For each candidate the reranker scores a 14-feature vector: lexical, trigger, concept,
                  fuzzy, tag/tool, name, class probability, class rank, retrieval rank, Bayesian quality prior from outcome
                  feedback, feedback volume, solved rate, popularity and exact name. Softmax over candidates gives the confidence;
                  below the thresholds the API answers <span className="code-inline">review</span> or <span className="code-inline">no_match</span>.
                </p>
              </div>
            </div>
          ) : (
            <div className="px-5 py-8 text-center sm:px-6">
              <p className="mx-auto max-w-md text-sm leading-relaxed text-muted">
                The fallback combines Postgres full-text search, trigram similarity and concept expansion. Training adds the intent
                classifier and reranker on top of it.
              </p>
            </div>
          )}
        </div>

        <div id="training" className="card scroll-mt-6 p-5 sm:p-6">
          <h2 className="flex items-center gap-2 text-base font-bold">
            <RefreshCw className="h-4 w-4 text-brand-600" /> Training
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Retrains the classifier and ranking model from all active skills plus outcome feedback. The new model is activated
            atomically; the previous version stays in history.
          </p>

          <div className="mt-4 grid grid-cols-2 gap-2.5">
            <div className="rounded-lg border border-line bg-paper/45 px-3 py-2.5">
              <p className="text-[0.64rem] font-bold uppercase tracking-wider text-muted">Active skills</p>
              <p className="mt-1 text-xl font-bold">{formatNumber(data.activeSkills)}</p>
            </div>
            <div className="rounded-lg border border-line bg-paper/45 px-3 py-2.5">
              <p className="text-[0.64rem] font-bold uppercase tracking-wider text-muted">Your feedback</p>
              <p className="mt-1 text-xl font-bold">{formatNumber(data.workspaceFeedbackTotal)}</p>
            </div>
          </div>

          {platformAdmin ? (
            <div className="mt-4">
              <TrainModelButton running={hasRunning} />
            </div>
          ) : (
            <p className="mt-4 rounded-lg border border-line bg-paper/45 px-3 py-2.5 text-xs leading-relaxed text-muted">
              Training is run by the platform admin. Your workspace feedback is included automatically as it arrives.
            </p>
          )}

          {automation && (
            <div className="mt-4 rounded-xl border border-line bg-paper/45 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[0.68rem] font-bold uppercase tracking-[0.12em] text-muted">Automation</p>
                <span className={cn("badge", automation.config.enabled ? "badge-mint" : "badge-neutral")}>
                  {automation.config.enabled ? "Auto-retrain on" : "Auto-retrain off"}
                </span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-muted">{automation.evaluation.reason}</p>
              <dl className="mt-3 grid grid-cols-2 gap-2 text-[0.72rem]">
                <div>
                  <dt className="font-bold uppercase tracking-wider text-muted">Feedback</dt>
                  <dd className="mt-0.5 font-mono text-[0.72rem] font-bold text-ink">
                    {automation.evaluation.details.feedbackSinceActive} / {automation.evaluation.details.feedbackThreshold}
                  </dd>
                </div>
                <div>
                  <dt className="font-bold uppercase tracking-wider text-muted">Corrections</dt>
                  <dd className="mt-0.5 font-mono text-[0.72rem] font-bold text-ink">
                    {automation.evaluation.details.correctionsSinceActive} / {automation.evaluation.details.correctionThreshold}
                  </dd>
                </div>
                <div>
                  <dt className="font-bold uppercase tracking-wider text-muted">Library revision</dt>
                  <dd className="mt-0.5 font-mono text-[0.72rem] font-bold text-ink">
                    {automation.evaluation.details.modelRevision ?? "—"} → {automation.evaluation.details.libraryRevision}
                  </dd>
                </div>
                <div>
                  <dt className="font-bold uppercase tracking-wider text-muted">Model age</dt>
                  <dd className="mt-0.5 font-mono text-[0.72rem] font-bold text-ink">
                    {automation.evaluation.details.modelAgeHours !== null ? `${automation.evaluation.details.modelAgeHours}h` : "—"}
                  </dd>
                </div>
              </dl>
              <p className="mt-3 border-t border-line pt-2.5 text-[0.68rem] leading-relaxed text-muted">
                Checked every scheduler tick (<span className="code-inline">/api/cron/model</span>)
                {automation.state.lastCheckAt ? ` · last ${formatRelative(new Date(automation.state.lastCheckAt))}` : ""}
                {automation.state.lastSuccessAt ? ` · last success ${formatRelative(new Date(automation.state.lastSuccessAt))}` : ""}.
                Gate tolerances: Top-1 ≥ active − {automation.config.gateTop1Tolerance}, MRR ≥ active − {automation.config.gateMrrTolerance}, LogLoss
                ≤ active + {automation.config.gateLogLossTolerance}.
              </p>
              {automation.lastRejected && (
                <p className="mt-2 rounded-lg border border-amber-border bg-amber-soft px-2.5 py-2 text-[0.68rem] leading-relaxed text-amber-ink">
                  Last rejected candidate: <span className="font-mono">{automation.lastRejected.version}</span> ({formatRelative(new Date(automation.lastRejected.createdAt))}).
                </p>
              )}
            </div>
          )}

          <ul className="mt-4 space-y-2 text-[0.8rem] leading-relaxed text-muted">
            <li className="flex gap-2">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-mint-600" />
              With ~{formatNumber(data.activeSkills)} skills a run takes about 1–2 minutes and continues in the background.
            </li>
            <li className="flex gap-2">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-mint-600" />
              Auto-retrain: {autoRetrainEnabled ? `skill changes after ${automation?.config.skillDebounceMinutes ?? 5} min debounce, ${automation?.config.feedbackThreshold ?? autoRetrainThreshold} new feedback or ${automation?.config.correctionThreshold ?? 5} corrections; model age ${automation?.config.maxAgeHours ?? 24}h / refresh ${automation?.config.fullRefreshDays ?? 7}d.` : "disabled (AUTO_RETRAIN=false / MODEL_AUTO_TRAIN=false)"}.
            </li>
            {latestSucceeded && (
              <li className="flex gap-2">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-mint-600" />
                Last run: {formatDateTime(latestSucceeded.finishedAt ?? latestSucceeded.startedAt)} · {formatRelative(latestSucceeded.finishedAt ?? latestSucceeded.startedAt)}.
              </li>
            )}
          </ul>

          <div className="mt-5 border-t border-line pt-4">
            <p className="text-[0.68rem] font-bold uppercase tracking-[0.12em] text-muted">Feedback loop</p>
            <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[0.72rem] font-bold text-muted">
              <span className="rounded-md bg-paper-2 px-2.5 py-1.5">Agent routes</span>
              <ArrowRight className="h-3.5 w-3.5" />
              <span className="rounded-md bg-paper-2 px-2.5 py-1.5">Outcome feedback</span>
              <ArrowRight className="h-3.5 w-3.5" />
              <span className="rounded-md bg-brand-50 px-2.5 py-1.5 text-brand-700">Retrain</span>
              <ArrowRight className="h-3.5 w-3.5" />
              <span className="rounded-md bg-mint-50 px-2.5 py-1.5 text-mint-600">Sharper routes</span>
            </div>
          </div>
        </div>
      </div>

      {platformAdmin && (
        <>
          <div className="card overflow-hidden">
            <div className="border-b border-line px-5 py-4 sm:px-6">
              <h2 className="text-base font-bold tracking-[-0.01em]">Training runs</h2>
              <p className="mt-0.5 text-xs text-muted">The last 12 runs with validation metrics</p>
            </div>
            {runs.length === 0 ? (
              <div className="px-5 py-9 text-center text-sm text-muted sm:px-6">No training runs yet.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-line text-[0.68rem] font-bold uppercase tracking-[0.1em] text-muted">
                      <th className="px-5 py-2.5 font-bold sm:px-6">Status</th>
                      <th className="px-3 py-2.5 font-bold">Trigger</th>
                      <th className="px-3 py-2.5 font-bold">Stage</th>
                      <th className="px-3 py-2.5 text-right font-bold">Classes</th>
                      <th className="px-3 py-2.5 text-right font-bold">Examples</th>
                      <th className="px-3 py-2.5 text-right font-bold">Feedback</th>
                      <th className="px-3 py-2.5 text-right font-bold">Top-1</th>
                      <th className="px-3 py-2.5 text-right font-bold">Duration</th>
                      <th className="px-5 py-2.5 font-bold sm:px-6">Started</th>
                    </tr>
                  </thead>
                  <tbody>
                    {runs.map((run) => {
                      const runMetrics = run.metrics as Partial<ModelMetrics> | null;
                      const duration =
                        run.finishedAt && run.startedAt
                          ? Math.max(0, Math.round((new Date(run.finishedAt).getTime() - new Date(run.startedAt).getTime()) / 1000))
                          : null;
                      return (
                        <tr key={run.id} className="border-b border-line/70 last:border-0 hover:bg-paper/60">
                          <td className="px-5 py-3 sm:px-6">
                            <span className={runBadge(run.status)}>{runLabel(run.status)}</span>
                            {run.error && <p className="mt-1 max-w-[220px] text-[0.68rem] leading-snug text-rose-ink" title={run.error}>{truncateText(run.error, 70)}</p>}
                          </td>
                          <td className="px-3 py-3 text-xs font-semibold text-muted">
                            <span className="whitespace-nowrap">{triggerLabel(run.trigger)}</span>
                            {run.reason && <p className="mt-0.5 max-w-[260px] text-[0.66rem] font-normal leading-snug text-muted" title={run.reason}>{truncateText(run.reason, 90)}</p>}
                          </td>
                          <td className="whitespace-nowrap px-3 py-3 font-mono text-[0.72rem] text-muted">{run.stage}</td>
                          <td className="px-3 py-3 text-right font-mono text-xs tabular-nums">{formatNumber(run.skillCount)}</td>
                          <td className="px-3 py-3 text-right font-mono text-xs tabular-nums">{formatNumber(run.exampleCount)}</td>
                          <td className="px-3 py-3 text-right font-mono text-xs tabular-nums">{formatNumber(run.feedbackExamples)}</td>
                          <td className="px-3 py-3 text-right font-mono text-xs font-bold tabular-nums">
                            {runMetrics?.validation?.top1 !== undefined ? formatPercent(runMetrics.validation.top1, 1) : "—"}
                          </td>
                          <td className="px-3 py-3 text-right font-mono text-xs tabular-nums text-muted">{duration !== null ? `${duration} s` : "—"}</td>
                          <td className="whitespace-nowrap px-5 py-3 text-xs text-muted sm:px-6" title={formatDateTime(run.startedAt)}>
                            {formatDateTime(run.startedAt)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="card overflow-hidden">
            <div className="border-b border-line px-5 py-4 sm:px-6">
              <h2 className="text-base font-bold tracking-[-0.01em]">Model versions</h2>
              <p className="mt-0.5 text-xs text-muted">Activated and archived artifacts</p>
            </div>
            {models.length === 0 ? (
              <div className="px-5 py-9 text-center text-sm text-muted sm:px-6">No model versions yet.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-line text-[0.68rem] font-bold uppercase tracking-[0.1em] text-muted">
                      <th className="px-5 py-2.5 font-bold sm:px-6">Version</th>
                      <th className="px-3 py-2.5 font-bold">Status</th>
                      <th className="px-3 py-2.5 text-right font-bold">Classes</th>
                      <th className="px-3 py-2.5 text-right font-bold">Feedback</th>
                      <th className="px-3 py-2.5 text-right font-bold">Size</th>
                      <th className="px-3 py-2.5 text-right font-bold">Top-1</th>
                      <th className="px-3 py-2.5 text-right font-bold">MRR</th>
                      <th className="px-5 py-2.5 font-bold sm:px-6">Activated</th>
                    </tr>
                  </thead>
                  <tbody>
                    {models.map((model) => {
                      const m = model.metrics as Partial<ModelMetrics> | undefined;
                      return (
                        <tr key={model.id} className="border-b border-line/70 last:border-0 hover:bg-paper/60">
                          <td className="whitespace-nowrap px-5 py-3 font-mono text-xs font-bold sm:px-6">{model.version}</td>
                          <td className="px-3 py-3">
                            <span className={modelStatusBadge(model.status)}>{modelStatusLabel(model.status)}</span>
                          </td>
                          <td className="px-3 py-3 text-right font-mono text-xs tabular-nums">{formatNumber(model.classCount)}</td>
                          <td className="px-3 py-3 text-right font-mono text-xs tabular-nums">{formatNumber(model.feedbackExamples)}</td>
                          <td className="px-3 py-3 text-right font-mono text-xs tabular-nums text-muted">{formatBytes(model.sizeBytes)}</td>
                          <td className="px-3 py-3 text-right font-mono text-xs tabular-nums">{m?.validation ? formatPercent(m.validation.top1, 1) : "—"}</td>
                          <td className="px-3 py-3 text-right font-mono text-xs tabular-nums">{m?.validation ? m.validation.mrr.toFixed(3) : "—"}</td>
                          <td className="whitespace-nowrap px-5 py-3 text-xs text-muted sm:px-6">{formatDateTime(model.activatedAt ?? model.createdAt)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      <p className="text-xs leading-relaxed text-muted">
        Tip: training can also run via CLI (<span className="code-inline">npm run train</span>), through{" "}
        <span className="code-inline">POST /api/v1/models/train</span> (scope <span className="code-inline">manage</span>), the model
        scheduler (<span className="code-inline">/api/cron/model</span>) or the nightly maintenance cron
        (<span className="code-inline">/api/cron/maintenance</span>).{" "}
        <Link href="/console/keys" className="font-semibold text-brand-700 hover:underline">
          Manage API keys
        </Link>
      </p>
    </div>
  );
}
