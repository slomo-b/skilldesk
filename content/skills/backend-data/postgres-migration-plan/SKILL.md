---
name: Postgres Migration Plan
slug: postgres-migration-plan
category: Backend & Data
summary: "Schemaänderungen in Postgres ohne Ausfall und ohne Datenverlust ausrollen – mit Expand/Contract, Backfill und Rückfallplan."
whenToUse: "Wenn Tabellen oder Spalten in einer laufenden Postgres-Datenbank geändert, umbenannt, aufgeteilt oder mit Daten befüllt werden müssen."
whenNotToUse: "Für reine lokale Schema-Neuanlagen ohne Bestandsdaten oder für andere Datenbanksysteme."
tags: [postgres, migration, zero-downtime, backfill, database]
tools: [postgres, drizzle, flyway, psql]
triggers:
  - "Migration für 5 Millionen Zeilen planen"
  - "Spalte in Postgres ohne Ausfall umbenennen"
  - "Zero-Downtime-Datenbankmigration"
  - "Wie backfille ich eine neue Spalte sicher?"
  - "Plan a safe Postgres schema migration"
examples:
  - task: "Wir müssen die Tabelle users um eine normaleisierte Firmen-ID erweitern"
    context: "Postgres, 4 Mio. Zeilen, App läuft mit zwei Versionen während des Deploys"
  - task: "Plan a zero-downtime migration to split the name column"
    context: "Drizzle-Migrationen, nicht-null-Spalte muss am Ende stehen"
  - task: "Index auf einer stark beschriebenen Tabelle nachträglich anlegen"
    context: "Tabelle wird rund um die Uhr beschrieben, 80 GB"
riskLevel: medium
version: "1.0.0"
author: SkillDesk
license: MIT
---
# Postgres Migration Plan

## Prinzip: Expand → Migrate → Contract

1. **Expand:** Neue Spalte/Tabelle additiv und nullable anlegen, Constraints zunächst `NOT VALID`, neue Indizes mit `CREATE INDEX CONCURRENTLY` ausserhalb einer Transaktion. Keine breaking changes im ersten Schritt.
2. **Dual Write / Backfill:** Anwendung schreibt in altes und neues Feld. Backfill in kleinen Batches (z. B. 10.000 Zeilen) mit Pausen und Fortschrittsprüfung, damit Replikation und Autovacuum hinterherkommen.
3. **Validieren:** `VALIDATE CONSTRAINT` und `SET NOT NULL` erst, wenn alle Zeilen befüllt sind; vorher Stichproben und Abweichungszählung.
4. **Switch:** Lesezugriffe auf die neue Struktur umstellen, deployen, beobachten. Alten Pfad erst nach einer Wartephase entfernen.
5. **Contract:** Alte Spalte/Index in einem separaten Deploy löschen.

## Risiken

- **Locks:** `ALTER TABLE ... ADD COLUMN ... DEFAULT` kann je nach Version und Default teuer sein; `ACCESS EXCLUSIVE`-Locks kurz halten, `lock_timeout` setzen.
- **Grosse Transaktionen:** Backfills in Batches, nicht in einer Transaktion.
- **Rückfall:** Jeder Schritt braucht einen Rückfallpfad; bei expand/contract ist er oft einfach „alte Spalte weiterverwenden“.

## Ausgabe

- Etappenplan als Tabelle (Schritt, SQL-Art, Sperre/Risiko, Prüfung, Rückfall).
- Konkrete SQL-Skizzen für kritische Schritte.
- Zeitplan und Abbruchkriterien für den Backfill.
- Monitoring: Locks, Replikationsverzug, Fehlerrate, Zeilenzahlen.
