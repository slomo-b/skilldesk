import Link from "next/link";
import { ArrowLeft, FileCode2, GitBranch, Info } from "lucide-react";

import { ImportSkillForm } from "./import-form";

export const metadata = { title: "Skill importieren" };

const FORMAT_SAMPLE = `---
name: Barrierefreies Formular
slug: accessible-react-form
category: Web Development
summary: Formulare mit Labels, Fehlermeldungen und Fokusmanagement barrierefrei umsetzen.
description: Ausführlichere Beschreibung für Suche und Modell.
whenToUse: Wenn ein React-Formular WCAG 2.2 AA erfüllen soll.
tags: [react, accessibility, forms]
tools: [React, TypeScript]
triggers:
  - "Barrierefreies Formular in React bauen"
  - "Formular-Fehlermeldungen für Screenreader"
examples:
  - task: "Baue ein zugängliches Kontaktformular mit Validierung"
    context: "Next.js App Router, Server Action, deutsche UI"
riskLevel: low
version: "1.0.0"
source: import
---

# Barrierefreies Formular

## Vorgehen
1. ...`;

export default function ImportSkillPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link href="/console/skills" className="mb-2 inline-flex items-center gap-1.5 text-xs font-bold text-muted hover:text-ink">
            <ArrowLeft className="h-3.5 w-3.5" /> Zur Bibliothek
          </Link>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-600">Import</p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-[-0.035em] sm:text-4xl">Skill importieren</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
            Füge eine <span className="code-inline">SKILL.md</span> mit YAML-Frontmatter oder ein Skill-JSON ein. Standard-Agent-Skills
            mit nur <span className="code-inline">name</span> und <span className="code-inline">description</span> funktionieren
            ebenfalls – fehlende Metadaten werden automatisch ergänzt.
          </p>
        </div>
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,0.85fr)]">
        <div className="card p-5 sm:p-6">
          <ImportSkillForm />
        </div>
        <div className="space-y-5">
          <div className="card overflow-hidden">
            <div className="flex items-center gap-2 border-b border-line px-5 py-3.5 text-sm font-extrabold">
              <FileCode2 className="h-4 w-4 text-brand-600" /> Format &amp; Pflichtfelder
            </div>
            <div className="space-y-3 px-5 py-4 text-[0.82rem] leading-relaxed text-muted">
              <p>
                <strong className="text-ink">Pflicht:</strong> <span className="code-inline">name</span>, Beschreibung
                (mind. 10 Zeichen) und Inhalt (mind. 20 Zeichen). Ohne Slug wird er aus dem Namen gebildet.
              </p>
              <p>
                <strong className="text-ink">Empfohlen:</strong> <span className="code-inline">category</span> (Domäne),{" "}
                <span className="code-inline">tags</span>, <span className="code-inline">tools</span>,{" "}
                <span className="code-inline">triggers</span> und <span className="code-inline">examples</span> – sie
                verbessern Suche und Decision-Modell direkt.
              </p>
              <p>
                <strong className="text-ink">Aliase:</strong> <span className="code-inline">description</span> wird als
                Summary übernommen, <span className="code-inline">when_to_use</span> /{" "}
                <span className="code-inline">risk_level</span> werden erkannt. Unbekannte Felder bleiben unter{" "}
                <span className="code-inline">extra</span> erhalten.
              </p>
            </div>
          </div>
          <div className="card overflow-hidden">
            <div className="border-b border-line px-5 py-3.5 text-sm font-extrabold">Beispiel</div>
            <pre className="code-block m-4 max-h-[420px] overflow-auto text-[0.72rem]">{FORMAT_SAMPLE}</pre>
          </div>
          <div className="flex items-start gap-2.5 rounded-2xl border border-sky-200 bg-sky-soft px-4 py-3.5 text-xs leading-relaxed text-sky-ink">
            <GitBranch className="mt-0.5 h-4 w-4 shrink-0" />
            <p>
              Ganze Sammlungen aus GitHub synchronisierst du gebündelt mit{" "}
              <span className="code-inline">npm run catalog:sync</span> (siehe <span className="code-inline">catalog/sources.json</span>).
              Einzelne Skills gehen auch per <span className="code-inline">skilldesk ingest ./pfad</span> oder{" "}
              <span className="code-inline">POST /api/v1/skills</span>.
            </p>
          </div>
          <div className="flex items-start gap-2.5 rounded-2xl border border-line bg-white px-4 py-3.5 text-xs leading-relaxed text-muted">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
            <p>Nach jedem Import oder Update steigt die Bibliothek-Revision. Das Decision-Modell zeigt danach «veraltet» an, bis du es neu trainierst.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
