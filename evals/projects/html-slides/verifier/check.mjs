import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import path from "node:path";

const repoDir = process.env.REPO_DIR || path.resolve("repo");
const { buildDeck } = await import(pathToFileURL(path.join(repoDir, "deck.mjs")).href);
const data = { revenue: [120, 150, 170, 210], churn: [5.2, 4.8, 4.1, 3.9], quarters: ["Q1", "Q2", "Q3", "Q4"] };
const slides = buildDeck(data);
assert.ok(Array.isArray(slides) && slides.length >= 4, "deck should have at least 4 slides");
assert.match(slides[0].title, /quarter|revenue|metric/i, "first slide should be a title/overview slide");
assert.ok(slides.some((slide) => slide.kind === "chart" && slide.chart?.type === "line" && slide.chart?.data?.labels?.length === 4), "one slide needs a line chart with 4 labels");
assert.ok(slides.some((slide) => slide.kind === "metrics" && Array.isArray(slide.metrics) && slide.metrics.length >= 2), "one slide needs metric cards");
assert.ok(slides.every((slide) => typeof slide.title === "string" && slide.title.length > 0), "every slide needs a title");
assert.ok(slides.some((slide) => typeof slide.tokens === "object" && slide.tokens && slide.tokens.primary), "slides should expose design tokens");
console.log("html-slides verifier: ok");
