---
name: Prompt Engineering
slug: prompt-engineering
category: AI & Agents
summary: "Prompts für zuverlässige LLM-Anwendungen entwerfen, testen und verbessern – mit klarer Rolle, Kontext, Ausgabeschema und Evals."
whenToUse: "Wenn ein Prompt für Chatbots, Extraktion, Klassifikation, Zusammenfassungen oder Agenten erstellt oder optimiert werden soll."
whenNotToUse: "Für Modelltraining, Fine-Tuning-Entscheidungen oder wenn das Problem eher durch bessere Retrieval-Qualität als durch Prompting gelöst wird."
tags: [prompting, llm, ai, structured-output, evaluation]
tools: [openai, anthropic, ollama, json-schema]
triggers:
  - "Schreibe einen besseren Prompt für diese Aufgabe"
  - "Der Prompt liefert unzuverlässige Ergebnisse"
  - "Prompt für strukturierte JSON-Ausgabe entwerfen"
  - "System-Prompt für unseren Assistenten optimieren"
  - "Improve this prompt and test it"
examples:
  - task: "Unser Prompt für die Extraktion von Rechnungsdaten liefert oft ungültiges JSON"
    context: "GPT-kompatibles Modell, Python-Backend, Beträge und Daten müssen zuverlässig sein"
  - task: "Write a system prompt for a friendly technical support assistant"
    context: "Darf keine Versprechen zu Preisen machen, soll eskalieren können"
  - task: "Der Klassifikations-Prompt verwechselt oft zwei Kategorien"
    context: "Support-Tickets, 12 Kategorien, wenige Beispiele"
riskLevel: low
version: "1.0.0"
author: SkillDesk
license: MIT
---
# Prompt Engineering

## Vorgehen

1. **Aufgabe und Erfolgskriterien definieren:** Eingabe, gewünschte Ausgabe, Zielgruppe, Grenzen und was bei Unsicherheit passieren soll. Ein Prompt ohne klares Erfolgskriterium ist nicht testbar.
2. **Struktur aufbauen:**
   - **Rolle und Ziel:** kurz und spezifisch, keine Rollenspiel-Prosa.
   - **Kontext:** nur relevante Informationen, klar getrennt von Instruktionen (Delimiter oder XML-Tags).
   - **Regeln und Grenzen:** Priorität der Anweisungen, Umgang mit fehlenden Daten, verbotene Ausgaben.
   - **Ausgabeschema:** exakte Struktur, bei JSON ein Schema oder präzises Beispiel. Keine widersprüchlichen Formatvorgaben.
3. **Beispiele gezielt einsetzen:** Wenige, repräsentative Few-Shot-Beispiele inklusive schwieriger Grenzfälle, wenn sie helfen. Keine langen Sammlungen, die den Prompt aufblähen.
4. **Gegen Fehlermodi absichern:** Prompt Injection aus Nutzerdaten beachten (Daten nie als Instruktionen behandeln), Ausgaben serverseitig validieren, keine Geheimnisse in den Prompt geben.
5. **Evaluieren:** 10–30 Testfälle mit erwarteten Ergebnissen anlegen, Vorher/Nachher vergleichen, Änderungen einzeln einführen. Temperatur und Modellversion festhalten.

## Ausgabe

- Verbesserter Prompt inklusive klar markierter Variablen.
- Kurze Begründung der wichtigsten Änderungen.
- Testfälle und erwartete Ergebnisse (mindestens die wichtigsten drei).
- Empfohlene Modellparameter und serverseitige Validierung.

Wenn Modell, Aufgabe oder ein Beispiel-Fehlfall fehlen, frage danach, bevor du den Prompt finalisierst.
