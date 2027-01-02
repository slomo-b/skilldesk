import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";

const repoDir = process.env.REPO_DIR || path.resolve("repo");
const html = readFileSync(path.join(repoDir, "landing.html"), "utf8");
assert.match(html, /<meta[^>]+name=["']description["'][^>]+content=["'][^"']{40,}["']/i, "missing meaningful meta description");
assert.match(html, /<link[^>]+rel=["']canonical["'][^>]+href=["']https?:\/\//i, "missing canonical URL");
assert.match(html, /<meta[^>]+property=["']og:title["']/i, "missing Open Graph title");
assert.match(html, /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/i, "missing JSON-LD script");
const jsonLdMatch = html.match(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/i);
const jsonLd = JSON.parse(jsonLdMatch[1]);
assert.equal(jsonLd["@context"], "https://schema.org");
assert.ok(["SoftwareApplication", "Organization", "Product"].includes(jsonLd["@type"]), `unexpected schema type ${jsonLd["@type"]}`);
assert.ok(jsonLd.name && jsonLd.description, "schema needs name and description");
console.log("seo-landing verifier: ok");
