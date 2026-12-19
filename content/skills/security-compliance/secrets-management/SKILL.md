---
name: Secrets Management
slug: secrets-management
category: Security & Compliance
summary: "API-Keys, Passwörter und Tokens sicher erzeugen, speichern, verteilen und rotieren – ohne Leaks in Git, Logs oder Chat-Kontext."
whenToUse: "Beim Einrichten von Umgebungen, bei der Prüfung von Repos und CI-Konfigurationen oder wenn ein Secret versehentlich offengelegt wurde."
whenNotToUse: "Für öffentliche Konfigurationswerte wie Feature-Flags oder URLs ohne Geheimnischarakter."
tags: [secrets, security, environment-variables, rotation, git]
tools: [coolify, github-actions, openssl, 1password]
triggers:
  - "Wie verwalte ich Secrets richtig?"
  - "API-Keys sicher in Coolify speichern"
  - "Secret ist versehentlich in Git gelandet"
  - "Passwörter und Tokens rotieren"
  - "Secrets management für unsere App"
examples:
  - task: "Ein API-Key wurde versehentlich in ein öffentliches Repo gepusht"
    context: "Git-Historie vorhanden, Key noch aktiv, Deployments über Coolify"
  - task: "Set up secrets management for our new app on the VPS"
    context: "Next.js, Postgres, GitHub Actions, ein Entwickler"
  - task: "Unsere .env-Datei enthält zu viele Werte – wie räumen wir auf?"
    context: "Drei Umgebungen, teils dieselben Schlüssel, keine Dokumentation"
riskLevel: medium
version: "1.0.0"
author: SkillDesk
license: MIT
---
# Secrets Management

## Grundregeln

- **Niemals in Git:** Keine `.env`-Dateien, Keys, Tokens oder Zertifikate im Repository. `.gitignore` und `.dockerignore` schützen, `.env.example` dokumentiert nur Namen und Platzhalter.
- **Niemals im Modellkontext:** Keine Befehle wie `cat .env`, `printenv` oder `docker inspect`, deren Ausgabe Secrets enthält. Erst recht nicht in Chats oder Tickets.
- **Nur so viele Rechte wie nötig:** Eigene Tokens pro Dienst und Umgebung, lesende Tokens wo möglich, Ablaufdaten setzen.
- **Getrennte Umgebungen:** Entwicklung, Staging und Produktion haben unterschiedliche Secrets. Produktionswerte gelten nie lokal.

## Lebenszyklus

1. **Erzeugen:** Kryptografisch zufällig (`openssl rand -base64 32/48`, Passwortmanager), keine erratbaren Werte.
2. **Speichern:** Produktion in Coolify-Env-Variablen (jede Variable genau einmal anlegen) oder einem Secret-Manager. Zugriff auf wenige Personen beschränken, Änderungen nachvollziehbar halten.
3. **Verteilen:** Über die Plattform in den Container, nicht per Chat oder E-Mail. Nach dem Setzen neues Deployment auslösen, damit Werte aktiv werden.
4. **Rotieren:** Regelmässig und sofort bei Verdacht auf Kompromittierung. Reihenfolge: neuen Schlüssel erzeugen, System umstellen, alten widerrufen, Neustart/Deploy, Funktion prüfen. Bei Session-Secrets alle Nutzer abmelden.
5. **Leak behandeln:** Sofort widerrufen und ersetzen – nicht nur aus dem Git-Verlauf löschen. Historie bereinigen, betroffene Logs prüfen, Vorfall dokumentieren.

## Ausgabe

Je nach Situation: Sofortmassnahmen bei Leak, konkrete Liste zu rotierender Secrets mit Reihenfolge, Prüfliste für Repository und CI sowie ein kurzer Nachweis, wie man die Rotation verifiziert. Gib niemals echte Secret-Werte in der Antwort aus.
