---
name: Container Hardening
slug: container-hardening
category: DevOps & Cloud
summary: "Docker-Container und Compose-Stacks sicher betreiben: non-root,read-only, Capability-Drop, Resource-Limits, Netze und Healthchecks."
whenToUse: "Wenn ein Dockerfile, Compose-Stack oder Kubernetes-Pod vor dem Produktivbetrieb gehärtet oder ein Sicherheitsaudit durchgeführt werden soll."
whenNotToUse: "Für lokale Wegwerf-Entwicklungsumgebungen ohne Produktivrelevanz oder für reine Anwendungs-Sicherheitsprüfungen ohne Containerbezug."
tags: [docker, container, hardening, security, compose]
tools: [docker, compose, trivy, linux]
triggers:
  - "Container sicher machen"
  - "Dockerfile härten für Produktion"
  - "Container läuft als root – wie beheben?"
  - "Docker-Compose-Stack absichern"
  - "Harden this Docker setup"
examples:
  - task: "Härte unseren Next.js-Container für den Produktivbetrieb"
    context: "Dockerfile mit node:22-alpine, aktuell root, schreibbares Dateisystem"
  - task: "Review our docker-compose stack for security issues"
    context: "App, Postgres und Redis, alle im selben Netz, Ports öffentlich"
  - task: "Wie setze ich Resource Limits und Healthchecks richtig?"
    context: "Kleine VPS mit 16 GB RAM, mehrere Container"
riskLevel: medium
version: "1.0.0"
author: SkillDesk
license: MIT
---
# Container Hardening

## Checkliste

1. **Image:** Schlankes, gepinntes Basis-Image (Version oder Digest, kein `latest`). Multi-Stage-Build, keine Build-Werkzeuge und keine Secrets im finalen Image. `.dockerignore` pflegen.
2. **Benutzer und Rechte:** Eigener non-root Benutzer, Dateien mit minimalen Rechten, keine unnötigen `chown`-Layer. Kein Docker-Socket, kein `privileged`, kein Host-Netzwerk, keine Host-PID.
3. **Dateisystem:** Root-Dateisystem `read_only: true` wo möglich, beschreibbare Verzeichnisse als `tmpfs` oder benanntes Volume. `no-new-privileges:true`, alle Capabilities droppen (`cap_drop: [ALL]`).
4. **Netzwerk:** Nur wirklich öffentliche Ports veröffentlichen, Datenbanken nur intern, getrennte Netze pro Stack. Keine Cross-Projekt-Verbindungen.
5. **Ressourcen:** CPU-, Speicher- und PIDs-Limits setzen, Log-Rotation konfigurieren (`max-size`, `max-file`), Restart-Policy `unless-stopped`.
6. **Healthcheck und Start:** Eigener Healthcheck, der echte Abhängigkeiten prüft, Graceful Shutdown (SIGTERM, ausreichende `stop_grace_period`), keine Secrets in `docker inspect`-Ausgaben.
7. **Lieferkette:** Images scannen (Trivy/Grype), regelmäßig aktualisieren, SBOM optional, keine ungeprüften Basis-Images.

## Ausgabe

- Kurzbefund mit den grössten Risiken.
- Konkreter, kommentierter Dockerfile-/Compose-Diff.
- Hinweise, welche Einschränkungen die App selbst benötigt (z. B. Cache-Verzeichnis, Ports).
- Testschritte: `docker compose config`, Start, Healthcheck, Logs, `id` im Container.

Keine Sicherheitsversprechen ohne Prüfung: Wenn die App Schreibzugriff oder Root-Ports benötigt, benenne die Ausnahme und den minimalen notwendigen Umfang.
