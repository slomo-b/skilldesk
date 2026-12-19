---
name: Coolify Deployment
slug: coolify-deployment
category: DevOps & Cloud
summary: "Eine App über Coolify auf der motherhost-VPS ausrollen: Dockerfile, Domain, TLS, Env-Variablen, Migrationen, Healthcheck und Cron."
whenToUse: "Wenn eine neue App oder ein Update auf der Coolify-Instanz der motherhost-VPS deployt, konfiguriert oder debuggt werden soll."
whenNotToUse: "Für Deployments auf Vercel, Netlify oder anderen Plattformen ohne Coolify oder für reine lokale Entwicklungs-Setups."
tags: [coolify, deployment, docker, motherhost, vps, traefik]
tools: [coolify, docker, traefik, github]
triggers:
  - "App auf Coolify deployen"
  - "Wie verbinde ich das Repo mit Coolify?"
  - "Deployment auf der motherhost VPS einrichten"
  - "In Coolify Environment-Variablen und Domain setzen"
  - "Deploy our app with Coolify"
examples:
  - task: "Richte das Coolify-Deployment für SkillDesk mit Postgres und Domain ein"
    context: "GitHub-Repo, Dockerfile vorhanden, Healthcheck /api/health, Migration vor Start"
  - task: "Unser Coolify-Deploy startet, aber die App ist unter der Domain nicht erreichbar"
    context: "Traefik, Container läuft, Healthcheck schlägt fehl"
  - task: "Wie führe ich Datenbankmigrationen in Coolify korrekt aus?"
    context: "Pre-Deployment-Command, laufender Container, neue Migration"
riskLevel: medium
version: "1.0.0"
author: SkillDesk
license: MIT
---
# Coolify Deployment

## Vorgehen

1. **Voraussetzungen:** Repo mit funktionierendem `Dockerfile` und `.dockerignore`, Produktions-Port (z. B. 3000), Healthcheck-Endpunkt, klare Liste aller Env-Variablen (ohne Secrets im Repo).
2. **Ressourcen anlegen:** In Coolify ein Projekt/Environment wählen, App aus Git (GitHub App) oder Docker Image erstellen, Build-Pack **Dockerfile** setzen. Passende Postgres-Datenbank als eigene Ressource im selben Stack anlegen; DB nie öffentlich exponieren.
3. **Konfiguration:** Domain mit `https://` und Container-Port setzen (Traefik + Let's Encrypt). Healthcheck-Pfad und -Intervall konfigurieren. Env-Variablen **einmal** pro Schlüssel anlegen; geheime Werte als Build-/Runtime-Secrets markieren.
4. **Deployment-Lifecycle:** Pre-Deployment-Command für Migrationen (läuft im laufenden Container – neue Migrationen daher ggf. nach dem Deploy per `docker exec` nachziehen). Post-Deployment-Command für Seed/Onboarding nur wenn idempotent.
5. **Datenbank-Backups:** Regelmässigen Dump im Coolify-S3-Backup konfigurieren und Restore einmal testen.
6. **Verifikation:** Deployment-Logs prüfen, `/api/health` von aussen abrufen, Login und ein Kernflow testen, Container-Logs auf Fehler prüfen, Ressourcenverbrauch beobachten.
7. **Cron:** Scheduled Task in Coolify (oder systemd-Timer) für periodische Endpunkte mit `Authorization: Bearer $CRON_SECRET`.

## Typische Fehler

- Falscher Port oder Server bindet nur an `localhost` statt `0.0.0.0`.
- Fehlende Env-Variable: App startet, aber Login/Training schlägt fehl.
- Healthcheck zu streng oder zu langsam; Container wird neu gestartet, obwohl die App nur warmläuft.
- Migration im Pre-Deployment greift auf alte Version zu und ist noch nicht im Image enthalten.
- Datenbank-Volume nicht persistent oder Backup nicht aktiviert.

## Ausgabe

Schritt-für-Schritt-Checkliste für die konkrete App mit Env-Variablen, Domain, Healthcheck, Migrationsbefehl, Cron und Verifikationsbefehlen. Keine echten Secrets ausgeben.
