---
name: LLM Evaluation
slug: llm-evaluation
category: AI & Agents
summary: "KI-Anwendungen messbar bewerten: Testdatensätze, Metriken, LLM-as-Judge mit Vorsicht, Regressionstests und Online-Monitoring."
whenToUse: "Bevor ein Prompt, Modell oder RAG-System ausgerollt oder geändert wird, und wenn Qualitätsprobleme systematisch statt nach Bauchgefühl behoben werden sollen."
whenNotToUse: "Für einmalige subjektive Geschmacksfragen ohne wiederholbare Aufgabe oder wenn kein Zugriff auf Eingaben und erwartete Ergebnisse besteht."
tags: [evaluation, llm, testing, metrics, quality]
tools: [pytest, promptfoo, llm, jsonl]
triggers:
  - "Wie messe ich die Qualität unseres LLM-Features?"
  - "Eval-Datensatz für unseren Chatbot aufbauen"
  - "Prompt-Änderung mit Tests absichern"
  - "LLM-as-Judge richtig einsetzen"
  - "Create an evaluation suite for our AI feature"
examples:
  - task: "Wir wollen unseren Support-Chatbot vor dem Release messen"
    context: "RAG über Helpcenter, 200 Antworten pro Tag, Eskalation an Menschen möglich"
  - task: "Build an evaluation set for a structured extraction prompt"
    context: "Rechnungen, Felder müssen exakt stimmen, 150 Beispiele vorhanden"
  - task: "Unser Agent löst Aufgaben, aber wir merken Regressionen erst bei Nutzern"
    context: "Tool-Calling-Agent, wöchentliche Prompt-Änderungen"
riskLevel: low
version: "1.0.0"
author: SkillDesk
license: MIT
---
# LLM Evaluation

## Vorgehen

1. **Zweck und Fehlerkosten klären:** Was bedeutet „gut“ für diese Anwendung? Welche Fehler sind kritisch (falsche Zahlen, Sicherheitsumgehung) und welche tolerierbar?
2. **Datensatz aufbauen:** 30–100 repräsentative Fälle, die echte Nutzereingaben abbilden – inklusive Randfälle, Mehrdeutigkeiten, feindlicher Eingaben und Fälle, in denen das System ablehnen soll. Kein Cherry-Picking. Getrennte Splits für Entwicklung und finale Prüfung.
3. **Metriken wählen:**
   - Deterministisch prüfbar: Exact Match, Schema-Validität, Feldgenauigkeit, Tool-Aufrufe, Latenz, Kosten.
   - Freitext: rubric-basierte Bewertung mit klaren Kriterien (Korrektheit, Vollständigkeit, Quellenbindung, Ton).
   - LLM-as-Judge nur mit festem Rubric, Referenzantworten, stichprobenartiger menschlicher Kalibrierung und dokumentierter Modellversion.
4. **Automatisieren:** Eval-Befehl, der den Datensatz gegen die aktuelle Konfiguration laufen lässt, Ergebnisse mit Baseline vergleicht und bei Regressionen fehlschlägt. Schwellenwerte pro Metrik festlegen.
5. **Online prüfen:** Stichproben, Nutzerfeedback, Eskalationsrate und Fehlerlogs auswerten. Produktionsfehler zurück in den Eval-Datensatz aufnehmen.

## Ausgabe

- Evaluationsplan mit Metriken und Schwellenwerten.
- Struktur für den Datensatz (Felder, Beispiele).
- Konkrete Testfälle für die wichtigsten Risiken.
- Vorschlag für ein Automatisierungsskript und Berichtsformat (z. B. Tabelle pro Metrik mit Baseline-Vergleich).
