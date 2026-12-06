// Golf: can every column be cleared? Tries every line of play, remembering the
// positions it has already ruled out. Returns the moves of a winning line, or null.

import { rankOf } from '../core/cards.js';

const T = ['t0', 't1', 't2', 't3', 't4', 't5', 't6'];   // pile names, as in games/golf.js

// result: { moves } when a win was found, otherwise { moves: null, gaveUp }
export function solveGolf(S, { nodes = 2000000 } = {}) {
  const P = S.piles, wrap = !!S.wrap;
  const cols = T.map(t => P[t].map(rankOf));
  const h = cols.map(c => c.length);
  const stock = [...P.stock].reverse().map(rankOf);   // in the order they will be turned
  const fits = (a, onto) => {
    const d = Math.abs(a - onto);
    if (wrap) return d === 1 || d === 12;
    return onto !== 13 && d === 1;
  };
  // For the same columns and the same card showing, having turned fewer stock cards
  // is never worse. So each such position needs trying only once, at its fewest turns.
  const failedAt = new Map();
  const path = [];
  let count = 0, gaveUp = false;

  function search(turned, top) {
    let left = 0, key = 0;
    for (let c = 0; c < 7; c++) { left += h[c]; key = key * 8 + h[c]; }
    if (left === 0) return true;
    if (++count > nodes) { gaveUp = true; return false; }
    key = key * 16 + top;
    const before = failedAt.get(key);
    if (before !== undefined && before <= turned) return false;
    failedAt.set(key, turned);
    for (let c = 0; c < 7; c++) {
      if (!h[c]) continue;
      const r = cols[c][h[c] - 1];
      if (!fits(r, top)) continue;
      h[c]--; path.push({ play: T[c] });
      if (search(turned, r)) return true;
      path.pop(); h[c]++;
      if (gaveUp) return false;
    }
    if (turned < stock.length) {
      path.push({ turn: true });
      if (search(turned + 1, stock[turned])) return true;
      path.pop();
    }
    return false;
  }

  const won = search(0, rankOf(P.waste[P.waste.length - 1]));
  return won ? { moves: path.slice(), nodes: count } : { moves: null, gaveUp, nodes: count };
}
