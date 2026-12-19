---
name: API Design
slug: api-design
category: Software Engineering
summary: "Robuste HTTP- und REST-APIs entwerfen: Ressourcen, Statuscodes, Fehlerformat, Versionierung, Auth und Idempotenz."
whenToUse: "Beim Entwerfen neuer Endpunkte, beim Review einer API-Spezifikation oder bevor ein SDK bzw. eine Integration veröffentlicht wird."
whenNotToUse: "Für reine GraphQL-Schemafragen ohne REST-Bezug oder wenn die API bereits stabil und unveränderlich ist."
tags: [api, rest, openapi, http, versioning]
tools: [openapi, curl, zod]
triggers:
  - "Entwirf eine REST-API für unsere Ressource"
  - "Wie sollten wir die Endpunkte benennen?"
  - "API-Design für Webhooks und Integrationen"
  - "Prüfe diese API-Spezifikation"
  - "Design a clean JSON API"
examples:
  - task: "Entwirf die REST-API für ein Aufgabenverwaltungssystem"
    context: "Mandantenfähig, Pagination, Filter, API-Keys für Agenten"
  - task: "Review our API error responses and status codes"
    context: "Express-Service mit inkonsistenten Fehlern"
  - task: "Wie gestalte ich einen idempotenten POST-Endpunkt für Zahlungen?"
    context: "Client-Retries bei Timeouts, Postgres als Speicher"
riskLevel: low
version: "1.0.0"
author: SkillDesk
license: MIT
---
# API Design

## Checkliste

- **Ressourcen und Verben:** Substantive im Plural für Ressourcen (`/skills`, `/runs`), HTTP-Methoden für Aktionen. Sonderaktionen als klar benannte Unterressource (`/skills/:id/archive`), wenn CRUD nicht reicht.
- **Konsistenz:** Einheitliche Benennung (camelCase im JSON), Datumsangaben als ISO-8601 UTC, IDs als opake Strings, Beträge als Integer in der kleinsten Währungseinheit.
- **Statuscodes:** 200/201/204 für Erfolg, 400 für ungültige Eingabe, 401/403 für Auth, 404/409/422 für Konflikte, 429 mit `Retry-After`, 5xx nur für echte Serverfehler.
- **Fehlerformat:** Stabil und maschinenlesbar, z. B. `{ "error": { "code": "...", "message": "...", "details": [...] } }`. Keine Stacktraces nach aussen.
- **Pagination und Filter:** Cursor- oder Limit/Offset-Parameter mit dokumentierten Grenzen; Filter whitelisten, nie rohe Queries durchreichen.
- **Idempotenz und Versionierung:** `Idempotency-Key` für schreibende Retries, additive Änderungen bevorzugen, Breaking Changes nur unter neuer Version.
- **Sicherheit:** Authentifizierung, Autorisierung pro Objekt, Rate Limits, Body-Grenzen, TLS.

## Ausgabe

1. Kurze Übersicht der Ressourcen und Beziehungen.
2. Endpunkt-Tabelle (Methode, Pfad, Zweck, Auth, Erfolg/Fehler).
3. JSON-Beispiele für eine Erfolgs- und eine Fehlerantwort.
4. Offene Entscheidungen und empfohlene nächste Schritte (z. B. OpenAPI-Spezifikation, Contract-Tests).
