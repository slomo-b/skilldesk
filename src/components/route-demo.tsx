"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, CornerDownLeft, LoaderCircle } from "lucide-react";

import type { DemoPreview } from "@/lib/demo-preview";

const EXAMPLES = [
  {
    label: "Our Godot 4 enemy stops chasing after losing sight of the player",
    task: "Our Godot 4 enemy stops chasing after losing sight of the player",
  },
  {
    label: "Review our checkout form for WCAG 2.2 AA issues",
    task: "Review our checkout form for WCAG 2.2 AA issues",
  },
  {
    label: "Plan a zero-downtime Postgres migration for a 5M row table",
    task: "Plan a zero-downtime Postgres migration for a 5M row table",
  },
];

function decisionLabel(decision: string): string {
  if (decision === "routed") return "Routed";
  if (decision === "review") return "Review";
  return "No confident match";
}

function decisionClass(decision: string): string {
  if (decision === "routed") return "badge badge-mint";
  if (decision === "review") return "badge badge-amber";
  return "badge badge-rose";
}

export function RouteDemo({ initial }: { initial: DemoPreview }) {
  const [task, setTask] = useState(initial.task);
  const [result, setResult] = useState<DemoPreview>(initial);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(nextTask: string) {
    const clean = nextTask.trim();
    if (clean.length < 6) {
      setError("Describe the task in a few more words.");
      return;
    }
    setPending(true);
    setError(null);
    try {
      const response = await fetch("/api/demo/route", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ task: clean }),
      });
      const data = (await response.json()) as DemoPreview & { error?: { message?: string } };
      if (!response.ok) {
        setError(data.error?.message ?? "The demo could not route this task.");
        return;
      }
      setTask(clean);
      setResult(data);
    } catch {
      setError("The demo could not reach the API. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  }

  const confidence = Math.round((result.confidence ?? 0) * 100);

  return (
    <div
      id="live-demo"
      className="overflow-hidden rounded-2xl border border-white/10 bg-ink-950 shadow-[0_30px_80px_-40px_rgba(10,12,15,0.7)]"
    >
      {/* Input side */}
      <form
        className="border-b border-white/10 p-4"
        onSubmit={(event) => {
          event.preventDefault();
          void run(task);
        }}
      >
        <div className="flex items-center justify-between gap-3">
          <span className="inline-flex items-center gap-2 text-xs font-medium text-white/70">
            <span className="h-1.5 w-1.5 animate-pulse-dot rounded-full bg-brand-400" />
            Live routing preview
          </span>
          <span className="font-mono text-[0.64rem] text-white/65">POST /api/v1/route</span>
        </div>

        <label htmlFor="demo-task" className="mt-3 block text-[0.68rem] font-medium text-white/65">
          What should your agent do?
        </label>
        <textarea
          id="demo-task"
          value={task}
          onChange={(event) => setTask(event.target.value)}
          rows={2}
          maxLength={500}
          className="mt-1.5 w-full resize-none rounded-xl border border-white/12 bg-white/[0.04] px-3 py-2 text-sm leading-relaxed text-white outline-none transition-colors placeholder:text-white/65 focus:border-brand-400 focus:ring-2 focus:ring-brand-500/20"
          placeholder="Describe the task, stack and constraints…"
        />

        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {EXAMPLES.map((example) => (
            <button
              key={example.label}
              type="button"
              onClick={() => {
                setTask(example.task);
                void run(example.task);
              }}
              className="max-w-full truncate rounded-lg border border-white/10 px-2 py-1 text-left text-[0.66rem] leading-snug text-white/65 transition-colors hover:border-white/25 hover:text-white"
            >
              {example.label.length > 32 ? `${example.label.slice(0, 30)}…` : example.label}
            </button>
          ))}
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <p className="text-[0.66rem] leading-relaxed text-white/65">
            Real routing · no sign-up
          </p>
          <button type="submit" disabled={pending} className="btn btn-accent btn-sm px-3.5">
            {pending ? <LoaderCircle className="h-3.5 w-3.5 spin" /> : <CornerDownLeft className="h-3.5 w-3.5" />}
            {pending ? "Routing…" : "Route task"}
          </button>
        </div>
      </form>

      {/* Output side */}
      <div className="bg-[#fbfbf9] p-4 text-ink" aria-live="polite">
        {error && (
          <p className="mb-3 rounded-lg border border-rose-200 bg-rose-soft px-3 py-2 text-xs font-medium text-rose-ink">{error}</p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className={decisionClass(result.decision)}>
            <span className="h-1.5 w-1.5 rounded-full bg-current" />
            {decisionLabel(result.decision)}
          </span>
          <span className="font-mono text-[0.68rem] text-muted">
            {confidence}% confidence · {result.timings.totalMs.toFixed(0)} ms
          </span>
        </div>

        {result.skill ? (
          <>
            <Link href={`/skills/${result.skill.slug}`} className="group mt-3 block">
              <h2 className="text-balance text-xl font-bold leading-[1.12] tracking-[-0.03em] text-ink transition-colors group-hover:text-brand-600">
                {result.skill.name}
              </h2>
            </Link>
            <p className="mt-1 text-xs font-medium text-muted">
              {result.skill.taskType} <span className="text-muted">/</span> {result.skill.domain}
            </p>
            <p className="mt-2 line-clamp-2 text-[0.82rem] leading-relaxed text-[#3d4249]">{result.skill.summary}</p>
            <p className="mt-2.5 line-clamp-2 border-l-2 border-brand-500 pl-2.5 text-[0.74rem] leading-relaxed text-muted">
              {result.reason}
            </p>
          </>
        ) : (
          <>
            <h2 className="mt-3 text-xl font-bold tracking-[-0.03em] text-ink">No skill cleared the threshold</h2>
            <p className="mt-2 line-clamp-2 text-[0.82rem] leading-relaxed text-muted">{result.reason}</p>
          </>
        )}

        <div className="mt-3 flex flex-wrap items-end justify-between gap-2 border-t border-line pt-3">
          {result.alternatives.length > 0 ? (
            <div className="min-w-0">
              <p className="text-[0.64rem] font-medium text-muted">Next candidates</p>
              <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5">
                {result.alternatives.slice(0, 2).map((alt) => (
                  <Link
                    key={alt.slug}
                    href={`/skills/${alt.slug}`}
                    className="text-[0.7rem] font-semibold text-ink/75 underline decoration-line-strong underline-offset-2 hover:text-brand-600"
                  >
                    {alt.name} <span className="font-normal text-muted">{Math.round(alt.confidence * 100)}%</span>
                  </Link>
                ))}
              </div>
            </div>
          ) : (
            <span className="text-[0.7rem] text-muted">{result.signals.candidatesEvaluated} candidates evaluated</span>
          )}
          <Link href="/signup" className="inline-flex items-center gap-1 text-xs font-semibold text-ink hover:text-brand-600">
            Use it via API <ArrowRight className="h-3 w-3" />
          </Link>
        </div>
      </div>
    </div>
  );
}
