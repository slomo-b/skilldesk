---
name: Responsive Layout Debugging
slug: responsive-layout-debugging
category: Web Development
summary: "Layoutfehler auf verschiedenen Bildschirmgrössen systematisch finden und mit robusten CSS-Lösungen statt Notlösungen beheben."
whenToUse: "Bei Überläufen, verschobenen Elementen, kaputten Grids, unlesbaren Texten auf Mobile oder Problemen zwischen Zoomstufen und Browsern."
whenNotToUse: "Für grundlegende Designentscheidungen ohne konkreten Fehler oder für Performance-Probleme ohne Layoutbezug."
tags: [css, responsive, layout, debugging, mobile]
tools: [chrome-devtools, css, tailwindcss]
triggers:
  - "Das Layout bricht auf dem Handy"
  - "Horizontaler Scrollbalken auf Mobile"
  - "Die Sidebar überlappt den Inhalt"
  - "Elemente sind nicht richtig ausgerichtet"
  - "Responsive CSS bug on smaller screens"
examples:
  - task: "Auf dem iPhone entsteht ein horizontaler Scrollbalken"
    context: "Tailwind CSS, breite Tabelle und ein Bild im Hero-Bereich"
  - task: "The dashboard cards overlap on tablet widths"
    context: "CSS Grid mit festen Mindestbreiten"
  - task: "Der Text in der Navigation wird bei 200% Zoom abgeschnitten"
    context: "Flexbox-Navbar mit festen Höhen"
riskLevel: low
version: "1.0.0"
author: SkillDesk
license: MIT
---
# Responsive Layout Debugging

## Vorgehen

1. **Reproduzieren:** Viewport-Breite, Zoomstufe, Browser und betroffenen Bereich notieren. Erst bei der kleinsten Breite prüfen, bei der der Fehler auftritt.
2. **Überlauf finden:** In den DevTools prüfen, welche Elemente breiter als ihr Elternteil sind (Outline/Flex-Overlay, `scrollWidth > clientWidth`). Häufige Ursachen: feste Breiten, lange unbrechbare Strings, Bilder ohne `max-width: 100%`, negative Margins, `100vw` mit Scrollbar.
3. **Layoutmodell verstehen:** Container, Achsen und Wachstumsverhalten prüfen. `min-width: 0` bei Flex-Kindern, `minmax(0, 1fr)` bei Grid, `overflow-wrap: anywhere` für lange Wörter, `aspect-ratio` für Medien.
4. **Ursache beheben, nicht Symptom:** `overflow: hidden` nur einsetzen, wenn das Abschneiden wirklich gewünscht ist. Keine magischen Pixelwerte für einen einzelnen Breakpoint.
5. **Gegenprobe:** Mobile, Tablet, Desktop, 200%-Zoom und lange Inhalte (Übersetzungen, lange Namen) prüfen.

## Ausgabe

- Ursache in einem Satz mit betroffenem Element.
- Konkreter CSS- oder Markup-Fix (kleiner Diff).
- Prüfmatrix der getesteten Viewports und ein Hinweis auf verbleibende Einschränkungen.

Wenn kein Code oder Screenshot vorliegt, bitte um das relevante Markup und die CSS-Klassen, bevor du einen Fix vorschlägst.
