---
name: Legacy Refactoring
slug: legacy-refactoring
category: Software Engineering
summary: "Schrittweises Umstrukturieren von schwer wartbarem Code mit Sicherheitsnetz, kleinen Commits und messbarer Verbesserung."
whenToUse: "Wenn alter Code schwer verständlich, schlecht testbar oder riskant für Änderungen ist und die Funktionsweise erhalten bleiben muss."
whenNotToUse: "Wenn eine komplette Neuentwicklung günstiger ist, akute Produktionsfehler Vorrang haben oder keine Tests bzw. Spezifikation existieren."
tags: [refactoring, legacy, maintainability, clean-code]
tools: [git, tests, static-analysis]
triggers:
  - "Der Legacy-Code ist kaum wartbar"
  - "Wir müssen diese alte Funktion umbauen"
  - "Refactoring ohne das Verhalten zu ändern"
  - "Technische Schulden in diesem Modul abbauen"
  - "Wie mache ich diesen Spaghetti-Code sicherer?"
examples:
  - task: "Refaktoriere den 900-Zeilen-Service für Rechnungsstellung in kleinere Module"
    context: "TypeScript, kaum Tests, Verhalten muss exakt gleich bleiben"
  - task: "We want to clean up this legacy module before adding a new feature"
    context: "PHP-Legacy-Anwendung mit indirekten Datenbankzugriffen"
  - task: "Plane ein sicheres Refactoring der Authentifizierungslogik"
    context: "Kritischer Pfad, rollback-fähig, Team hat wenig Zeit"
riskLevel: medium
version: "1.0.0"
author: SkillDesk
license: MIT
---
# Legacy Refactoring

## Prinzipien

- **Verhalten erhalten:** Refactoring ändert keine beobachtbare Funktionalität. Feature-Arbeit und Umstrukturierung werden getrennt.
- **Kleine Schritte:** Jeder Schritt ist lauffähig, testbar und einzeln committbar.
- **Sicherheitsnetz zuerst:** Charakterisierungstests oder zumindest klare Ein-/Ausgabe-Beispiele festhalten, bevor Code bewegt wird.
- **Keine grossen Big-Bang-Umbauten**, wenn der Nutzen nicht eindeutig belegt ist.

## Vorgehen

1. **Risiko und Ziel klären:** Was ist teuer an dem Code? Welche Änderungen sollen künftig leichter werden? Welche Bereiche bleiben unangetastet?
2. **Ist-Zustand absichern:** Kritische Pfade, Seiteneffekte und versteckte Abhängigkeiten auflisten. Fehlende Tests als erstes ergänzen.
3. **Nahtstellen finden:** Reine Berechnungen von I/O trennen, Abhängigkeiten explizit übergeben, Duplikate nur bei echter Gleichheit zusammenführen.
4. **Schrittplan:** Drei bis sieben Etappen mit klarem Erfolgskriterium, jeweils mit Rückfalloption.
5. **Abschluss:** Metrik nennen, die sich verbessert hat (z. B. Zyklomatik, Dateigrösse, Testzeit, Anzahl Seiteneffekte).

## Ausgabe

Liefere einen kurzen Refactoring-Plan als Tabelle (Schritt, Änderung, Absicherung, Rückfall) und beginne danach mit dem ersten kleinen, konkreten Diff. Nenne ausdrücklich, was bewusst nicht geändert wird.
