// Reversi: the rules and the computer player. No DOM here, so it runs in Node, in the
// page and in js/solve/reversi-worker.js alike.
//
// A board is a plain array of n*n squares, row by row from the top left: 1 for a disc of
// the side that moves first (dark), -1 for the other (light), 0 for empty. n is 8 for the
// usual game and 6 for the quick one.
//
//   newGame(n)        -> state { n, b, turn, ply, over, passed, last }
//   moves(S)          -> squares the side to move can play, each with the discs it turns
//   play(S, sq)       -> the next state (S is left as it was). If the next side has no
//                        move it passes by itself: state.passed names the side that passed.
//                        If neither side can move, state.over is true.
//   count(b)          -> { dark, light, empty }
//   winnerOf(S)       -> 1, -1, or 0 for a tie (only once over)
//   choose(S, level)  -> the computer's square ('easy' | 'medium' | 'hard')
//   hint(S)           -> { move, why, n } with why one of the keys of WHY in the game

export const DARK = 1, LIGHT = -1;
const DIRS = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];

export function newGame(n = 8) {
  const b = new Array(n * n).fill(0), h = n / 2;
  b[(h - 1) * n + h - 1] = LIGHT; b[h * n + h] = LIGHT;
  b[(h - 1) * n + h] = DARK; b[h * n + h - 1] = DARK;
  return { n, b, turn: DARK, ply: 0, over: false, passed: 0, last: null };
}

// The discs that a disc of `side` on `sq` would turn over (none: not a legal square).
export function flipsFor(b, n, sq, side) {
  if (b[sq]) return [];
  const r0 = (sq / n) | 0, c0 = sq % n, out = [];
  for (const [dr, dc] of DIRS) {
    let r = r0 + dr, c = c0 + dc;
    const run = [];
    while (r >= 0 && r < n && c >= 0 && c < n && b[r * n + c] === -side) { run.push(r * n + c); r += dr; c += dc; }
    if (run.length && r >= 0 && r < n && c >= 0 && c < n && b[r * n + c] === side) out.push(...run);
  }
  return out;
}

export function movesFor(b, n, side) {
  const out = [];
  for (let sq = 0; sq < n * n; sq++) {
    if (b[sq]) continue;
    const f = flipsFor(b, n, sq, side);
    if (f.length) out.push({ sq, flips: f });
  }
  return out;
}
export const moves = S => (S.over ? [] : movesFor(S.b, S.n, S.turn));

export function count(b) {
  let dark = 0, light = 0;
  for (const v of b) { if (v > 0) dark++; else if (v < 0) light++; }
  return { dark, light, empty: b.length - dark - light };
}

export function play(S, sq) {
  const flips = flipsFor(S.b, S.n, sq, S.turn);
  if (!flips.length) throw new Error('Not a legal square: ' + sq);
  const b = S.b.slice();
  b[sq] = S.turn;
  for (const f of flips) b[f] = S.turn;
  const next = { n: S.n, b, turn: -S.turn, ply: S.ply + 1, over: false, passed: 0, last: { sq, flips, side: S.turn } };
  if (!hasMove(b, S.n, next.turn)) {
    if (hasMove(b, S.n, S.turn)) { next.passed = next.turn; next.turn = S.turn; } else next.over = true;
  }
  return next;
}

function hasMove(b, n, side) {
  for (let sq = 0; sq < n * n; sq++) if (!b[sq] && flipsFor(b, n, sq, side).length) return true;
  return false;
}

export function winnerOf(S) {
  const c = count(S.b);
  return c.dark > c.light ? DARK : c.light > c.dark ? LIGHT : 0;
}

// ---------- squares by kind ----------

export const corners = n => [0, n - 1, n * (n - 1), n * n - 1];
// The squares next to an empty corner: giving one away usually gives the corner away.
export function nextToCorner(n, sq) {
  const r = (sq / n) | 0, c = sq % n;
  for (const k of corners(n)) {
    const kr = (k / n) | 0, kc = k % n;
    if (sq !== k && Math.abs(r - kr) <= 1 && Math.abs(c - kc) <= 1) return k;
  }
  return -1;
}
export const isEdge = (n, sq) => { const r = (sq / n) | 0, c = sq % n; return r === 0 || c === 0 || r === n - 1 || c === n - 1; };

// How much a square is worth to hold, for any board size: corners most, the squares that
// hand the other side a corner least, edges above the middle.
const WEIGHTS = {};
export function weights(n) {
  if (WEIGHTS[n]) return WEIGHTS[n];
  const w = new Array(n * n);
  for (let sq = 0; sq < n * n; sq++) {
    const r = (sq / n) | 0, c = sq % n, edgeR = r === 0 || r === n - 1, edgeC = c === 0 || c === n - 1;
    const k = nextToCorner(n, sq);
    if (edgeR && edgeC) w[sq] = 100;
    else if (k >= 0) w[sq] = edgeR || edgeC ? -20 : -50;
    else if (edgeR || edgeC) w[sq] = (r === 2 || c === 2 || r === n - 3 || c === n - 3) ? 10 : 5;
    else if (r === 1 || c === 1 || r === n - 2 || c === n - 2) w[sq] = -2;
    else w[sq] = 1;
  }
  return (WEIGHTS[n] = w);
}

// ---------- the search ----------
// Plays and takes back on one board in place, so the search makes no copies.

function apply(b, n, sq, side) {
  const f = flipsFor(b, n, sq, side);
  b[sq] = side;
  for (const x of f) b[x] = side;
  return f;
}
function undo(b, sq, f, side) {
  b[sq] = 0;
  for (const x of f) b[x] = -side;
}

// The board from `side`'s point of view: squares held (corners adjusted once taken),
// choices of move, and corners.
function evaluate(b, n, side) {
  const w = weights(n);
  let pos = 0;
  for (let sq = 0; sq < b.length; sq++) if (b[sq]) pos += b[sq] * w[sq];
  // A square next to a corner stops costing anything once the corner is filled.
  for (const k of corners(n)) {
    if (!b[k]) continue;
    for (let sq = 0; sq < b.length; sq++) if (b[sq] && nextToCorner(n, sq) === k) pos -= b[sq] * w[sq];
  }
  const mine = movesFor(b, n, side).length, theirs = movesFor(b, n, -side).length;
  const mob = mine + theirs ? (100 * (mine - theirs)) / (mine + theirs + 2) : 0;
  return side * pos + mob;
}

function final(b, side) { const c = count(b); return side * (c.dark - c.light) * 1000; }

class Out extends Error {}

function negamax(b, n, side, depth, alpha, beta, ctx, passed = false) {
  if (++ctx.nodes % 2048 === 0 && Date.now() > ctx.until) throw new Out();
  const list = movesFor(b, n, side);
  if (!list.length) {
    if (passed) return final(b, side);
    return -negamax(b, n, -side, depth, -beta, -alpha, ctx, true);
  }
  if (depth <= 0) return evaluate(b, n, side);
  const w = weights(n);
  list.sort((x, y) => w[y.sq] - w[x.sq]);
  let best = -Infinity;
  for (const m of list) {
    const f = apply(b, n, m.sq, side);
    const v = -negamax(b, n, -side, depth - 1, -beta, -alpha, ctx);
    undo(b, m.sq, f, side);
    if (v > best) best = v;
    if (v > alpha) alpha = v;
    if (alpha >= beta) break;
  }
  return best;
}

// Every move scored by a search `depth` deep (to the end when few squares are left).
// Returns [{ sq, v }] best first, or null if time ran out.
function scoreAll(S, depth, ctx) {
  const b = S.b.slice(), n = S.n, side = S.turn;
  const empty = count(b).empty;
  const d = empty <= ctx.exact ? 99 : depth;
  const out = [];
  try {
    for (const m of movesFor(b, n, side)) {
      const f = apply(b, n, m.sq, side);
      const v = -negamax(b, n, -side, d - 1, -Infinity, Infinity, ctx);
      undo(b, m.sq, f, side);
      out.push({ sq: m.sq, v });
    }
  } catch (e) { if (e instanceof Out) return null; throw e; }
  return out.sort((x, y) => y.v - x.v);
}

// The best move found within `ms`, deepening one ply at a time.
function deepest(S, { ms, exact, maxDepth = 12 }) {
  const ctx = { nodes: 0, until: Date.now() + ms, exact };
  let best = scoreAll(S, 1, { ...ctx, until: Infinity, exact: 0 });
  if (count(S.b).empty <= exact) {
    const all = scoreAll(S, 99, { ...ctx, until: Date.now() + ms * 3 });
    if (all) return all;
  }
  for (let d = 2; d <= maxDepth; d++) {
    const r = scoreAll(S, d, ctx);
    if (!r) break;
    best = r;
    if (Date.now() > ctx.until) break;
  }
  return best;
}

export const LEVELS = {
  // Easy: looks one move ahead, likes corners and lots of discs, and is often careless.
  easy: { careless: 0.35 },
  // Medium: three moves ahead, and exact over the last eight squares.
  medium: { depth: 3, exact: 8 },
  // Hard: as deep as it can in about two thirds of a second, exact over the last twelve.
  hard: { ms: 650, exact: 12 },
};

export function choose(S, level = 'medium', rand = Math.random) {
  const list = moves(S);
  if (!list.length) return null;
  if (list.length === 1) return list[0].sq;
  const L = LEVELS[level] || LEVELS.medium;
  if (L.careless != null) {
    if (rand() < L.careless) return list[(rand() * list.length) | 0].sq;
    const w = weights(S.n);
    let best = null, bv = -Infinity;
    for (const m of list) {
      const v = m.flips.length * 3 + (w[m.sq] > 50 ? 60 : 0) + rand() * 12;
      if (v > bv) { bv = v; best = m.sq; }
    }
    return best;
  }
  const scored = L.ms ? deepest(S, { ms: L.ms, exact: L.exact })
    : scoreAll(S, L.depth, { nodes: 0, until: Infinity, exact: L.exact });
  // Among moves of equal worth, any one, so games differ.
  const top = scored.filter(m => m.v === scored[0].v);
  return top[(rand() * top.length) | 0].sq;
}

// A good move for the side to move and the plainest reason for it.
export function hint(S, ms = 400) {
  const list = moves(S);
  if (!list.length) return null;
  if (list.length === 1) return { move: list[0].sq, why: 'only' };
  const n = S.n, empty = count(S.b).empty;
  const scored = deepest(S, { ms, exact: 12 });
  const move = scored[0].sq;
  if (empty <= 12) {
    // Exact from here: the result with best play on both sides.
    const margin = Math.round(scored[0].v / 1000);
    if (margin > 0) return { move, why: 'endWin', n: margin };
    if (margin === 0) return { move, why: 'endTie' };
    return { move, why: 'endBest' };
  }
  if (corners(n).includes(move)) return { move, why: 'corner' };
  const after = play(S, move);
  const theirs = after.turn === S.turn ? 0 : moves(after).length;
  const giveCorner = sq => { const a = play(S, sq); return a.turn !== S.turn && moves(a).some(m => corners(n).includes(m.sq)); };
  if (theirs === 0) return { move, why: 'pass' };
  if (!giveCorner(move) && list.some(m => giveCorner(m.sq) && m.sq !== move) && list.filter(m => !giveCorner(m.sq)).length <= 2) return { move, why: 'safe' };
  const least = Math.min(...list.map(m => { const a = play(S, m.sq); return a.turn === S.turn ? 0 : moves(a).length; }));
  if (theirs === least) return { move, why: 'squeeze', n: theirs };
  if (list.find(m => m.sq === move).flips.length <= Math.min(...list.map(m => m.flips.length))) return { move, why: 'quiet' };
  return { move, why: 'plan' };
}
