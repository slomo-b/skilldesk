"use client";

import { useActionState } from "react";
import Link from "next/link";
import { ArrowUpRight, CheckCircle2, LoaderCircle, Upload } from "lucide-react";

import { importSkillAction, type ImportSkillState } from "../actions";

const initialState: ImportSkillState = {};

const PLACEHOLDER = `---
name: Mein Skill
description: Kurze Beschreibung, wann der Skill eingesetzt wird.
category: Web Development
tags: [react, forms]
tools: [React, TypeScript]
triggers:
  - "Barrierefreies Formular in React bauen"
riskLevel: low
---

# Mein Skill

## Vorgehen
1. ...
`;

export function ImportSkillForm() {
  const [state, action, pending] = useActionState(importSkillAction, initialState);
  return (
    <form action={action} className="space-y-4">
      {state.error && (
        <div className="rounded-xl border border-rose-200 bg-rose-soft px-4 py-3 text-sm font-semibold text-rose-ink">
          <p>{state.error}</p>
          {state.issues && state.issues.length > 0 && (
            <ul className="mt-2 list-disc space-y-0.5 pl-5 text-xs font-medium">
              {state.issues.map((issue, index) => (
                <li key={index}>
                  <span className="font-mono">{issue.path || "skill"}</span>: {issue.message}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {state.ok && state.slug && (
        <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-mint-200 bg-mint-50 px-4 py-3 text-sm font-semibold text-mint-600">
          <span className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> {state.message}
          </span>
          <span className="flex shrink-0 gap-2">
            <Link href={`/console/skills/${state.slug}`} className="btn btn-secondary btn-sm">
              Skill öffnen <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
            <Link href="/console/models" className="btn btn-primary btn-sm">
              Modell trainieren
            </Link>
          </span>
        </div>
      )}
      <div>
        <label htmlFor="markdown" className="label">
          SKILL.md oder Skill-JSON
        </label>
        <textarea
          id="markdown"
          name="markdown"
          rows={20}
          required
          spellCheck={false}
          placeholder={PLACEHOLDER}
          className="textarea font-mono text-[0.8rem] leading-relaxed"
        />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs leading-relaxed text-muted">
          Ein Skill mit gleichem Slug wird aktualisiert. Nach dem Import ist die Bibliothek-Revision erhöht und das
          Decision-Modell sollte neu trainiert werden.
        </p>
        <button type="submit" disabled={pending} className="btn btn-primary">
          {pending ? <LoaderCircle className="h-4 w-4 spin" /> : <Upload className="h-4 w-4" />}
          {pending ? "Importiere …" : "Skill speichern"}
        </button>
      </div>
    </form>
  );
}
