---
name: SQL Query Optimization
slug: sql-query-optimization
category: Backend & Data
summary: "Langsame SQL-Abfragen mit EXPLAIN ANALYZE, passenden Indizes und sauberer Umformulierung beschleunigen – messbar und ohne Rate-Risiko."
whenToUse: "Wenn einzelne Queries langsam sind, die Datenbank unter Last steht oder eine Abfrage vor dem Produktivstart geprüft werden soll."
whenNotToUse: "Für Schema-Neudesigns ohne konkrete Query oder für NoSQL-Systeme."
tags: [sql, postgres, performance, query-tuning, indexes]
tools: [postgres, psql, explain-analyze]
triggers:
  - "Diese SQL-Abfrage ist zu langsam"
  - "Query optimieren in Postgres"
  - "Warum nutzt der Index nicht?"
  - "Datenbankabfrage braucht 3 Sekunden"
  - "Optimize this SQL query"
examples:
  - task: "Diese Liste-Abfrage mit Filter und Sortierung braucht 2,8 Sekunden"
    context: "Postgres 17, Tabelle mit 2 Mio. Zeilen, Query und EXPLAIN-Plan vorhanden"
  - task: "Why is this JOIN query not using the index?"
    context: "Zwei Tabellen, Filter auf Datum und Status, ORM generiert Subquery"
  - task: "Beschleunige die Dashboard-Aggregation über Events"
    context: "Täglich Millionen neuer Zeilen, Zeitfenster 30 Tage"
riskLevel: low
version: "1.0.0"
author: SkillDesk
license: MIT
---
# SQL Query Optimization

## Vorgehen

1. **Plan lesen:** `EXPLAIN (ANALYZE, BUFFERS, VERBOSE)` ausführen und die teuersten Knoten identifizieren. Auf Abweichungen zwischen geschätzter und tatsächlicher Zeilenzahl achten – sie deuten auf veraltete Statistiken oder schlecht selektive Filter hin.
2. **Ursache klassifizieren:** Sequenzieller Scan auf grosser Tabelle, falscher/fehlender Index, unnötige Sortierung, verschachtelter Loop, übermässige Zeilen vor dem Limit, wiederholte Berechnung.
3. **Index passend wählen:** Spaltenreihenfolge nach Gleichheitsfiltern, dann Bereich/Sortierung. Partielle Indizes für häufige Statusfilter, Covering-Indizes (`INCLUDE`) für heisse Abfragen, Ausdrucksindizes nur bei Bedarf.
4. **Query umformulieren:** `EXISTS` statt `IN`, korrelierte Subqueries entwirren, Filter früh anwenden, `OR` in `UNION ALL` auflösen, überflüssige `DISTINCT` oder Sortierungen entfernen, Keyset-Pagination statt grossem `OFFSET`.
5. **Messbar prüfen:** Vorher/Nachher mit Laufzeit, gelesenen Blöcken und Zeilen. Prüfe auch Write-Overhead durch neue Indizes.

## Ausgabe

- Ursache in zwei bis drei Sätzen mit Beleg aus dem Plan.
- Konkreter Vorschlag: Index-DDL und/oder umgeschriebene Query.
- Erwartete Wirkung und mögliche Nebenwirkungen (Schreibkosten, Bloat, Plangröse).
- Prüfschritte: erneutes `EXPLAIN ANALYZE` und Vergleichswerte.

Wenn die Query oder der Plan fehlt, frage danach – ohne konkrete Abfrage sind Empfehlungen spekulativ.
