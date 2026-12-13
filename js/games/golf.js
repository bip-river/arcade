// Golf: clear seven columns by playing cards one rank up or down from the waste.

import { CardGame, columns } from '../core/cardgame.js';
import { mk, rankOf, faceUp, freshDeck } from '../core/cards.js';
import { shuffle, mulberry32, fmtTime } from '../core/util.js';
import { store, stats } from '../core/store.js';
import { sound } from '../core/sound.js';
import { dealSeed } from '../core/deals.js';
import { solveGolf } from '../solve/golf.js';
import { cardIds, cardCode } from '../guides/index.js';

export const T = [0, 1, 2, 3, 4, 5, 6].map(i => 't' + i);

export function dealGolf(seed, wrap = false) {
  const deck = shuffle(freshDeck(), mulberry32(seed));
  const piles = { stock: [], waste: [] };
  for (const t of T) piles[t] = [];
  for (let row = 0; row < 5; row++) for (const t of T) piles[t].push(mk(deck.pop(), true));
  while (deck.length) piles.stock.push(mk(deck.pop(), false));
  piles.waste.push(faceUp(piles.stock.pop()));
  return { piles, seed, wrap, moves: 0, time: 0, won: false, counted: false };
}

// The solver, wired to this game: used for hints, by the tests and by the tools.
export const winnable = wrap => ({
  deal: seed => dealGolf(seed, wrap),
  solve: S => solveGolf(S, { nodes: wrap ? 20000 : 60000 }),
  replay,
});

// True only when a fresh deal is certain to be unwinnable: every line of play has been
// tried and none clears the columns (see core/deals.js). By the classic rules about
// five shuffles in six cannot be cleared. Around two thirds of all shuffles are shown
// hopeless within this limit and passed over, which leaves about half of the deals
// dealt clearable (tools/deals/golf-settle.mjs and dealt.mjs have the figures).
export function hopeless(S) {
  const r = solveGolf(S, { nodes: 600000 });
  return !r.moves && !r.gaveUp;
}

// With wrap on, kings and aces connect.
export function plays(v, onto, wrap) {
  const a = rankOf(v), b = rankOf(onto);
  if (wrap) return Math.abs(a - b) === 1 || Math.abs(a - b) === 12;
  if (b === 13) return false;
  return Math.abs(a - b) === 1;
}

export const left = P => T.reduce((n, t) => n + P[t].length, 0);

// What a card played says to the music (core/sound.js 'chain'): the run so far (n), the card's
// rank and the rank it was played on (from), where its column is (pan, -1 left to 1 right), how
// many columns are now clear if this card cleared one (cleared), the cards left in the columns and
// in the stock.
export function heard(S, col, was) {
  const P = S.piles, i = T.indexOf(col), v = P.waste[P.waste.length - 1];
  return { n: S.run || 1, rank: rankOf(v), from: was == null ? 0 : rankOf(was), pan: +((i - 3) / 3).toFixed(2),
    cleared: P[col].length ? 0 : T.filter(t => !P[t].length).length, left: left(P), stock: P.stock.length };
}

export function hasPlay(S) {
  const P = S.piles, w = P.waste[P.waste.length - 1];
  return T.some(t => P[t].length && plays(P[t][P[t].length - 1], w, S.wrap));
}

// Plays a solver's line through the rules above, and says whether it clears the columns.
// A move is { play: column } or { turn: true }.
export function replay(S, moves) {
  const P = S.piles;
  for (const m of moves) {
    if (m.turn) { if (!P.stock.length) return false; P.waste.push(faceUp(P.stock.pop())); continue; }
    const p = P[m.play];
    if (!p || !p.length || !plays(p[p.length - 1], P.waste[P.waste.length - 1], S.wrap)) return false;
    P.waste.push(p.pop());
  }
  return left(P) === 0;
}

// A move that can be made: a card that plays, or the next stock card.
export function anyMove(S) {
  const P = S.piles, w = P.waste[P.waste.length - 1];
  const t = T.find(c => P[c].length && plays(P[c][P[c].length - 1], w, S.wrap));
  if (t) return { play: t };
  return P.stock.length ? { turn: true } : null;
}

// Can the columns still be cleared from here? 'win', 'lost', or 'unknown' if the search
// ran out of room. Lessons ask this after every move.
export function verdict(S, nodes = 3000000) {
  const r = solveGolf(S, { nodes });
  return r.moves ? 'win' : r.gaveUp ? 'unknown' : 'lost';
}

// What to suggest from here: see hintFor in klondike.js for the kinds.
export function hintFor(S, plan = null) {
  if (left(S.piles) === 0) return { kind: 'none' };
  for (const line of [plan, plan && plan.slice(1)]) {
    if (line && line.length && replay(JSON.parse(JSON.stringify(S)), line)) return { kind: 'win', move: line[0], line };
  }
  const r = solveGolf(S, { nodes: 400000 });
  if (r.moves && r.moves.length) return { kind: 'win', move: r.moves[0], line: r.moves };
  return { kind: r.gaveUp ? 'any' : 'lost', move: anyMove(S) };
}

export default class Golf extends CardGame {
  constructor(ctx) {
    super(ctx);
    this.wrap = !!store.get('opt:golf:wrap', false);
  }

  get rules() {
    return 'Goal: Clear all seven columns.\nPlay: Tap the bottom card of a column to play it on the waste if it’s one rank higher or lower than the card showing. When nothing plays, tap the stock for a new card.\nKings and aces: In the classic rules, nothing plays on a king, and only a 2 plays on an ace. For an easier game, choose “Kings and aces connect” in the menu.\nScore: The number of cards left. Lower is better.\n\nDeals are random, so many can’t be cleared. Hint knows the order of the stock and shows a winning move when there is one.';
  }

  howtoOpts() { return { wrap: this.state ? this.state.wrap : this.wrap }; }

  statsKey() { return (this.state ? this.state.wrap : this.wrap) ? 'golf-wrap' : 'golf'; }

  deal(opts) {
    const seed = opts.seed || dealSeed({ deal: s => dealGolf(s, this.wrap), hopeless, avoid: this.state ? this.state.seed : 0 });
    // The same deal again keeps its rules, even if a change waits for the next deal.
    const same = opts.seed && this.state && this.state.seed === opts.seed;
    return dealGolf(seed, same ? this.state.wrap : this.wrap);
  }

  layout(W, H) {
    const g = columns(W, H, 7, { rowsTall: 4.5 });
    const { cw, ch } = g;
    const y0 = g.pad + 2, dy = Math.round(cw * 0.5);
    const piles = {};
    const yb = Math.min(Math.max(y0 + ch + dy * 4 + Math.round(ch * 0.45), Math.round(H * 0.56)), H - ch - g.pad - 18);
    T.forEach((t, i) => { piles[t] = { x: g.col(i), y: y0, fan: 'down', dyUp: dy, dyDown: dy, maxH: yb - y0 - 6 }; });
    const cx = W / 2;
    piles.stock = { x: Math.round(cx - cw - g.gap * 3), y: yb, fan: 'none', slot: true, count: true };
    piles.waste = { x: Math.round(cx + g.gap * 3), y: yb, fan: 'none', slot: true };
    return { cw, ch, piles };
  }

  grab(pile, i) {
    const p = this.state.piles[pile];
    return pile[0] === 't' && i === p.length - 1 ? 1 : 0;
  }

  hint() {
    const P = this.state.piles, h = hintFor(this.state, this.plan), m = h.move;
    this.plan = h.line || null;
    const say = h.kind === 'any' ? 'No sure win found, but this move is open.'
      : h.kind !== 'lost' ? ''
      : this.lostFromStart(() => hintFor(dealGolf(this.state.seed, this.state.wrap)).kind === 'lost') ? 'This deal can’t be cleared. Play on for a low score, or tap New.'
      : 'This deal can’t be cleared from here. Undo to try another way, or play on for a low score.';
    if (!m) return say ? { say } : null;
    if (m.turn) return { aim: ['stock'], say };
    return { lift: [[m.play, P[m.play].length - 1]], aim: ['waste'], say };
  }

  progress() { return 1 - left(this.state.piles) / 35; }

  // Lessons (js/guides/golf.js) are played by the classic rules.
  lessonState(L) {
    const piles = { stock: cardIds(L.stock).map(id => mk(id, false)), waste: cardIds(L.waste).map(id => mk(id, true)) };
    T.forEach((t, i) => { piles[t] = cardIds(L.cols[i]).map(id => mk(id, true)); });
    return { piles, seed: 0, wrap: false, run: 0 };
  }

  lessonVerdict() { return verdict(this.state); }

  canDrop(from, i, to) {
    const P = this.state.piles;
    return to === 'waste' && from[0] === 't' && plays(P[from][i], P.waste[P.waste.length - 1], this.state.wrap);
  }

  drop(from) {
    this.begin();
    const S = this.state, P = S.piles;
    const was = P.waste[P.waste.length - 1];
    P.waste.push(P[from].pop());
    this.lastMoved = cardCode(P.waste[P.waste.length - 1]);
    // Each card played without turning the stock is a step higher up the scale. What the music
    // hears (a Score of Golf's own sings the card itself): the run so far, the card's rank and
    // the one it was played on, where its column is, and a column cleared (how many are clear).
    S.run = (S.run || 0) + 1;
    sound.play('chain', heard(S, from, was));
    this.commit();
  }

  tap(pile, i) {
    const P = this.state.piles;
    if (pile === 'stock') {
      if (!P.stock.length) return;
      this.begin();
      P.waste.push(faceUp(P.stock.pop()));
      this.lastMoved = 'stock';
      this.state.run = 0;
      sound.play('draw', { rank: rankOf(P.waste[P.waste.length - 1]), stock: P.stock.length, pan: -0.15 });
      this.commit();
      return;
    }
    if (pile[0] !== 't' || i < 0) return;
    const last = P[pile].length - 1;
    if (this.canDrop(pile, last, 'waste')) this.drop(pile);
    else this.table.shake(pile, last, { rank: rankOf(P[pile][last]), pan: +((T.indexOf(pile) - 3) / 3).toFixed(2) });
  }

  isWon() { return left(this.state.piles) === 0; }

  // What the music hears when the game is lost or won: the cards left in the columns, and in the stock.
  endHeard() { const P = this.state.piles; return { left: left(P), stock: P.stock.length }; }

  finalScore() { return -this.state.piles.stock.length; }
  scoreOrder() { return { lowerIsBetter: true }; }
  winRows() { return [['Stock cards left', this.state.piles.stock.length]]; }

  async afterMove() {
    const S = this.state, P = S.piles;
    const n = left(P);
    if (n === 0 || P.stock.length || hasPlay(S)) return;
    const best = stats.score(this.statsKey(), n, true);
    setTimeout(() => {
      if (this.dead || this.state !== S || S.over) return;
      this.gameOver('Out of cards', [['Cards left', n + (best ? ' · New best!' : '')], ['Time', fmtTime(S.time)]]);
    }, 400);
  }

  statusItems() {
    const S = this.state;
    return [['Left', left(S.piles)], ['Stock', S.piles.stock.length], ['Time', fmtTime(S.time)]];
  }

  // Starts now or with the next deal (the player's pick, when a game is under way).
  setWrap(on) {
    if (on === this.wrap) return;
    const apply = () => { this.wrap = on; store.set('opt:golf:wrap', on); };
    if (this.state && this.state.wrap === on) { apply(); return; }
    const name = on ? 'Kings and aces connect' : 'Classic rules';
    this.shell.change({
      title: name + '?', noun: 'deal', underway: this.underway(),
      now: () => { apply(); this.newGame(); this.shell.toast(name); },
      later: () => { apply(); this.shell.toast(name + ' start with your next deal'); },
    });
  }

  nextOnly(on) { return this.wrap === on && !!this.state && this.state.wrap !== on; }

  extraMenu() {
    return [
      { label: 'Classic', group: 'Rules', hint: this.nextOnly(false) ? 'Next deal' : 'Kings stop a run', checked: !this.wrap, onTap: () => this.setWrap(false) },
      { label: 'Kings and aces connect', hint: this.nextOnly(true) ? 'Next deal' : 'Easier', checked: this.wrap, onTap: () => this.setWrap(true) },
    ];
  }

  statRows(key) {
    const rows = super.statRows(key);
    const best = store.get('stats:' + key, {}).bestScore;
    rows.push(['Fewest cards left', best == null ? '–' : Math.max(0, best)]);
    return rows;
  }

  showStats() {
    this.shell.dialog({
      title: 'Statistics',
      groups: [
        { name: 'Classic rules', rows: this.statRows('golf') },
        { name: 'Kings and aces connect', rows: this.statRows('golf-wrap') },
      ],
      actions: [{ label: 'Close', primary: true }],
    });
  }
}
