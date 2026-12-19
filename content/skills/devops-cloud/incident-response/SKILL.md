---
name: Incident Response
slug: incident-response
category: DevOps & Cloud
summary: "Bei einem Ausfall oder Sicherheitsvorfall ruhig und strukturiert handeln: Eindämmen, diagnostizieren, kommunizieren und sauber nachbereiten."
whenToUse: "Sobald ein Produktionssystem für Nutzer nicht verfügbar, stark beeinträchtigt oder kompromittiert ist – auch bei unklarer Ursache."
whenNotToUse: "Für geplante Wartungsarbeiten oder kleine Fehler ohne Auswirkung auf Nutzer."
tags: [incident-response, outage, runbook, postmortem, operations]
tools: [monitoring, logs, statuspage, git]
triggers:
  - "Unsere Produktion ist down"
  - "Die App ist für Kunden nicht erreichbar"
  - "Notfall: Website liefert 502-Fehler"
  - "Wir hatten einen Sicherheitsvorfall – was jetzt?"
  - "Production incident, what do we do first?"
examples:
  - task: "Unsere App auf der VPS ist seit 5 Minuten nicht erreichbar"
    context: "Coolify, Traefik, mehrere Container, Monitoring hat 502 alarmiert"
  - task: "Suspected data leak in our API – we need to contain it"
    context: "Öffentlicher Endpunkt, verdächtige Zugriffe im Log, Kunden könnten betroffen sein"
  - task: "Nach dem Incident ein Postmortem schreiben"
    context: "Datenbank war 40 Minuten überlastet, Ursache war eine Migration"
riskLevel: high
version: "1.0.0"
author: SkillDesk
license: MIT
---
# Incident Response

## Erste 15 Minuten

1. **Ruhig bleiben und Rollen klären:** Eine Person leitet den Vorfall (Incident Commander), eine kommuniziert, eine untersucht. Bei kleinen Teams übernimmt eine Person mehrere Rollen, dokumentiert aber Entscheidungen.
2. **Auswirkung bestimmen:** Was ist für wen nicht möglich? Seit wann? Gibt es Datenverlust oder Sicherheitsrisiko? Nutzer zuerst, Ursache danach.
3. **Eindämmen:** Bei Sicherheitsvorfall zuerst Zugänge sperren, Tokens rotieren, betroffene Komponenten isolieren. Bei Ausfall: letzten bekannten guten Stand prüfen (Deployment, Konfiguration, Last), aber keine panischen Mehrfachänderungen.
4. **Schnellster sicherer Weg zur Wiederherstellung:** Rollback auf vorherige Version, Neustart nur mit Begründung, Last abwerfen oder Feature temporär deaktivieren. Perfekte Lösung ist jetzt nicht das Ziel.
5. **Kommunizieren:** Kurze, ehrliche Statusmeldung mit Auswirkung und nächster Aktualisierungszeit. Keine Vermutungen als Fakten, keine internen Details oder Secrets.

## Nach der Stabilisierung

- **Belegen:** Logs, Metriken, Zeitstempel, Deployments und Änderungen sichern, bevor sie rotieren.
- **Aufräumen:** Temporäre Workarounds bewusst zurückbauen oder dokumentiert stehen lassen.
- **Postmortem:** Zeitstrahl, Auswirkung, Erkennung, Ursache, was geholfen hat, was nicht. Fehlerfreundlich, ohne Schuldzuweisung.
- **Massnahmen:** Drei bis fünf konkrete, verantwortete und terminierte Verbesserungen (Monitoring, Test, Guardrail, Runbook).

## Ausgabe

Liefere je nach Phase eine klare Checkliste: Sofortmassnahmen mit Reihenfolge, Kommunikationsentwurf und ein Postmortem-Gerüst. Kennzeichne Annahmen und Unsicherheiten deutlich.
