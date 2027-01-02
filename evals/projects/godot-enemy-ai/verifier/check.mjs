import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import path from "node:path";

const repoDir = process.env.REPO_DIR || path.resolve("repo");
const { nextState, STATE } = await import(pathToFileURL(path.join(repoDir, "enemy.mjs")).href);

// sees the player within attack range -> attack
assert.equal(nextState({ state: STATE.PATROL, distance: 1.5, seesPlayer: true }), STATE.ATTACK);
// sees the player further away -> chase
assert.equal(nextState({ state: STATE.PATROL, distance: 8, seesPlayer: true }), STATE.CHASE);
// lost sight while chasing -> search last known position
assert.equal(nextState({ state: STATE.CHASE, distance: 8, seesPlayer: false, lastKnownAge: 1 }), STATE.SEARCH);
// lost sight and searched long enough -> return to patrol
assert.equal(nextState({ state: STATE.SEARCH, distance: 8, seesPlayer: false, lastKnownAge: 4 }), STATE.PATROL);
// still fresh last known position -> keep searching
assert.equal(nextState({ state: STATE.SEARCH, distance: 8, seesPlayer: false, lastKnownAge: 1 }), STATE.SEARCH);
// attacking then losing sight -> search
assert.equal(nextState({ state: STATE.ATTACK, distance: 8, seesPlayer: false, lastKnownAge: 1 }), STATE.SEARCH);
// patrol stays patrol when nothing is seen
assert.equal(nextState({ state: STATE.PATROL, distance: 8, seesPlayer: false }), STATE.PATROL);
console.log("enemy verifier: ok");
