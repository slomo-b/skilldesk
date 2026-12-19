---
name: Data Pipeline Design
slug: etl-pipeline-design
category: Backend & Data
summary: "Datenflüsse von Quellen zu Zielsystemen zuverlässig planen: Schema, Idempotenz, Backfills, Qualitätsprüfungen und Monitoring."
whenToUse: "Wenn Daten regelmässig aus APIs, Datenbanken oder Dateien extrahiert, transformiert und geladen werden sollen – für Analytics, Sync oder Reporting."
whenNotToUse: "Für einmalige Datenexporte per Hand oder für reine Ad-hoc-SQL-Auswertungen ohne wiederkehrende Pipeline."
tags: [data-pipeline, etl, elt, analytics, data-quality]
tools: [postgres, python, airflow, cron]
triggers:
  - "Wir müssen Daten aus mehreren APIs zusammenführen"
  - "ETL-Pipeline für unser Reporting planen"
  - "Täglicher Datenimport mit Qualitätsprüfung"
  - "Wie mache ich Backfills in der Pipeline?"
  - "Design an ETL pipeline"
examples:
  - task: "Baue eine Pipeline, die Bestellungen stündlich aus dem Shop in den Analytics-Datenbank lädt"
    context: "REST-API mit Pagination und Rate Limits, Postgres als Ziel"
  - task: "Design an ELT pipeline for CRM and billing data"
    context: "Unterschiedliche Kunden-IDs, tägliche Aktualisierung, späte Änderungen"
  - task: "Unsere tägliche Datenpipeline bricht manchmal ab und niemand merkt es"
    context: "Python-Skripte per Cron, keine Prüfungen, kein Monitoring"
riskLevel: medium
version: "1.0.0"
author: SkillDesk
license: MIT
---
# Data Pipeline Design

## Entwurfsdimensionen

1. **Quellen und Vertrag:** Quelle, Zugriffsart, Rate Limits, Pagination, Zeitstempel und Schema dokumentieren. Bei APIs mit inkrementellen Endpunkten den Wasserzeichen-Parameter eindeutig festlegen.
2. **Modell:** Bronze/Roh → Silber/bereinigt → Gold/fachlich aggregiert, oder eine schlanke Stufung passend zum Volumen. Rohdaten unverändert und wiederladbar speichern.
3. **Idempotenz:** Jeder Lauf kann wiederholt werden, ohne Duplikate zu erzeugen. Upsert über natürliche Schlüssel, Partitionieren nach Ladezeitfenster und atomarer Swap der Zielpartition.
4. **Backfills:** Getrennt vom regulären Lauf, mit explizitem Zeitraum, Drosselung und Fortschritt. Wasserzeichen erst nach erfolgreichem Abschluss setzen.
5. **Datenqualität:** Pflichtfelder, Eindeutigkeit, Referenzen, Wertebereiche, Zeilenzahlen pro Lauf und Abweichung zum Vortag. Fehler je nach Schwere: Warnung, Quarantäne oder Abbruch.
6. **Orchestrierung und Betrieb:** Abhängigkeiten sichtbar machen, Wiederholungslogik, Zeitüberschreitungen, Alarmierung bei Fehlschlag oder ausbleibendem Lauf, Runbook für Nachholen.

## Ausgabe

- Flussdiagramm in Textform (Quelle → Stufe → Ziel).
- Tabellen-/Dateischema mit Schlüsseln und Partitionierung.
- Wasserzeichen- und Backfill-Strategie.
- Liste der Qualitätsregeln mit Schwellenwerten.
- Konkrete nächste Schritte für Orchestrierung und Monitoring.
