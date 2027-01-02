import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import path from "node:path";

const repoDir = process.env.REPO_DIR || path.resolve("repo");
const { applySecurityHeaders } = await import(pathToFileURL(path.join(repoDir, "security.mjs")).href);
const headers = new Map();
const res = {
  setHeader(name, value) { headers.set(name.toLowerCase(), String(value)); },
  removeHeader(name) { headers.delete(name.toLowerCase()); },
};
const result = applySecurityHeaders(res);
assert.equal(result, res, "middleware should return res");
const get = (name) => headers.get(name.toLowerCase()) ?? "";

assert.equal(headers.has("x-powered-by"), false, "X-Powered-By must be removed");
const csp = get("content-security-policy");
assert.ok(csp.includes("default-src 'self'"), `CSP should set default-src 'self', got ${csp}`);
assert.ok(!csp.includes("unsafe-eval"), `CSP must not allow unsafe-eval, got ${csp}`);
const hsts = get("strict-transport-security");
assert.ok(hsts.includes("max-age=") && Number(hsts.match(/max-age=(\d+)/)?.[1] ?? 0) >= 15552000, `HSTS max-age too low: ${hsts}`);
assert.equal(get("x-content-type-options").toLowerCase(), "nosniff");
const frame = get("x-frame-options").toLowerCase();
assert.ok(frame === "deny" || frame === "sameorigin", `frame protection missing, got ${frame}`);
const referrer = get("referrer-policy").toLowerCase();
assert.ok(referrer.length > 0, "Referrer-Policy should be set");
console.log("security-headers verifier: ok");
