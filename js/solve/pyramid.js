// Pyramid: can this deal be cleared? Tries every line of play, remembering the
// positions it has already ruled out. Returns the moves of a winning line, or
// null if there is none (or if it gave up: see `gaveUp` on the result object).

import { rankOf } from '../core/cards.js';

const SLOTS = 28;
const rowOf = k => Math.floor((Math.sqrt(8 * k + 1) - 1) / 2);

// result: { moves } when a win was found, otherwise { moves: null, gaveUp }
export function solvePyramid(S, { nodes = 400000, redeals = 2 } = {}) {
  const P = S.piles;
  const rank = [];
  let mask = 0;
  for (let k = 0; k < SLOTS; k++) {
    const p = P['p' + k];
    rank[k] = p.length ? rankOf(p[0]) : 0;
    if (p.length) mask |= 1 << k;
  }
  // The stock, draw and waste cards in the order they come round, numbered 0 up.
  // Waste cards are those before `cur`; the draw card, if any, is at `cur`; the stock is after.
  const seq = [...P.waste, ...P.draw, ...[...P.stock].reverse()].map(rankOf);
  const n = seq.length;
  let alive = n >= 31 ? -1 : (1 << n) - 1;
  let cur = P.waste.length, hasDraw = P.draw.length ? 1 : 0, passes = S.passes;

  const next = (from, bits) => { for (let i = from; i < n; i++) if (bits & (1 << i)) return i; return n; };
  const prev = (from, bits) => { for (let i = from; i >= 0; i--) if (bits & (1 << i)) return i; return -1; };
  const free = (m, k) => {
    if (!(m & (1 << k))) return false;
    const r = rowOf(k);
    if (r === 6) return true;
    const below = k + r + 1;
    return !(m & (1 << below)) && !(m & (1 << (below + 1)));
  };

  const seen = new Set();
  const path = [];
  let count = 0, gaveUp = false;

  function search() {
    if (mask === 0) return true;
    if (++count > nodes) { gaveUp = true; return false; }
    if (!hasDraw) cur = next(cur, alive);
    const key = mask * 16777216 + (alive >>> 0) + ':' + (cur * 6 + hasDraw * 3 + passes);
    if (seen.has(key)) return false;
    seen.add(key);

    const waste = prev(cur - 1, alive);
    // the cards that can be picked up right now: [where, rank]
    const open = [];
    for (let k = 0; k < SLOTS; k++) if (free(mask, k)) open.push([k, rank[k]]);
    if (hasDraw) open.push([-1, seq[cur]]);
    if (waste >= 0) open.push([-2, seq[waste]]);

    const save = [mask, alive, cur, hasDraw, passes];
    const restore = () => { [mask, alive, cur, hasDraw, passes] = save; };
    const take = where => {
      if (where >= 0) mask &= ~(1 << where);
      else if (where === -1) { alive &= ~(1 << cur); hasDraw = 0; }
      else alive &= ~(1 << waste);
    };
    const name = where => (where >= 0 ? 'p' + where : where === -1 ? 'draw' : 'waste');
    const attempt = (move, act) => {
      act(); path.push(move);
      if (search()) return true;
      path.pop(); restore();
      return false;
    };

    // A king costs nothing to remove, so it always goes first and nothing else is tried.
    for (const [where, r] of open) {
      if (r === 13) return attempt({ remove: [name(where)] }, () => take(where));
    }
    // Pairs: two pyramid cards first, then one with the draw or waste card.
    const pairs = [];
    for (let i = 0; i < open.length; i++) for (let j = i + 1; j < open.length; j++) {
      if (open[i][1] + open[j][1] === 13) pairs.push([open[i][0], open[j][0]]);
    }
    const weight = ([a, b]) => (a >= 0 ? 0 : 1) + (b >= 0 ? 0 : 1);
    pairs.sort((x, y) => weight(x) - weight(y));
    for (const [a, b] of pairs) {
      if (weight([a, b]) === 2) continue;      // draw with waste: tried after turning
      if (attempt({ remove: [name(a), name(b)] }, () => { take(a); take(b); })) return true;
      if (gaveUp) return false;
    }
    // Turn the stock.
    const stockFrom = hasDraw ? cur + 1 : cur;
    const coming = next(stockFrom, alive);
    if (coming < n) {
      if (attempt({ turn: true }, () => { cur = coming; hasDraw = 1; })) return true;
    } else if (passes < redeals && alive !== 0) {
      if (attempt({ turn: true }, () => { passes++; cur = next(0, alive); hasDraw = 1; })) return true;
    }
    if (gaveUp) return false;
    for (const [a, b] of pairs) {
      if (weight([a, b]) !== 2) continue;
      if (attempt({ remove: [name(a), name(b)] }, () => { take(a); take(b); })) return true;
      if (gaveUp) return false;
    }
    return false;
  }

  const won = search();
  return won ? { moves: path.slice(), nodes: count } : { moves: null, gaveUp, nodes: count };
}
