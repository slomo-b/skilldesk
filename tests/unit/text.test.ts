import assert from "node:assert/strict";
import { test } from "node:test";

import { analyzeQuery } from "../../src/lib/text";

function conceptsOf(text: string): string[] {
  return analyzeQuery(text).concepts;
}

test("concept detection covers office, docs, planning, OKR, image and arXiv clusters", () => {
  assert.ok(conceptsOf("Create a PowerPoint presentation with charts and speaker notes.").includes("office"));
  assert.ok(conceptsOf("Write an SOP and on-call runbook for the operations team.").includes("docs"));
  assert.ok(conceptsOf("Break the feature into an ordered task breakdown with acceptance criteria.").includes("product"));
  assert.ok(conceptsOf("Define measurable quarterly OKRs for the product team.").includes("okr"));
  assert.ok(conceptsOf("Generate a bitmap illustration for our landing page.").includes("image-generation"));
  assert.ok(conceptsOf("Search arXiv for recent preprints about evaluation.").includes("arxiv"));
});

test("debugging and performance concepts pick up their expanded vocabulary", () => {
  const debug = conceptsOf("A flaky memory leak only reproduces in CI; help me triage the root cause.");
  assert.ok(debug.includes("debugging"));
  const perf = conceptsOf("The game drops to 22 FPS; profile the frame time and find the hotspot.");
  assert.ok(perf.includes("performance"));
});

test("German queries still map to the same bilingual concepts", () => {
  const office = conceptsOf("Erstelle eine PowerPoint-Präsentation mit Diagrammen für die Quartalszahlen.");
  assert.ok(office.includes("office"));
  const debug = conceptsOf("Der Fehler tritt nur in CI auf – hilf mir, die Ursache systematisch einzugrenzen.");
  assert.ok(debug.includes("debugging"));
});

test("German domain terms map correctly and generic Modell does not trigger AI", () => {
  const excel = analyzeQuery("Baue ein Excel-Modell mit Formeln und Pivot-Tabellen.");
  assert.ok(excel.concepts.includes("office"));
  assert.equal(excel.concepts.includes("ai"), false);
  assert.ok(conceptsOf("Erzeuge eine Sprachaufnahme aus diesem Skript.").includes("ai"));
  assert.ok(conceptsOf("Erstelle einen Redaktionsplan für die nächsten drei Monate.").includes("marketing"));
  assert.ok(conceptsOf("Erstelle ein Discount-Regelwerk mit Genehmigungsgrenzen für den Vertrieb.").includes("business"));
  const review = conceptsOf("Prüfe diesen Pull Request auf Architektur, Lesbarkeit und Tests.");
  assert.ok(review.includes("code-quality"));
  assert.ok(conceptsOf("Implementiere einen Godot-4-Dialog mit Bedingungen und Verzweigungen im JSON-Format.").includes("dialogue"));
  assert.ok(conceptsOf("Erzeuge eine Sprachaufnahme aus diesem Skript.").includes("speech"));
  assert.ok(conceptsOf("Unsere Azure-Kosten sind stark gestiegen – analysiere die Ausgaben und schlage Einsparungen vor.").includes("cost"));
  assert.ok(conceptsOf("Erstelle ein wissenschaftliches Schema für das Paper ohne externe API.").includes("schematic"));
  assert.ok(conceptsOf("Unsere Unity-Charaktere verzerren beim Animieren: die Arme spießen am Gelenk.").includes("character-rigging"));
});

test("concept expansions are damped by expansion count so one concept cannot dominate", () => {
  const analysis = analyzeQuery("Fixing avatar rigging");
  assert.ok(analysis.concepts.includes("character-rigging"));
  assert.ok(analysis.expanded.length > 0);
  for (const term of analysis.terms.filter((entry) => entry.kind === "concept")) {
    assert.ok(term.weight <= 0.5 + 1e-9, `concept term ${term.term} weight ${term.weight}`);
  }
});
