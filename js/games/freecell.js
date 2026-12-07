// FreeCell with numbered deals. Deal numbers follow the long-established
// numbering, so game 617 here is the same layout people know as game 617.

import { CardGame, columns } from '../core/cardgame.js';
import { mk, rankOf, suitOf, isRed, SUIT_PATHS } from '../core/cards.js';
import { sleep, fmtTime, fmtNum } from '../core/util.js';
import { sound } from '../core/sound.js';
import { solveFreecell } from '../solve/freecell.js';
import { cardIds, cardCode } from '../guides/index.js';

export const T = [0, 1, 2, 3, 4, 5, 6, 7].map(i => 't' + i);
export const C = [0, 1, 2, 3].map(i => 'c' + i);
export const F = [0, 1, 2, 3].map(i => 'f' + i);
export const MAX_GAME = 1000000;

export function dealFreecell(game) {
  let seed = game >>> 0;
  const rnd = () => {
    seed = (Math.imul(seed, 214013) + 2531011) & 0x7fffffff;
    return seed >>> 16;
  };
  const deck = Array.from({ length: 52 }, (_, i) => i);
  const piles = {};
  for (const c of C) piles[c] = [];
  for (const f of F) piles[f] = [];
  for (const t of T) piles[t] = [];
  for (let i = 0; i < 52; i++) {
    const left = 52 - i, j = rnd() % left;
    piles[T[i % 8]].push(mk(deck[j], true));
    deck[j] = deck[left - 1];
  }
  return { piles, game, seed: game, moves: 0, time: 0, won: false, counted: false };
}

const top = p => p[p.length - 1];
// b may sit on a: other colour, one rank lower.
export const stacks = (a, b) => isRed(a) !== isRed(b) && rankOf(b) === rankOf(a) - 1;

export function toFoundation(P, v, f) {
  const p = P[f];
  if (!p.length) return rankOf(v) === 1;
  return suitOf(top(p)) === suitOf(v) && rankOf(v) === rankOf(top(p)) + 1;
}

// How many cards can travel together to `to`, given free cells and empty columns.
export function maxMove(P, to) {
  const cells = C.filter(c => !P[c].length).length;
  const cols = T.filter(t => !P[t].length && t !== to).length;
  return (cells + 1) * 2 ** cols;
}

export function isRun(p, i) {
  for (let k = i; k < p.length - 1; k++) if (!stacks(p[k], p[k + 1])) return false;
  return true;
}

export function canMove(P, from, i, to) {
  if (to === from) return false;
  const p = P[from], v = p[i], n = p.length - i;
  if (to[0] === 'c') return n === 1 && !P[to].length;
  if (to[0] === 'f') return n === 1 && toFoundation(P, v, to);
  if (to[0] === 't') return (!P[to].length || stacks(top(P[to]), v)) && n <= maxMove(P, to);
  return false;
}

// Rank already on the foundation for a suit (0 if none).
function built(P, suit) {
  for (const f of F) if (P[f].length && suitOf(P[f][0]) === suit) return P[f].length;
  return 0;
}

// A card that can go home with nothing left that might need it: [from, to] or null.
export function safeAuto(P) {
  for (const from of [...C, ...T]) {
    const p = P[from];
    if (!p.length) continue;
    const v = top(p), r = rankOf(v);
    const f = F.find(x => toFoundation(P, v, x));
    if (!f) continue;
    const others = isRed(v) ? [0, 3] : [1, 2];
    if (r <= 2 || others.every(s => built(P, s) >= r - 1)) return [from, f];
  }
  return null;
}

export function hasMoves(P) {
  if (C.some(c => !P[c].length) || T.some(t => !P[t].length)) return true;
  for (const from of [...C, ...T]) {
    const v = top(P[from]);
    if (F.some(f => toFoundation(P, v, f))) return true;
    if (T.some(t => t !== from && stacks(top(P[t]), v))) return true;
  }
  return false;
}

export const isWon = P => F.every(f => P[f].length === 13);

// Cards no longer in the way: those home, and those in a column with no lower card beneath
// them (a card on top of a lower one has to move before that card can go home). When all
// 52 are, the game plays itself out. Cards in the cells are not counted.
export function settled(P) {
  let n = 0;
  for (const f of F) n += P[f].length;
  for (const t of T) {
    let low = 99;
    for (const v of P[t]) { const r = rankOf(v); if (r <= low) { n++; low = r; } }
  }
  return n;
}

// A move that can be made, the more useful kinds first: a card home, a card out of a
// cell, a run that empties a column or frees a card to go home, any run onto another
// card, then an empty column, then a cell. Returns { from, i, to } or null.
// It is a legal move, not necessarily a good one: hintFor below uses it only when the
// solver runs out of time.
export function hintMove(P) {
  for (const from of [...C, ...T]) {
    const p = P[from];
    if (!p.length) continue;
    const f = F.find(x => toFoundation(P, top(p), x));
    if (f) return { from, i: p.length - 1, to: f };
  }
  for (const from of C) {
    if (!P[from].length) continue;
    const to = T.find(t => P[t].length && canMove(P, from, 0, t));
    if (to) return { from, i: 0, to };
  }
  const runs = [];
  for (const from of T) {
    const p = P[from];
    for (let i = 0; i < p.length; i++) {
      if (!isRun(p, i)) continue;
      const to = T.find(t => t !== from && P[t].length && canMove(P, from, i, t));
      if (to) {
        const frees = i > 0 && F.some(f => toFoundation(P, p[i - 1], f));
        runs.push({ from, i, to, worth: i === 0 ? 2 : frees ? 1 : 0 });
        break;                     // the longest run this column can send is enough
      }
    }
  }
  runs.sort((a, b) => b.worth - a.worth);
  if (runs.length) return { from: runs[0].from, i: runs[0].i, to: runs[0].to };
  const column = T.find(t => !P[t].length);
  if (column) {
    const cell = C.find(c => P[c].length);
    if (cell) return { from: cell, i: 0, to: column };
    const from = T.find(t => P[t].length > 1);
    if (from) return { from, i: P[from].length - 1, to: column };
  }
  const cell = C.find(c => !P[c].length);
  const from = T.find(t => P[t].length);
  if (cell && from) return { from, i: P[from].length - 1, to: cell };
  return null;
}

// Sends home every card the game would send home on its own, as afterMove does.
function settle(P) {
  for (let m = safeAuto(P); m; m = safeAuto(P)) P[m[1]].push(P[m[0]].pop());
}

// Plays a solver's line through the rules above, the game's own homeward moves included,
// and says whether it wins. A move is { from, i, to }, as hintMove gives.
export function replay(S, moves) {
  const P = S.piles;
  settle(P);
  for (const m of moves) {
    const p = P[m.from];
    if (!p || !P[m.to] || !(m.i >= 0 && m.i < p.length)) return false;
    if (m.from[0] === 't' && !isRun(p, m.i)) return false;
    if (!canMove(P, m.from, m.i, m.to)) return false;
    P[m.to].push(...p.splice(m.i));
    settle(P);
  }
  return isWon(P);
}

// The solver, wired to this game: used for hints, by the tests and by the tools.
export const winnable = () => ({
  deal: dealFreecell,
  solve: S => solveFreecell(S, { nodes: 100000 }),
  replay,
});

// What to suggest from here: the kinds are as in klondike.js.
//   win:  `move` is the first step of a line that wins
//   lost: every line has been tried and none wins
//   any:  no winning line was found in the time allowed; `move` is merely a legal one
export function hintFor(S, plan = null) {
  if (isWon(S.piles)) return { kind: 'none' };
  for (const line of [plan, plan && plan.slice(1)]) {
    if (line && line.length && replay(JSON.parse(JSON.stringify(S)), line)) return { kind: 'win', move: line[0], line };
  }
  const r = solveFreecell(S, { nodes: 30000 });
  if (r.moves && r.moves.length) return { kind: 'win', move: r.moves[0], line: r.moves };
  if (!r.moves && !r.gaveUp) return { kind: 'lost' };
  return { kind: 'any', move: hintMove(S.piles) };
}

// Can the game still be won from here? 'win', 'lost', or 'unknown' if the search ran out
// of room. Lessons ask this after every move.
export function verdict(S, nodes = 200000) {
  if (isWon(S.piles)) return 'win';
  const r = solveFreecell(S, { nodes });
  return r.moves ? 'win' : r.gaveUp ? 'unknown' : 'lost';
}

// A lesson's position (js/guides/freecell.js) as a state.
export function lessonPosition(L) {
  const ids = t => (t && t !== '--' ? cardIds(t).map(id => mk(id, true)) : []);
  const piles = {};
  const cells = L.cells.trim().split(/\s+/);
  C.forEach((c, i) => { piles[c] = ids(cells[i]); });
  F.forEach((f, i) => { piles[f] = ids(L.home[i]); });
  T.forEach((t, i) => { piles[t] = ids(L.cols[i]); });
  return { piles, game: L.game, seed: L.game };
}

// A name for a move, as the guides write it: the card that moved (the first of a run),
// then where it went: "5c>home", "5c>cell", "5c>6d" (onto that card) or "5c>empty".
export function moveName(P, from, i, to) {
  const where = to[0] === 'f' ? 'home' : to[0] === 'c' ? 'cell' : P[to].length ? cardCode(top(P[to])) : 'empty';
  return cardCode(P[from][i]) + '>' + where;
}

const ACE = `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="${SUIT_PATHS[3]}"/></svg>`;

// Of the first million numbered games, these eight have no solution. They are never dealt.
export const UNWINNABLE = new Set([11982, 146692, 186216, 455889, 495505, 512118, 517776, 781948]);

// A game picked at random comes from the original 32,000.
export function randomGame(rnd = Math.random) {
  for (;;) {
    const n = Math.floor(rnd() * 32000) + 1;
    if (!UNWINNABLE.has(n)) return n;
  }
}

export default class FreeCell extends CardGame {
  get rules() {
    return 'Move every card to the four foundations, building each suit up from the ace. On the table, build down in alternating colors. The four cells at top left each hold one card. You can move a run of cards when there are enough empty cells and columns to carry it. Tap a card to send it to the best place, or drag it. Cards that are no longer needed go up on their own. Every game dealt can be won. Hint shows a move on a winning line when there is one, and says so when the game can no longer be won.';
  }

  dealFrom() { return '@top'; }

  deal(opts) { return dealFreecell(opts.game || opts.seed || randomGame()); }

  resumed() { this.afterMove(); }

  // How far along the game is. Cards come home late in FreeCell, mostly in one rush at the
  // end, so this counts cards no longer in the way instead: from where the deal began
  // (about a third of the pack is already in order) to all 52.
  progress() {
    const S = this.state;
    if (!this.dealt || this.dealt.game !== S.game) this.dealt = { game: S.game, n: settled(dealFreecell(S.game).piles) };
    const b = this.dealt.n;
    return Math.max(0, Math.min(1, (settled(S.piles) - b) / (52 - b)));
  }

  layout(W, H) {
    const g = columns(W, H, 8);
    const y0 = g.pad + 2, y1 = y0 + g.ch + Math.max(8, Math.round(g.ch * 0.16));
    const piles = {};
    C.forEach((c, i) => { piles[c] = { x: g.col(i), y: y0, fan: 'none', slot: true }; });
    F.forEach((f, i) => { piles[f] = { x: g.col(4 + i), y: y0, fan: 'none', slot: ACE }; });
    T.forEach((t, i) => {
      piles[t] = { x: g.col(i), y: y1, fan: 'down', dyUp: Math.round(g.cw * 0.5), dyDown: 0, maxH: H - y1 - g.pad, slot: true };
    });
    return { cw: g.cw, ch: g.ch, piles };
  }

  grab(pile, i) {
    const P = this.state.piles, p = P[pile];
    if (pile[0] === 'f') return 0;
    if (pile[0] === 'c') return 1;
    if (!isRun(p, i)) return 0;
    const n = p.length - i;
    return n <= maxMove(P, null) ? n : 0;
  }

  canDrop(from, i, to) { return canMove(this.state.piles, from, i, to); }

  drop(from, i, to) {
    this.begin();
    const P = this.state.piles, v = P[from][i];
    this.lastMoved = moveName(P, from, i, to);
    P[to].push(...P[from].splice(i));
    if (to[0] === 'f') sound.play('home', { rank: rankOf(v) }); else sound.play('card', { cell: to[0] === 'c' });
    this.commit();
  }

  tap(pile, i) {
    if (i < 0) return;
    const P = this.state.piles, p = P[pile];
    if (pile[0] === 'f') return;
    if (pile[0] === 't' && !isRun(p, i)) { this.table.shake(pile, i); return; }
    const to = this.bestTarget(pile, i);
    if (to) this.drop(pile, i, to);
    else this.table.shake(pile, i);
  }

  bestTarget(from, i) {
    const P = this.state.piles, p = P[from], v = p[i], n = p.length - i;
    if (n === 1) for (const f of F) if (toFoundation(P, v, f)) return f;
    // Onto another card first; prefer the longest column's partner so short ones stay free.
    let best = null;
    for (const t of T) {
      if (t === from || !P[t].length || !canMove(P, from, i, t)) continue;
      if (!best || P[t].length > P[best].length) best = t;
    }
    if (best) return best;
    const cell = C.find(c => !P[c].length);
    const column = T.find(t => !P[t].length && n <= maxMove(P, t));
    const wholeColumn = from[0] === 't' && i === 0;
    if (n === 1 && from[0] === 't' && cell) return cell;
    if (column && !wholeColumn) return column;
    return null;
  }

  lessonState(L) { return lessonPosition(L); }
  lessonVerdict() { return verdict(this.state); }
  lessonAfterMove() { return this.sendHome(); }

  async afterMove() {
    const S = this.state, P = S.piles;
    await this.sendHome();
    if (this.dead || this.state !== S) return;
    if (!isWon(P) && !hasMoves(P)) {
      setTimeout(() => {
        if (this.dead || this.state !== S || S.over) return;
        this.gameOver('No moves left', [['Game', '#' + S.game], ['Moves', fmtNum(S.moves)]]);
      }, 350);
    }
  }

  // Cards that nothing still in play could need go home on their own.
  async sendHome() {
    const S = this.state, P = S.piles;
    let m = safeAuto(P);
    if (m) {
      this.table.busy = true;
      while (m && !this.dead && this.state === S) {
        await sleep(110);
        if (this.dead || this.state !== S) break;
        const v = P[m[0]].pop();
        P[m[1]].push(v);
        sound.play('home', { rank: rankOf(v) });
        this.table.render();
        m = safeAuto(P);
      }
      this.table.busy = false;
    }
  }

  isWon() { return isWon(this.state.piles); }

  hint() {
    const h = hintFor(this.state, this.plan);
    this.plan = h.line || null;
    if (h.kind === 'lost') return { say: 'This game cannot be won from here. Undo to go back.' };
    const m = h.move;
    if (!m) return null;
    const say = h.kind === 'any' ? 'No winning line found. This is one move you can make.' : '';
    return { lift: [[m.from, m.i]], aim: [m.to], say };
  }

  winOrder() {
    const P = this.state.piles, order = [];
    for (let r = 12; r >= 0; r--) for (const f of F) if (P[f][r] != null) order.push(P[f][r] >> 1);
    return order;
  }

  winRows() { return [['Game', '#' + this.state.game]]; }

  statusItems() {
    const S = this.state;
    return [['Game', '#' + S.game], ['Moves', fmtNum(S.moves)], ['Time', fmtTime(S.time)]];
  }

  chooseGame() {
    this.shell.dialog({
      title: 'Choose a game',
      text: `Any number from 1 to ${fmtNum(MAX_GAME)}. You are on game ${fmtNum(this.state.game)}.`,
      center: true,
      keypad: { max: MAX_GAME, placeholder: 'Game number' },
      actions: [
        { label: 'Cancel' },
        {
          label: 'Deal it', primary: true,
          onTap: value => {
            const n = Math.floor(Number(value));
            if (!(n >= 1 && n <= MAX_GAME)) { this.shell.toast(`Pick a number from 1 to ${fmtNum(MAX_GAME)}`); return false; }
            if (UNWINNABLE.has(n)) { this.shell.toast(`Game ${fmtNum(n)} is one of the eight that cannot be won. Pick another.`); return false; }
            this.newGame({ game: n });
          },
        },
      ],
    });
  }

  extraMenu() { return [{ label: 'Choose a game number', onTap: () => this.chooseGame() }]; }
}
