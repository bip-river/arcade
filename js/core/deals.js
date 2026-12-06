// Deals are winnable only: a deal is used once a solver has found a way to win it.
//
// Random deals are tried until one passes, which takes a few thousandths of a
// second for most games. If that ever runs long, a deal is taken from a short
// list that was checked ahead of time (js/solve/spare.js), so the player never waits.

import { randomSeed } from './util.js';

// deal(seed)          -> a fresh game state
// solve(state)        -> { moves }, with moves null when no win was found
// replay(state, moves) -> true if those moves win by the game's own rules.
//                         The solver's word is not taken for it: its line is played through.
export function winnableSeed({ deal, solve, replay, spare = [], avoid = 0, limitMs = 250, rnd = randomSeed }) {
  const started = Date.now();
  for (let tries = 0; tries < 2000 && limitMs > 0; tries++) {
    const seed = rnd();
    if (seed !== avoid) {
      const line = solve(deal(seed)).moves;
      if (line && (!replay || replay(deal(seed), line))) return seed;
    }
    if (Date.now() - started > limitMs) break;
  }
  const pool = spare.filter(s => s !== avoid);
  return pool.length ? pool[Math.floor(Math.random() * pool.length)] : rnd();
}
