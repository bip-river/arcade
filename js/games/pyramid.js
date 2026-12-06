// Pyramid: remove pairs that add up to thirteen. Kings go on their own.

import { CardGame, columns } from '../core/cardgame.js';
import { mk, rankOf, faceUp, faceDown, freshDeck } from '../core/cards.js';
import { shuffle, mulberry32, fmtTime } from '../core/util.js';
import { sound } from '../core/sound.js';
import { winnableSeed } from '../core/deals.js';
import { solvePyramid } from '../solve/pyramid.js';
import { SPARE } from '../solve/spare.js';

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

// How a winnable deal is found (see core/deals.js).
export const winnable = () => ({
  deal: dealPyramid,
  solve: S => solvePyramid(S, { nodes: 15000, redeals: REDEALS }),
  replay,
  spare: SPARE.pyramid,
});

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
  const r = solvePyramid(S, { nodes: 80000, redeals: REDEALS });
  if (r.moves && r.moves.length) return { kind: 'win', move: r.moves[0], line: r.moves };
  return { kind: r.gaveUp ? 'any' : 'lost', move: anyMove(S) };
}

const RECYCLE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12a7 7 0 0 1 12-4.9M19 12a7 7 0 0 1-12 4.9" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M17.6 3.2v4.4h-4.4M6.4 20.8v-4.4h4.4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

export default class Pyramid extends CardGame {
  get rules() {
    return 'Clear the pyramid by removing pairs of cards that add up to 13. Aces count 1, jacks 11, queens 12; kings count 13 and go on their own. A pyramid card is free once both cards resting on it are gone. Tap two free cards to pair them. Tap the stock to turn the next card; the turned card and the top of the waste pile can both be used. You get two redeals. Every deal can be cleared. Hint shows a move on a winning line.';
  }

  deal(opts) { return dealPyramid(opts.seed || winnableSeed({ ...winnable(), avoid: this.state ? this.state.seed : 0 })); }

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
    for (const p of piles) P.out.push(P[p].pop());
    sound.play(piles.length === 2 ? 'pair' : 'single');
    this.commit();
  }

  tap(pile, i) {
    const P = this.state.piles;
    if (pile === 'out') return;
    if (pile === 'stock') {
      this.begin();
      const redeal = !P.stock.length;
      if (turn(this.state)) {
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
    const say = h.kind === 'lost' ? 'The pyramid cannot be cleared from here. Undo to go back.'
      : h.kind === 'any' ? 'No winning line found. This is one move you can make.' : '';
    if (!m) return say ? { say } : null;
    if (m.turn) return { aim: ['stock'], say };
    return { lift: m.remove.map(p => [p, P[p].length - 1]), say };
  }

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
