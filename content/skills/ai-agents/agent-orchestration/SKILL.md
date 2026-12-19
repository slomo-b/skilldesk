---
name: AI Agent Orchestration
slug: agent-orchestration
category: AI & Agents
summary: "Mehrstufige KI-Agenten mit klaren Rollen, Werkzeugen, Übergaben, Abbruchkriterien und Kostenkontrolle zuverlässig orchestrieren."
whenToUse: "Wenn ein LLM-Agent mehrere Schritte, Werkzeuge oder Sub-Agenten koordinieren soll – von Recherche über Coding bis zu Support-Workflows."
whenNotToUse: "Für einfache Einzel-Prompt-Aufgaben ohne Werkzeuge oder wenn ein deterministischer Workflow ohne LLM-Entscheidungen ausreicht."
tags: [agents, orchestration, tools, workflows, llm]
tools: [mcp, function-calling, openai, anthropic, langgraph]
triggers:
  - "Wir wollen einen Agenten bauen, der mehrere Tools nutzt"
  - "Agent-Workflow mit Übergaben entwerfen"
  - "Unser Agent läuft in Endlosschleifen"
  - "Sub-Agenten und Router für komplexe Aufgaben"
  - "Design a multi-agent workflow"
examples:
  - task: "Entwirf einen Agenten, der Support-Tickets recherchiert, klassifiziert und antwortet"
    context: "Tools: Wissensdatenbank, Ticket-API, E-Mail; Eskalation an Menschen bei Unsicherheit"
  - task: "Our coding agent keeps looping and burns tokens"
    context: "Tool-Calling-Agent mit Datei- und Shell-Werkzeugen, kein klares Abbruchkriterium"
  - task: "Wann lohnt sich ein Multi-Agenten-System statt eines einzelnen Agenten?"
    context: "Recherche, Dokumentenerstellung und Qualitätsprüfung"
riskLevel: medium
version: "1.0.0"
author: SkillDesk
license: MIT
---
# AI Agent Orchestration

## Entwurfsprinzipien

1. **Vom einfachen Weg ausgehen:** Ein einzelner Agent mit klaren Werkzeugen und gutem System-Prompt ist oft robuster als viele spezialisierte Agenten. Multi-Agenten nur einsetzen, wenn getrennte Kontexte, unterschiedliche Rechte oder unabhängige Prüfung echten Mehrwert bringen.
2. **Rollen und Verträge:** Jeder Agent hat eine klar umrissene Aufgabe, eine definierte Eingabe und ein strukturiertes Ergebnis. Übergaben enthalten genau die Informationen, die der nächste Schritt braucht – kein roher Chatverlauf.
3. **Werkzeuge mit guardrails:** Kleinste notwendige Rechte, Eingaben validieren, Ausgaben begrenzen, Schreibaktionen mit Bestätigung oder Freigabe, idempotente Tools wo möglich.
4. **Kontrolle:** Maximale Schritte, Zeit- und Kostenbudget, Erkennung wiederholter Zustände, Eskalation an den Menschen bei Unsicherheit oder Fehlerhäufung. Jeder Lauf endet in einem expliziten Ergebnis oder einer klaren Fehlermeldung.
5. **Beobachtbarkeit:** Jeden Schritt mit Eingabe, Werkzeugaufruf, Ergebnis und Dauer protokollieren (ohne Geheimnisse). Evaluationsfälle für typische und widerspenstige Aufgaben anlegen.

## Ausgabe

- Entscheidung: Single-Agent, Router oder Multi-Agent – mit Begründung.
- Rollen-/Werkzeugmatrix und Übergabeformate.
- Ablaufdiagramm in Textform inklusive Fehler- und Eskalationspfaden.
- Budgets, Abbruchkriterien und Monitoring.
- Konkrete nächste Implementierungsschritte.
