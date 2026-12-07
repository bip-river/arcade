// The mystery game's rules and reasoning, with no screen and no setting: cards are numbers.
//
// The cards come in categories (who, where, what). One card of each is set aside as the
// answer and the rest are dealt out. On a turn a player names one card from each category;
// going round from the asker, the first player holding any of the three shows one of them
// to the asker alone. Everyone sees who had nothing and who showed a card, but not which.
//
// A Sheet is one player's notebook: for every card and every owner, yes, no or not known,
// plus the looser facts ("Bram holds one of these three"). The same Sheet drives the
// computer players, the notebook on screen and Hint. Its `level` says how much it works out:
//   0  what it holds and is shown, and now and then who had nothing on another player's turn
//   1  always who had nothing, and that every card has exactly one owner
//   2  also "one of these three" and counting how many cards each player holds

import { mulberry32, shuffle } from '../core/util.js';

export const YES = 1, NO = -1, UNKNOWN = 0;
// How often an Easy player takes in another player's turn.
export const EASY_HEED = 0.3;

// Card numbers run through the categories in order: sizes [6, 6, 6] gives 0-5, 6-11, 12-17.
export function layout(sizes) {
  const cats = [], catOf = [];
  let n = 0;
  for (let c = 0; c < sizes.length; c++) {
    cats.push(Array.from({ length: sizes[c] }, (_, i) => n + i));
    for (let i = 0; i < sizes[c]; i++) catOf.push(c);
    n += sizes[c];
  }
  return { cats, catOf, count: n };
}

// A new game. Cards that do not divide evenly are laid face up as `spare`.
export function deal(seed, { players = 3, sizes = [6, 6, 6] } = {}) {
  const rnd = mulberry32(seed);
  const { cats, catOf, count } = layout(sizes);
  const answer = cats.map(c => c[Math.floor(rnd() * c.length)]);
  const rest = shuffle(Array.from({ length: count }, (_, i) => i).filter(c => !answer.includes(c)), rnd);
  const each = Math.floor(rest.length / players);
  const hands = Array.from({ length: players }, (_, p) => rest.slice(p * each, (p + 1) * each).sort((a, b) => a - b));
  const spare = rest.slice(players * each).sort((a, b) => a - b);
  return { seed, sizes, cats, catOf, count, players, answer, hands, spare, turn: 0, out: new Array(players).fill(false), winner: -1, over: false, log: [] };
}

export const holds = (G, p, card) => G.hands[p].includes(card);

// Who answers a question, without choosing the card: { passed: [players], shower, can: [cards] }.
export function answerers(G, asker, trio) {
  const passed = [];
  for (let k = 1; k < G.players; k++) {
    const p = (asker + k) % G.players;
    const can = trio.filter(c => holds(G, p, c));
    if (can.length) return { passed, shower: p, can };
    passed.push(p);
  }
  return { passed, shower: -1, can: [] };
}

// Record a question and its answer. `card` is the one shown (it must be one the shower can show).
export function ask(G, asker, trio, card = null) {
  const a = answerers(G, asker, trio);
  if (a.shower >= 0 && !a.can.includes(card)) throw new Error('that card cannot be shown');
  const ev = { type: 'ask', asker, trio: trio.slice(), passed: a.passed, shower: a.shower, card: a.shower >= 0 ? card : null };
  G.log.push(ev);
  return ev;
}

// A player names the answer. Right wins; wrong and that player is out but keeps showing cards.
export function solve(G, player, trio) {
  const right = trio.every((c, i) => c === G.answer[i]);
  const ev = { type: 'solve', player, trio: trio.slice(), right };
  G.log.push(ev);
  if (right) { G.winner = player; G.over = true; } else {
    G.out[player] = true;
    const left = G.out.map((o, p) => (o ? -1 : p)).filter(p => p >= 0);
    if (left.length === 0) G.over = true;
  }
  return ev;
}

export function nextTurn(G) {
  if (G.over) return -1;
  for (let k = 1; k <= G.players; k++) {
    const p = (G.turn + k) % G.players;
    if (!G.out[p]) return (G.turn = p);
  }
  return -1;
}

// ---------- A player's notebook ----------

export class Sheet {
  constructor(G, me, level = 2, heed = level >= 1 ? 1 : EASY_HEED) {
    this.me = me; this.level = level; this.heed = heed;
    this.rnd = mulberry32((G.seed ^ (me + 1) * 0x9e3779b1) >>> 0);
    this.players = G.players; this.cats = G.cats; this.catOf = G.catOf; this.count = G.count;
    this.ANSWER = G.players; this.TABLE = G.players + 1; this.owners = G.players + 2;
    this.size = [...G.hands.map(h => h.length), G.cats.length, G.spare.length];
    this.k = new Int8Array(this.count * this.owners);
    this.why = new Array(this.count * this.owners).fill(null);
    this.clauses = [];      // { p, cards } : p holds at least one of cards
    this.shownTo = [];      // what I have shown: [asker, card]
    this.fresh = [];        // facts set since the last take()
    for (let c = 0; c < this.count; c++) {
      if (G.spare.includes(c)) this.set(c, this.TABLE, YES, { rule: 'table' });
      else this.set(c, this.TABLE, NO, { rule: 'table' });
      this.set(c, me, G.hands[me].includes(c) ? YES : NO, { rule: 'hand' });
    }
    this.think();
  }
  get(card, owner) { return this.k[card * this.owners + owner]; }
  set(card, owner, v, why) {
    const i = card * this.owners + owner;
    if (this.k[i] === v) return false;
    if (this.k[i] !== UNKNOWN) throw new Error(`notebook contradiction: card ${card}, owner ${owner}`);
    this.k[i] = v; this.why[i] = why; this.fresh.push({ card, owner, v, why });
    return true;
  }
  reason(card, owner) { return this.why[card * this.owners + owner]; }
  take() { const f = this.fresh; this.fresh = []; return f; }

  // Take in a question and its answer, as this player saw it.
  see(ev) {
    if (ev.type === 'solve') {
      // A wrong answer in public: at least one of the three is not in the answer. Too loose to use,
      // except when two of the three are already known to be right.
      if (!ev.right && this.level >= 2) this.wrong = (this.wrong || []).concat([ev.trio]);
      return this.think();
    }
    const mine = ev.asker === this.me;
    if (mine || this.heed >= 1 || this.rnd() < this.heed) for (const p of ev.passed) for (const c of ev.trio) this.set(c, p, NO, { rule: 'passed', ev });
    if (ev.shower >= 0) {
      if (mine) this.set(ev.card, ev.shower, YES, { rule: 'shown', ev });
      else if (ev.shower === this.me) this.shownTo.push([ev.asker, ev.card]);
      else if (this.level >= 2) this.clauses.push({ p: ev.shower, cards: ev.trio.slice(), ev });
    }
    return this.think();
  }

  // Work out everything that follows, as far as this notebook's level goes.
  think() {
    const { owners, count, ANSWER } = this;
    for (let changed = true; changed;) {
      changed = false;
      const put = (c, o, v, why) => { if (this.set(c, o, v, why)) changed = true; };
      for (let c = 0; c < count; c++) {
        let yes = -1, unknown = [];
        for (let o = 0; o < owners; o++) { const v = this.get(c, o); if (v === YES) yes = o; else if (v === UNKNOWN) unknown.push(o); }
        // A card someone holds is nowhere else.
        if (yes >= 0) for (const o of unknown) put(c, o, NO, { rule: 'owned', by: yes });
        // A card nobody else can hold is here.
        else if (unknown.length === 1) put(c, unknown[0], YES, { rule: 'nowhere-else' });
      }
      for (let o = 0; o < owners; o++) {
        const groups = o === ANSWER ? this.cats : this.level >= 2 || o === this.me ? [this.all()] : [];
        const want = o === ANSWER ? 1 : this.size[o];
        for (const g of groups) {
          const yes = g.filter(c => this.get(c, o) === YES), unknown = g.filter(c => this.get(c, o) === UNKNOWN);
          if (!unknown.length) continue;
          // Every card this owner holds is found: the rest are not theirs.
          if (yes.length === want && (o !== ANSWER || this.level >= 1)) for (const c of unknown) put(c, o, NO, { rule: 'full', owner: o });
          // Only just enough cards are left to fill the hand: they are all theirs.
          else if (yes.length + unknown.length === want) for (const c of unknown) put(c, o, YES, { rule: 'last-left', owner: o });
        }
      }
      if (this.level >= 2) {
        this.clauses = this.clauses.filter(cl => {
          if (cl.cards.some(c => this.get(c, cl.p) === YES)) return false;
          const open = cl.cards.filter(c => this.get(c, cl.p) === UNKNOWN);
          if (open.length === 1) { put(open[0], cl.p, YES, { rule: 'one-of', ev: cl.ev }); return false; }
          cl.open = open;
          return true;
        });
        for (const t of this.wrong || []) {
          const right = t.filter(c => this.get(c, ANSWER) === YES), open = t.filter(c => this.get(c, ANSWER) === UNKNOWN);
          if (right.length === t.length - 1 && open.length === 1) put(open[0], ANSWER, NO, { rule: 'wrong-answer' });
        }
      }
    }
    return this;
  }
  all() { return this._all || (this._all = Array.from({ length: this.count }, (_, i) => i)); }

  // Cards that could still be the answer, by category.
  open(cat) { return this.cats[cat].filter(c => this.get(c, this.ANSWER) !== NO); }
  known(cat) { return this.cats[cat].find(c => this.get(c, this.ANSWER) === YES) ?? -1; }
  solved() { return this.cats.every((_, i) => this.known(i) >= 0); }
  solution() { return this.cats.map((_, i) => this.known(i)); }
  // How many squares of the notebook are still blank.
  blanks() { let n = 0; for (const v of this.k) if (v === UNKNOWN) n++; return n; }
  maybe(card, owner) { return this.clauses.some(cl => cl.p === owner && cl.open && cl.open.includes(card)); }
}

// ---------- Computer players ----------

const pick = (a, rnd) => a[Math.floor(rnd() * a.length)];

// The three cards a computer player asks about.
export function chooseAsk(sheet, rnd = Math.random) {
  const { cats, me, ANSWER } = sheet;
  if (sheet.level === 0) return cats.map((_, i) => pick(sheet.open(i), rnd));
  const mine = cat => cats[cat].filter(c => sheet.get(c, me) === YES);
  // Squares of the notebook a card could still fill in.
  const blank = c => { let n = 0; for (let p = 0; p < sheet.players; p++) if (sheet.get(c, p) === UNKNOWN) n++; return n; };
  const choices = cats.map((_, i) => {
    const open = sheet.open(i);
    // A category already worked out: ask about a card of your own, so nobody can answer with it.
    if (open.length === 1) { const own = mine(i); return own.length ? own : open; }
    return open;
  });
  if (sheet.level === 1) return choices.map(ch => pick(ch, rnd));
  // Hard: the cards with the most left to learn about, and one of its own now and then to
  // force an answer from the other two categories.
  const unsolved = cats.map((_, i) => sheet.open(i).length > 1);
  let best = null, bestScore = -1;
  for (let tries = 0; tries < 60; tries++) {
    const trio = choices.map((ch, i) => (unsolved[i] && rnd() < 0.18 && mine(i).length ? pick(mine(i), rnd) : pick(ch, rnd)));
    let score = rnd() * 0.5;
    trio.forEach((c, i) => {
      if (!unsolved[i]) return;
      score += sheet.get(c, me) === YES ? 0.6 : blank(c) + (sheet.get(c, ANSWER) === UNKNOWN ? 1.5 : 0) + (sheet.maybe(c, (me + 1) % sheet.players) ? 0.8 : 0);
    });
    if (score > bestScore) { bestScore = score; best = trio; }
  }
  return best;
}

// The card a computer player shows when it holds more than one of the three.
export function chooseShow(sheet, asker, can, rnd = Math.random) {
  if (can.length === 1 || sheet.level === 0) return pick(can, rnd);
  // One this asker has seen already gives nothing away.
  const seen = can.filter(c => sheet.shownTo.some(([a, s]) => a === asker && s === c));
  if (seen.length) return seen[0];
  if (sheet.level >= 2) {
    const count = c => sheet.shownTo.filter(([, s]) => s === c).length;
    return can.slice().sort((a, b) => count(b) - count(a))[0];
  }
  return pick(can, rnd);
}

// Play a whole game between computer players; used by the tests and to measure the levels.
export function playOut(seed, levels, opts = {}) {
  const G = deal(seed, { players: levels.length, ...opts });
  const rnd = mulberry32(seed ^ 0x5bd1e995);
  const sheets = levels.map((lv, p) => new Sheet(G, p, lv));
  G.turn = Math.floor(rnd() * G.players);
  for (let turns = 1; turns < 400; turns++) {
    const p = G.turn, s = sheets[p];
    if (s.solved()) { solve(G, p, s.solution()); return { G, turns, winner: G.winner, sheets }; }
    const trio = chooseAsk(s, rnd);
    const a = answerers(G, p, trio);
    const card = a.shower >= 0 ? chooseShow(sheets[a.shower], p, a.can, rnd) : null;
    const ev = ask(G, p, trio, card);
    for (const sh of sheets) sh.see(ev);
    nextTurn(G);
  }
  return { G, turns: 400, winner: -1, sheets };
}
