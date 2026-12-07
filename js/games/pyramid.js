// Pyramid: remove pairs that add up to thirteen. Kings go on their own.

import { CardGame, columns } from '../core/cardgame.js';
import { mk, rankOf, faceUp, faceDown, freshDeck } from '../core/cards.js';
import { shuffle, mulberry32, fmtTime } from '../core/util.js';
import { sound } from '../core/sound.js';
import { dealSeed } from '../core/deals.js';
import { solvePyramid } from '../solve/pyramid.js';
import { cardIds, cardCode } from '../guides/index.js';

export const SLOTS = 28;
export const REDEALS = 2;
const pid = k => 'p' + k;
export const rowOf = k => Math.floor((Math.sqrt(8 * k + 1) - 1) / 2);

export function dealPyramid(seed) {
  const deck = shuffle(freshDeck(), mulberry32(seed));
  const piles = { stock: [], draw: [], waste: [], out: [] };
  for (let k = 0; k < SLOTS; k++) piles[pid(k)] = [mk(deck.pop(), true)];
  while (deck.length) piles.stock.push(mk(deck.pop(), false));
  piles.draw.push(faceUp(piles.stock.pop()));
  return { piles, seed, passes: 0, moves: 0, time: 0, won: false, counted: false };
}

// The solver, wired to this game: used for hints, by the tests and by the tools.
export const winnable = () => ({
  deal: dealPyramid,
  solve: S => solvePyramid(S, { nodes: 15000, redeals: REDEALS }),
  replay,
});

// A pyramid card can only be paired with a card that is neither above it nor below it
// (one of those two would have to go first, and cannot). If every card left that could
// pair with it sits above or below it, that card can never be removed. True at the deal
// or at any point in play; cards still in the stock or waste count as able to pair.
export function stuckCard(P) {
  const where = k => { const r = rowOf(k); return [r, k - r * (r + 1) / 2]; };
  const inLine = (a, b) => {                       // is b above or below a?
    const [ra, ca] = where(a), [rb, cb] = where(b);
    if (rb < ra) return cb >= ca - (ra - rb) && cb <= ca;
    if (rb > ra) return cb >= ca && cb <= ca + (rb - ra);
    return false;
  };
  const loose = new Set();                         // ranks still in the stock or waste
  for (const pile of ['stock', 'draw', 'waste']) for (const v of P[pile]) loose.add(rankOf(v));
  for (let k = 0; k < SLOTS; k++) {
    if (!P[pid(k)].length) continue;
    const r = topRank(P, pid(k));
    if (r === 13 || loose.has(13 - r)) continue;
    let free = false;
    for (let j = 0; j < SLOTS && !free; j++) {
      if (j !== k && P[pid(j)].length && topRank(P, pid(j)) === 13 - r && !inLine(k, j)) free = true;
    }
    if (!free) return true;
  }
  return false;
}

// True only when a fresh deal is certain to be unwinnable (see core/deals.js).
export function hopeless(S) {
  if (stuckCard(S.piles)) return true;
  const r = solvePyramid(S, { nodes: 12000, redeals: REDEALS });
  return !r.moves && !r.gaveUp;
}

// A pyramid card is free when both cards resting on it are gone.
export function exposed(P, k) {
  if (!P[pid(k)].length) return false;
  const r = rowOf(k);
  if (r === 6) return true;
  const below = k + r + 1;
  return !P[pid(below)].length && !P[pid(below + 1)].length;
}

export function available(P, pile) {
  if (pile === 'draw' || pile === 'waste') return P[pile].length > 0;
  if (pile[0] === 'p') return exposed(P, +pile.slice(1));
  return false;
}

export function freePiles(P) {
  const out = [];
  for (let k = 0; k < SLOTS; k++) if (exposed(P, k)) out.push(pid(k));
  if (P.draw.length) out.push('draw');
  if (P.waste.length) out.push('waste');
  return out;
}

const topRank = (P, pile) => rankOf(P[pile][P[pile].length - 1]);

export function hasPair(P) {
  const ranks = freePiles(P).map(p => topRank(P, p));
  for (let i = 0; i < ranks.length; i++) {
    if (ranks[i] === 13) return true;
    for (let j = i + 1; j < ranks.length; j++) if (ranks[i] + ranks[j] === 13) return true;
  }
  return false;
}

export const left = P => { let n = 0; for (let k = 0; k < SLOTS; k++) n += P[pid(k)].length; return n; };

// Turn the next stock card; when the stock is spent, gather the waste and go again.
export function turn(S) {
  const P = S.piles;
  if (!P.stock.length) {
    if (S.passes >= REDEALS || (!P.draw.length && !P.waste.length)) return false;
    const all = [...P.waste, ...P.draw];
    P.waste = []; P.draw = [];
    P.stock = all.reverse().map(faceDown);
    S.passes++;
  } else if (P.draw.length) {
    P.waste.push(P.draw.pop());
  }
  P.draw.push(faceUp(P.stock.pop()));
  return true;
}

// Plays a solver's line through the rules above, and says whether it clears the pyramid.
// A move is { turn: true } or { remove: [pile] } for a king, { remove: [pile, pile] } for a pair.
export function replay(S, moves) {
  const P = S.piles;
  for (const m of moves) {
    if (m.turn) { if (!turn(S)) return false; continue; }
    const piles = m.remove;
    if (!Array.isArray(piles) || !piles.length || piles.length > 2) return false;
    if (piles.length === 2 && piles[0] === piles[1]) return false;
    if (!piles.every(p => available(P, p))) return false;
    if (piles.reduce((sum, p) => sum + topRank(P, p), 0) !== 13) return false;
    for (const p of piles) P.out.push(P[p].pop());
  }
  return left(P) === 0;
}

// A move that can be made: a king, a pair, or the next stock card.
export function anyMove(S) {
  const P = S.piles, free = freePiles(P);
  for (const a of free) if (topRank(P, a) === 13) return { remove: [a] };
  for (let i = 0; i < free.length; i++) for (let j = i + 1; j < free.length; j++) {
    if (topRank(P, free[i]) + topRank(P, free[j]) === 13) return { remove: [free[i], free[j]] };
  }
  if (P.stock.length || (S.passes < REDEALS && (P.draw.length || P.waste.length))) return { turn: true };
  return null;
}

// What to suggest from here: see hintFor in klondike.js for the kinds.
export function hintFor(S, plan = null) {
  if (left(S.piles) === 0) return { kind: 'none' };
  for (const line of [plan, plan && plan.slice(1)]) {
    if (line && line.length && replay(JSON.parse(JSON.stringify(S)), line)) return { kind: 'win', move: line[0], line };
  }
  if (stuckCard(S.piles)) return { kind: 'lost', move: anyMove(S) };
  const r = solvePyramid(S, { nodes: 80000, redeals: REDEALS });
  if (r.moves && r.moves.length) return { kind: 'win', move: r.moves[0], line: r.moves };
  return { kind: r.gaveUp ? 'any' : 'lost', move: anyMove(S) };
}

// Can the pyramid still be cleared from here? 'win', 'lost', or 'unknown' if the search
// ran out of room. Lessons ask this after every move.
export function verdict(S, nodes = 2000000) {
  if (left(S.piles) === 0) return 'win';
  if (stuckCard(S.piles)) return 'lost';
  const r = solvePyramid(S, { nodes, redeals: REDEALS });
  return r.moves ? 'win' : r.gaveUp ? 'unknown' : 'lost';
}

// A lesson's position (js/guides/pyramid.js) as a state.
export function lessonPosition(L) {
  const ids = t => (t ? cardIds(t) : []);
  const piles = { stock: ids(L.stock).map(id => mk(id, false)), draw: ids(L.draw).map(id => mk(id, true)), waste: ids(L.waste).map(id => mk(id, true)), out: [] };
  L.pyr.trim().split(/\s+/).forEach((c, k) => { piles[pid(k)] = c === '--' ? [] : [mk(cardIds(c)[0], true)]; });
  return { piles, seed: 0, passes: L.passes || 0 };
}

const RECYCLE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12a7 7 0 0 1 12-4.9M19 12a7 7 0 0 1-12 4.9" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M17.6 3.2v4.4h-4.4M6.4 20.8v-4.4h4.4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

export default class Pyramid extends CardGame {
  get rules() {
    return 'Clear the pyramid by removing pairs of cards that add up to 13. Aces count 1, jacks 11, queens 12; kings count 13 and go on their own. A pyramid card is free once both cards resting on it are gone. Tap two free cards to pair them. Tap the stock to turn the next card; the turned card and the top of the waste pile can both be used. You get two redeals. Deals are plain shuffles, so some cannot be cleared; only a deal that is certain to be hopeless from the start is passed over. Hint shows a move on a winning line when there is one.';
  }

  deal(opts) { return dealPyramid(opts.seed || dealSeed({ deal: dealPyramid, hopeless, avoid: this.state ? this.state.seed : 0 })); }

  layout(W, H) {
    const g = columns(W, H, 7, { rowsTall: 5.6 });
    const { cw, ch, gap } = g;
    const step = cw + gap, lap = Math.round(ch * 0.5);
    const cx = W / 2, y0 = g.pad + 2;
    const piles = {};
    for (let k = 0; k < SLOTS; k++) {
      const r = rowOf(k), c = k - (r * (r + 1)) / 2;
      piles[pid(k)] = { x: Math.round(cx + (c - r / 2) * step - cw / 2), y: y0 + r * lap, fan: 'none', z: r * 10 };
    }
    // Keep the stock within thumb reach on a tall phone, but never under the pyramid.
    const yb = Math.min(Math.max(y0 + 6 * lap + ch + Math.round(ch * 0.3), Math.round(H * 0.6)), H - ch - g.pad - 18);
    const sx = Math.round(cx - step * 1.5 - cw / 2);
    piles.stock = { x: sx, y: yb, fan: 'none', slot: RECYCLE, count: true, z: 100 };
    piles.draw = { x: sx + step, y: yb, fan: 'none', slot: true, z: 100 };
    piles.waste = { x: sx + step * 2, y: yb, fan: 'none', slot: true, z: 100 };
    piles.out = { x: sx + step * 3, y: yb, fan: 'none', z: 100 };
    return { cw, ch, piles };
  }

  grab(pile, i) {
    const P = this.state.piles;
    if (pile === 'stock' || pile === 'out') return 0;
    return i === P[pile].length - 1 && available(P, pile) ? 1 : 0;
  }

  pairs(a, b) {
    const P = this.state.piles;
    return a !== b && available(P, a) && available(P, b) && topRank(P, a) + topRank(P, b) === 13;
  }

  canDrop(from, i, to) { return this.pairs(from, to); }

  drop(from, i, to) { this.remove([from, to]); }

  remove(piles) {
    this.begin();
    const P = this.state.piles;
    this.lastMoved = piles.map(p => cardCode(P[p][P[p].length - 1])).sort().join('+');
    const rows = new Set(piles.filter(p => p[0] === 'p').map(p => rowOf(+p.slice(1))));
    for (const p of piles) P.out.push(P[p].pop());
    // A row of the pyramid cleared is a landmark in the music: `row` counts the rows gone.
    const gone = r => { for (let k = r * (r + 1) / 2; k < (r + 1) * (r + 2) / 2; k++) if (P[pid(k)].length) return false; return true; };
    const row = [...rows].some(gone) ? [0, 1, 2, 3, 4, 5, 6].filter(gone).length : 0;
    sound.play(piles.length === 2 ? 'pair' : 'single', row ? { row } : undefined);
    this.commit();
  }

  tap(pile, i) {
    const P = this.state.piles;
    if (pile === 'out') return;
    if (pile === 'stock') {
      this.begin();
      const redeal = !P.stock.length;
      if (turn(this.state)) {
        this.lastMoved = 'stock';
        sound.play(redeal ? 'gather' : 'draw');
        this.commit();
      } else {
        this.snap = null;
        sound.play('invalid');
        this.shell.toast('No redeals left');
      }
      return;
    }
    if (i < 0) return;
    if (!available(P, pile)) { this.table.shake(pile, i); return; }
    if (topRank(P, pile) === 13) { this.remove([pile]); return; }
    if (this.sel === pile) { this.setSel(null); return; }
    if (this.sel && this.pairs(this.sel, pile)) { this.remove([this.sel, pile]); return; }
    this.setSel(pile);
  }

  setSel(pile) {
    this.sel = pile;
    if (pile) sound.play('select');
    const P = this.state.piles;
    this.table.select(pile ? [P[pile][P[pile].length - 1] >> 1] : null);
  }

  isWon() { return left(this.state.piles) === 0; }

  hint() {
    const P = this.state.piles, h = hintFor(this.state, this.plan), m = h.move;
    this.plan = h.line || null;
    const say = h.kind !== 'lost' ? ''
      : this.lostFromStart(() => hintFor(dealPyramid(this.state.seed)).kind === 'lost') ? 'This deal cannot be cleared. Tap New for another.'
      : 'The pyramid cannot be cleared from here. Undo to go back.';
    const tell = say || (h.kind === 'any' ? 'No winning line found. This is one move you can make.' : '');
    if (!m) return tell ? { say: tell } : null;
    if (m.turn) return { aim: ['stock'], say: tell };
    return { lift: m.remove.map(p => [p, P[p].length - 1]), say: tell };
  }

  progress() { return 1 - left(this.state.piles) / SLOTS; }

  lessonState(L) { return lessonPosition(L); }
  lessonVerdict() { return verdict(this.state); }

  async afterMove() {
    const S = this.state, P = S.piles;
    if (left(P) === 0) return;
    const canTurn = P.stock.length > 0 || (S.passes < REDEALS && (P.draw.length || P.waste.length));
    if (!canTurn && !hasPair(P)) {
      setTimeout(() => {
        if (this.dead || this.state !== S || S.over) return;
        this.gameOver('No moves left', [['Cards left', left(P)], ['Time', fmtTime(S.time)]]);
      }, 400);
    }
  }

  statusItems() {
    const S = this.state;
    return [['Left', left(S.piles)], ['Redeals', REDEALS - S.passes], ['Time', fmtTime(S.time)]];
  }
}
