---
name: Design System Audit
slug: design-system-audit
category: Web Development
summary: "Bestehende UI auf inkonsistente Tokens, Komponenten und Muster prüfen und einen priorisierten Konsolidierungsplan erstellen."
whenToUse: "Wenn eine Anwendung über Jahre gewachsen ist, viele ähnliche Komponenten existieren oder ein Designsystem eingeführt werden soll."
whenNotToUse: "Für Greenfield-Designsysteme von null oder für einzelne Pixelkorrekturen ohne systemischen Zusammenhang."
tags: [design-system, ui, audit, consistency, tokens]
tools: [figma, tailwindcss, storybook]
triggers:
  - "Unsere UI ist inkonsistent"
  - "Audit für das Designsystem machen"
  - "Design-Tokens und Komponenten vereinheitlichen"
  - "Wie viele Button-Varianten haben wir eigentlich?"
  - "Find inconsistencies in our component library"
examples:
  - task: "Prüfe unsere App auf inkonsistente Buttons, Abstände und Farben"
    context: "Next.js mit Tailwind, 40+ Seiten, mehrere Teams"
  - task: "Audit our design system before we onboard two new developers"
    context: "React-Komponentenbibliothek ohne Dokumentation"
  - task: "Erstelle einen Plan zur Einführung von Design-Tokens"
    context: "Bestehende CSS-Variablen und Tailwind-Klassen gemischt"
riskLevel: low
version: "1.0.0"
author: SkillDesk
license: MIT
---
# Design System Audit

## Prüfbereiche

1. **Farben und Kontrast:** Tatsächlich verwendete Farbwerte sammeln, Dubletten zusammenführen, semantische Rollen definieren (Fläche, Text, Akzent, Gefahr, Erfolg).
2. **Typografie:** Grössen, Zeilenhöhen und Schriftschnitte auf eine kleine Skala reduzieren.
3. **Abstände und Radien:** Wiederkehrende Werte erkennen; grosszügige Skala statt vieler Einzelwerte.
4. **Komponenten:** Varianten von Buttons, Inputs, Cards, Dialogen und Badges vergleichen. Abweichungen nur dort vereinheitlichen, wo sie keinen Nutzerwert haben.
5. **Interaktionsmuster:** Fokus, Hover, Fehler, Laden und Leerzustände über Screens hinweg prüfen.
6. **Barrierefreiheit:** Kontraste, Fokusreihenfolge und Semantik als Teil des Audits erfassen, nicht als Nachgedanken.

## Ausgabe

- **Inventar:** Grösste Abweichungen mit Häufigkeit und Beispiel-Screens.
- **Token-Vorschlag:** Kompakte Tabellen für Farben, Typografie, Abstände und Radien.
- **Migrationsplan:** Drei Etappen – zuerst Tokens, dann die drei häufigsten Komponenten, danach seltene Sonderfälle.
- **Aufwand/Risiko:** Grobe Einschätzung pro Etappe und was bewusst nicht angefasst wird.

Bewerte nicht nach persönlichem Geschmack. Jede Empfehlung braucht einen konkreten Nutzen: weniger Fehler, schnellere Entwicklung oder bessere Zugänglichkeit.
