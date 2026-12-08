// Dominoes: the rules and the computer player, with no screen. Two players, a double-six
// set, seven tiles each.
//
// Three games share this file:
//   'draw'  - stuck? draw from the pile until a tile fits (or the pile runs out, then pass)
//   'block' - stuck? pass. Nobody draws.
//   'fives' - draw rules, and a play also scores when the two open ends add to a multiple of 5
//
// A tile is [low, high]. The line is kept left to right as [left, right] pairs, so
// line[0][0] and line[line.length - 1][1] are the open ends.

import { mulberry32, shuffle } from '../core/util.js';

export const VARIANTS = ['draw', 'block', 'fives'];
export const LEVELS = ['easy', 'medium', 'hard'];

export const allTiles = () => {
  const t = [];
  for (let a = 0; a <= 6; a++) for (let b = a; b <= 6; b++) t.push([a, b]);
  return t;
};
export const pips = hand => hand.reduce((n, [a, b]) => n + a + b, 0);
export const same = (t, u) => t[0] === u[0] && t[1] === u[1];
const isDouble = t => t[0] === t[1];
const other = p => 1 - p;

export function newMatch({ variant = 'draw', target = 100, seed = 1 } = {}) {
  if (!VARIANTS.includes(variant)) throw new Error('unknown game: ' + variant);
  const G = { variant, target, seed, hand: 0, scores: [0, 0], lead: null, won: null };
  deal(G);
  return G;
}

// Deal the next hand. The first hand is led by whoever holds the highest double (or, with
// no double dealt, the heaviest tile) and that tile must be played first. Later hands are
// led by the winner of the hand before, with any tile.
export function deal(G) {
  G.hand += 1;
  const set = shuffle(allTiles(), mulberry32(G.seed * 7919 + G.hand));
  G.hands = [set.slice(0, 7), set.slice(7, 14)];
  G.yard = set.slice(14);
  G.line = [];
  G.start = 0;          // where in the line the first tile played now sits
  G.passes = 0;
  G.over = null;
  G.lacks = [[], []];
  G.must = null;
  if (G.lead == null) {
    const best = p => G.hands[p].reduce((m, t) => Math.max(m, opener(t)), -1);
    G.turn = best(0) >= best(1) ? 0 : 1;
    G.must = G.hands[G.turn].find(t => opener(t) === best(G.turn));
  } else G.turn = G.lead;
  return G;
}
const opener = t => (isDouble(t) ? 100 + t[0] : t[0] + t[1]);

export const ends = G => (G.line.length ? [G.line[0][0], G.line[G.line.length - 1][1]] : null);

// What the two open ends count for in the fives game: a double lying across an end counts
// both its halves.
export function endCount(G) {
  const n = G.line.length;
  if (!n) return 0;
  if (n === 1) return G.line[0][0] + G.line[0][1];
  const first = G.line[0], last = G.line[n - 1];
  return (isDouble(first) ? first[0] * 2 : first[0]) + (isDouble(last) ? last[1] * 2 : last[1]);
}

// The plays open to the player whose turn it is: {tile, side} with side 'L' or 'R'.
// A tile that fits both ends is listed for each, unless the ends are the same number.
export function plays(G, p = G.turn) {
  const out = [];
  if (G.over) return out;
  if (!G.line.length) {
    for (const tile of G.hands[p]) if (!G.must || same(tile, G.must)) out.push({ tile, side: 'R' });
    return out;
  }
  const [L, R] = ends(G);
  for (const tile of G.hands[p]) {
    const fitL = tile[0] === L || tile[1] === L, fitR = tile[0] === R || tile[1] === R;
    if (fitL) out.push({ tile, side: 'L' });
    if (fitR && !(fitL && L === R)) out.push({ tile, side: 'R' });
  }
  return out;
}

// Everything the player may do now: plays, or one 'draw', or one 'pass'.
export function legal(G, p = G.turn) {
  if (G.over) return [];
  const ps = plays(G, p);
  if (ps.length) return ps.map(m => ({ type: 'play', ...m }));
  if (G.variant !== 'block' && G.yard.length) return [{ type: 'draw' }];
  return [{ type: 'pass' }];
}

const note = (G, p) => {
  // p could not play: remember which numbers they were short of. In a drawing game an
  // earlier note stops being true once they pick up tiles, so start over each time.
  const e = ends(G);
  if (!e) return;
  if (G.variant !== 'block') G.lacks[p] = [];
  for (const n of e) if (!G.lacks[p].includes(n)) G.lacks[p].push(n);
};

// Make a move. Returns what happened, for the screen and the music:
// { type, player, tile?, side?, scored?, over? }.
export function apply(G, move) {
  if (G.over) throw new Error('the hand is over');
  const p = G.turn, ev = { type: move.type, player: p };
  if (move.type === 'draw') {
    if (G.variant === 'block' || !G.yard.length || plays(G, p).length) throw new Error('cannot draw now');
    note(G, p);
    const tile = G.yard.pop();
    G.hands[p].push(tile);
    ev.tile = tile;
    return ev; // same player goes again
  }
  if (move.type === 'pass') {
    if (legal(G, p)[0].type !== 'pass') throw new Error('cannot pass now');
    note(G, p);
    G.passes += 1;
    if (G.passes >= 2) finish(G, ev, null);
    else G.turn = other(p);
    return ev;
  }
  const ok = plays(G, p).find(m => same(m.tile, move.tile) && m.side === move.side) ||
    plays(G, p).find(m => same(m.tile, move.tile) && G.line.length && ends(G)[0] === ends(G)[1]);
  if (!ok) throw new Error('that tile does not fit there');
  if (ok.side !== move.side) ok.side = move.side === 'L' ? 'L' : 'R';
  const [a, b] = ok.tile, i = G.hands[p].findIndex(t => same(t, ok.tile));
  G.hands[p].splice(i, 1);
  if (!G.line.length) G.line.push([a, b]);
  else if (ok.side === 'L') { const L = ends(G)[0]; G.line.unshift(b === L ? [a, b] : [b, a]); G.start += 1; }
  else { const R = ends(G)[1]; G.line.push(a === R ? [a, b] : [b, a]); }
  G.must = null;
  G.passes = 0;
  ev.tile = ok.tile; ev.side = ok.side;
  if (G.variant === 'fives') {
    const c = endCount(G);
    if (c && c % 5 === 0) { G.scores[p] += c; ev.scored = c; }
  }
  if (!G.hands[p].length) finish(G, ev, p);
  else G.turn = other(p);
  return ev;
}

// The hand ends: someone went out, or nobody can move. Going out wins the pips left in the
// other hand. In a blocked hand the lighter hand wins the difference; equal hands win nothing.
function finish(G, ev, out) {
  const left = [pips(G.hands[0]), pips(G.hands[1])];
  let winner = out, points = 0;
  if (out != null) points = left[other(out)];
  else if (left[0] !== left[1]) { winner = left[0] < left[1] ? 0 : 1; points = Math.abs(left[0] - left[1]); }
  if (G.variant === 'fives') points = Math.round(points / 5) * 5;
  if (winner != null) { G.scores[winner] += points; G.lead = winner; }
  else if (G.lead == null) G.lead = G.turn;
  G.over = { winner, points, blocked: out == null, left };
  if (G.target && Math.max(...G.scores) >= G.target && G.scores[0] !== G.scores[1]) G.won = G.scores[0] > G.scores[1] ? 0 : 1;
  else if (!G.target) G.won = winner;
  ev.over = G.over;
}

// ---------- The computer player ----------

// How good a play looks without looking ahead. Used by Medium, and inside Hard's trials.
export function weigh(G, m, p = G.turn) {
  const [a, b] = m.tile;
  let v = (a + b) * 1.0;                       // get heavy tiles out
  if (a === b) v += 4;                         // doubles are hard to place later
  const rest = G.hands[p].filter(t => !same(t, m.tile));
  if (!rest.length) return 1000;
  const e = after(G, m);
  // keep tiles for both ends: count the tiles left that would still fit
  let fit = 0;
  for (const t of rest) if (t.includes(e[0]) || t.includes(e[1])) fit++;
  v += fit * 2.5;
  // an end the other player is known to be short of is worth keeping open
  const lack = G.lacks[other(p)];
  if (lack.includes(e[0])) v += 5;
  if (lack.includes(e[1])) v += 5;
  if (G.variant === 'fives') {
    const c = countAfter(G, m);
    if (c % 5 === 0) v += c * 2.2;
  }
  return v;
}
function after(G, m) {
  if (!G.line.length) return [m.tile[0], m.tile[1]];
  const [L, R] = ends(G), [a, b] = m.tile;
  return m.side === 'L' ? [a === L ? b : a, R] : [L, a === R ? b : a];
}
function countAfter(G, m) {
  const H = { ...G, line: G.line.slice() };
  const [a, b] = m.tile;
  if (!H.line.length) H.line.push([a, b]);
  else if (m.side === 'L') H.line.unshift(b === ends(G)[0] ? [a, b] : [b, a]);
  else H.line.push(a === ends(G)[1] ? [a, b] : [b, a]);
  return endCount(H);
}

const copy = G => ({
  ...G, scores: G.scores.slice(), hands: [G.hands[0].slice(), G.hands[1].slice()], yard: G.yard.slice(),
  line: G.line.slice(), lacks: [G.lacks[0].slice(), G.lacks[1].slice()],
});

const bestBy = (list, f) => list.reduce((best, m) => { const v = f(m); return !best || v > best.v ? { m, v } : best; }, null).m;
const greedy = G => { const ms = legal(G); return ms[0].type === 'play' ? bestBy(ms, m => weigh(G, m)) : ms[0]; };

// One guess at what p cannot see: the other hand and the pile, dealt from the unseen tiles
// so that the other hand avoids the numbers that player was short of, where possible.
function guess(G, p, rnd) {
  const o = other(p), H = copy(G);
  const unseen = shuffle([...G.hands[o], ...G.yard], rnd);
  const lack = G.lacks[o];
  unseen.sort((t, u) => (lack.includes(t[0]) || lack.includes(t[1]) ? 1 : 0) - (lack.includes(u[0]) || lack.includes(u[1]) ? 1 : 0));
  const n = G.hands[o].length;
  H.hands[o] = unseen.slice(0, n);
  H.yard = shuffle(unseen.slice(n), rnd);
  return H;
}

// Play a hand out with both sides choosing by weight; how far ahead p finishes.
function playOut(H, p) {
  const before = H.scores[p] - H.scores[other(p)];
  for (let i = 0; i < 200 && !H.over; i++) apply(H, greedy(H));
  return H.scores[p] - H.scores[other(p)] - before;
}

// Pick a move for the player whose turn it is.
//   easy:   any tile that fits
//   medium: the play that looks best now
//   hard:   tries every play against many guesses at the hidden tiles, and keeps the one
//           that comes out furthest ahead
export function choose(G, level = 'medium', rnd = Math.random, trials = 60) {
  const ms = legal(G);
  if (ms.length === 1 || ms[0].type !== 'play') return ms[0];
  if (level === 'easy') return ms[Math.floor(rnd() * ms.length)];
  if (level === 'medium') return bestBy(ms, m => weigh(G, m) + rnd() * 3);
  return rank(G, rnd, trials)[0].move;
}

// Hard's working, also used by Hint: every play with its average result, best first.
export function rank(G, rnd = Math.random, trials = 60) {
  const p = G.turn, ms = legal(G).filter(m => m.type === 'play');
  const sum = ms.map(() => 0);
  for (let t = 0; t < trials; t++) {
    const world = guess(G, p, rnd);
    ms.forEach((m, i) => {
      const H = copy(world);
      const ev = apply(H, m);
      sum[i] += (ev.scored || 0) + (H.over && H.over.winner === p ? H.over.points : 0) - (H.over && H.over.winner === other(p) ? H.over.points : 0) + (H.over ? 0 : playOut(H, p));
    });
  }
  return ms.map((move, i) => ({ move, value: sum[i] / trials + weigh(G, move) * 0.01 })).sort((x, y) => y.value - x.value);
}

// Hint: the play Hard would make, and one plain sentence saying why.
export function hint(G, rnd = Math.random, trials = 80) {
  const ms = legal(G);
  if (!ms.length) return null;
  if (ms[0].type === 'draw') return { move: ms[0], why: 'Nothing fits. Draw a tile.' };
  if (ms[0].type === 'pass') return { move: ms[0], why: 'Nothing fits. Pass.' };
  const move = ms.length === 1 ? ms[0] : rank(G, rnd, trials)[0].move;
  return { move, why: why(G, move, ms.length) };
}
function why(G, m, count) {
  const p = G.turn, rest = G.hands[p].filter(t => !same(t, m.tile));
  if (G.must) return 'The highest double starts the first hand.';
  if (!rest.length) return 'This is your last tile.';
  if (count === 1) return 'It is the only tile that fits.';
  if (G.variant === 'fives') { const c = countAfter(G, m); if (c % 5 === 0) return `The ends add to ${c}, so it scores ${c}.`; }
  const e = after(G, m), lack = G.lacks[other(p)];
  const shut = e.filter(n => lack.includes(n));
  if (shut.length === 2 || (shut.length && e[0] === e[1])) return `The other player was out of ${shut[0]}s${shut[1] != null && shut[1] !== shut[0] ? ` and ${shut[1]}s` : ''}. This leaves nothing else to play on.`;
  if (shut.length) return `The other player was out of ${shut[0]}s. This keeps a ${shut[0]} open.`;
  const fit = rest.filter(t => t.includes(e[0]) || t.includes(e[1])).length;
  if (m.tile[0] === m.tile[1]) return 'A double fits only one number. Play it while you can.';
  const heaviest = G.hands[p].every(t => t[0] + t[1] <= m.tile[0] + m.tile[1]);
  if (fit === rest.length) return 'Every tile you keep still fits an end.';
  if (heaviest) return 'It is your heaviest tile. Spots left in your hand go to the winner.';
  return fit ? (fit === 1 ? 'It leaves you 1 tile that fits the new ends.' : `It leaves you ${fit} tiles that fit the new ends.`) : 'It is the best of the tiles that fit.';
}
