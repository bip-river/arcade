// Deals are plain shuffles. The one exception: a deal the app can prove hopeless on the
// spot is passed over. Everything else is dealt, winnable or not, so the deals are
// neither made easy nor known to be lost before a card is played.

import { randomSeed } from './util.js';

// deal(seed)      -> a fresh game state
// hopeless(state) -> true only when it is certain the deal cannot be won
// The check is given a moment (limitMs). If that runs out, the next shuffle is dealt unchecked.
export function dealSeed({ deal, hopeless, avoid = 0, limitMs = 150, rnd = randomSeed }) {
  const started = Date.now();
  for (let tries = 0; tries < 500; tries++) {
    const seed = rnd();
    if (seed === avoid) continue;
    if (Date.now() - started > limitMs || !hopeless(deal(seed))) return seed;
  }
  return rnd();
}
