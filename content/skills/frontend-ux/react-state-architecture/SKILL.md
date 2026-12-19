---
name: React State Architecture
slug: react-state-architecture
category: Web Development
summary: "React-Zustand sauber entwerfen: Server-State, URL-State, lokaler UI-State und geteilte Stores klar trennen."
whenToUse: "Wenn eine React- oder Next.js-Anwendung unter Zustandsproblemen leidet: doppelte Daten, unnötige Renders, schwierige Synchronisation."
whenNotToUse: "Für einzelne lokale Komponenten mit einem simplen `useState` oder für nicht-React-Frontends."
tags: [react, nextjs, state-management, architecture, hooks]
tools: [react, nextjs, typescript, zustand]
triggers:
  - "Unser React-State ist ein Chaos"
  - "Wann brauche ich Context und wann einen Store?"
  - "Zu viele Re-Renders im Dashboard"
  - "Server-State und Client-State sauber trennen"
  - "Wie architektiere ich den Zustand für dieses Feature?"
examples:
  - task: "Unser Dashboard hat doppelte Daten aus Server und Client"
    context: "Next.js App Router, mehrere Tabs, React Query noch nicht eingeführt"
  - task: "Design the state architecture for a multi-step checkout"
    context: "React, Formulardaten, Warenkorb, Serverpreise, Gast-Checkout"
  - task: "Filter sollen teilbar sein und beim Neuladen erhalten bleiben"
    context: "Produktliste mit Suche, Kategorie und Sortierung"
riskLevel: low
version: "1.0.0"
author: SkillDesk
license: MIT
---
# React State Architecture

## Entscheidungsbaum

1. **Gehört der Zustand dem Server?** Daten aus der Datenbank, Preise, Berechtigungen und Listen werden nicht im Client dupliziert. Server Components, Server Actions oder eine dedizierte Server-State-Schicht (z. B. React Query) nutzen.
2. **Soll der Zustand teilbar oder wiederherstellbar sein?** Filter, Tabs, Suchbegriffe und Auswahl gehören in die URL (`searchParams`), nicht in einen globalen Store.
3. **Ist der Zustand wirklich global?** Theme, Sidebar-Zustand oder ein Warenkorb über mehrere Routen können in einen kleinen Store. Alles andere bleibt lokal in der Komponente.
4. **Abgeleitete Werte berechnen statt speichern:** Keine redundanten `useEffect`-Synchronisationen. Wenn zwei Werte immer zusammenpassen, gehören sie in eine Quelle.
5. **Grenzen ziehen:** Features in Module mit eigenem Zustand schneiden; Context nur für stabile Abhängigkeiten oder Theme, nicht als Allzweck-Store.

## Ausgabe

- Kurze Zustandstabelle: Zustand, Quelle, Lebensdauer, Konsumenten.
- Empfohlene Technik pro Zeile mit Begründung.
- Konkrete Refactoring-Schritte, beginnend mit dem grössten Problem (oft entfernte Effekte oder redundante Stores).
- Hinweise auf Performance-Fallen: breite Contexts, instabile Objekt-Referenzen, Listen ohne stabile Keys.

Halte die Lösung so einfach wie möglich. Jede neue Bibliothek muss sich gegenüber Bordmitteln und Server Components rechtfertigen.
