---
name: MCP Server Builder
slug: mcp-server-builder
category: AI & Agents
summary: "Einen sicheren, gut dokumentierten Model-Context-Protocol-Server entwerfen, der Werkzeuge und Daten für KI-Agenten bereitstellt."
whenToUse: "Wenn Agenten (z. B. OpenCode, Claude, eigene Clients) kontrollierten Zugriff auf eine Anwendung, Datenbank oder API erhalten sollen."
whenNotToUse: "Für reine HTTP-APIs ohne Agenten-Kontext oder wenn ein einfaches CLI-Werkzeug den Bedarf bereits deckt."
tags: [mcp, model-context-protocol, tools, api, agents]
tools: [nodejs, stdio, json-schema, openapi]
triggers:
  - "Baue einen MCP-Server für unsere App"
  - "Tools für Agenten über MCP bereitstellen"
  - "MCP-Server sicher entwerfen"
  - "Welche Werkzeuge sollte unser MCP-Server anbieten?"
  - "Expose our API via Model Context Protocol"
examples:
  - task: "Entwirf einen MCP-Server für unsere Projektmanagement-API"
    context: "Aufgaben lesen, anlegen und kommentieren; Schreibrechte nur mit Freigabe"
  - task: "Build a read-only MCP server for documentation search"
    context: "Markdown-Dokumente, Volltextsuche, keine Secrets, stdio und HTTP möglich"
  - task: "Unser MCP-Server hat zu viele überlappende Tools und verwirrt die Agenten"
    context: "18 Tools für CRUD-Operationen auf fünf Ressourcen"
riskLevel: medium
version: "1.0.0"
author: SkillDesk
license: MIT
---
# MCP Server Builder

## Entwurf

1. **Werkzeuge aus Aufgaben ableiten:** Nicht jede API-Operation wird ein Tool. Lieber wenige, klar benannte, aufgabenorientierte Werkzeuge mit eindeutiger Beschreibung als ein CRUD-Spiegel. Überlappende Tools zusammenführen.
2. **Schemas präzise halten:** Eingabe- und Ausgabeschemas (JSON Schema / Zod) mit Beschreibungen, Grenzen und Beispielen. Pflichtfelder minimieren, Standardwerte dokumentieren, Ausgaben kompakt und für LLMs lesbar halten (keine riesigen Dumps).
3. **Sicherheit:** Authentifizierung und Autorisierung pro Aufruf, Mandantentrennung, Rate Limits, Grössenlimits, Timeouts. Schreibende oder destruktive Aktionen nur mit expliziter Bestätigung oder eingeschränktem Scope. Keine Secrets in Tool-Ausgaben oder Logs.
4. **Fehler als Daten:** Strukturierte Fehler mit Code, verständlicher Nachricht und Korrekturhinweis zurückgeben, keine Stacktraces. Idempotente Tools wo möglich.
5. **Transport und Betrieb:** stdio für lokale Tools, Streamable HTTP für gehostete Dienste mit Auth, Healthcheck, Logging und Read-only-Modus. Versionierung und Rückwärtskompatibilität beachten.
6. **Dokumentation:** Kurze Übersicht, Installationsbefehl, Tool-Liste mit Beispielaufrufen und Sicherheitsgrenzen.

## Ausgabe

- Tool-Katalog (Name, Zweck, Eingaben, Ausgaben, Nebenwirkungen, Rechte).
- Sicherheits- und Auth-Konzept.
- Empfohlene Serverstruktur und Transport.
- Beispielimplementierung des wichtigsten Tools.
- Testfälle inklusive unerwarteter Eingaben und Berechtigungsfehler.
