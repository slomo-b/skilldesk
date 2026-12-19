---
name: Monitoring & Alerting
slug: monitoring-alerting
category: DevOps & Cloud
summary: "Aussagekräftige Überwachung mit goldenen Signalen, sinnvollen Schwellenwerten und Alarmen entwerfen, die Handlungsbedarf auslösen."
whenToUse: "Wenn eine Anwendung oder Infrastruktur in Produktion überwacht, ein bestehendes Alerting aufgeräumt oder ein Vorfall künftig früher erkannt werden soll."
whenNotToUse: "Für einmalige Debugging-Sessions oder für reine Log-Analyse ohne Betriebsverantwortung."
tags: [monitoring, alerting, observability, uptime, slo]
tools: [prometheus, grafana, uptime-kuma, sentry, loki]
triggers:
  - "Wir brauchen Monitoring für unsere App"
  - "Alarme konfigurieren, aber nicht zu viele"
  - "Woran merken wir, dass der Dienst ausgefallen ist?"
  - "SLI und SLO für unsere API definieren"
  - "Set up monitoring and alerts"
examples:
  - task: "Entwirf Monitoring und Alerting für unsere Kunden-App auf der VPS"
    context: "Next.js, Postgres, Coolify, kleine Nutzerbasis, eine Person im Betrieb"
  - task: "Our alert channel is noisy and everyone ignores it"
    context: "80 Alert-Regeln, viele ohne Runbook, CPU-Alarme bei kurzen Spitzen"
  - task: "Wie überwachen wir, ob Cronjobs tatsächlich laufen?"
    context: "Nächtliche Backups, Datenbank-Backups, Mailversand"
riskLevel: low
version: "1.0.0"
author: SkillDesk
license: MIT
---
# Monitoring & Alerting

## Vorgehen

1. **Nutzererlebnis zuerst:** Definiere 2–4 kritische Nutzerflüsse und dazu passende Signale: Verfügbarkeit (externer HTTP-Check), Latenz (p95), Fehlerrate (5xx), Verarbeitungsverzug (Queue-/Cron-Alter). Interne Metriken wie CPU sind nur Diagnosehilfe, kein primärer Alarm.
2. **Externe Perspektive:** Ein Uptime-Check von ausserhalb der VPS erkennt Ausfälle, die lokale Agenten nicht melden können. Healthchecks prüfen echte Abhängigkeiten (DB erreichbar, Modell geladen), aber bleiben schnell und leise.
3. **Alarme mit Handlungsbedarf:** Jeder Alarm braucht: Besitzer, Schwellenwert mit Zeitfenster (z. B. 5 Minuten), Schweregrad, Link zum Runbook und klares Ziel (E-Mail, Chat, Telefon). Alarme ohne mögliche Reaktion streichen oder in ein Dashboard verschieben.
4. **Vermeide Rauschen:** `for`-Dauern nutzen, um kurze Spitzen zu ignorieren, Gruppierung nach Dienst, Wartungsfenster für Deployments. Jeder wiederkehrende falsche Alarm wird behoben, nicht stummgeschaltet.
5. **Logs und Traces ergänzen:** Strukturierte Logs mit Request-ID, Korrelation über Services, Fehleraggregation (Sentry oder ähnlich), keine personenbezogenen Daten oder Secrets in Logs.
6. **Spielregeln:** Wer wird alarmiert, wann wird eskaliert, wann wird ein Vorfall ausgerufen? Nach jedem Vorfall prüfen, ob ein Alarm gefehlt hat.

## Ausgabe

- Liste der SLIs mit Messmethode und Zielwert.
- Alert-Tabelle: Name, Bedingung, Dauer, Schweregrad, Kanal, Runbook-Link.
- Konkrete Checks/Endpunkte, die ergänzt werden sollten.
- Was bewusst nicht alarmiert wird.
