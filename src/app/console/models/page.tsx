import Link from "next/link";
import {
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
import { getModelsPageData } from "@/lib/queries";
import type { ModelMetrics } from "@/lib/model/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "Decision-Modell" };

function runBadge(status: string) {
  if (status === "succeeded") return "badge badge-mint";
  if (status === "running") return "badge badge-brand";
  return "badge badge-rose";
}

function triggerLabel(trigger: string): string {
  if (trigger === "seed") return "Seed";
  if (trigger === "cli") return "CLI";
  if (trigger === "cron") return "Auto-Retrain";
  if (trigger === "api") return "API";
  if (trigger === "feedback") return "Feedback";
  return "Manuell";
}

export default async function ModelsPage() {
  const data = await getModelsPageData();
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
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-600">Decision-Modell</p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-[-0.035em] sm:text-4xl">SkillRank</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
            Ein kleines, vollständig auf der VPS trainiertes Entscheidungsmodell: ein gehashter linearer Intent-Klassifikator
            plus ein listwise-trainiertes MLP, das Kandidaten aus Hybridsuche und Klassifikator gemeinsam bewertet.
          </p>
        </div>
        {activeModel && (
          <span className={cn("badge", stale ? "badge-amber" : "badge-mint")}>
            <span className={cn("h-1.5 w-1.5 rounded-full", stale ? "bg-amber-500" : "bg-mint-500")} />
            {stale ? "Modell veraltet – Bibliothek geändert" : "Modell aktuell"}
          </span>
        )}
      </div>

      {runningTraining && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand-200 bg-brand-50 px-4 py-3.5">
          <div className="flex flex-wrap items-center gap-3">
            <TrainingAutoRefresh stage={runningTraining.stage} />
            <span className="text-xs font-semibold text-brand-800/75">
              {runningTraining.skillCount > 0 ? `${runningTraining.skillCount} Klassen · ` : ""}
              gestartet {formatRelative(runningTraining.startedAt)}
            </span>
          </div>
          <span className="text-xs text-brand-800/65">Diese Seite aktualisiert sich automatisch, sobald der Lauf abgeschlossen ist.</span>
        </div>
      )}

      {!hasRunning && stale && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-soft px-4 py-3.5 text-sm font-bold text-amber-ink">
          <span className="flex items-center gap-2.5">
            <AlertTriangle className="h-4 w-4 shrink-0" /> Bibliothek-Revision {activeModel?.libraryRevision} ≠ {data.libraryRevision}.
            Neue oder geänderte Skills werden bis zum nächsten Training per Retrieval-Fallback behandelt.
          </span>
          <a href="#training" className="btn btn-secondary btn-sm">
            Jetzt trainieren <ArrowRight className="h-3.5 w-3.5" />
          </a>
        </div>
      )}

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        {/* Active model */}
        <div className="card overflow-hidden">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line bg-gradient-to-br from-white via-white to-brand-50/50 px-5 py-5 sm:px-6">
            <div>
              <p className="text-[0.68rem] font-bold uppercase tracking-[0.14em] text-muted/75">Aktives Modell</p>
              <h2 className="mt-1.5 text-2xl font-extrabold tracking-[-0.03em]">
                {activeModel ? activeModel.version : "Retrieval-Fallback"}
              </h2>
              <p className="mt-1.5 text-xs text-muted">
                {activeModel
                  ? `Trainiert ${formatDateTime(activeModel.activatedAt ?? activeModel.createdAt)} · ${activeModel.kind}`
                  : "Noch kein Modell trainiert – die Hybridsuche übernimmt das Routing."}
              </p>
            </div>
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-violet-600 text-white shadow-[0_10px_24px_-12px_rgba(192,38,211,0.8)]">
              <BrainCircuit className="h-6 w-6" />
            </span>
          </div>

          {activeModel ? (
            <div className="px-5 py-5 sm:px-6">
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                {[
                  { label: "Top-1 Genauigkeit", value: formatPercent(metrics?.validation?.top1 ?? 0, 1), hint: "Validierungsfälle" },
                  { label: "Top-3 Genauigkeit", value: formatPercent(metrics?.validation?.top3 ?? 0, 1), hint: "Wahrer Skill unter Top 3" },
                  { label: "MRR", value: (metrics?.validation?.mrr ?? 0).toFixed(3), hint: "Mean Reciprocal Rank" },
                  { label: "LogLoss", value: (metrics?.validation?.logLoss ?? 0).toFixed(3), hint: "Kalibrierte Verluste" },
                ].map((item) => (
                  <div key={item.label} className="rounded-2xl border border-line bg-paper/45 p-4">
                    <p className="text-[0.64rem] font-bold uppercase tracking-[0.12em] text-muted/75">{item.label}</p>
                    <p className="mt-2 text-2xl font-extrabold tracking-[-0.03em]">{item.value}</p>
                    <p className="mt-1 text-[0.68rem] text-muted/80">{item.hint}</p>
                  </div>
                ))}
              </div>

              <dl className="mt-5 grid gap-x-6 gap-y-3 border-t border-line pt-5 text-sm sm:grid-cols-2 lg:grid-cols-3">
                <div className="flex items-center justify-between gap-3">
                  <dt className="flex items-center gap-1.5 text-xs text-muted"><Layers className="h-3.5 w-3.5" /> Klassen</dt>
                  <dd className="font-mono text-xs font-bold">{formatNumber(activeModel.classCount)}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="flex items-center gap-1.5 text-xs text-muted"><Database className="h-3.5 w-3.5" /> Trainingsbeispiele</dt>
                  <dd className="font-mono text-xs font-bold">{formatNumber(metrics?.train?.examples ?? 0)}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="flex items-center gap-1.5 text-xs text-muted"><ThumbsUp className="h-3.5 w-3.5" /> Feedback-Beispiele</dt>
                  <dd className="font-mono text-xs font-bold">{formatNumber(activeModel.feedbackExamples)}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="flex items-center gap-1.5 text-xs text-muted"><Scale className="h-3.5 w-3.5" /> Klassifikator Top-1</dt>
                  <dd className="font-mono text-xs font-bold">{formatPercent(metrics?.classifierValidation?.top1 ?? 0, 1)}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="flex items-center gap-1.5 text-xs text-muted"><Sparkles className="h-3.5 w-3.5" /> Temperatur</dt>
                  <dd className="font-mono text-xs font-bold">{metrics?.temperature ?? 1}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="flex items-center gap-1.5 text-xs text-muted"><Zap className="h-3.5 w-3.5" /> Ø Kandidaten</dt>
                  <dd className="font-mono text-xs font-bold">{metrics?.averageCandidates ?? "—"}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="flex items-center gap-1.5 text-xs text-muted"><Database className="h-3.5 w-3.5" /> Modellgrösse</dt>
                  <dd className="font-mono text-xs font-bold">{formatBytes(activeModel.sizeBytes)}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="flex items-center gap-1.5 text-xs text-muted"><GitBranch className="h-3.5 w-3.5" /> Bibliothek-Revision</dt>
                  <dd className="font-mono text-xs font-bold">
                    {activeModel.libraryRevision}
                    {stale ? ` → ${data.libraryRevision}` : ""}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="flex items-center gap-1.5 text-xs text-muted"><Clock3 className="h-3.5 w-3.5" /> Epochen</dt>
                  <dd className="font-mono text-xs font-bold">{metrics?.train?.epochs ?? "—"}</dd>
                </div>
              </dl>

              <div className="mt-5 rounded-2xl border border-line bg-paper/45 p-4">
                <p className="text-[0.68rem] font-bold uppercase tracking-[0.12em] text-muted/75">Entscheidungslogik</p>
                <p className="mt-1.5 text-[0.82rem] leading-relaxed text-muted">
                  Kandidaten aus Postgres-FTS, Trigram-Suche und Konzept-Expansion werden mit den Top-Klassen des
                  Intent-Klassifikators zusammengeführt. Pro Kandidat berechnet das MLP einen Score aus 12 Features
                  (lexikalisch, Trigger, Konzept, Fuzzy, Tag/Tools, Name, Klassenwahrscheinlichkeit, Klassenrang,
                  Retrieval-Rang, Feedback-Qualität, Popularität, Exact-Name). Die Softmax-Verteilung über Kandidaten
                  liefert die Konfidenz; unterhalb der Schwellen antwortet die API mit <span className="code-inline">review</span> oder{" "}
                  <span className="code-inline">no_match</span>.
                </p>
              </div>
            </div>
          ) : (
            <div className="px-5 py-8 text-center sm:px-6">
              <p className="mx-auto max-w-md text-sm leading-relaxed text-muted">
                Der Fallback kombiniert Postgres-Volltextsuche, Trigram-Ähnlichkeit und die Konzeptschicht. Sobald du das
                Modell trainierst, werden Intent-Klassifikator und Reranker zusätzlich eingebunden.
              </p>
            </div>
          )}
        </div>

        {/* Training control */}
        <div id="training" className="card scroll-mt-6 p-5 sm:p-6">
          <h2 className="flex items-center gap-2 text-base font-extrabold">
            <RefreshCw className="h-4 w-4 text-brand-600" /> Training
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Trainiert den Klassifikator und das Ranking-MLP neu aus allen aktiven Skills, angereicherten Metadaten,
            Suchsignalen und positivem Feedback. Das neue Modell wird atomar aktiviert; das alte bleibt als Historie erhalten.
          </p>

          <div className="mt-4 grid grid-cols-2 gap-2.5">
            <div className="rounded-xl border border-line bg-paper/45 px-3 py-2.5">
              <p className="text-[0.64rem] font-bold uppercase tracking-wider text-muted/75">Aktive Skills</p>
              <p className="mt-1 text-xl font-extrabold">{formatNumber(data.activeSkills)}</p>
            </div>
            <div className="rounded-xl border border-line bg-paper/45 px-3 py-2.5">
              <p className="text-[0.64rem] font-bold uppercase tracking-wider text-muted/75">Neues Feedback</p>
              <p className="mt-1 text-xl font-extrabold">{formatNumber(data.feedbackSinceActive)}</p>
            </div>
          </div>

          <div className="mt-4">
            <TrainModelButton running={hasRunning} />
          </div>

          <ul className="mt-4 space-y-2 text-[0.8rem] leading-relaxed text-muted">
            <li className="flex gap-2">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-mint-600" />
              Dauer bei ~{formatNumber(data.activeSkills)} Skills: etwa 1–2 Minuten. Das Training läuft im Hintergrund weiter.
            </li>
            <li className="flex gap-2">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-mint-600" />
              Auto-Retrain: {autoRetrainEnabled ? `ab ${autoRetrainThreshold} neuen Feedback-Events (Cron)` : "deaktiviert (AUTO_RETRAIN=false)"}.
            </li>
            {latestSucceeded && (
              <li className="flex gap-2">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-mint-600" />
                Letzter Lauf: {formatDateTime(latestSucceeded.finishedAt ?? latestSucceeded.startedAt)} · {formatRelative(latestSucceeded.finishedAt ?? latestSucceeded.startedAt)}.
              </li>
            )}
          </ul>

          <div className="mt-5 border-t border-line pt-4">
            <p className="text-[0.68rem] font-bold uppercase tracking-[0.12em] text-muted/75">Feedback-Loop</p>
            <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[0.72rem] font-bold text-muted">
              <span className="rounded-lg bg-paper-2 px-2.5 py-1.5">Agent routet</span>
              <ArrowRight className="h-3.5 w-3.5" />
              <span className="rounded-lg bg-paper-2 px-2.5 py-1.5">Feedback</span>
              <ArrowRight className="h-3.5 w-3.5" />
              <span className="rounded-lg bg-brand-50 px-2.5 py-1.5 text-brand-700">Retrain</span>
              <ArrowRight className="h-3.5 w-3.5" />
              <span className="rounded-lg bg-mint-50 px-2.5 py-1.5 text-mint-600">bessere Routen</span>
            </div>
          </div>
        </div>
      </div>

      {/* Training runs */}
      <div className="card overflow-hidden">
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
          <div>
            <h2 className="text-base font-extrabold tracking-[-0.01em]">Trainingsläufe</h2>
            <p className="mt-0.5 text-xs text-muted">Die letzten 12 Läufe mit Validierungswerten</p>
          </div>
        </div>
        {runs.length === 0 ? (
          <div className="px-5 py-9 text-center text-sm text-muted sm:px-6">Noch keine Trainingsläufe vorhanden.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-line text-[0.68rem] font-bold uppercase tracking-[0.1em] text-muted/75">
                  <th className="px-5 py-2.5 font-bold sm:px-6">Status</th>
                  <th className="px-3 py-2.5 font-bold">Auslöser</th>
                  <th className="px-3 py-2.5 font-bold">Phase</th>
                  <th className="px-3 py-2.5 text-right font-bold">Klassen</th>
                  <th className="px-3 py-2.5 text-right font-bold">Beispiele</th>
                  <th className="px-3 py-2.5 text-right font-bold">Feedback</th>
                  <th className="px-3 py-2.5 text-right font-bold">Top-1</th>
                  <th className="px-3 py-2.5 text-right font-bold">Dauer</th>
                  <th className="px-5 py-2.5 font-bold sm:px-6">Gestartet</th>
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
                        <span className={runBadge(run.status)}>{run.status === "succeeded" ? "Erfolgreich" : run.status === "running" ? "Läuft" : "Fehlgeschlagen"}</span>
                        {run.error && <p className="mt-1 max-w-[220px] text-[0.68rem] leading-snug text-rose-ink" title={run.error}>{truncateText(run.error, 70)}</p>}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-xs font-semibold text-muted">{triggerLabel(run.trigger)}</td>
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

      {/* Model history */}
      <div className="card overflow-hidden">
        <div className="border-b border-line px-5 py-4 sm:px-6">
          <h2 className="text-base font-extrabold tracking-[-0.01em]">Modellversionen</h2>
          <p className="mt-0.5 text-xs text-muted">Aktivierte und archivierte Artefakte</p>
        </div>
        {models.length === 0 ? (
          <div className="px-5 py-9 text-center text-sm text-muted sm:px-6">Noch keine Modellversionen vorhanden.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-line text-[0.68rem] font-bold uppercase tracking-[0.1em] text-muted/75">
                  <th className="px-5 py-2.5 font-bold sm:px-6">Version</th>
                  <th className="px-3 py-2.5 font-bold">Status</th>
                  <th className="px-3 py-2.5 text-right font-bold">Klassen</th>
                  <th className="px-3 py-2.5 text-right font-bold">Feedback</th>
                  <th className="px-3 py-2.5 text-right font-bold">Grösse</th>
                  <th className="px-3 py-2.5 text-right font-bold">Top-1</th>
                  <th className="px-3 py-2.5 text-right font-bold">MRR</th>
                  <th className="px-5 py-2.5 font-bold sm:px-6">Aktiviert</th>
                </tr>
              </thead>
              <tbody>
                {models.map((model) => {
                  const m = model.metrics as Partial<ModelMetrics> | undefined;
                  return (
                    <tr key={model.id} className="border-b border-line/70 last:border-0 hover:bg-paper/60">
                      <td className="whitespace-nowrap px-5 py-3 font-mono text-xs font-bold sm:px-6">{model.version}</td>
                      <td className="px-3 py-3">
                        <span className={model.status === "active" ? "badge badge-mint" : "badge badge-neutral"}>
                          {model.status === "active" ? "Aktiv" : "Archiviert"}
                        </span>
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

      <p className="text-xs leading-relaxed text-muted/80">
        Tipp: Das Training kann auch per CLI (<span className="code-inline">npm run train</span>), über{" "}
        <span className="code-inline">POST /api/v1/models/train</span> (Scope <span className="code-inline">manage</span>) oder
        nächtlich per Cron (<span className="code-inline">/api/cron/maintenance</span>) angestossen werden.{" "}
        <Link href="/console/keys" className="font-bold text-brand-700 hover:underline">
          API-Keys verwalten
        </Link>
      </p>
    </div>
  );
}
