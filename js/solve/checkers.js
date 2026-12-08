// Checkers: the rules and the computer player, with nothing that touches the screen
// (so Node can test them, and so the search can run in a worker).
//
// American checkers on the 32 dark squares of an 8 by 8 board. Dark moves first and
// moves up the board (towards row 0); light moves down. A man steps one square
// diagonally forward; a king one square any diagonal. A jump takes the piece jumped,
// and goes on jumping from where it lands while it can. A man that reaches the far
// row is crowned and its move ends there.
//
// `forced` is the one rule families differ on: by the book a player who can jump must
// (any jump, not the longest, but the whole run of it). With forced off, a jump is a
// choice and may stop part way.
//
// A game is drawn after 40 moves a side with no jump and no man moved, or when the
// same position comes up a third time with the same player to move.

export const DARK = 1, LIGHT = -1;
export const QUIET_LIMIT = 80;
const DIRS = [[-1, -1], [-1, 1], [1, -1], [1, 1]];

export const rowOf = i => i >> 3, colOf = i => i & 7;
export const playable = i => ((i >> 3) + (i & 7)) % 2 === 1;
export const sideOf = p => (p > 0 ? DARK : p < 0 ? LIGHT : 0);
export const isKing = p => p === 2 || p === -2;

export function newGame({ forced = true } = {}) {
  const b = new Array(64).fill(0);
  for (let i = 0; i < 64; i++) {
    if (!playable(i)) continue;
    if (rowOf(i) <= 2) b[i] = LIGHT;
    else if (rowOf(i) >= 5) b[i] = DARK;
  }
  const S = { b, turn: DARK, forced: !!forced, quiet: 0, ply: 0, seen: {}, over: null };
  S.seen[keyOf(S)] = 1;
  return S;
}

export const clone = S => ({ ...S, b: S.b.slice(), seen: { ...S.seen }, over: S.over && { ...S.over } });
const GLYPH = 'Ll.dD';
export const keyOf = S => S.b.map(p => GLYPH[p + 2]).join('') + (S.turn > 0 ? 'd' : 'l');

export function count(b) {
  const n = { dark: 0, light: 0, darkKings: 0, lightKings: 0 };
  for (const p of b) {
    if (p > 0) { n.dark++; if (p === 2) n.darkKings++; }
    else if (p < 0) { n.light++; if (p === -2) n.lightKings++; }
  }
  return n;
}

// ---------- moves ----------

// Finds the jumps open to the piece now standing at `cur` (the board already shows
// it lifted off its starting square). Returns whether there were any; whole runs are
// pushed to `out`, and with `partial` every stopping place along the way too.
function jumpsFrom(b, start, cur, piece, path, caps, taken, out, partial) {
  const side = piece > 0 ? 1 : -1, king = piece === 2 || piece === -2;
  const r = cur >> 3, c = cur & 7;
  let found = false;
  for (let d = 0; d < 4; d++) {
    const dr = DIRS[d][0], dc = DIRS[d][1];
    if (!king && dr !== -side) continue;
    const r2 = r + 2 * dr, c2 = c + 2 * dc;
    if (r2 < 0 || r2 > 7 || c2 < 0 || c2 > 7) continue;
    const mid = (r + dr) * 8 + c + dc, land = r2 * 8 + c2;
    const x = b[mid];
    if (x === 0 || (x > 0) === (side > 0) || b[land] !== 0) continue;
    found = true;
    b[mid] = 0;
    path.push(land); caps.push(mid); taken.push(x);
    const crown = !king && r2 === (side > 0 ? 0 : 7);
    const more = !crown && jumpsFrom(b, start, land, piece, path, caps, taken, out, partial);
    if (!more || partial) out.push({ from: start, path: path.slice(), caps: caps.slice(), taken: taken.slice(), crown });
    path.pop(); caps.pop(); taken.pop();
    b[mid] = x;
  }
  return found;
}

function gen(b, turn, forced, jumpsOnly) {
  const out = [];
  for (let i = 0; i < 64; i++) {
    const p = b[i];
    if (p === 0 || (p > 0) !== (turn > 0)) continue;
    b[i] = 0;
    jumpsFrom(b, i, i, p, [], [], [], out, !forced);
    b[i] = p;
  }
  if (jumpsOnly || (forced && out.length)) return out;
  for (let i = 0; i < 64; i++) {
    const p = b[i];
    if (p === 0 || (p > 0) !== (turn > 0)) continue;
    const king = p === 2 || p === -2, r = i >> 3, c = i & 7;
    for (let d = 0; d < 4; d++) {
      const dr = DIRS[d][0], dc = DIRS[d][1];
      if (!king && dr !== -turn) continue;
      const r2 = r + dr, c2 = c + dc;
      if (r2 < 0 || r2 > 7 || c2 < 0 || c2 > 7) continue;
      const to = r2 * 8 + c2;
      if (b[to] !== 0) continue;
      out.push({ from: i, path: [to], caps: [], taken: [], crown: !king && r2 === (turn > 0 ? 0 : 7) });
    }
  }
  return out;
}

// Every move open to the player whose turn it is. A move is
// { from, path: [squares landed on], caps: [squares jumped], crown }.
export const moves = S => (S.over ? [] : gen(S.b, S.turn, S.forced, false));
export const canJump = S => !S.over && gen(S.b, S.turn, true, true).length > 0;
export const lastOf = m => m.path[m.path.length - 1];
export const sameMove = (a, b) => a.from === b.from && a.path.length === b.path.length && a.path.every((x, i) => x === b.path[i]);

function make(b, m) {
  const p = b[m.from];
  b[m.from] = 0;
  for (let k = 0; k < m.caps.length; k++) b[m.caps[k]] = 0;
  b[m.path[m.path.length - 1]] = m.crown ? p * 2 : p;
}
function unmake(b, m) {
  const to = m.path[m.path.length - 1], p = b[to];
  b[to] = 0;
  for (let k = 0; k < m.caps.length; k++) b[m.caps[k]] = m.taken[k];
  b[m.from] = m.crown ? p / 2 : p;
}

// Plays a move (one of moves(S)) and says how the game stands: S.over is null, or
// { winner: DARK | LIGHT | 0, why: 'taken' | 'blocked' | 'quiet' | 'repeat' }.
export function play(S, m) {
  const man = !isKing(S.b[m.from]);
  make(S.b, m);
  S.quiet = m.caps.length || man ? 0 : S.quiet + 1;
  S.ply++;
  const mover = S.turn;
  S.turn = -S.turn;
  const k = keyOf(S);
  S.seen[k] = (S.seen[k] || 0) + 1;
  if (!gen(S.b, S.turn, S.forced, false).length) {
    const n = count(S.b);
    S.over = { winner: mover, why: (S.turn > 0 ? n.dark : n.light) ? 'blocked' : 'taken' };
  } else if (S.seen[k] >= 3) S.over = { winner: 0, why: 'repeat' };
  else if (S.quiet >= QUIET_LIMIT) S.over = { winner: 0, why: 'quiet' };
  return S;
}

// ---------- the computer player ----------

const WIN = 100000;
const CENTER = i => { const r = i >> 3, c = i & 7; return r >= 2 && r <= 5 && c >= 2 && c <= 5; };

// How good the board is for dark, in hundredths of a man.
export function evaluate(b) {
  let s = 0, nd = 0, nl = 0, kd = 0, kl = 0;
  for (let i = 0; i < 64; i++) {
    const p = b[i];
    if (p === 0) continue;
    const r = i >> 3, mid = CENTER(i);
    if (p === 1) { nd++; s += 100 + (7 - r) * 3 + (r === 7 ? 9 : 0) + (mid ? 3 : 0); }
    else if (p === -1) { nl++; s -= 100 + r * 3 + (r === 0 ? 9 : 0) + (mid ? 3 : 0); }
    else if (p === 2) { nd++; kd++; s += 165 + (mid ? 6 : 0); }
    else { nl++; kl++; s -= 165 + (mid ? 6 : 0); }
  }
  // A lead is worth more as the board empties, so the side ahead is glad to trade.
  if (nd !== nl) s += (nd - nl) * 240 / (nd + nl);
  // Late on, the side ahead should close in, not wander.
  if (nd + nl <= 8 && nd !== nl) {
    const lead = nd > nl ? 1 : -1;
    if (lead > 0 ? kd : kl) {
      let far = 0;
      for (let i = 0; i < 64; i++) {
        if (b[i] === 0 || (b[i] > 0) === (lead > 0)) continue;
        let best = 9;
        for (let j = 0; j < 64; j++) {
          if (b[j] !== 2 * lead) continue;
          const d = Math.max(Math.abs((i >> 3) - (j >> 3)), Math.abs((i & 7) - (j & 7)));
          if (d < best) best = d;
        }
        far += best;
      }
      s -= lead * far * 5;
    }
  }
  return s;
}

// Zobrist numbers, made the same way every time.
const Z = (() => {
  let a = 0x2F6E2B1;
  const next = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return (t ^ (t >>> 14)) >>> 0; };
  const hi = [], lo = [];
  for (let i = 0; i < 64 * 5 + 1; i++) { hi.push(next()); lo.push(next() & 0xFFFFF); }
  return { hi, lo };
})();
function hashOf(b, turn) {
  let h = 0, l = 0;
  for (let i = 0; i < 64; i++) {
    const p = b[i];
    if (p === 0) continue;
    const k = i * 5 + p + 2;
    h ^= Z.hi[k]; l ^= Z.lo[k];
  }
  if (turn < 0) { h ^= Z.hi[320]; l ^= Z.lo[320]; }
  return (h >>> 0) * 1048576 + l;
}

class Timeout extends Error {}

function searcher(forced, deadline, now) {
  const tt = new Map();
  let nodes = 0;
  // Jumps first, crownings next; the move the table remembers before either.
  const order = (list, hint) => {
    for (const m of list) m.o = m.caps.length * 10 + (m.crown ? 5 : 0) + (m.from * 64 + lastOf(m) === hint ? 1000 : 0);
    list.sort((x, y) => y.o - x.o);
  };
  // Past the last full move: go on while there are jumps, so a trade is never judged half way.
  function quiesce(b, turn, alpha, beta, ply) {
    if (++nodes % 2048 === 0 && now() > deadline) throw new Timeout();
    const all = gen(b, turn, forced, false);
    if (!all.length) return -WIN + ply;
    const jumps = all.filter(m => m.caps.length);
    if (!jumps.length || ply > 40) return turn * evaluate(b);
    let best = -Infinity;
    if (!forced) {
      best = turn * evaluate(b);
      if (best >= beta) return best;
      if (best > alpha) alpha = best;
    }
    order(jumps, -1);
    for (const m of jumps) {
      make(b, m);
      const v = -quiesce(b, -turn, -beta, -alpha, ply + 1);
      unmake(b, m);
      if (v > best) best = v;
      if (v > alpha) alpha = v;
      if (alpha >= beta) break;
    }
    return best;
  }
  function search(b, turn, depth, alpha, beta, ply) {
    if (depth <= 0) return quiesce(b, turn, alpha, beta, ply);
    if (++nodes % 2048 === 0 && now() > deadline) throw new Timeout();
    const h = hashOf(b, turn), e = tt.get(h), a0 = alpha;
    if (e && e.depth >= depth) {
      if (e.flag === 0) return e.score;
      if (e.flag < 0 && e.score <= alpha) return e.score;
      if (e.flag > 0 && e.score >= beta) return e.score;
    }
    const list = gen(b, turn, forced, false);
    if (!list.length) return -WIN + ply;
    order(list, e ? e.best : -1);
    let best = -Infinity, bestKey = -1;
    for (const m of list) {
      make(b, m);
      // A lone forced reply costs no depth, so long forced runs are seen to the end.
      const v = -search(b, -turn, list.length === 1 ? depth : depth - 1, -beta, -alpha, ply + 1);
      unmake(b, m);
      if (v > best) { best = v; bestKey = m.from * 64 + lastOf(m); }
      if (v > alpha) alpha = v;
      if (alpha >= beta) break;
    }
    tt.set(h, { depth, score: best, flag: best <= a0 ? -1 : best >= beta ? 1 : 0, best: bestKey });
    return best;
  }
  return { search, nodes: () => nodes };
}

// The levels. `depth` is how many moves ahead it looks, `noise` how far (in hundredths
// of a man) its judgment of a move can be off, `ms` how long Hard may think.
export const LEVELS = {
  easy: { depth: 1, noise: 130 },
  medium: { depth: 4, noise: 18 },
  hard: { depth: 20, noise: 0, ms: 600 },
};

// What every move is worth to the player to move, best first, looking `depth` moves
// ahead: [{ move, score }]. A position that would be the third repeat counts as a draw.
export function rate(S, depth, { ms = 5000, now = Date.now } = {}) {
  const list = moves(S), b = S.b.slice();
  const T = searcher(S.forced, now() + ms, now);
  const out = [];
  for (const m of list) {
    make(b, m);
    let v;
    const k = keyOf({ b, turn: -S.turn });
    if ((S.seen[k] || 0) >= 2) v = 0;
    else {
      try { v = -T.search(b, -S.turn, depth - 1, -Infinity, Infinity, 1); }
      catch (err) { if (!(err instanceof Timeout)) throw err; v = -S.turn * evaluate(b); }
    }
    unmake(b, m);
    out.push({ move: m, score: v });
  }
  return out.sort((x, y) => y.score - x.score);
}

// Chooses a move for the player whose turn it is. Returns { move, score, depth } or null.
export function choose(S, level = 'medium', { rnd = Math.random, now = Date.now, ms } = {}) {
  const L = LEVELS[level] || LEVELS.medium;
  const list = moves(S);
  if (!list.length) return null;
  if (list.length === 1) return { move: list[0], score: 0, depth: 0 };
  if (L.noise || S.ply < 4) {
    // Easy and Medium judge every move and are sometimes wrong; Hard does the same for
    // its first two moves only, so that its games do not all open alike.
    const depth = L.noise ? L.depth : 6, noise = L.noise || 7;
    const rated = rate(S, depth, { now }).map(x => ({ ...x, seen: x.score + (Math.abs(x.score) > WIN / 2 ? 0 : (rnd() * 2 - 1) * noise) }));
    rated.sort((x, y) => y.seen - x.seen);
    return { move: rated[0].move, score: rated[0].score, depth };
  }
  const budget = ms || L.ms, start = now(), b = S.b.slice();
  const T = searcher(S.forced, start + budget, now);
  let order = list.slice(), best = { move: order[0], score: 0, depth: 0 };
  try {
    for (let depth = 1; depth <= L.depth; depth++) {
      let alpha = -Infinity, top = null;
      const scored = [];
      for (const m of order) {
        make(b, m);
        let v;
        const k = keyOf({ b, turn: -S.turn });
        try {
          v = (S.seen[k] || 0) >= 2 ? 0 : -T.search(b, -S.turn, depth - 1, -Infinity, -alpha, 1);
        } finally { unmake(b, m); }
        scored.push([m, v]);
        if (v > alpha) { alpha = v; top = m; }
      }
      best = { move: top, score: alpha, depth };
      scored.sort((x, y) => y[1] - x[1]);
      order = scored.map(x => x[0]);
      if (Math.abs(alpha) > WIN / 2 || now() - start > budget / 2) break;
    }
  } catch (err) { if (!(err instanceof Timeout)) throw err; }
  return best;
}

// ---------- the hint ----------

// The best move found for the player to move, and why, in a word the game turns into
// a sentence: 'only', 'jump', 'crown', 'trade' (gives a piece to win more), 'save'
// (other moves lose a piece), 'least' (every move loses something), or 'safe'.
export function hint(S, { depth = 6, ms = 1200, now = Date.now } = {}) {
  const list = moves(S);
  if (!list.length) return null;
  if (list.length === 1) return { move: list[0], why: 'only' };
  const rated = rate(S, depth, { ms, now });
  const best = rated[0], m = best.move;
  const stand = S.turn * evaluate(S.b);
  let why = 'safe';
  if (m.caps.length) why = 'jump';
  else if (best.score - stand >= 70) {
    const T = { b: S.b.slice(), turn: -S.turn, forced: S.forced };
    make(T.b, m);
    why = gen(T.b, T.turn, true, true).length ? 'trade' : m.crown ? 'crown' : 'safe';
  } else if (m.crown) why = 'crown';
  else if (best.score - stand <= -70) why = 'least';
  else if (rated[rated.length - 1].score <= best.score - 70 && rated.filter(x => x.score > best.score - 70).length <= 2) why = 'save';
  return { move: m, why, score: best.score };
}
