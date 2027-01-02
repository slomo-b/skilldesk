export const STATE = Object.freeze({ PATROL: "patrol", CHASE: "chase", SEARCH: "search", ATTACK: "attack" });

export function nextState({ state, distance, seesPlayer, lastKnownAge = 0, attackRange = 2, loseSightSeconds = 3 }) {
  if (seesPlayer) {
    return distance <= attackRange ? STATE.ATTACK : STATE.CHASE;
  }
  if (state === STATE.CHASE || state === STATE.ATTACK) return STATE.SEARCH;
  if (state === STATE.SEARCH) {
    return lastKnownAge > loseSightSeconds ? STATE.PATROL : STATE.SEARCH;
  }
  return STATE.PATROL;
}
