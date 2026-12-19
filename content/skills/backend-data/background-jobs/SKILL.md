---
name: Background Jobs & Queues
slug: background-jobs
category: Backend & Data
summary: "Zuverlässige Hintergrundverarbeitung mit Queue, Retries, Idempotenz, Dead-Letter-Handling und Monitoring entwerfen."
whenToUse: "Wenn Arbeit nicht im Request-Zyklus erledigt werden soll: E-Mails, Importe, Exporte, Bilder, Webhooks, periodische Synchronisation."
whenNotToUse: "Für Aufgaben, die sofort und transaktional abgeschlossen sein müssen, oder für einmalige lokale Skripte."
tags: [queues, background-jobs, workers, reliability, cron]
tools: [postgres, redis, bullmq, nodejs]
triggers:
  - "E-Mails sollen im Hintergrund versendet werden"
  - "Wir brauchen eine Job-Queue"
  - "Import dauert zu lange für einen HTTP-Request"
  - "Retries und Dead-Letter-Queue planen"
  - "Design a reliable background worker"
examples:
  - task: "Der CSV-Import dauert bei 50.000 Zeilen zu lange für den Request"
    context: "Next.js, Postgres, Nutzer soll Fortschritt sehen"
  - task: "Design retries for sending webhooks to unreliable endpoints"
    context: "Exponentielles Backoff, Duplikate vermeiden, Signatur"
  - task: "Nächtliche Synchronisation mit einem externen CRM aufsetzen"
    context: "API-Ratelimits, inkrementelle Änderungen, Fehleralarme"
riskLevel: medium
version: "1.0.0"
author: SkillDesk
license: MIT
---
# Background Jobs & Queues

## Entwurfsfragen

1. **Auslöser und Garantie:** Was startet den Job (Request, Cron, Event)? Reicht At-Least-Once? Darf ein Job doppelt laufen? Daraus folgen Idempotenz und Deduplizierung.
2. **Transport:** Postgres-basierte Queue (`SKIP LOCKED`) ist oft ausreichend und vermeidet neue Infrastruktur. Redis/BullMQ lohnt sich bei hoher Durchsatzrate oder Verzögerungsjobs. Externe Brokers nur bei klarem Bedarf.
3. **Job-Design:** Kleine, wiederaufnehmbare Schritte; Payload enthält IDs statt grosser Datenkopien; Version im Payload für spätere Änderungen. Ein Job = eine klar beschriebene Aktion.
4. **Fehlerbehandlung:** Retries nur bei transienten Fehlern, exponentielles Backoff mit Jitter, maximale Versuche, Dead-Letter-Queue mit Inspizier- und Wiederanlaufmöglichkeit. Permanente Fehler (Validierung) sofort als fehlgeschlagen markieren.
5. **Fortschritt und Abbruch:** Status pro Job (`queued`, `running`, `succeeded`, `failed`), Zeitstempel, Fehlermeldung, Fortschritt für die UI, Möglichkeit zum sauberen Abbruch bei langen Importen.
6. **Betrieb:** Worker als eigener Prozess mit Healthcheck, Graceful Shutdown, Nebenläufigkeitsgrenze, Metriken (Queue-Tiefe, Wartezeit, Fehlerrate, ältester Job) und Alarm bei Stau.

## Ausgabe

- Kurze Architekturentscheidung inklusive gewähltem Transport.
- Tabellen-/Statusmodell und Job-Payload-Schema.
- Retry- und Fehlerstrategie.
- Konkrete Implementierungsskizze für Enqueue und Worker.
- Monitoring- und Alarmregeln.
