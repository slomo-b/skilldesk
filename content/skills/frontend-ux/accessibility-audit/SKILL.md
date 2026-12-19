---
name: Accessibility Audit
slug: accessibility-audit
category: Web Development
summary: "Web-Oberflächen systematisch auf WCAG-2.2-Barrieren prüfen – Tastatur, Screenreader, Kontrast, Formulare und dynamische Inhalte."
whenToUse: "Vor einem Release, bei Beschwerden zur Bedienbarkeit oder wenn Barrierefreiheit (WCAG 2.2 AA, EN 301 549) nachgewiesen werden muss."
whenNotToUse: "Für rein visuelle Designkritik ohne Barrierefreiheitsbezug oder für native Apps ohne Web-Bezug."
tags: [accessibility, a11y, wcag, audit, inclusive-design]
tools: [axe, lighthouse, screenreader, browser-devtools]
triggers:
  - "Barrierefreiheit unserer Website prüfen"
  - "WCAG-Audit für das neue Formular"
  - "Ist unsere App mit der Tastatur bedienbar?"
  - "Screenreader-Probleme finden"
  - "Accessibility review before launch"
examples:
  - task: "Prüfe unseren Buchungsprozess auf WCAG-2.2-AA-Barrieren"
    context: "Mehrstufiges Formular mit Dialog, React, Fokusmanagement unklar"
  - task: "Run an accessibility audit of our dashboard navigation"
    context: "Sidebar mit aufklappbaren Menüs und Icons"
  - task: "Warum funktioniert der Modal-Dialog mit der Tastatur nicht?"
    context: "Eigenbau-Dialog mit Overlay, Fokus bleibt im Hintergrund"
riskLevel: low
version: "1.0.0"
author: SkillDesk
license: MIT
---
# Accessibility Audit

## Prüfbereiche (WCAG 2.2 AA)

1. **Wahrnehmbar:** Textalternativen für Bilder, Untertitel für Videos, Kontrast von Text (4.5:1) und Bedienelementen (3:1), nicht nur Farbe als Informationsträger.
2. **Bedienbar:** Vollständige Tastaturbedienung, sichtbarer Fokus, sinnvolle Reihenfolge, keine Fokusfalle, überspringbare Blöcke, Ziele ausreichend gross.
3. **Verständlich:** Seitensprache, klare Fehlermeldungen mit Bezug zum Feld, konsistente Navigation und Beschriftungen.
4. **Robust:** Korrekte HTML-Semantik, sinnvolle ARIA-Rollen nur bei Bedarf, Statusmeldungen über `aria-live`, Namen/Rollen/Werte für Custom-Widgets.
5. **Dynamische Inhalte:** Dialoge, Menüs, Autocomplete, Fehlerzusammenfassungen, Laden und Seitenwechsel mit Screenreader und Tastatur prüfen.

## Vorgehen

- Zuerst automatisiert scannen (z. B. axe, Lighthouse), dann manuell mit Tastatur und Screenreader prüfen. Automatische Tools finden nur einen Teil der Probleme.
- Jedes Finding enthält: Ort, WCAG-Kriterium, Schweregrad, beobachtetes Verhalten, erwartetes Verhalten und konkreten Fix.
- Trenne bestätigte Probleme von Vermutungen, die noch manuell geprüft werden müssen.

## Ausgabe

Kurze Zusammenfassung mit Anzahl Findings nach Schweregrad, priorisierte Tabelle (kritisch → gering) und ein Umsetzungsplan für die nächsten ein bis zwei Sprints. Nenne am Ende, welche Prüfungen nicht möglich waren.
