// Sliding blocks: the search behind the levels, the hints and the music's sense of how
// far along a level is. Nothing here touches the screen.
//
// The yard is 6 by 6. A block is { r, c, len, h }: its top-left square, its length (2 or
// 3) and whether it lies across (h) or stands upright. A block slides only along its
// length. Block 0 is the red one: it lies across on the third row (row 2) and leaves by
// the gap at that row's right end. A position is one number per block: the column of a
// block lying across, the row of one standing upright. One move is one block slid any
// distance.

export const SIZE = 6, EXIT_ROW = 2;

// A level is written as five lists of squares, one base-36 digit each (row * 6 + column),
// separated by dots: the red block, then blocks across of length 2, across of length 3,
// upright of length 2, upright of length 3.
const KINDS = [[2, true], [2, true], [3, true], [2, false], [3, false]];
export function parseLevel(text) {
  const parts = text.split('.');
  if (parts.length !== 5 || parts[0].length !== 1) throw new Error('Not a level: ' + text);
  const blocks = [];
  parts.forEach((list, k) => {
    for (const ch of list) {
      const at = parseInt(ch, 36);
      blocks.push({ r: Math.floor(at / 6), c: at % 6, len: KINDS[k][0], h: KINDS[k][1] });
    }
  });
  return blocks;
}
export function writeLevel(blocks, pos = startOf(blocks)) {
  const parts = ['', '', '', '', ''];
  blocks.forEach((b, i) => {
    const r = b.h ? b.r : pos[i], c = b.h ? pos[i] : b.c;
    parts[i === 0 ? 0 : (b.h ? 1 : 3) + (b.len === 3 ? 1 : 0)] += (r * 6 + c).toString(36);
  });
  return parts.join('.');
}

export const startOf = blocks => blocks.map(b => (b.h ? b.c : b.r));
export const solved = pos => pos[0] === SIZE - 2;

// Which block covers each square (-1 for none). Returns null if two overlap or one
// sticks out of the yard.
export function grid(blocks, pos) {
  const g = new Int8Array(36).fill(-1);
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];
    if (pos[i] < 0 || pos[i] + b.len > SIZE) return null;
    for (let k = 0; k < b.len; k++) {
      const at = b.h ? b.r * 6 + pos[i] + k : (pos[i] + k) * 6 + b.c;
      if (g[at] !== -1) return null;
      g[at] = i;
    }
  }
  return g;
}

// How far block i can slide each way from here: [lowest, highest] position.
export function reach(blocks, pos, i, g = grid(blocks, pos)) {
  const b = blocks[i];
  const at = p => (b.h ? b.r * 6 + p : p * 6 + b.c);
  let lo = pos[i], hi = pos[i];
  while (lo > 0 && g[at(lo - 1)] === -1) lo--;
  while (hi + b.len < SIZE && g[at(hi + b.len)] === -1) hi++;
  return [lo, hi];
}

// Every move from here, as [block, new position].
export function moves(blocks, pos, g = grid(blocks, pos)) {
  const out = [];
  for (let i = 0; i < blocks.length; i++) {
    const [lo, hi] = reach(blocks, pos, i, g);
    for (let p = lo; p <= hi; p++) if (p !== pos[i]) out.push([i, p]);
  }
  return out;
}

export const keyOf = pos => { let k = 0; for (let i = 0; i < pos.length; i++) k = k * 5 + pos[i]; return k; };
const unkey = (k, n) => { const pos = new Array(n); for (let i = n - 1; i >= 0; i--) { pos[i] = k % 5; k = Math.floor(k / 5); } return pos; };

// Every position that can be reached from this one, with the fewest moves from each to
// a solved one. Moves can always be taken back, so the reachable positions are the same
// from anywhere among them. Returns { dist: Map(key -> moves), size, far, farKey }, where
// `far` is the largest distance and farKey a position that has it; or null if `limit`
// positions were not enough. A position that cannot be solved has no entry.
export function chart(blocks, pos, limit = 400000) {
  const n = blocks.length, pow = new Array(n), g = new Int8Array(36), p = new Array(n);
  for (let i = n - 1, m = 1; i >= 0; i--, m *= 5) pow[i] = m;
  const goalStep = pow[0] * (SIZE - 2);
  // Calls visit(key of the position after each move) for every move from `key`.
  const each = (key, visit) => {
    for (let i = n - 1, k = key; i >= 0; i--) { p[i] = k % 5; k = (k - p[i]) / 5; }
    g.fill(-1);
    for (let i = 0; i < n; i++) { const b = blocks[i]; for (let k = 0; k < b.len; k++) g[b.h ? b.r * 6 + p[i] + k : (p[i] + k) * 6 + b.c] = i; }
    for (let i = 0; i < n; i++) {
      const b = blocks[i], base = b.h ? b.r * 6 : b.c, step = b.h ? 1 : 6;
      for (let q = p[i] - 1; q >= 0 && g[base + q * step] === -1; q--) visit(key + (q - p[i]) * pow[i]);
      for (let q = p[i] + 1; q + b.len <= SIZE && g[base + (q + b.len - 1) * step] === -1; q++) visit(key + (q - p[i]) * pow[i]);
    }
  };
  const start = keyOf(pos), seen = new Set([start]), all = [start], goals = [];
  let full = false;
  const add = k => { if (!seen.has(k)) { if (seen.size >= limit) full = true; else { seen.add(k); all.push(k); } } };
  for (let at = 0; at < all.length; at++) {
    const key = all[at];
    if (Math.floor(key / pow[0]) === SIZE - 2) goals.push(key);
    each(key, add);
    if (full) return null;
  }
  const dist = new Map();
  let front = goals, d = 0, far = 0, farKey = goals.length ? goals[0] : -1, next;
  for (const k of goals) dist.set(k, 0);
  const reachNew = k => { if (!dist.has(k)) { dist.set(k, d); next.push(k); far = d; farKey = k; } };
  while (front.length) {
    next = [];
    d++;
    for (const key of front) each(key, reachNew);
    front = next;
  }
  return { dist, size: seen.size, far, farKey, farPos: farKey < 0 ? null : unkey(farKey, n) };
}

// The moves from here that are on a shortest way out, given a chart. Each is
// [block, new position]. Empty if the position is solved or not on the chart.
export function bestMoves(blocks, pos, ch) {
  const d = ch.dist.get(keyOf(pos));
  if (!d) return [];
  return moves(blocks, pos).filter(([i, to]) => { const q = pos.slice(); q[i] = to; return ch.dist.get(keyOf(q)) === d - 1; });
}

// A shortest way out from here: a list of [block, new position].
export function solve(blocks, pos, ch = chart(blocks, pos)) {
  const out = [];
  if (!ch || !ch.dist.has(keyOf(pos))) return null;
  pos = pos.slice();
  while (!solved(pos)) { const m = bestMoves(blocks, pos, ch)[0]; out.push(m); pos[m[0]] = m[1]; }
  return out;
}
