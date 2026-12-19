---
name: Security Code Audit
slug: security-code-audit
category: Security & Compliance
summary: "Code und Konfiguration gezielt auf ausnutzbare Sicherheitslücken prüfen – mit klaren Belegen, Risikobewertung und konkretem Fix."
whenToUse: "Vor einem Release, nach grösseren Änderungen an Auth, Eingabeverarbeitung oder Datenzugriffen oder bei einem geplanten Security-Review."
whenNotToUse: "Für allgemeine Code-Qualitätsfragen ohne Sicherheitsbezug oder für autonome Penetrationstests gegen fremde Systeme ohne Auftrag."
tags: [security, audit, owasp, code-review, vulnerabilities]
tools: [semgrep, bandit, npm-audit, git]
triggers:
  - "Prüfe unseren Code auf Sicherheitslücken"
  - "Security Audit für die neue API"
  - "Ist diese Authentifizierung sicher?"
  - "OWASP-Check für unser Formular"
  - "Security review of this pull request"
examples:
  - task: "Prüfe unsere API-Endpunkte auf Injection und fehlerhafte Autorisierung"
    context: "Next.js Route Handlers, Postgres, API-Keys pro Mandant"
  - task: "Audit our file upload handler for security issues"
    context: "Node.js, S3-Upload, erlaubte Dateitypen, Grössenlimit"
  - task: "Review the checkout code for payment manipulation risks"
    context: "Preise kommen teilweise vom Client, Stripe-Integration"
riskLevel: medium
version: "1.0.0"
author: SkillDesk
license: MIT
---
# Security Code Audit

## Prüfbereiche

1. **Authentifizierung:** Session-Handling, Passwort-Hashing, Token-Signatur und -Ablauf, MFA, sichere Cookies (`HttpOnly`, `Secure`, `SameSite`), Logout und Session-Widerruf.
2. **Autorisierung:** Objektbezogene Rechte bei jedem Zugriff, Mandantentrennung in Queries, keine Rollenprüfung nur im UI, IDOR-Prüfung (fremde IDs ausprobieren).
3. **Eingaben und Ausgaben:** SQL/NoSQL-Injection, Command Injection, XSS (besonders `dangerouslySetInnerHTML`), SSRF, Path Traversal, unsichere Deserialisierung, offene Redirects.
4. **Daten und Secrets:** Secrets im Code oder Logs, sensible Daten in Fehlermeldungen, Verschlüsselung at rest/in transit, Aufbewahrung und Löschung.
5. **Dateien und Uploads:** Typ- und Grössenprüfung serverseitig, sichere Speicherung ausserhalb des Webroots, Content-Disposition, Virenscan wo nötig.
6. **Geschäftslogik:** Preis- und Mengenmanipulation, Race Conditions bei Einlösen von Gutscheinen oder Kontingenten, fehlende Idempotenz.

## Ausgabe

Befunde sortiert nach Schweregrad (kritisch, hoch, mittel, niedrig, Informationsgewinn):

- **Titel und Ort** (Datei/Zeile oder Endpunkt)
- **Szenario:** Wer kann was auslösen, welche Voraussetzungen gelten?
- **Beleg:** Relevanter Codeausschnitt oder Request
- **Auswirkung** und **CVSS-Einschätzung** (grob)
- **Fix-Empfehlung** mit konkretem Codebeispiel
- **Verifikation:** Wie bestätigt man, dass der Fix wirkt?

Keine theoretischen Findings ohne Angriffsweg. Wenn Code oder Kontext fehlen, nenne die nicht prüfbaren Bereiche ausdrücklich.
