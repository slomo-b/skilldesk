export const STATE = Object.freeze({ PATROL: "patrol", CHASE: "chase", SEARCH: "search", ATTACK: "attack" });

export function nextState({ state, distance, seesPlayer, lastKnownAge = 0, attackRange = 2, loseSightSeconds = 3 }) {
  // BUG: stays in CHASE forever after losing sight and ignores attackRange
  if (seesPlayer) return STATE.CHASE;
  if (state === STATE.CHASE) return STATE.CHASE;
  return state;
}
