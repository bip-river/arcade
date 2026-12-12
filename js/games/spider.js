// Spider: two packs, ten columns. Build down in any suit, but only a run in one suit moves
// together; a run from king to ace in one suit leaves the table. Eight runs win.
//
// Played with one, two or four suits (the menu). One suit is eight runs of spades; two is
// four of spades and four of hearts; four is two full packs. The 104 cards each have an id
// of their own: a face id (0-51, as in core/cards.js) plus 52 for each copy before it.

import { CardGame, columns } from '../core/cardgame.js';
import { mk, rankOf, suitOf, isUp, faceUp } from '../core/cards.js';
import { store, stats } from '../core/store.js';
import { sleep, fmtTime, fmtNum, el, reducedMotion } from '../core/util.js';
import { sound } from '../core/sound.js';
import { drawWeb, spidersFor, isNight } from './spiderart.js';

export const T = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => 't' + i);
export const F = [0, 1, 2, 3, 4, 5, 6, 7].map(i => 'f' + i);
export const S = [0, 1, 2, 3, 4].map(i => 's' + i);       // the stock: five rows of ten, s4 dealt first
export const MAX_GAME = 1000000;
export const SUITS = { 1: [3], 2: [3, 2], 4: [3, 2, 0, 1] };   // spades, then hearts, clubs, diamonds
const SUIT_NAME = { 1: 'One suit', 2: 'Two suits', 4: 'Four suits' };

const top = p => p[p.length - 1];
const clone = P => JSON.parse(JSON.stringify(P));

// The same number always gives the same deal for a number of suits.
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function dealSpider(game, suits = 1) {
  const set = SUITS[suits] || SUITS[1];
  const ids = [];
  for (let k = 0; k < 8; k++) {
    const suit = set[k % set.length];
    for (let r = 0; r < 13; r++) ids.push(r * 4 + suit + 52 * k);
  }
  const rnd = rng(Math.imul(game, 2654435761) ^ (suits * 40503));
  for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
  const piles = {};
  for (const t of T) piles[t] = [];
  for (const f of F) piles[f] = [];
  for (const s of S) piles[s] = [];
  let n = 0;
  for (let i = 0; i < 54; i++) piles[T[i % 10]].push(mk(ids[n++], false));
  for (const t of T) piles[t][piles[t].length - 1] = faceUp(top(piles[t]));
  for (const s of S) for (let i = 0; i < 10; i++) piles[s].push(mk(ids[n++], false));
  return { piles, game, suits, seed: game, moves: 0, time: 0, won: false, counted: false };
}

// b may sit on a: one rank lower, any suit.
export const fits = (a, b) => rankOf(b) === rankOf(a) - 1;
// b continues a's run: one rank lower, same suit.
export const follows = (a, b) => fits(a, b) && suitOf(a) === suitOf(b);

// Where the run that can move together begins in a column: the top card, and every card
// under it that it follows in suit. -1 for an empty column.
export function runStart(p) {
  if (!p.length) return -1;
  let i = p.length - 1;
  while (i > 0 && isUp(p[i - 1]) && follows(p[i - 1], p[i])) i--;
  return i;
}

export const canGrab = (p, i) => i >= 0 && i < p.length && isUp(p[i]) && i >= runStart(p);

export function canMove(P, from, i, to) {
  if (to === from || to[0] !== 't' || from[0] !== 't') return false;
  const p = P[from];
  if (!canGrab(p, i)) return false;
  const q = P[to];
  return !q.length || (isUp(top(q)) && fits(top(q), p[i]));
}

export const stockLeft = P => S.reduce((n, s) => n + P[s].length, 0);
export const isWon = P => F.every(f => P[f].length === 13);
export const finished = P => F.filter(f => P[f].length).length;
export const emptyColumn = P => T.some(t => !P[t].length);
// Classic rule: a row is dealt only with a card in every column.
export const canDeal = P => stockLeft(P) > 0 && !emptyColumn(P);

// A full run, king to ace in one suit, at the top of a column: where it starts, or -1.
export function fullRun(p) {
  if (p.length < 13) return -1;
  const i = p.length - 13;
  if (rankOf(p[i]) !== 13 || i < runStart(p)) return -1;
  return rankOf(top(p)) === 1 ? i : -1;
}

// Turns a face-down card left on top of a column. Returns the columns turned.
export function turnTops(P) {
  const out = [];
  for (const t of T) { const p = P[t]; if (p.length && !isUp(top(p))) { p[p.length - 1] = faceUp(top(p)); out.push(t); } }
  return out;
}

// Takes every full run off the table, king on top of its spot, and turns what it uncovers.
export function clearRuns(P) {
  let n = 0;
  for (const t of T) {
    const i = fullRun(P[t]);
    if (i < 0) continue;
    const f = F.find(x => !P[x].length);
    P[f].push(...P[t].splice(i).reverse());
    n++;
  }
  if (n) turnTops(P);
  return n;
}

// Deals one card face up onto each column, from the next row of the stock.
export function dealRow(P) {
  const s = [...S].reverse().find(x => P[x].length);
  if (!s) return false;
  for (const t of T) P[t].push(faceUp(P[s].pop()));
  return true;
}

// Every move that can be made: { from, i, to }.
export function allMoves(P) {
  const out = [];
  for (const from of T) {
    const p = P[from], r = runStart(p);
    if (r < 0) continue;
    for (let i = r; i < p.length; i++) for (const to of T) if (canMove(P, from, i, to)) out.push({ from, i, to });
  }
  return out;
}

export function apply(P, m) {
  P[m.to].push(...P[m.from].splice(m.i));
  turnTops(P);
  return clearRuns(P);
}

// How good a position looks: runs finished count most, then hidden cards turned over,
// empty columns, and cards already in order (more for one suit).
// With `fill`, an empty column counts against the position instead: the stock waits on it.
export function score(P, fill = false) {
  let w = finished(P) * 600;
  for (const t of T) {
    const p = P[t];
    if (!p.length) { w += fill ? -300 : 70; continue; }
    for (let i = 0; i < p.length; i++) {
      if (!isUp(p[i])) { w -= 45; continue; }
      if (i > 0 && isUp(p[i - 1]) && fits(p[i - 1], p[i])) w += suitOf(p[i - 1]) === suitOf(p[i]) ? 12 : 4;
    }
  }
  return w;
}

// Moves worth searching: not a whole column into an empty one, and not a run lifted from
// a card it already follows in suit.
// Filling an empty column for the stock, splitting a run is fair.
function useful(P, m, fill) {
  const p = P[m.from];
  if (m.i === 0 && !P[m.to].length) return false;
  if (!fill && m.i > 0 && isUp(p[m.i - 1]) && follows(p[m.i - 1], p[m.i])) return false;
  return true;
}

const key = P => T.map(t => P[t].join(',')).join('|');

// The best line of moves found from here before the next row is dealt, by a best-first
// search over up to `nodes` positions: { line, gain } (gain: how much better it leaves the
// table; 0 with an empty line when nothing found helps).
export function searchLine(P, { nodes = 2500, fill = false } = {}) {
  const base = score(P, fill);
  const seen = new Set([key(P)]);
  const heap = [{ P, line: [], s: base }];
  const push = n => { heap.push(n); let i = heap.length - 1; while (i) { const j = (i - 1) >> 1; if (heap[j].s >= heap[i].s) break; [heap[i], heap[j]] = [heap[j], heap[i]]; i = j; } };
  const pop = () => {
    const out = heap[0], last = heap.pop();
    if (heap.length) {
      heap[0] = last; let i = 0;
      for (;;) { const l = 2 * i + 1, r = l + 1; let k = i; if (l < heap.length && heap[l].s > heap[k].s) k = l; if (r < heap.length && heap[r].s > heap[k].s) k = r; if (k === i) break; [heap[i], heap[k]] = [heap[k], heap[i]]; i = k; }
    }
    return out;
  };
  let best = { line: [], s: base }, n = 0;
  while (heap.length && n < nodes) {
    const cur = pop();
    for (const m of allMoves(cur.P)) {
      if (!useful(cur.P, m, fill)) continue;
      const Q = clone(cur.P);
      apply(Q, m);
      const k = key(Q);
      if (seen.has(k)) continue;
      seen.add(k);
      n++;
      // a longer line has to be worth it: a small cost per move keeps lines short
      const node = { P: Q, line: [...cur.line, m], s: score(Q, fill) - (cur.line.length + 1) * 0.5 };
      if (node.s > best.s + 0.01) best = node;
      if (isWon(Q)) return { line: node.line, gain: node.s - base };
      push(node);
    }
  }
  return { line: best.line, gain: best.s - base };
}

// Why a move helps, in a few words.
export function why(P, m) {
  const p = P[m.from], below = m.i > 0 ? p[m.i - 1] : null, onto = P[m.to].length ? top(P[m.to]) : null;
  const after = clone(P);
  if (apply(after, m)) return 'This finishes a run from king to ace.';
  if (below != null && !isUp(below)) return 'This turns over a hidden card.';
  if (m.i === 0) return 'This empties a column.';
  if (onto && suitOf(onto) === suitOf(p[m.i])) return 'This builds a run in one suit.';
  return 'This opens the way for your next moves.';
}

// The plan from here: a line of moves, ending in { deal: true } where the next row should
// come. With no helpful line and an empty column holding up the stock, the line fills it
// first. An empty line: nothing left to do.
export function plan(P, opts = {}) {
  let r = searchLine(P, opts);
  if (r.line.length) return r.line;
  if (!stockLeft(P)) return [];
  if (!emptyColumn(P)) return [{ deal: true }];
  r = searchLine(P, { ...opts, fill: true });
  return r.line.length && !emptyColumn(after(P, r.line)) ? [...r.line, { deal: true }] : [];
}

// The table after a line of moves.
export function after(P, line) {
  const Q = clone(P);
  for (const m of line) { if (m.deal) { dealRow(Q); clearRuns(Q); } else apply(Q, m); }
  return Q;
}

// A position, stock included, as a string.
export const where = P => key(P) + '/' + stockLeft(P);

// Classic points: 500 to start, 1 off for each move (a dealt row counts), 100 for each run.
export const points = St => 500 - St.moves + 100 * finished(St.piles);

export const hasMoves = P => allMoves(P).length > 0 || canDeal(P);

// How far along: finished runs count most, then rows dealt and cards turned over.
export function progressOf(P) {
  let up = 0;
  for (const t of T) for (const v of P[t]) if (isUp(v)) up++;
  const home = F.reduce((n, f) => n + P[f].length, 0);
  const dealt = 5 - Math.ceil(stockLeft(P) / 10);
  return Math.min(1, (home * 0.75 + dealt * 4 + Math.min(up, 60) * 0.1) / 104);
}

export default class Spider extends CardGame {
  constructor(ctx) {
    super(ctx);
    const n = store.get('opt:spider:suits', 1);
    this.suits = SUITS[n] ? n : 1;
    // the web along the top (spiderart.js), under the cards
    this.web = el('canvas', { class: 'dew-web' });
    this.table.board.prepend(this.web);
    this.webKey = '';
    this.dark = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)') : null;
    this.onDark = () => { this.webKey = ''; this.paintWeb(); };
    if (this.dark && this.dark.addEventListener) this.dark.addEventListener('change', this.onDark);
  }

  // Spider's own look: a dew-hung web on linen (css/spider.css).
  get theme() { return 'dew'; }

  destroy() {
    if (this.dark && this.dark.removeEventListener) this.dark.removeEventListener('change', this.onDark);
    super.destroy();
  }

  // After each render: finished runs fade into the web, and the web gets its new ring.
  rendered() {
    for (const c of this.table.cards.values()) c.el.classList.toggle('spun', !!c.pile && c.pile[0] === 'f');
    this.paintWeb();
  }

  paintWeb(glint = 0) {
    const B = this.webBox, St = this.state;
    if (!B || !St) return;
    const rings = finished(St.piles), key = [B.x, B.y, B.w, B.h, rings, St.seed, St.suits].join();
    if (key === this.webKey && !glint) return;
    this.webKey = glint ? '' : key;
    const dpr = Math.min(3, window.devicePixelRatio || 1), cv = this.web;
    if (cv.width !== Math.round(B.w * dpr) || cv.height !== Math.round(B.h * dpr)) { cv.width = Math.round(B.w * dpr); cv.height = Math.round(B.h * dpr); }
    Object.assign(cv.style, { left: B.x + 'px', top: B.y + 'px', width: B.w + 'px', height: B.h + 'px' });
    const g = cv.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawWeb(g, B.w, B.h, { rings, order: spidersFor(St.seed * 7 + St.suits), glint, night: isNight() });
  }

  // The win: a sweep of light runs through the dew on the finished web.
  celebrate() {
    if (reducedMotion()) return { stop() {}, wait: 600 };
    let raf = 0, t0 = performance.now();
    const step = now => {
      const t = Math.min(1, (now - t0) / 1500);
      this.paintWeb(t);
      if (t < 1) raf = requestAnimationFrame(step); else this.paintWeb();
    };
    raf = requestAnimationFrame(step);
    return { stop: () => { cancelAnimationFrame(raf); this.webKey = ''; this.paintWeb(); }, wait: 1700 };
  }

  get rules() {
    return 'Goal: Make eight runs from king down to ace, each in one suit. A finished run leaves the table.\nTable: Put a card on one a rank higher, in any suit. Only cards in one suit move together.\nStock: Tap it to deal one card onto every column. Every column needs a card first.\nEmpty column: Any card or run can go there.\nPoints: Start with 500. Each move costs 1, each finished run earns 100.\n\nDeals are random, so some can’t be won, more often with more suits.';
  }

  statsKey() { return 'spider-' + ((this.state && this.state.suits) || this.suits); }

  dealFrom() { return 's4'; }

  deal(opts) { return dealSpider(opts.game || opts.seed || 1 + Math.floor(Math.random() * MAX_GAME), this.state && opts.seed ? this.state.suits : this.suits); }

  usable(saved) {
    const St = saved && saved.state;
    if (!St || !St.piles || St.won || St.over || !SUITS[St.suits]) return false;
    const ids = new Set();
    for (const k of [...T, ...F, ...S]) { if (!Array.isArray(St.piles[k])) return false; for (const v of St.piles[k]) ids.add(v >> 1); }
    return ids.size === 104;
  }

  progress() { return progressOf(this.state.piles); }

  layout(W, H) {
    const g = columns(W, H, 10, { rowsTall: 4.8 });
    // The web hangs across the first eight columns; the stock sits under the last two.
    const y0 = g.pad + 2, webH = Math.max(g.ch, Math.min(Math.round(H * 0.14), g.ch * 2.2));
    const y1 = y0 + webH + Math.max(8, Math.round(g.ch * 0.18));
    const piles = {};
    const wx = g.col(0), ww = g.col(7) + g.cw - wx;
    this.webBox = { x: wx, y: y0, w: ww, h: webH };
    // finished runs fly to the web's hub and fade into it
    F.forEach(f => { piles[f] = { x: Math.round(wx + ww / 2 - g.cw / 2), y: Math.round(y0 + webH / 2 - g.ch / 2), fan: 'none' }; });
    // The stock: up to five stacks of ten, overlapped across the last two columns.
    const sx = g.col(8), step = (g.col(9) - g.col(8)) / 4, sy = y0 + webH - g.ch;
    S.forEach((s, i) => { piles[s] = { x: Math.round(sx + i * step), y: sy, fan: 'none', z: 200 + i * 20 }; });
    T.forEach((t, i) => {
      piles[t] = { x: g.col(i), y: y1, fan: 'down', dyUp: Math.round(g.cw * 0.52), dyDown: Math.round(g.cw * 0.22), maxH: H - y1 - g.pad, slot: true };
    });
    return { cw: g.cw, ch: g.ch, piles };
  }

  grab(pile, i) {
    if (pile[0] !== 't') return 0;
    const p = this.state.piles[pile];
    return canGrab(p, i) ? p.length - i : 0;
  }

  canDrop(from, i, to) { return canMove(this.state.piles, from, i, to); }

  drop(from, i, to) {
    this.begin();
    const P = this.state.piles;
    P[to].push(...P[from].splice(i));
    sound.play('card');
    if (turnTops(P).length) sound.play('flip', { delay: 0.14 });
    this.commit();
  }

  tap(pile, i) {
    if (pile[0] === 's') { this.dealNext(); return; }
    if (pile[0] !== 't' || i < 0) return;
    const P = this.state.piles;
    if (!canGrab(P[pile], i)) { this.table.shake(pile, i); return; }
    const to = this.bestTarget(pile, i);
    if (to) this.drop(pile, i, to); else this.table.shake(pile, i);
  }

  // Same suit first, then any card one higher, then an empty column (not for a whole column).
  bestTarget(from, i) {
    const P = this.state.piles, v = P[from][i];
    const ok = T.filter(t => canMove(P, from, i, t));
    const same = ok.find(t => P[t].length && suitOf(top(P[t])) === suitOf(v));
    if (same) return same;
    const any = ok.filter(t => P[t].length).sort((a, b) => P[b].length - P[a].length)[0];
    if (any) return any;
    if (i > 0) return ok.find(t => !P[t].length) || null;
    return null;
  }

  dealNext() {
    if (this.table.busy || this.locked) return;
    const P = this.state.piles;
    if (!stockLeft(P)) return;
    if (emptyColumn(P)) { this.shell.toast('Fill every column first'); sound.play('invalid'); return; }
    this.begin();
    dealRow(P);
    sound.play('draw');
    this.commit();
  }

  async afterMove() {
    const St = this.state, P = St.piles;
    if (T.some(t => fullRun(P[t]) >= 0)) {
      this.table.busy = true;
      await sleep(380);
      if (this.dead || this.state !== St) { this.table.busy = false; return; }
      clearRuns(P);
      sound.play('clear', { n: 13 });
      this.table.render();
      await sleep(400);
      this.table.busy = false;
      if (this.dead || this.state !== St) return;
      this.refresh();
    }
    if (!isWon(P) && !hasMoves(P)) {
      setTimeout(() => {
        if (this.dead || this.state !== St || St.over) return;
        this.gameOver('No moves left', [['Runs', `${finished(P)} of 8`], ['Points', fmtNum(points(St))]]);
      }, 350);
    }
  }

  isWon() { return isWon(this.state.piles); }

  // Hint follows a plan (see plan()): while the table is where the plan expects, its next
  // step; otherwise a fresh one. The stock is known to it, as face-down cards are to
  // Klondike's hint.
  hint() {
    const P = this.state.piles;
    const k = where(P);
    let i = this.plan ? this.plan.keys.indexOf(k) : -1;
    if (i < 0 || i >= this.plan.line.length) {
      const line = plan(P), keys = [k];
      let Q = P;
      for (const x of line) { Q = after(Q, [x]); keys.push(where(Q)); }
      this.plan = { line, keys };
      i = 0;
    }
    const m = this.plan.line[i];
    if (m && !m.deal) {
      const fill = !P[m.to].length && this.plan.line.slice(i).some(x => x.deal);
      return { lift: [[m.from, m.i]], aim: [m.to], say: fill ? 'Fill the empty column, then deal a new row.' : why(P, m) };
    }
    const s = [...S].reverse().find(x => P[x].length);
    if (m && m.deal && s) return { aim: [s], say: 'Deal a new row.' };
    const any = allMoves(P)[0];
    if (any) return { lift: [[any.from, any.i]], aim: [any.to], say: 'No helpful move left. Undo to try another way.' };
    return { say: 'No moves left. Undo to try another way.' };
  }

  winOrder() {
    const P = this.state.piles, order = [];
    for (let r = 12; r >= 0; r--) for (const f of F) if (P[f][r] != null) order.push(P[f][r] >> 1);
    return order;
  }

  finalScore() { return points(this.state); }

  winRows() {
    // asked before the win is counted, so the best here is the one to beat
    const best = stats.get(this.statsKey()).bestScore, n = points(this.state);
    return [['Points', fmtNum(n) + (best == null || n > best ? ' · New best!' : '')], ['Suits', String(this.state.suits)], ['Game', '#' + fmtNum(this.state.game)]];
  }

  statusItems() {
    const St = this.state;
    return [['Runs', `${finished(St.piles)}/8`], ['Points', fmtNum(points(St))], ['Time', fmtTime(St.time)]];
  }

  setSuits(n) {
    if (n === this.suits && this.state && this.state.suits === n) return;
    const apply = () => { this.suits = n; store.set('opt:spider:suits', n); };
    if (this.state && this.state.suits === n) { apply(); return; }
    const name = SUIT_NAME[n];
    this.shell.change({
      title: name + '?', noun: 'deal', underway: this.underway(),
      now: () => { apply(); this.newGame(); this.shell.toast(`New deal, ${name.toLowerCase()}`); },
      later: () => { apply(); this.shell.toast(name + ' starts with your next deal'); },
    });
  }

  chooseGame() {
    this.shell.dialog({
      title: 'Choose a game',
      text: `Pick any number from 1 to ${fmtNum(MAX_GAME)}. You’re on game ${fmtNum(this.state.game)}.`,
      center: true,
      keypad: { max: MAX_GAME, placeholder: 'Game number' },
      actions: [
        { label: 'Cancel' },
        {
          label: 'Deal it', primary: true,
          onTap: value => {
            const n = Math.floor(Number(value));
            if (!(n >= 1 && n <= MAX_GAME)) { this.shell.toast(`Pick a number from 1 to ${fmtNum(MAX_GAME)}`); return false; }
            this.newGame({ game: n });
          },
        },
      ],
    });
  }

  extraMenu() {
    return [
      { label: 'Suits', seg: [1, 2, 4].map(n => ({ label: String(n), checked: () => this.suits === n, onTap: () => this.setSuits(n) })),
        note: () => (this.state && this.state.suits !== this.suits ? `${SUIT_NAME[this.suits]} starts with your next deal.` : 'One is easiest. Four is hardest.') },
      { label: 'Choose a game number', onTap: () => this.chooseGame() },
    ];
  }

  showStats() {
    const groups = [1, 2, 4].map(n => {
      const s = stats.get('spider-' + n);
      return { name: SUIT_NAME[n], rows: [...this.statRows('spider-' + n), ['Best points', s.bestScore == null ? '–' : fmtNum(s.bestScore)]] };
    });
    this.shell.dialog({ title: 'Statistics', groups, actions: [{ label: 'Close', primary: true }] });
  }

  onKey(e) {
    if (e.key === 'd' && !e.ctrlKey && !e.metaKey) { this.dealNext(); return; }
    super.onKey(e);
  }
}
