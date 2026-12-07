// Walls: balls bounce around a field. Swipe to grow a wall from under your finger, both
// ways at once. When a wall reaches both sides, any part of the field left with no ball
// in it is fenced off. Fence off enough and the board is cleared; the next has one more
// ball. A ball that hits a wall still growing breaks that half of it.
// The rules come first, with nothing in them that touches the screen (so Node can test
// them). They are exact: the same state stepped the same number of times gives the same
// result, which is what lets Hint try a wall out before suggesting it.

import { clamp } from '../core/util.js';

export const COLS = 22, ROWS = 30;
export const DT = 1 / 120;          // one step of the rules, in seconds
export const R = 0.42;              // a ball's half-width, in squares
export const GROW = 13;             // squares a second each end of a wall grows
export const TARGET = 0.75;
export const LIVES = 3;
const OPEN = 0, WALL = 1, FENCED = 2;

// A small seeded generator whose whole state is one number (as in Pipes).
export function rand(S) {
  let t = (S.r = (S.r + 0x6D2B79F5) | 0);
  t = Math.imul(t ^ (t >>> 15), 1 | t);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

// How each board is set: board 1 has two balls, each board one more, a little faster.
export function boardRules(n) {
  return { balls: Math.min(9, n + 1), speed: Math.min(11, 6 + 0.5 * (n - 1)) };
}

export function newGame(seed = 1) {
  const S = { r: seed | 0, board: 0, score: 0, cleared: 0, lives: LIVES, walls: 0 };
  newBoard(S);
  return S;
}

export function newBoard(S) {
  S.board++;
  const B = boardRules(S.board);
  S.grid = new Array(COLS * ROWS).fill(OPEN);
  S.solid = 0; S.wall = null; S.done = false; S.ended = false; S.t = 0; S.broken = 0;
  S.balls = [];
  for (let i = 0; i < B.balls; i++) {
    // Headings stay clear of straight across and straight up, so no ball runs along a wall for long.
    const a = (0.2 + 0.6 * rand(S)) * Math.PI / 2, q = Math.floor(rand(S) * 4);
    const vx = Math.cos(a) * B.speed * (q & 1 ? -1 : 1), vy = Math.sin(a) * B.speed * (q & 2 ? -1 : 1);
    S.balls.push({ x: 2 + rand(S) * (COLS - 4), y: 2 + rand(S) * (ROWS - 4), vx, vy });
  }
  return S;
}

export const at = (c, r) => r * COLS + c;
export const solidAt = (S, c, r) => c < 0 || r < 0 || c >= COLS || r >= ROWS || S.grid[at(c, r)] !== OPEN;
export const fencedPart = S => S.solid / (COLS * ROWS);

function boxHitsSolid(S, x, y) {
  const c0 = Math.floor(x - R), c1 = Math.floor(x + R), r0 = Math.floor(y - R), r1 = Math.floor(y + R);
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (solidAt(S, c, r)) return true;
  return false;
}

// The two ends of the wall being grown. Each is a strip one square wide that starts at
// the square touched and runs away from it; `n` is how far it has got, in squares.
// End 0 runs left or up, end 1 right or down.
export function endRect(w, k) {
  const n = w.ends[k].n;
  if (w.dir === 'h') return k ? [w.c, w.r, w.c + 1 + n, w.r + 1] : [w.c - n, w.r, w.c + 1, w.r + 1];
  return k ? [w.c, w.r, w.c + 1, w.r + 1 + n] : [w.c, w.r - n, w.c + 1, w.r + 1];
}
function room(S, w, k) {
  const dc = w.dir === 'h' ? (k ? 1 : -1) : 0, dr = w.dir === 'v' ? (k ? 1 : -1) : 0;
  let n = 0;
  while (!solidAt(S, w.c + dc * (n + 1), w.r + dr * (n + 1))) n++;
  return n;
}

// Starts a wall at square (c, r), across ('h') or up and down ('v').
// Returns false if one is still growing or the square is not open.
export function startWall(S, c, r, dir) {
  if (S.ended || S.done || S.wall || solidAt(S, c, r) || (dir !== 'h' && dir !== 'v')) return false;
  S.wall = { dir, c, r, ends: [{ n: 0, state: 'grow' }, { n: 0, state: 'grow' }] };
  S.walls++;
  return true;
}

// Fences off every open square no ball can reach. Returns how many squares that was.
export function fence(S) {
  const seen = new Uint8Array(COLS * ROWS), stack = [];
  for (const b of S.balls) {
    const i = at(clamp(Math.floor(b.x), 0, COLS - 1), clamp(Math.floor(b.y), 0, ROWS - 1));
    if (!seen[i] && S.grid[i] === OPEN) { seen[i] = 1; stack.push(i); }
  }
  while (stack.length) {
    const i = stack.pop(), c = i % COLS, r = (i - c) / COLS;
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const cc = c + dc, rr = r + dr;
      if (cc < 0 || rr < 0 || cc >= COLS || rr >= ROWS) continue;
      const j = at(cc, rr);
      if (!seen[j] && S.grid[j] === OPEN) { seen[j] = 1; stack.push(j); }
    }
  }
  let n = 0;
  for (let i = 0; i < seen.length; i++) if (S.grid[i] === OPEN && !seen[i]) { S.grid[i] = FENCED; n++; }
  S.solid += n;
  return n;
}

function finishEnd(S, w, k, out) {
  const [x0, y0, x1, y1] = endRect(w, k);
  let laid = 0;
  for (let r = Math.round(y0); r < Math.round(y1); r++) for (let c = Math.round(x0); c < Math.round(x1); c++) {
    if (S.grid[at(c, r)] === OPEN) { S.grid[at(c, r)] = WALL; laid++; }
  }
  S.solid += laid;
  w.ends[k].state = 'done';
  const fenced = fence(S);
  const gained = laid + fenced;
  S.score += gained;
  out.push({ built: k, laid, fenced, part: fencedPart(S) });
  if (fencedPart(S) >= TARGET && !S.done) {
    S.done = true; S.cleared++;
    // Past the goal, every extra square counts five times; lives left count too.
    const extra = Math.round((fencedPart(S) - TARGET) * COLS * ROWS) * 5 + S.lives * 20;
    S.score += extra;
    out.push({ cleared: S.board, extra });
  }
}

// Moves everything on by one step of DT seconds. Returns what happened, in order:
//   { bounce: ball index, x, y }             a ball came off a wall or the edge
//   { broke: end, ball }                     a ball broke one end of the growing wall
//   { built: end, laid, fenced, part }       an end reached the side and became wall
//   { cleared: board, extra }                enough is fenced off
//   { lost: true }                           the last life went
export function tick(S) {
  const out = [];
  if (S.ended || S.done) return out;
  S.t += DT;
  const w = S.wall;
  if (w) {
    for (let k = 0; k < 2; k++) {
      const e = w.ends[k];
      if (e.state !== 'grow') continue;
      const lim = room(S, w, k);
      e.n = Math.min(lim, e.n + GROW * DT);
      if (e.n >= lim) { e.n = lim; finishEnd(S, w, k, out); }
    }
  }
  for (let i = 0; i < S.balls.length; i++) {
    const b = S.balls[i];
    let hit = false;
    const nx = b.x + b.vx * DT;
    if (boxHitsSolid(S, nx, b.y)) { b.vx = -b.vx; hit = true; } else b.x = nx;
    const ny = b.y + b.vy * DT;
    if (boxHitsSolid(S, b.x, ny)) { b.vy = -b.vy; hit = true; } else b.y = ny;
    if (hit) out.push({ bounce: i, x: b.x, y: b.y });
    if (S.wall && !S.done) {
      for (let k = 0; k < 2; k++) {
        if (w.ends[k].state !== 'grow') continue;
        const [x0, y0, x1, y1] = endRect(w, k);
        if (b.x + R <= x0 || b.x - R >= x1 || b.y + R <= y0 || b.y - R >= y1) continue;
        // Off the side of the wall, or off its tip.
        const side = w.dir === 'h' ? (b.y < y0 || b.y > y1) : (b.x < x0 || b.x > x1);
        if (w.dir === 'h' ? side : !side) b.vy = -b.vy; else b.vx = -b.vx;
        w.ends[k].state = 'broke';
        S.broken++; S.lives--;
        out.push({ broke: k, ball: i });
      }
    }
  }
  if (w && w.ends.every(e => e.state !== 'grow')) S.wall = null;
  if (S.lives <= 0 && !S.done) { S.ended = true; S.wall = null; out.push({ lost: true }); }
  return out;
}

export function clone(S) {
  return { ...S, grid: S.grid.slice(), balls: S.balls.map(b => ({ ...b })), wall: S.wall && { ...S.wall, ends: S.wall.ends.map(e => ({ ...e })) } };
}

// Tries a wall out on a copy: how many squares it would add, and whether any end breaks.
export function tryWall(S, c, r, dir) {
  const T = clone(S);
  if (!startWall(T, c, r, dir)) return null;
  const before = T.solid;
  let broke = 0;
  for (let n = 0; n < 6 / DT && T.wall && !T.done && !T.ended; n++) for (const e of tick(T)) if (e.broke != null) broke++;
  return { c, r, dir, gain: T.solid - before, broke, cleared: T.done };
}

// The best wall to start this instant: the one that fences off the most with no end
// broken. Looks at every other square, both ways. Null if no wall is safe right now.
export function hint(S) {
  if (S.ended || S.done || S.wall) return null;
  let best = null;
  for (let r = 0; r < ROWS; r += 2) for (let c = 0; c < COLS; c += 2) {
    if (solidAt(S, c, r)) continue;
    for (const dir of ['h', 'v']) {
      const t = tryWall(S, c, r, dir);
      if (t && !t.broke && (!best || t.gain > best.gain)) best = t;
    }
  }
  return best;
}

// How far along the run is, for the music: each board cleared is a fifth.
export const progress = S => clamp((S.cleared - (S.done ? 1 : 0) + Math.min(1, fencedPart(S) / TARGET)) / 5, 0, 1);

export function valid(S) {
  return !!S && Array.isArray(S.grid) && S.grid.length === COLS * ROWS && Array.isArray(S.balls) && S.balls.length > 0 &&
    S.balls.every(b => [b.x, b.y, b.vx, b.vy].every(Number.isFinite)) && Number.isFinite(S.lives);
}
