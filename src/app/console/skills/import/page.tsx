import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, FileCode2, GitBranch, Info } from "lucide-react";

import { ImportSkillForm } from "./import-form";
import { requireWorkspace } from "@/lib/workspaces";

export const metadata = { title: "Import skill" };

const FORMAT_SAMPLE = `---
name: Accessible React Form
slug: accessible-react-form
category: Build & Implement
domain: Web Development
summary: Build forms with labels, error messages and focus management that meet WCAG 2.2 AA.
description: Longer description used for search and routing.
whenToUse: When a React form must meet WCAG 2.2 AA.
tags: [react, accessibility, forms]
tools: [React, TypeScript]
triggers:
  - "Build an accessible form in React"
  - "Form error messages for screen readers"
examples:
  - task: "Build an accessible contact form with validation"
    context: "Next.js App Router, Server Action"
riskLevel: low
version: "1.0.0"
source: import
---

# Accessible React Form

## Approach
1. ...`;

export default async function ImportSkillPage() {
  const { user, workspace } = await requireWorkspace();
  if (user.role !== "admin" || !workspace.isPlatform) redirect("/console/skills");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link href="/console/skills" className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-ink">
            <ArrowLeft className="h-3.5 w-3.5" /> Back to library
          </Link>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-600">Import</p>
          <h1 className="mt-1 text-3xl font-bold tracking-[-0.035em] sm:text-4xl">Import a skill</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
            Paste a <span className="code-inline">SKILL.md</span> with YAML frontmatter or a skill JSON object. Standard agent skills
            with only <span className="code-inline">name</span> and <span className="code-inline">description</span> also work —
            missing metadata is filled in automatically.
          </p>
        </div>
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,0.85fr)]">
        <div className="card p-5 sm:p-6">
          <ImportSkillForm />
        </div>
        <div className="space-y-5">
          <div className="card overflow-hidden">
            <div className="flex items-center gap-2 border-b border-line px-5 py-3.5 text-sm font-bold">
              <FileCode2 className="h-4 w-4 text-brand-600" /> Format &amp; required fields
            </div>
            <div className="space-y-3 px-5 py-4 text-[0.82rem] leading-relaxed text-muted">
              <p>
                <strong className="text-ink">Required:</strong> <span className="code-inline">name</span>, a description (min. 10 chars)
                and content (min. 20 chars). Without a slug it is derived from the name.
              </p>
              <p>
                <strong className="text-ink">Recommended:</strong> <span className="code-inline">category</span> (task type),{" "}
                <span className="code-inline">domain</span> (field), <span className="code-inline">tags</span>,{" "}
                <span className="code-inline">tools</span>, <span className="code-inline">triggers</span> and{" "}
                <span className="code-inline">examples</span> — they directly improve search and the decision model.
              </p>
              <p>
                <strong className="text-ink">Aliases:</strong> <span className="code-inline">description</span> is used as summary,{" "}
                <span className="code-inline">when_to_use</span> / <span className="code-inline">risk_level</span> are recognised.
                Unknown fields are kept under <span className="code-inline">extra</span>.
              </p>
            </div>
          </div>
          <div className="card overflow-hidden">
            <div className="border-b border-line px-5 py-3.5 text-sm font-bold">Example</div>
            <pre className="code-block m-4 max-h-[420px] overflow-auto text-[0.72rem]">{FORMAT_SAMPLE}</pre>
          </div>
          <div className="flex items-start gap-2.5 rounded-xl border border-[#cddfec] bg-sky-soft px-4 py-3.5 text-xs leading-relaxed text-sky-ink">
            <GitBranch className="mt-0.5 h-4 w-4 shrink-0" />
            <p>
              Whole GitHub collections are synced with <span className="code-inline">npm run catalog:sync</span> (see{" "}
              <span className="code-inline">catalog/sources.json</span>). Single skills can also be ingested with{" "}
              <span className="code-inline">skilldesk ingest ./path</span> or <span className="code-inline">POST /api/v1/skills</span>.
            </p>
          </div>
          <div className="flex items-start gap-2.5 rounded-xl border border-line bg-white px-4 py-3.5 text-xs leading-relaxed text-muted">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
            <p>Every import or update bumps the library revision. The decision model is marked stale until it is retrained.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
