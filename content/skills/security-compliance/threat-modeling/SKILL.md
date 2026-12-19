---
name: Threat Modeling
slug: threat-modeling
category: Security & Compliance
summary: "Systematisch Bedrohungen, Angriffsflächen und Schutzmassnahmen für ein System oder Feature identifizieren – von Assets bis zu konkreten Gegenmassnahmen."
whenToUse: "In der frühen Designphase eines neuen Systems, vor grösseren Architekturänderungen oder wenn entschieden werden muss, wo Sicherheitsinvestitionen am meisten bringen."
whenNotToUse: "Für die Detailprüfung bereits bekannter Schwachstellen im Code (dafür Security Code Audit) oder für Systeme ohne Daten und Zugriffe."
tags: [threat-modeling, stride, security, architecture, risk]
tools: [stride, owasp, mermaid, drawio]
triggers:
  - "Threat Modeling für unser neues System"
  - "Welche Angriffsflächen haben wir?"
  - "STRIDE-Analyse durchführen"
  - "Sicherheitsrisiken früh erkennen"
  - "Create a threat model for this architecture"
examples:
  - task: "Erstelle ein Threat Model für unsere öffentliche API mit API-Keys"
    context: "Mandantenfähig, Rate Limits, Zahlungen, Next.js und Postgres"
  - task: "Threat model our file upload and sharing feature"
    context: "Kunden laden PDFs hoch und teilen Links, S3-Speicher"
  - task: "Welche Risiken entstehen durch einen KI-Agenten mit Schreibrechten?"
    context: "Tool-Calling-Agent, kann Tickets ändern und E-Mails senden"
riskLevel: low
version: "1.0.0"
author: SkillDesk
license: MIT
---
# Threat Modeling

## Vorgehen (STRIDE + Datenfluss)

1. **Scope und Assets:** Was wird betrachtet und was ausdrücklich nicht? Welche Daten, Funktionen und Reputation sind schützenswert?
2. **Datenfluss skizzieren:** Nutzer, Browser, Reverse Proxy, App, Datenbank, Jobs, externe Dienste, Administratoren. Trust Boundaries markieren (Internet → App, App → DB, App → Drittanbieter, Mandant A → Mandant B).
3. **Bedrohungen je Grenze und STRIDE-Kategorie:**
   - **Spoofing:** gestohlene Cookies/Tokens, gefälschte Webhooks.
   - **Tampering:** manipulierte Requests, Preis-/Mengenparameter, Mass Assignment.
   - **Repudiation:** fehlende Audit-Logs für kritische Aktionen.
   - **Information Disclosure:** Datenleck zwischen Mandanten, Fehlermeldungen, öffentliche Backups.
   - **Denial of Service:** teure Endpunkte ohne Limits, grosse Uploads, Endlosschleifen bei Agenten.
   - **Elevation of Privilege:** fehlerhafte Rollenprüfung, IDOR, unsichere Admin-Pfade.
4. **Risiko bewerten:** Eintrittswahrscheinlichkeit × Auswirkung, jeweils kurz begründet. Nur realistische Pfade priorisieren.
5. **Massnahmen:** Preventive, detektive und reaktive Kontrollen mit Aufwand und Verantwortlichkeit. Bestehende Kontrollen anerkennen statt doppelt aufzulisten.

## Ausgabe

- System- und Trust-Boundary-Übersicht in Textform.
- Tabelle: Bedrohung, Pfad, betroffenes Asset, Risiko, bestehende Kontrollen, Massnahme, Priorität.
- Top-5-Massnahmen für die nächsten Schritte.
- Explizit: Annahmen und nicht abgedeckte Bereiche.
