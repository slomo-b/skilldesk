---
name: Code Review
slug: code-review
category: Software Engineering
summary: "Systematische Prüfung von Diffs auf Korrektheit, Sicherheitsrisiken und Wartbarkeit mit priorisierten, umsetzbaren Findings."
whenToUse: "Wenn ein Pull Request, Commit oder Patch vor dem Merge geprüft werden soll – besonders bei Logik-, Daten- oder Sicherheitsrelevanz."
whenNotToUse: "Für reine Formatierungsfragen, automatische Linter-Meldungen ohne Kontext oder wenn noch kein lauffähiger Diff vorliegt."
tags: [code-review, pull-request, quality, git]
tools: [git, github, gitlab]
triggers:
  - "Review meinen Pull Request"
  - "Prüfe diesen Diff auf Bugs"
  - "Code Review für den neuen Branch"
  - "Was haltet ihr von dieser Änderung?"
  - "Schau dir bitte meinen Patch an"
examples:
  - task: "Review den PR für die neue Zahlungslogik"
    context: "Next.js App Router, TypeScript, Fokus auf Race Conditions und Fehlerbehandlung"
  - task: "Please review this diff before we merge"
    context: "Kleine API-Änderung mit neuer Migration"
  - task: "Check meinen Commit auf Sicherheitslücken und Seiteneffekte"
    context: "Auth-Middleware wurde umgeschrieben"
riskLevel: low
version: "1.0.0"
author: SkillDesk
license: MIT
---
# Code Review

## Vorgehen

1. **Kontext klären:** Ziel des Diffs, betroffene Nutzerflüsse und Risikobereiche in einem Satz zusammenfassen. Fehlt der Diff, gezielt nach den geänderten Dateien fragen.
2. **Korrektheit zuerst:** Randfälle, Fehlerbehandlung, Zustandsübergänge, Nebenläufigkeit und Datenintegrität prüfen. Frage bei jedem geänderten Block: Was kann hier schiefgehen?
3. **Sicherheit und Datenschutz:** Eingabevalidierung, Autorisierung, Secrets, Logging personenbezogener Daten und Abhängigkeiten prüfen.
4. **Wartbarkeit:** Nur Stellen kommentieren, die echten Handlungsbedarf haben. Stilfragen ohne Auswirkung weglassen.
5. **Tests:** Abgedeckte Fälle, fehlende Regressionstests und nicht deterministische Tests identifizieren.

## Priorisierung

- **Blockierend:** Bugs, Datenverlust, Sicherheitslücken, Race Conditions.
- **Wichtig:** Fehlende Fehlerbehandlung, unklare Grenzfälle, Performance-Risiken.
- **Nice-to-have:** Benennung, kleine Strukturverbesserungen.

## Ausgabe

Liefere zuerst ein kurzes Gesamturteil (Approve / Changes requested) und danach Findings als Liste mit:

- **Schweregrad** und Datei/Zeile
- **Problem** in einem Satz
- **Warum es zählt** (konkretes Fehlerszenario)
- **Vorschlag** als kleiner, direkt anwendbarer Fix

Wenn keine konkreten Findings vorliegen, sage das klar und nenne höchstens zwei offene Fragen. Erfinde keine Probleme, um die Antwort zu füllen.
