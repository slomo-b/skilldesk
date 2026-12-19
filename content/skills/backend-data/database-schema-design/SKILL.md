---
name: Database Schema Design
slug: database-schema-design
category: Backend & Data
summary: "Relationale Schemas sauber modellieren: Entitäten, Beziehungen, Constraints, Indizes und Evolutionsfähigkeit."
whenToUse: "Beim Entwurf einer neuen Datenbank, beim Hinzufügen zentraler Tabellen oder wenn ein bestehendes Schema unter Inkonsistenzen leidet."
whenNotToUse: "Für reine Abfrageoptimierung auf unverändertem Schema oder für dokumentenorientierte Stores ohne relationale Anforderungen."
tags: [database, postgres, schema, data-modeling, sql]
tools: [postgres, drizzle, dbdiagram]
triggers:
  - "Entwirf ein Datenbankschema für unser neues Feature"
  - "Wie modelliere ich diese Tabellen?"
  - "Postgres-Schema prüfen"
  - "Datenmodell für Bestellungen und Rechnungen"
  - "Design a relational schema"
examples:
  - task: "Entwirf das Datenbankschema für ein Ticketsystem mit Kommentaren und Anhängen"
    context: "Postgres 17, mehrere Teams, Soft-Delete gewünscht"
  - task: "Review our schema for multi-tenant project management"
    context: "Bestehende Tabellen nutzen JSONB für fast alles"
  - task: "Wie speichere ich wiederkehrende Buchungen korrekt in Postgres?"
    context: "Zeitzonen, Ausnahmen, Historie müssen erhalten bleiben"
riskLevel: low
version: "1.0.0"
author: SkillDesk
license: MIT
---
# Database Schema Design

## Vorgehen

1. **Fachliche Begriffe klären:** Entitäten, ihre Identität, Lebenszyklus und Beziehungen in Alltagssprache beschreiben. Unklare Begriffe nicht in Tabellen pressen.
2. **Normalisieren:** Wiederholte Gruppen vermeiden, Beziehungen über Fremdschlüssel abbilden. JSONB nur für flexible oder selten abgefragte Daten, nicht als Abkürzung für Modellierung.
3. **Constraints ernst nehmen:** Primärschlüssel, `NOT NULL`, `UNIQUE`, `CHECK`, Fremdschlüssel mit passendem `ON DELETE` und Enum-Typen wo sinnvoll. Die Datenbank soll ungültige Zustände ablehnen.
4. **Typen und Zeit:** `timestamptz` für Zeitpunkte, `date` für Kalendertage, Geld als Integer-Cent oder `numeric`, IDs als UUID oder Bigint entsprechend Volumen und Offenheit.
5. **Indizes ableiten:** Aus den wichtigsten Zugriffspfaden (Filter, Sortierung, Joins) ableiten; zusammengesetzte Indizes in der Reihenfolge der Selektivität. Nicht jede Spalte blind indexieren.
6. **Evolution:** Migrationen additiv planen, grosse Tabellen online migrieren, Löschungen und Aufbewahrung (Retention) mitdenken.

## Ausgabe

- **ER-Überblick** in Textform (Entität → Beziehungen).
- **Tabellen** mit Spalten, Typen, Constraints und Defaults.
- **Indizes** mit Begründung.
- **Migrationshinweise** und offene Entscheidungen (z. B. Mandantentrennung, Soft-Delete, Audit).
- Optional ein SQL- oder Drizzle-Schema als nächster Schritt.
