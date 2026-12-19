---
name: UI Implementation
slug: ui-implementation
category: Web Development
summary: "Ein Design oder eine UI-Anforderung sauber in Komponenten umsetzen – mit Zuständen, Barrierefreiheit und konsistenten Design-Tokens."
whenToUse: "Wenn eine Seite, ein Formular, ein Dialog oder eine Komponente nach Spezifikation oder Screenshot gebaut werden soll."
whenNotToUse: "Für reine Design-Entscheidungen ohne Code, für Backend-Aufgaben oder wenn das Designsystem noch gar nicht definiert ist."
tags: [frontend, react, tailwind, components, ui]
tools: [react, nextjs, tailwindcss, typescript]
triggers:
  - "Baue diese Seite nach dem Design"
  - "Implementiere die neue Komponente"
  - "Setze das Formular mit Validierung um"
  - "UI für das Dashboard umsetzen"
  - "Implement this screen from the mockup"
examples:
  - task: "Baue die neue Einstellungsseite mit Formular und Speichern-Button"
    context: "Next.js App Router, Tailwind CSS, Server Action, Fehler- und Erfolgszustand nötig"
  - task: "Implement a responsive pricing table component"
    context: "Drei Tarife, monatlich/jährlich Umschalter, dunkles und helles Theme"
  - task: "Setze den leeren Zustand für die Projektliste um"
    context: "Mit Icon, Erklärung und Button zum Anlegen"
riskLevel: low
version: "1.0.0"
author: SkillDesk
license: MIT
---
# UI Implementation

## Vorgehen

1. **Anatomie zerlegen:** Layout, Abstände, Typografie, Farben und interaktive Elemente in benannte Komponenten aufteilen. Vorhandene Design-Tokens und UI-Bausteine zuerst verwenden.
2. **Alle Zustände planen:** Standard, Laden, Fehler, leer, deaktiviert, fokussiert, Hover und Erfolg. Kein Screen ist fertig, bevor diese Zustände bedacht sind.
3. **Semantik und Zugänglichkeit:** Echte `<button>`- und `<a>`-Elemente, Labels für Eingaben, sichtbarer Fokus, ausreichender Kontrast, `aria-*` nur wo nötig. Tastaturbedienung für Dialoge und Menüs sicherstellen.
4. **Responsivität:** Mobile First; Layout mit Flex/Grid statt fester Pixelbreiten. Lange Texte und kleine Viewports explizit prüfen.
5. **Datenfluss:** Zwischen Server- und Client-Komponenten sauber trennen. Client-State nur für echte Interaktion; serverseitige Daten und Mutationen über Server Actions oder Route Handler.
6. **Implementieren:** Kleine, benannte Komponenten; keine überflüssigen Abstraktionen. Bestehende Konventionen im Projekt übernehmen.

## Ausgabe

- Lauffähiger Code für die betroffenen Dateien.
- Kurze Liste der umgesetzten Zustände und Interaktionen inklusive Tastaturverhalten.
- Hinweise auf fehlende Assets, unklare Designentscheidungen oder manuelle Prüfpunkte.

Wenn ein Screenshot oder eine Spezifikation fehlt, frage gezielt nach den drei wichtigsten Angaben (Zweck, Inhalte, gewünschtes Verhalten), bevor du Layoutdetails erfindest.
