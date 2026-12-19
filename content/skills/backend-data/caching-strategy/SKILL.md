---
name: Caching Strategy
slug: caching-strategy
category: Backend & Data
summary: "Caching-Ebenen, Schlüssel, Invalidierung und Sicherheitsgrenzen für eine Anwendung festlegen, ohne veraltete oder fremde Daten auszuliefern."
whenToUse: "Wenn wiederkehrende Berechnungen oder Abfragen die Latenz oder Datenbanklast treiben und Caching als Lösung im Raum steht."
whenNotToUse: "Als erste Massnahme, bevor gemessen und die eigentliche Abfrage optimiert wurde, oder für stark personalisierte Echtzeitdaten ohne klare Invalidierung."
tags: [caching, redis, cdn, performance, architecture]
tools: [redis, http-cache, nextjs, cdn]
triggers:
  - "Wie können wir diese Abfrage cachen?"
  - "Cache-Strategie für unsere API"
  - "Redis oder In-Memory-Cache?"
  - "Daten sind im Cache veraltet"
  - "Design a caching layer"
examples:
  - task: "Unsere Produktliste wird bei jedem Seitenaufruf neu aus der DB geladen"
    context: "Next.js, 12.000 Produkte, Bestand ändert sich alle paar Minuten"
  - task: "Design a caching strategy for tenant-specific API responses"
    context: "Multi-Tenant, Redis verfügbar, strenge Datentrennung nötig"
  - task: "Wie invalidiere ich den Cache nach einem Preisupdate korrekt?"
    context: "Mehrere Instanzen hinter einem Load Balancer"
riskLevel: medium
version: "1.0.0"
author: SkillDesk
license: MIT
---
# Caching Strategy

## Vorgehen

1. **Ziel und Datencharakter klären:** Welche Latenz soll erreicht werden? Wie teuer ist ein veralteter Wert? Wie oft ändern sich die Daten? Pro Datenart entscheiden, nicht pauschal.
2. **Ebenen prüfen:** Browser/HTTP-Cache, CDN, Anwendungsspeicher (In-Memory), verteilter Cache (Redis) und Datenbank-Materialisierung. So nah am Nutzer cachen wie möglich, so nah an der Datenquelle invalidieren wie nötig.
3. **Schlüssel entwerfen:** Eindeutig, deterministisch, mandantengetrennt und versionierbar (z. B. `tenant:{id}:v2:products:page:{cursor}`). Keine Geheimnisse oder Rohbenutzereingaben in Schlüssel.
4. **Invalidierung festlegen:** TTL ist die einfache Lösung; ereignisbasiertes Löschen bei Mutationen ist präziser. Cache-Aside als Standard: Lookup → bei Miss laden → setzen. Bei verteilten Systemen Versionierung oder Pub/Sub statt lokalem Vergessen.
5. **Fehlerverhalten:** Cache-Ausfall darf die Anwendung nicht lahmen (Fallback auf Datenquelle, Timeouts, Circuit Breaker). Kein Cache-Stampede bei heissen Schlüsseln (Locking/Stale-While-Revalidate).
6. **Sicherheit:** Benutzer- und Mandantenkontexte niemals vermischen. Authentifizierte Antworten nicht in gemeinsam genutzten CDNs cachen, ausser mit korrektem `Vary`/Cache-Key.

## Ausgabe

Tabelle: Datenart, Ebene, Schlüssel, TTL, Invalidierung, Risiko bei Fehler. Danach konkrete Umsetzungshinweise für die wichtigsten zwei Ebenen und ein Messplan (Hit-Rate, Latenz, Datenbanklast).
