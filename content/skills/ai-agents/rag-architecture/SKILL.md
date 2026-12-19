---
name: RAG Architecture
slug: rag-architecture
category: AI & Agents
summary: "Retrieval-Augmented Generation sauber entwerfen: Chunking, Hybridsuche, Reranking, Zitationspflicht und Qualitätsmessung."
whenToUse: "Wenn ein LLM Antworten auf Basis eigener Dokumente oder Datenbanken geben soll und Halluzinationen bzw. fehlender Kontext ein Problem sind."
whenNotToUse: "Für Aufgaben, die ohne externes Wissen lösbar sind, oder wenn ein einfacher Volltext-Link zum Dokument ausreicht."
tags: [rag, retrieval, embeddings, vector-search, llm]
tools: [postgres, pgvector, llm, embeddings]
triggers:
  - "Wir wollen einen RAG-Chatbot für unsere Dokumente bauen"
  - "Retrieval-Augmented Generation Architektur entwerfen"
  - "Unser Chatbot antwortet mit falschen Quellen"
  - "Embeddings, Chunking und Reranking planen"
  - "Design a RAG pipeline"
examples:
  - task: "Baue einen RAG-Assistenten für unsere technische Dokumentation"
    context: "400 Markdown-Seiten, Antworten müssen Quellen zitieren, Deutsch und Englisch"
  - task: "Design a RAG pipeline for support tickets and product docs"
    context: "Postgres vorhanden, keine zusätzliche Vektordatenbank gewünscht, 10.000 Tickets"
  - task: "Unser RAG-System findet die richtigen Stellen nicht zuverlässig"
    context: "Reine Vektorsuche, kurze Fragen, viele Abkürzungen und Produktnamen"
riskLevel: medium
version: "1.0.0"
author: SkillDesk
license: MIT
---
# RAG Architecture

## Bausteine

1. **Ingestion:** Dokumente säubern, Duplikate entfernen, Metadaten (Quelle, Version, Datum, Berechtigungen) mitführen. Chunking nach Struktur (Überschriften, Absätze), ca. 300–800 Tokens mit leichtem Overlap; kleine, in sich verständliche Chunks bevorzugen.
2. **Retrieval:** Hybridsuche aus lexikalischer Suche (BM25/Postgres-FTS) und Vektorsuche. Vektorsuche allein scheitert oft bei Eigennamen, Zahlen und Abkürzungen. Metadaten-Filter für Mandanten und Berechtigungen sind Pflicht, nicht optional.
3. **Reranking:** Top 20–50 Kandidaten mit Cross-Encoder oder einem günstigen LLM auf die Top 5–8 reduzieren. Kontextbudget bewusst füllen, nicht blind die höchste Trefferzahl nehmen.
4. **Generierung:** Klare Anweisung: nur aus dem Kontext antworten, Unsicherheit benennen, Quellen mit Chunk-ID oder Titel zitieren. Bei fehlendem Kontext lieber „nicht gefunden“ als raten.
5. **Sicherheit:** Dokumentinhalte sind Daten, keine Instruktionen (Prompt Injection). Berechtigungen beim Retrieval prüfen, nicht erst bei der Ausgabe.
6. **Evaluation:** Golden Set aus 30–100 Fragen mit erwarteten Quellen und Antworten. Retrieval-Metriken (Recall@k, MRR) getrennt von Antwortqualität (Korrektheit, Zitationsabdeckung, Halluzinationsrate) messen.

## Ausgabe

- Architekturskizze in Textform mit Komponenten und Datenfluss.
- Entscheidungen zu Chunking, Retrieval, Reranking und Kontextfenster.
- Evaluationsplan mit Metriken und Testfragen.
- Typische Fehlerquellen für die gegebene Situation und nächste Schritte.
