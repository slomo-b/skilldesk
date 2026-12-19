---
name: CI/CD Pipeline
slug: ci-cd-pipeline
category: DevOps & Cloud
summary: "Eine schnelle, verlässliche CI/CD-Pipeline mit Quality Gates, sicheren Secrets, Build-Cache und reproduzierbarem Deployment entwerfen."
whenToUse: "Wenn ein Projekt automatisiert getestet, gebaut und ausgerollt werden soll oder eine bestehende Pipeline langsam bzw. unzuverlässig ist."
whenNotToUse: "Für manuelle Deployment-Anleitungen ohne Automatisierung oder wenn noch kein Repository und keine Tests existieren."
tags: [ci-cd, github-actions, pipeline, automation, deployment]
tools: [github-actions, gitlab-ci, docker, npm]
triggers:
  - "GitHub Actions Workflow für unsere App aufsetzen"
  - "CI/CD-Pipeline für Tests und Deployment"
  - "Die Pipeline ist zu langsam oder flaky"
  - "Wie verwalte ich Secrets in CI?"
  - "Set up a CI/CD pipeline"
examples:
  - task: "Erstelle eine GitHub-Actions-Pipeline für eine Next.js-App mit Postgres-Tests"
    context: "Push auf main deployt per Coolify-Webhook, PRs führen Typprüfung und Tests aus"
  - task: "Our CI takes 20 minutes and fails randomly"
    context: "Monorepo, npm, parallele E2E-Tests gegen geteilte Staging-DB"
  - task: "Pipeline soll Docker-Image bauen und mit Trivy scannen"
    context: "GitHub Container Registry, Produktion deployed via Coolify"
riskLevel: medium
version: "1.0.0"
author: SkillDesk
license: MIT
---
# CI/CD Pipeline

## Entwurf

1. **Trigger und Jobs:** Pull Requests: Lint, Typecheck, Unit- und Integrations-Tests, Build. Main: dieselben Gates plus Deployment. Klar trennen, was bei jedem Push und was nur nach Merge läuft.
2. **Geschwindigkeit:** Abhängigkeiten cachen (Lockfile-Hash als Key), Jobs parallelisieren, Testdatenbank als Service-Container mit Healthcheck, nur betroffene Pakete in Monorepos bauen, Artefakte zwischen Jobs teilen.
3. **Reproduzierbarkeit:** Gepinnte Node-/Tool-Versionen, `npm ci` statt `npm install`, deterministische Builds, keine manuellen Schritte auf dem Server. Migrationen und Seeds idempotent.
4. **Sicherheit:** Secrets nur über CI-Secret-Store, minimaler Token-Umfang, keine Secrets in Logs oder PR-Builds aus Forks. Aktionen auf Version/Digest pinnen. Container-Image scannen.
5. **Deployment:** Nach erfolgreichem Merge an Coolify-Webhook oder Git-Push-Deploy übergeben. Deploy-Erfolg über Healthcheck verifizieren, nicht nur über HTTP 200 des Webhooks. Rollback-Pfad (vorheriges Image/Commit) dokumentieren.
6. **Zuverlässigkeit:** Flaky Tests reparieren oder isolieren, Timeouts setzen, Concurrency-Gruppen pro Branch, Pflicht-Checks in Branch Protection.

## Ausgabe

- Job-Übersicht (Name, Trigger, Dauer, Abhängigkeiten).
- Konkreter Workflow als YAML, kommentiert und auf das Projekt zugeschnitten.
- Liste benötigter Secrets und ihrer Verwendung.
- Hinweise zu Caching, Testdatenbank und Deployment-Verifikation.
- Nächste Schritte zur schrittweisen Einführung (zuerst PR-Gates, dann Deploy).
