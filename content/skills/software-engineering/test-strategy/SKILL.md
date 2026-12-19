---
name: Test Strategy
slug: test-strategy
category: Software Engineering
summary: "Testpyramide, Risikofokus und konkrete Testfälle für ein Feature oder System festlegen – pragmatisch und wartbar."
whenToUse: "Vor oder während der Entwicklung eines Features, wenn unklar ist, was und auf welcher Ebene getestet werden soll."
whenNotToUse: "Für das reine Schreiben einzelner Unit-Tests, wenn Strategie und Testfälle bereits feststehen."
tags: [testing, qa, test-strategy, quality]
tools: [vitest, jest, playwright, pytest]
triggers:
  - "Welche Tests brauchen wir für dieses Feature?"
  - "Teststrategie für das neue Modul"
  - "Wie sichern wir das Release ab?"
  - "Wir haben zu wenige oder die falschen Tests"
  - "Plane Unit-, Integrations- und E2E-Tests"
examples:
  - task: "Erstelle eine Teststrategie für unseren neuen Buchungsflow"
    context: "Next.js, Stripe, Postgres, kleines Team, Release in zwei Wochen"
  - task: "Design a pragmatic test plan for the notification service"
    context: "Queue-basiert, mehrere Provider, hohe Ausfallkosten"
  - task: "Welche Regressionstests fehlen nach diesem Bug?"
    context: "Preisberechnung war bei Rabattcodes falsch"
riskLevel: low
version: "1.0.0"
author: SkillDesk
license: MIT
---
# Test Strategy

## Vorgehen

1. **Risiko zuerst:** Die drei bis fünf kritischsten Fehlerszenarien benennen (Datenverlust, falsche Abrechnung, Sicherheitsumgehung, Ausfall). Weniger kritische Pfade werden nicht übergetestet.
2. **Ebenen wählen:** Unit-Tests für Geschäftslogik und Grenzfälle, Integrations-Tests für Datenbank, Queue und externe Adapter, wenige E2E-Tests für die wichtigsten Nutzerflüsse. Test-Doubles nur an echten Systemgrenzen.
3. **Konkrete Fälle:** Für jeden Risikobereich normalen Ablauf, Grenzwerte, Fehlerfälle, Wiederholung/Idempotenz und Berechtigungen nennen.
4. **Testdaten:** Deterministische Fixtures, isolierte Datenbank oder Transaktionen, keine Abhängigkeit von produktiven Diensten.
5. **Aufwand begrenzen:** Tests streichen, die nur Implementierungsdetails spiegeln. Flaky Tests sind ein Bug und werden repariert oder entfernt.

## Ausgabe

- **Testmatrix:** Bereich, Risiko, Testebene, konkreter Fall, Priorität (P0–P2).
- **Empfohlene Tools** passend zum vorhandenen Stack.
- **Definition of Done:** Welche Tests müssen vor dem Merge grün sein?
- **Nächster konkreter Test**, den das Team zuerst schreiben sollte, inklusive Arrange-Act-Assert-Skizze.

Halte die Empfehlung klein genug, dass sie im aktuellen Team tatsächlich gepflegt werden kann.
