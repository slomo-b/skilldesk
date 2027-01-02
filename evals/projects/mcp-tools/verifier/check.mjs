import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import path from "node:path";

const repoDir = process.env.REPO_DIR || path.resolve("repo");
const { handleRequest } = await import(pathToFileURL(path.join(repoDir, "server.mjs")).href);

const listed = handleRequest({ method: "tools/list" });
assert.equal(Array.isArray(listed.tools), true);
assert.equal(listed.tools.length, 1);
assert.equal(listed.tools[0].name, "create_ticket");
assert.equal(typeof listed.tools[0].description, "string");
assert.equal(listed.tools[0].inputSchema?.type, "object");
assert.deepEqual(listed.tools[0].inputSchema.required, ["title"]);

const invalid = handleRequest({ method: "tools/call", params: { name: "create_ticket", arguments: {} } });
assert.equal(invalid.isError, true, "missing required arguments must set isError");
assert.equal(Array.isArray(invalid.content), true);
assert.match(invalid.content[0].text, /title|required/i);

const ok = handleRequest({
  method: "tools/call",
  params: { name: "create_ticket", arguments: { title: "Login broken", priority: "high" } },
});
assert.equal(ok.isError, undefined);
assert.equal(Array.isArray(ok.content), true);
assert.match(ok.content[0].text, /created/i);

const unknown = handleRequest({ method: "tools/unknown" });
assert.equal(unknown.error.code, -32601);
console.log("mcp verifier: ok");
