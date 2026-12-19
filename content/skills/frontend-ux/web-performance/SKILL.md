---
name: Web Performance Optimization
slug: web-performance
category: Web Development
summary: "Ladezeiten und Core Web Vitals mit Messwerten verbessern – vom Bundle über Bilder und Fonts bis zu Rendering und Caching."
whenToUse: "Wenn eine Website langsam lädt, Core Web Vitals schlecht sind oder vor einem Launch die Performance geprüft werden soll."
whenNotToUse: "Für reine Server- oder Datenbankoptimierung ohne Browser-Bezug oder wenn keine Messwerte oder Zielwerte genannt werden können."
tags: [performance, core-web-vitals, lighthouse, frontend, optimization]
tools: [lighthouse, chrome-devtools, webpack-bundle-analyzer, nextjs]
triggers:
  - "Die Seite lädt zu langsam"
  - "Core Web Vitals sind schlecht"
  - "LCP und CLS optimieren"
  - "Warum ist das JavaScript-Bundle so gross?"
  - "Improve web performance for our landing page"
examples:
  - task: "Unsere Startseite hat einen LCP von 4,2 Sekunden auf Mobile"
    context: "Next.js, grosses Hero-Bild, viele Third-Party-Skripte"
  - task: "Reduce the JavaScript bundle size of our dashboard"
    context: "React, mehrere schwere Chart- und Editor-Bibliotheken"
  - task: "Die Produktliste springt beim Laden stark (hoher CLS)"
    context: "Bilder ohne feste Dimensionen, nachgeladene Filterleiste"
riskLevel: low
version: "1.0.0"
author: SkillDesk
license: MIT
---
# Web Performance Optimization

## Vorgehen

1. **Messen statt raten:** Zielwert, Gerätetyp und Metrik festlegen (LCP < 2.5 s, INP < 200 ms, CLS < 0.1). Vorher-/Nachher-Messung mit Lighthouse oder Felddaten (RUM) planen.
2. **Engpass identifizieren:** Netzwerk-Wasserfall, Main-Thread-Arbeit, Rendering und Layout-Shifts getrennt betrachten. Die eine grösste Ursache zuerst angehen.
3. **Typische Hebel prüfen:**
   - **Bilder:** richtige Grösse, moderne Formate (AVIF/WebP), `srcset`, Priorität für LCP-Bild, feste Dimensionen.
   - **JavaScript:** Code-Splitting, unnötige Client-Komponenten und Bibliotheken entfernen, Drittanbieter verzögern.
   - **Fonts:** lokale Auslieferung, `font-display: swap`, Preload nur für kritische Schriften.
   - **Server/Caching:** Cache-Header, CDN, Streaming, Datenbankabfragen mit Wasserfall vermeiden.
   - **Interaktion:** lange Tasks aufteilen, teure Listen virtualisieren, Eingaben entprellen.
4. **Priorisieren:** Aufwand, erwartete Wirkung und Risiko pro Massnahme bewerten. Keine Micro-Optimierungen vor dem grossen Hebel.

## Ausgabe

- Messwerte und vermutete Hauptursache mit Belegen.
- Priorisierte Massnahmenliste mit erwarteter Wirkung und Aufwand.
- Konkrete Code- oder Konfigurationsänderungen für die Top 3.
- Messplan, um den Erfolg nach dem Deployment zu überprüfen.
