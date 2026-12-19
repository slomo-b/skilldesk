---
name: Technical Design Doc
slug: technical-design-doc
category: Software Engineering
summary: "Ein prägnantes technisches Design-Dokument mit Zielen, Nicht-Zielen, Architektur, Alternativen und Risiken verfassen."
whenToUse: "Bevor ein grösseres Feature, eine Migration oder eine Architekturänderung umgesetzt wird und das Team sich abstimmen muss."
whenNotToUse: "Für kleine, klar umrissene Änderungen ohne Architekturentscheid oder als Ersatz für die eigentliche Umsetzung."
tags: [architecture, design-doc, planning, decisions]
tools: [markdown, mermaid]
triggers:
  - "Schreibe ein technisches Design-Dokument"
  - "Wir brauchen einen RFC für diese Architektur"
  - "Wie sollen wir das neue Feature technisch aufsetzen?"
  - "Entwirf die Architektur für die Migration"
  - "Technical design for the new service"
examples:
  - task: "Schreibe ein Design-Dokument für Mandantenfähigkeit in unserer App"
    context: "Next.js, Postgres, aktuell Einzelmandant, 6 Monate Zeit"
  - task: "Write a short RFC for replacing our search with Postgres full-text search"
    context: "50.000 Dokumente, keine zusätzliche Infrastruktur gewünscht"
  - task: "Entwerfe die Architektur für einen Webhook-Versanddienst"
    context: "Zuverlässige Zustellung, Retries, Signaturprüfung, Monitoring"
riskLevel: low
version: "1.0.0"
author: SkillDesk
license: MIT
---
# Technical Design Doc

## Struktur

1. **Kontext und Problem:** Warum jetzt? Welcher Schmerz oder welche Chance löst das Dokument?
2. **Ziele und Nicht-Ziele:** Drei bis fünf überprüfbare Ziele, klar abgegrenzte Nicht-Ziele.
3. **Lösungsüberblick:** Kurzer Ablauf in Fliesstext, danach eine einfache Architekturskizze (Komponenten, Datenfluss, Speicherung).
4. **Details:** Datenmodell, Schnittstellen, Fehlerverhalten, Sicherheit, Betrieb und Migration. Nur so tief wie für Entscheidungen nötig.
5. **Alternativen:** Mindestens zwei ernsthafte Optionen mit Vor- und Nachteilen sowie der Begründung für die Empfehlung.
6. **Risiken und offene Fragen:** Was könnte schiefgehen? Welche Annahmen müssen validiert werden?
7. **Rollout:** Etappen, Testbarkeit, Rückfallpfad und Erfolgskriterien.

## Qualitätsmassstab

- Keine Prosa-Wiederholung der Anforderungen; das Dokument trifft Entscheidungen.
- Zahlen und Grenzen nennen (Mengen, Latenz, Kosten, Zeitrahmen), wo sie bekannt sind.
- Unbekanntes als offene Frage markieren statt erfinden.
- Am Ende eine kurze Entscheidungsliste: Was muss das Team absegnen?

## Ausgabe

Liefere das Dokument in Markdown mit klaren Überschriften. Wenn wichtige Angaben fehlen, triff eine begründete Annahme und markiere sie sichtbar als Annahme.
