// Cat & Mouse: push rows of blocks to box in the cats. The rules come first, with nothing
// in them that touches the screen (so Node can test them); the screen is in
// catmouseview.js.
//
// The board is a grid of squares, numbered across then down. A square is empty, a
// block (the mouse can push it), or a wall (nothing moves it). The mouse moves one
// square at a time, up, down, left or right. Moving into a block pushes the whole row of
// blocks in front of it, if the square past the row is empty.
//
// Cats move one square at a time the same four ways, along the shortest way to the
// mouse. A cat shut into a space of three squares or fewer is caught: it curls up and
// stays put. Catch every cat to
// clear the board. A cat that steps onto the mouse costs a life and sends the loose cats
// back to where they started; the third life lost loses the board.
//
// Timing. The cats step on a steady beat (the screen calls catsStep() on a timer) and
// the mouse moves as fast as the player can. The searches here need a fixed pace to
// reason with, so they use turn(): the cats step after every second move of the mouse
// (`PACE`). A way through found like that is a guide for real play, not a promise.

import { el, mulberry32, fmtTime, fmtNum, clamp } from '../core/util.js';
import { store, stats } from '../core/store.js';
import { sound } from '../core/sound.js';
import { haptics } from '../core/haptics.js';
import { guideHint } from '../guides/index.js';

export const W = 11, H = 15;
export const EMPTY = 0, BLOCK = 1, WALL = 2;
// up, right, down, left
export const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
export const DIR_NAMES = ['up', 'right', 'down', 'left'];
export const PACE = 2;
export const LIVES = 3;

export const xy = i => [i % W, Math.floor(i / W)];
export const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? -1 : y * W + x);
export const next = (i, d) => { const [x, y] = xy(i); return at(x + DIRS[d][0], y + DIRS[d][1]); };

export const clone = S => ({ ...S, cells: S.cells.slice(), cats: S.cats.map(c => ({ ...c })), hist: [] });
const catAt = (S, i) => S.cats.findIndex(c => c.at === i);
export const caughtCount = S => S.cats.reduce((n, c) => n + (c.sleep ? 1 : 0), 0);
export const allCaught = S => S.cats.every(c => c.sleep);

// ---------- boards ----------

// Board n is the same for everyone: its layout comes from n alone. Each one is checked:
// a board is only used if a search finds a way to catch every cat (see solve()).
// The number of cats and walls grows slowly with n.
export function catsFor(n) { return Math.min(4, 1 + Math.floor((n - 1) / 4)); }

export function layout(n, seed) {
  const rnd = mulberry32(seed * 7919 + n);
  const cells = new Array(W * H).fill(EMPTY);
  // a field of blocks, two squares in from the sides and three from the top and bottom
  for (let y = 3; y < H - 3; y++) for (let x = 2; x < W - 2; x++) cells[at(x, y)] = BLOCK;
  const mouse = at(5, 7);
  // a few gaps in the field, more on later boards
  const holes = 4 + Math.min(10, Math.floor(n / 2));
  for (let k = 0; k < holes; k++) {
    const i = at(2 + Math.floor(rnd() * (W - 4)), 3 + Math.floor(rnd() * (H - 6)));
    cells[i] = EMPTY;
  }
  // fixed walls: a few on early boards, more later, never on the mouse
  const walls = 2 + Math.min(10, Math.floor(n / 2));
  for (let k = 0; k < walls; k++) {
    const i = Math.floor(rnd() * W * H);
    const [x, y] = xy(i);
    if (Math.abs(x - 5) + Math.abs(y - 7) > 1) cells[i] = WALL;
  }
  cells[mouse] = EMPTY;
  // cats start in the open ring, as far from the mouse as they can
  const spots = [at(0, 0), at(W - 1, H - 1), at(W - 1, 0), at(0, H - 1), at(5, 0), at(5, H - 1)];
  const cats = [];
  const start = Math.floor(rnd() * 2);
  for (let k = 0; k < catsFor(n); k++) {
    const i = spots[(start * 2 + k) % spots.length];
    cells[i] = EMPTY;
    cats.push({ at: i, home: i, sleep: false });
  }
  return { board: n, seed, cells, mouse, cats, lives: LIVES, moves: 0, time: 0, hist: [], lost: false, won: false };
}

// A layout fit to play: no cat starts caught, and every cat has room to move.
export const fair = S => !S.cats.some(c => penOf(S, c.at) <= PEN) &&
  S.cats.every(c => DIRS.some((_, d) => { const j = next(c.at, d); return j >= 0 && S.cells[j] === EMPTY; }));

// The series: the first seed of each board that a search could clear
// (tools/deals/catmouse.mjs works them out). Board n is the same for everyone.
export const BOARD_SEEDS = [1, 2, 1, 1, 1, 5, 1, 1, 2, 2, 2, 3, 3, 1, 4, 2, 6, 5, 8, 18, 11, 1, 2, 1, 16, 2, 4, 3, 9, 8, 3, 17, 4, 1, 25, 4, 6, 2, 21, 4, 7, 13, 5, 6, 5, 2, 1, 1, 1, 2, 2, 1, 6, 1, 4, 4, 4, 2, 2, 2];
export const SERIES = BOARD_SEEDS.length;
// Past the series, boards are fresh: a seed drawn from FRESH_SEEDS, each one a layout of
// the last board's kind that the same search could clear.
export const FRESH_SEEDS = [
  6, 9, 10, 18, 19, 51, 57, 58, 59, 72, 74, 83, 85, 87, 88, 100, 102, 107, 110, 112, 115, 122, 127, 129,
  130, 141, 143, 144, 146, 147, 148, 149, 161, 163, 164, 165, 166, 193, 224, 230, 233, 237, 246, 247, 252, 253, 261, 266,
  268, 273, 278, 281, 284, 289, 292, 304, 314, 318, 319, 320, 328, 331, 333, 342, 349, 352, 353, 354, 362, 380, 389, 401,
  402, 412, 418, 420, 424, 426, 431, 436, 443, 446, 449, 458, 466, 473, 475, 479, 480, 485, 486, 494, 500, 501, 504, 507,
  511, 514, 520, 524, 527, 531, 537, 547, 554, 555, 561, 564, 568, 575, 581, 587, 588, 606, 609, 613, 621, 625, 635, 644,
  659, 665, 668, 673, 686, 687, 689, 699, 710, 713, 717, 719, 724, 731, 741, 743, 749, 752, 756, 757, 758, 759, 761, 765,
  767, 768, 770, 771, 777, 779, 785, 796, 801, 806, 810, 812, 815, 843, 845, 858, 861, 882, 884, 885, 898, 899, 903, 906,
  919, 930, 937, 945, 947, 960, 961, 972, 979, 984, 986, 987, 988, 991, 995, 1014, 1018, 1040, 1046, 1050, 1053, 1059, 1062, 1063,
  1072, 1082, 1092, 1103, 1118, 1125, 1137, 1141, 1153, 1158, 1166, 1170, 1174, 1178, 1179, 1180, 1182, 1186, 1197, 1200, 1213, 1214, 1216, 1220,
  1222, 1224, 1228, 1234, 1235, 1236, 1238, 1255, 1274, 1276, 1277, 1281, 1293, 1295, 1297, 1299, 1302, 1306, 1309, 1312, 1314, 1317, 1323, 1334,
];
export const isFresh = n => n > SERIES;

export function deal(n, rnd = Math.random) {
  if (!isFresh(n)) return layout(n, BOARD_SEEDS[n - 1]);
  const S = layout(SERIES, FRESH_SEEDS[Math.floor(rnd() * FRESH_SEEDS.length)]);
  S.board = n;
  return S;
}


// ---------- moves ----------

// Moves the mouse one square in direction d. Returns null, changing nothing, when it
// can't go; otherwise { pushed }, the number of blocks pushed.
export function moveMouse(S, d) {
  if (S.lost || S.won) return null;
  const t = next(S.mouse, d);
  if (t < 0 || S.cells[t] === WALL || catAt(S, t) >= 0) return null;
  let pushed = 0;
  if (S.cells[t] === BLOCK) {
    let e = t;
    while (e >= 0 && S.cells[e] === BLOCK) { e = next(e, d); pushed++; }
    if (e < 0 || S.cells[e] !== EMPTY || catAt(S, e) >= 0) return null;
    S.cells[e] = BLOCK;
    S.cells[t] = EMPTY;
  }
  S.mouse = t;
  S.moves++;
  return { pushed };
}

// Every square's distance from the mouse, counting only empty squares a cat could cross.
function distances(S) {
  const dist = new Int16Array(W * H).fill(-1), q = [S.mouse];
  dist[S.mouse] = 0;
  for (let k = 0; k < q.length; k++) {
    const i = q[k];
    for (let d = 0; d < 4; d++) {
      const j = next(i, d);
      if (j >= 0 && dist[j] < 0 && S.cells[j] === EMPTY && !S.cats.some(c => c.sleep && c.at === j)) { dist[j] = dist[i] + 1; q.push(j); }
    }
  }
  return dist;
}

const manhattan = (a, b) => { const [x, y] = xy(a), [u, v] = xy(b); return Math.abs(x - u) + Math.abs(y - v); };

// A cat reached the mouse: a life is lost. With lives left, every loose cat goes back to
// where it started (or the nearest empty square to it), and play goes on.
function loseLife(S) {
  S.lives = (S.lives == null ? LIVES : S.lives) - 1;
  if (S.lives <= 0) { S.lives = 0; S.lost = true; return; }
  const loose = S.cats.filter(c => !c.sleep);
  for (const c of loose) c.at = -1;
  for (const c of loose) {
    const free = i => S.cells[i] === EMPTY && i !== S.mouse && catAt(S, i) < 0 && manhattan(i, S.mouse) > 3;
    let best = -1;
    for (let i = 0; i < W * H; i++) if (free(i) && (best < 0 || manhattan(i, c.home) < manhattan(best, c.home))) best = i;
    c.at = best < 0 ? c.home : best;
  }
}

// Every cat still loose takes one step. Returns `slept`, the cats caught by this step,
// and { caught: true } if a cat reached the mouse (a life is lost; see loseLife).
export function catsStep(S) {
  if (S.lost || S.won) return { slept: [] };
  const dist = distances(S);
  for (const c of S.cats) {
    if (c.sleep) continue;
    let best = -1, bestScore = Infinity;
    for (let d = 0; d < 4; d++) {
      const j = next(c.at, d);
      if (j < 0) continue;
      if (j === S.mouse) { loseLife(S); return { caught: true, slept: S.lost ? [] : settle(S) }; }
      if (S.cells[j] !== EMPTY || catAt(S, j) >= 0) continue;
      // the shortest way when there is one; otherwise just closer as the crow flies
      const score = dist[j] >= 0 ? dist[j] : 1000 + manhattan(j, S.mouse);
      if (score < bestScore) { bestScore = score; best = j; }
    }
    // a cat with no way through only wanders if that brings it closer
    if (best >= 0 && (bestScore < 1000 || bestScore - 1000 < manhattan(c.at, S.mouse))) c.at = best;
  }
  return { slept: settle(S) };
}

// Catches every loose cat shut into a pen: the squares it can still walk to (its own
// included) number PEN or fewer, and the mouse isn't among them. Other loose cats
// don't wall a cat in: they may move. Returns the cats newly caught.
export const PEN = 3;
export function penOf(S, i, limit = PEN + 1) {
  const seen = new Set([i]), q = [i];
  for (let k = 0; k < q.length && seen.size <= limit; k++) {
    for (let d = 0; d < 4; d++) {
      const j = next(q[k], d);
      if (j < 0 || seen.has(j)) continue;
      if (j === S.mouse) return Infinity;
      const o = catAt(S, j);
      if (S.cells[j] === EMPTY && (o < 0 || !S.cats[o].sleep)) { seen.add(j); q.push(j); }
    }
  }
  return seen.size;
}
export function settle(S) {
  const out = [];
  S.cats.forEach((c, k) => {
    if (!c.sleep && penOf(S, c.at) <= PEN) { c.sleep = true; out.push(k); }
  });
  if (allCaught(S)) S.won = true;
  return out;
}

// One whole turn, as played without the beat: the mouse moves, any cats it boxed in are
// caught, and on every second move the cats step. Kept in the history for Undo.
// Returns null if the mouse can't go that way.
export function turn(S, d) {
  const before = snapshot(S);
  const m = moveMouse(S, d);
  if (!m) return null;
  S.hist.push(before);
  const slept = settle(S);
  let r = { slept: [] };
  if (!S.won && S.moves % PACE === 0) r = catsStep(S);
  return { pushed: m.pushed, slept: slept.concat(r.slept), caught: !!r.caught, catsMoved: S.moves % PACE === 0 };
}

// What Undo puts back: the blocks, the mouse and the cats. Lives lost stay lost.
export const snapshot = S => ({ cells: S.cells.slice(), mouse: S.mouse, cats: S.cats.map(c => ({ ...c })), moves: S.moves });
export function restore(S, snap) { Object.assign(S, { cells: snap.cells.slice(), mouse: snap.mouse, cats: snap.cats.map(c => ({ ...c })), moves: snap.moves, won: false }); }

export function undo(S) {
  if (S.lost || S.won) return false;
  const snap = S.hist.pop();
  if (!snap) return false;
  restore(S, snap);
  return true;
}

// ---------- search, for the deal check and for Hint ----------

const keyOf = S => S.mouse + '|' + (S.moves % PACE) + '|' + S.cats.map(c => c.at + (c.sleep ? 's' : '')).join(',') + '|' + S.cells.join('');

// How shut in the loose cats are: the squares each can still walk to, added up (an open
// cat counts as OPEN). Smaller is closer to a catch.
const OPEN = 60;
function shutness(S) {
  let v = 0;
  for (const c of S.cats) if (!c.sleep) v += Math.min(OPEN, penOf(S, c.at, OPEN));
  return v;
}

// A small heap, smallest first.
function heap() {
  const a = [];
  return {
    get size() { return a.length; },
    push(p, v) {
      a.push([p, v]);
      for (let i = a.length - 1; i > 0;) { const u = (i - 1) >> 1; if (a[u][0] <= a[i][0]) break; [a[u], a[i]] = [a[i], a[u]]; i = u; }
    },
    pop() {
      const top = a[0], last = a.pop();
      if (a.length) {
        a[0] = last;
        for (let i = 0; ;) {
          const l = 2 * i + 1, r = l + 1;
          let m = i;
          if (l < a.length && a[l][0] < a[m][0]) m = l;
          if (r < a.length && a[r][0] < a[m][0]) m = r;
          if (m === i) break;
          [a[m], a[i]] = [a[i], a[m]]; i = m;
        }
      }
      return top[1];
    },
  };
}

// A run of moves (as turns) that catches at least one more cat without the mouse being
// caught, searched within `nodes` positions. The search tries first the positions where
// the cats are most shut in, with a little weight on keeping the run short, so the run
// found is a good one but not always the shortest. { moves: [d...], state } or null.
export function nextCatch(S, nodes = 20000) {
  const start = caughtCount(S);
  const root = clone(S);
  const seen = new Set([keyOf(root)]);
  const open = heap();
  open.push(shutness(root), [root, []]);
  let count = 0;
  while (open.size) {
    const [P, path] = open.pop();
    for (let d = 0; d < 4; d++) {
      const Q = clone(P);
      const r = turn(Q, d);
      if (!r || r.caught) continue;
      if (caughtCount(Q) > start) { Q.hist = []; return { moves: path.concat(d), state: Q }; }
      const k = keyOf(Q);
      if (seen.has(k)) continue;
      seen.add(k);
      if (++count > nodes) return null;
      Q.hist = [];
      open.push(shutness(Q) + 0.5 * (path.length + 1), [Q, path.concat(d)]);
    }
  }
  return null;
}

// A way to catch every cat: one catch after another, each the quickest found.
// { moves } when one was found; { moves: null } otherwise.
export function solve(S, nodes = 40000) {
  let P = clone(S);
  const line = [];
  while (!allCaught(P)) {
    const r = nextCatch(P, nodes);
    if (!r) return { moves: null };
    line.push(...r.moves);
    P = r.state;
  }
  return { moves: line };
}

// Plays moves through the rules; true if every cat is caught and the mouse never is.
export function replay(S, moves) {
  const P = clone(S);
  for (const d of moves) { const r = turn(P, d); if (!r || r.caught) return false; }
  return allCaught(P);
}

// Can a cat reach the mouse within `turns` more moves, whatever the mouse does?
// Used to steer clear when no catch is in reach. True means the mouse can stay safe.
function safeFor(S, turns) {
  if (turns === 0) return true;
  for (let d = 0; d < 4; d++) {
    const Q = clone(S);
    const r = turn(Q, d);
    if (r && !r.caught && (Q.won || safeFor(Q, turns - 1))) return true;
  }
  return false;
}

// What to suggest from here.
//   kind 'catch'  `move` starts the quickest way found to catch a cat; `steps` is how many moves
//   kind 'safe'   no catch is in reach: `move` keeps the mouse out of reach for a while
//   kind 'trapped' every move lets a cat reach the mouse soon
//   kind 'none'   the board is over
// `known` is a run of moves found by an earlier hint, kept while it still ends in a catch.
export function hintFor(S, known = null, nodes = 12000) {
  if (S.won || S.lost) return { kind: 'none', move: null };
  if (known && known.length) {
    const P = clone(S), start = caughtCount(S);
    let ok = true;
    for (const d of known) { const r = turn(P, d); if (!r || r.caught) { ok = false; break; } }
    if (ok && caughtCount(P) > start) return { kind: 'catch', move: known[0], steps: known.length, line: known };
  }
  const r = nextCatch(S, nodes);
  if (r) return { kind: 'catch', move: r.moves[0], steps: r.moves.length, line: r.moves };
  // keep away: the move after which the cats are furthest off and the mouse stays safe
  let best = null, bestGap = -1;
  for (let d = 0; d < 4; d++) {
    const Q = clone(S);
    const t = turn(Q, d);
    if (!t || t.caught || !safeFor(Q, 3)) continue;
    const gap = Math.min(...Q.cats.filter(c => !c.sleep).map(c => manhattan(c.at, Q.mouse)));
    if (gap > bestGap) { bestGap = gap; best = d; }
  }
  return best == null ? { kind: 'trapped', move: null } : { kind: 'safe', move: best };
}

// What a hint says, in words.
export function hintWords(S, h) {
  if (h.kind === 'catch') {
    const n = h.steps;
    return n === 1 ? `Move ${DIR_NAMES[h.move]}. That shuts a cat in.` : `Move ${DIR_NAMES[h.move]}. It starts a way to shut a cat in, about ${n} moves long.`;
  }
  if (h.kind === 'safe') return `Move ${DIR_NAMES[h.move]} to stay out of reach. No catch was found close by.`;
  if (h.kind === 'trapped') return 'A cat is about to reach the mouse whichever way it goes.';
  return '';
}

// How far along the board is, from 0 to 1: the cats caught.
export const progress = S => caughtCount(S) / S.cats.length;

export const valid = S => S && Array.isArray(S.cells) && S.cells.length === W * H && Array.isArray(S.cats) && S.cats.length &&
  Number.isInteger(S.mouse) && Array.isArray(S.hist) && Number.isInteger(S.board);

// ---------- screen ----------

// The pieces, drawn on a 40 by 40 square. Colors come from the look's CSS variables.
const MOUSE_SVG = `<svg viewBox="0 0 40 40"><path d="M20 30q2 7 9 6" fill="none" stroke="var(--cm-mouse-ink)" stroke-width="1.6" stroke-linecap="round"/>
<circle cx="12.5" cy="12" r="6" fill="var(--cm-mouse)" stroke="var(--cm-mouse-ink)" stroke-width="1.4"/><circle cx="27.5" cy="12" r="6" fill="var(--cm-mouse)" stroke="var(--cm-mouse-ink)" stroke-width="1.4"/>
<circle cx="12.5" cy="12" r="2.8" fill="#e3a3a0"/><circle cx="27.5" cy="12" r="2.8" fill="#e3a3a0"/>
<path d="M20 11c7 0 10 6 10 11s-4 9-10 9-10-4-10-9 3-11 10-11z" fill="var(--cm-mouse)" stroke="var(--cm-mouse-ink)" stroke-width="1.4"/>
<circle cx="16.5" cy="20" r="1.5" fill="var(--cm-mouse-ink)"/><circle cx="23.5" cy="20" r="1.5" fill="var(--cm-mouse-ink)"/><circle cx="20" cy="26" r="1.8" fill="#c9605a"/></svg>`;
const CAT_SVG = `<svg viewBox="0 0 40 40" class="awake"><path d="M8 17 7 5l9 6zM32 17l1-12-9 6z" fill="var(--cm-cat)" stroke="var(--cm-cat-ink)" stroke-width="1.3" stroke-linejoin="round"/>
<ellipse cx="20" cy="21" rx="13" ry="12" fill="var(--cm-cat)" stroke="var(--cm-cat-ink)" stroke-width="1.3"/>
<ellipse cx="14.5" cy="19" rx="2.2" ry="3" fill="var(--cm-cat-ink)"/><ellipse cx="25.5" cy="19" rx="2.2" ry="3" fill="var(--cm-cat-ink)"/>
<path d="M18.5 25h3l-1.5 2z" fill="var(--cm-cat-ink)"/><path d="M3 24l9 1M3 28l9-1M37 24l-9 1M37 28l-9-1" stroke="var(--cm-cat-ink)" stroke-width="1" stroke-linecap="round"/></svg>
<svg viewBox="0 0 40 40" class="asleep"><circle cx="20" cy="21" r="14" fill="var(--cm-cat)" stroke="var(--cm-cat-ink)" stroke-width="1.3"/>
<path d="M8 25q2 9 12 10" fill="none" stroke="var(--cm-cat-ink)" stroke-width="1.3"/><path d="M11 13 9 6l7 4" fill="var(--cm-cat)" stroke="var(--cm-cat-ink)" stroke-width="1.3" stroke-linejoin="round"/>
<path d="M14 19q2 2 4 0M22 19q2 2 4 0" fill="none" stroke="var(--cm-cat-ink)" stroke-width="1.4" stroke-linecap="round"/>
<text x="31" y="11" font-size="9" font-family="Georgia,serif" font-style="italic" fill="var(--cm-cat-ink)">z</text></svg>`;

// How often the cats step, in thousandths of a second: unhurried on the first boards,
// quicker by board 30, and no quicker after that.
export const beatFor = n => Math.round(760 - 240 * Math.min(1, (n - 1) / 29));

// With a Score playing, the cats step in time with it: every so many eighth notes, the
// count that comes nearest the board's own pace (never fewer than two). `beat` is what
// sound.beat reports. Returns how long to wait for the cats' next step, in seconds.
export function waitFor(n, beat) {
  const own = beatFor(n) / 1000;
  if (!beat || !(beat.eighth > 0)) return own;
  const k = Math.max(2, Math.round(own / beat.eighth)), into = (beat.count % k) * beat.eighth + beat.since;
  const wait = k * beat.eighth - into;
  // a step that would come almost at once waits for the one after
  return wait < 0.12 ? wait + k * beat.eighth : wait;
}
const SAVE = 'save:catmouse';

export default class CatMouse {
  constructor(ctx) {
    this.ctx = ctx;
    this.shell = ctx.shell;
    this.stage = ctx.stage;
    this.S = null;
    this.dead = false;
    this.plan = null;
    this.cell = 30;

    this.wrap = el('div', { class: 'cm-wrap' });
    this.boardEl = el('div', { class: 'cm-board' });
    this.wrap.append(this.boardEl);
    this.stage.append(this.wrap);

    // Swipe anywhere, or tap a square: the mouse takes one step that way.
    this.wrap.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      this.swipe = { x: e.clientX, y: e.clientY, done: false };
    });
    this.wrap.addEventListener('pointermove', e => {
      const s = this.swipe;
      if (!s || s.done) return;
      const dx = e.clientX - s.x, dy = e.clientY - s.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 22) return;
      s.done = true;
      this.step(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0));
    });
    this.wrap.addEventListener('pointerup', e => {
      const s = this.swipe;
      this.swipe = null;
      if (!s || s.done || !this.S) return;
      const r = this.boardEl.getBoundingClientRect();
      const [mx, my] = xy(this.S.mouse);
      const dx = (e.clientX - r.left) / this.cell - (mx + 0.5), dy = (e.clientY - r.top) / this.cell - (my + 0.5);
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 0.5) return;
      this.step(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0));
    });
    this.wrap.addEventListener('pointercancel', () => { this.swipe = null; });
    this.wrap.addEventListener('touchstart', e => haptics.hold(e), { passive: false });

    this.ro = new ResizeObserver(() => this.fit());
    this.ro.observe(this.stage);
    this.ticker = setInterval(() => this.tick(), 1000);
  }

  get rules() {
    return 'Goal: Catch every cat by shutting it in.\nMove: Swipe, tap a square, or use the arrow keys. The mouse moves one square at a time.\nPush: Moving into a block pushes the whole row of blocks in front of it, if there’s an empty square past the row. Dark walls never move.\nCats: Cats head for the mouse, one step on every beat. They start when you make your first move. When a cat is shut into a space of three squares or fewer, it’s caught and curls up.\nLives: You have three lives on each board. If a cat reaches the mouse, you lose one and the loose cats go back to where they started.\n\nUndo takes back your moves one at a time, but not a lost life. Hint points the way toward shutting a cat in. Cats don’t wait, so treat it as a guide.';
  }

  key() { return 'catmouse'; }

  start() {
    this.shell.tools([
      { id: 'new', label: 'Restart', onTap: () => this.askRestart() },
      { id: 'undo', label: 'Undo', onTap: () => this.undo() },
      { id: 'hint', label: 'Hint', onTap: () => this.showHint() },
      { id: 'boards', label: 'Boards', onTap: () => this.pickBoard() },
    ]);
    const saved = store.get(SAVE);
    if (valid(saved) && !saved.won) { this.S = saved; this.build(); }
    else this.open(store.get('catmouse:board', 1));
  }

  destroy() {
    this.dead = true;
    clearInterval(this.ticker);
    clearTimeout(this.beatTimer);
    clearTimeout(this.hintTimer);
    this.ro.disconnect();
    this.pause();
    this.wrap.remove();
  }

  pause() {
    if (!this.S || this.S.won) return;
    if (this.S.hist.length > 300) this.S.hist.splice(0, this.S.hist.length - 300);
    store.set(SAVE, this.S);
  }

  top() { return store.get('catmouse:top', 0); }

  // Opens board n fresh.
  open(n) {
    const old = this.S;
    if (old && old.counted && !old.won) stats.lost(this.key());
    n = Math.max(1, Math.floor(n) || 1);
    store.set('catmouse:board', n);
    this.S = deal(n);
    this.plan = null;
    sound.play('deal');
    this.build();
    this.pause();
  }

  askRestart() {
    const S = this.S;
    if (S && S.counted && !S.won && !S.lost && S.hist.length > 5) {
      this.shell.dialog({
        title: 'Start this board again?',
        text: `You’ll lose your ${S.moves} moves on it.`,
        center: true,
        actions: [{ label: 'Keep playing' }, { label: 'Start again', primary: true, onTap: () => this.open(S.board) }],
      });
    } else this.open(S.board);
  }

  build() {
    const S = this.S;
    this.hinted = null;
    this.blocks = new Map();
    const frag = document.createDocumentFragment();
    S.cells.forEach((c, i) => {
      if (c === EMPTY) return;
      const b = el('div', { class: c === WALL ? 'cm-wall' : 'cm-block' });
      b._at = i;
      if (c === BLOCK) this.blocks.set(i, b);
      frag.append(b);
    });
    this.catEls = S.cats.map(() => el('div', { class: 'cm-cat', html: CAT_SVG }));
    this.mouseEl = el('div', { class: 'cm-mouse', html: MOUSE_SVG });
    this.arrowEl = el('div', { class: 'cm-arrow', hidden: true });
    frag.append(...this.catEls, this.mouseEl, this.arrowEl);
    this.boardEl.replaceChildren(frag);
    this.fit();
    this.paint();
    this.refresh();
    sound.progress(progress(S));
  }

  // Squares as large as the stage allows.
  fit() {
    if (!this.S) return;
    const Wd = this.stage.clientWidth - 16, Hd = this.stage.clientHeight - 16;
    if (Wd <= 0 || Hd <= 0) return;
    this.cell = Math.floor(clamp(Math.min(Wd / W, Hd / H), 16, 64));
    const s = this.boardEl.style;
    s.setProperty('--c', this.cell + 'px');
    s.width = W * this.cell + 'px';
    s.height = H * this.cell + 'px';
    this.boardEl.classList.add('still');
    this.paint();
    void this.boardEl.offsetWidth;
    this.boardEl.classList.remove('still');
  }

  place(node, i) {
    const [x, y] = xy(i);
    node.style.transform = `translate3d(${x * this.cell}px,${y * this.cell}px,0)`;
  }

  paint() {
    const S = this.S;
    if (!this.mouseEl) return;
    for (const b of this.boardEl.children) if (b._at != null) this.place(b, b._at);
    this.place(this.mouseEl, S.mouse);
    S.cats.forEach((c, k) => {
      const n = this.catEls[k];
      this.place(n, c.at);
      n.classList.toggle('sleep', !!c.sleep);
    });
    this.mouseEl.classList.toggle('lost', !!S.lost);
    if (!this.beatTimer) this.syncBeat();
    if (this.hinted != null) {
      this.arrowEl.hidden = false;
      const [x, y] = xy(S.mouse);
      this.arrowEl.style.transform = `translate3d(${x * this.cell}px,${y * this.cell}px,0) rotate(${this.hinted * 90}deg)`;
    } else this.arrowEl.hidden = true;
  }

  // After a push, the row of blocks moves on by one square: the block elements follow.
  slideBlocks(from, d, n) {
    const row = [];
    for (let i = from, k = 0; k < n; k++, i = next(i, d)) row.push(i);
    for (let k = row.length - 1; k >= 0; k--) {
      const b = this.blocks.get(row[k]);
      if (!b) continue;
      this.blocks.delete(row[k]);
      b._at = next(row[k], d);
      this.blocks.set(b._at, b);
    }
  }

  // Rebuilds the blocks from the rules' cells (after Undo).
  rebuild() { this.build(); }

  status() {
    const S = this.S;
    return [['Board', S.board], ['Cats', `${caughtCount(S)} of ${S.cats.length}`], ['Lives', S.lives], ['Time', fmtTime(S.time)]];
  }

  refresh() {
    const S = this.S;
    this.shell.status(this.status());
    this.shell.tool('undo', { disabled: !S.hist.length || S.won || S.lost });
    this.shell.tool('hint', { disabled: S.won || S.lost });
  }

  tick() {
    const S = this.S;
    if (!S || !S.counted || S.won || S.lost || this.dead || document.hidden) return;
    S.time++;
    this.shell.status(this.status());
    if (S.time % 5 === 0) this.pause();
  }

  // ---- the beat ----

  // The cats' next step: at the board's own pace, or on the music's beat when a Score
  // is playing. Set again after every step, so it follows a change of board or Score.
  syncBeat() {
    clearTimeout(this.beatTimer);
    if (this.dead) return;
    this.beatTimer = setTimeout(() => { this.onBeat(); this.syncBeat(); }, waitFor(this.S.board, sound.beat) * 1000);
  }

  onBeat() {
    const S = this.S;
    if (this.dead || !S || !S.counted || S.won || S.lost || document.hidden) return;
    const ov = document.getElementById('overlay');
    if (ov && ov.childElementCount) return;
    const r = catsStep(S);
    this.after(r, 0);
  }

  // ---- moves ----

  step(d) {
    const S = this.S;
    if (this.dead || !S || S.won || S.lost) return;
    const from = next(S.mouse, d);
    const before = snapshot(S), m = moveMouse(S, d);
    const r = m && { pushed: m.pushed, slept: settle(S), caught: false };
    if (r) S.hist.push(before);
    if (!r) { sound.play('invalid'); this.bump(d); return; }
    if (!S.counted) { S.counted = true; stats.played(this.key()); }
    if (r.pushed) this.slideBlocks(from, d, r.pushed);
    // Keep a known way through if this move was its next one.
    this.plan = this.plan && this.plan[0] === d ? this.plan.slice(1) : null;
    this.setHint(null);
    // In a Score the mouse's steps are the tune; a push of three or more blocks adds a bell.
    sound.play(r.pushed ? 'push' : 'scurry', r.pushed ? { n: r.pushed } : undefined);
    this.after(r, 1);
  }

  // What follows a move or a beat: cats caught, the mouse caught, the board cleared.
  after(r, moved) {
    const S = this.S;
    this.paint();
    this.refresh();
    if (r.slept && r.slept.length) {
      sound.progress(progress(S));
      if (!S.won) sound.play('pen', { n: caughtCount(S), delay: moved ? 0.12 : 0 });
    }
    if (S.won) return this.win();
    if (S.lost) return this.lose();
    if (r.caught) {
      // A life lost: the loose cats are back where they started.
      this.plan = null;
      this.setHint(null);
      sound.play('invalid');
      this.flash();
      this.say(S.lives === 1 ? 'A cat reached the mouse. One life left.' : `A cat reached the mouse. ${S.lives} lives left.`);
    }
    this.pause();
  }

  flash() {
    const n = this.mouseEl;
    n.classList.remove('hit');
    void n.offsetWidth;
    n.classList.add('hit');
  }

  bump(d) {
    const n = this.mouseEl;
    n.classList.remove('bump-0', 'bump-1', 'bump-2', 'bump-3');
    void n.offsetWidth;
    n.classList.add('bump-' + d);
  }

  lose() {
    const S = this.S;
    sound.play('over', { delay: 0.2 });
    setTimeout(() => {
      if (this.dead || this.S !== S || !S.lost) return;
      this.shell.dialog({
        title: 'Out of lives',
        text: 'A cat reached the mouse a third time.',
        rows: [['Board', S.board], ['Cats caught', `${caughtCount(S)} of ${S.cats.length}`]],
        center: true,
        actions: [{ label: 'Close' }, { label: 'Start again', primary: true, onTap: () => this.open(S.board) }],
      });
    }, 500);
  }

  win() {
    const S = this.S;
    store.del(SAVE);
    sound.progress(1);
    sound.play('win', { delay: 0.2 });
    const rec = stats.won(this.key());
    const first = S.board > this.top();
    if (first) store.set('catmouse:top', S.board);
    store.set('catmouse:board', S.board + 1);
    setTimeout(() => {
      if (this.dead || this.S !== S) return;
      this.shell.dialog({
        title: `Board ${S.board} cleared!`,
        rows: [
          ['Time', fmtTime(S.time)],
          ['Lives left', S.lives],
          ['Boards cleared', fmtNum(this.top())],
          ['Win streak', fmtNum(rec.stats.streak)],
        ],
        actions: [{ label: 'Close' }, { label: 'Next board', primary: true, onTap: () => this.open(S.board + 1) }],
      });
    }, 600);
  }

  undo() {
    const S = this.S;
    if (this.dead || S.won || S.lost || !S.hist.length) return;
    undo(S);
    this.plan = null;
    sound.play('undo');
    this.build();
    this.pause();
  }

  // Points an arrow from the mouse and says why.
  showHint() {
    const S = this.S;
    if (this.dead || S.won || S.lost) return;
    const h = hintFor(S, this.plan);
    this.plan = h.line || null;
    this.setHint(h.move);
    if (h.move != null) sound.play('select');
    const words = hintWords(S, h);
    if (words) this.say(words);
  }

  // A message, shown at the top of the board when the mouse is near the bottom, so it
  // never covers the mouse.
  say(words) {
    this.shell.toast(words);
    const t = document.querySelector('.toast');
    if (t && xy(this.S.mouse)[1] >= H - 5) t.classList.add('cm-high');
  }

  setHint(d) {
    clearTimeout(this.hintTimer);
    this.hinted = d == null ? null : d;
    this.paint();
    if (d != null) this.hintTimer = setTimeout(() => this.setHint(null), 4200);
  }

  // The series in order, as far as the player has got, then fresh boards.
  pickBoard() {
    const top = this.top(), here = this.S.board;
    const last = Math.min(SERIES, top + 1);
    const items = [];
    if (top >= SERIES) items.push({ label: 'Fresh board', hint: 'A new one each time', checked: isFresh(here), onTap: () => this.open(Math.max(SERIES, top) + 1) });
    for (let n = last; n >= 1 && items.length < 14; n--) {
      items.push({ label: `Board ${n}`, hint: n <= top ? 'Cleared' : 'Next', checked: n === here, onTap: () => this.open(n) });
    }
    if (last > 14) items.push({ label: 'Board 1', hint: 'Cleared', checked: here === 1, onTap: () => this.open(1) });
    this.shell.sheet({ title: 'Boards', items });
  }

  menu() {
    return [
      { label: 'Start this board again', onTap: () => this.askRestart() },
      { label: 'Boards', hint: `Board ${this.S.board}`, onTap: () => this.pickBoard() },
      { label: 'Statistics', onTap: () => this.showStats() },
      { label: 'How to play', onTap: () => this.shell.dialog({ title: 'Cat & Mouse', text: this.rules, actions: [{ label: 'Close', primary: true }] }) },
      { label: 'Strategy', hint: guideHint('catmouse'), onTap: () => this.shell.guide('catmouse') },
    ];
  }

  showStats() {
    const s = stats.get('catmouse');
    this.shell.dialog({
      title: 'Statistics',
      rows: [
        ['Boards cleared', `${fmtNum(Math.min(SERIES, this.top()))} of ${SERIES}`],
        ['Played', fmtNum(s.played)],
        ['Won', `${fmtNum(s.won)} (${s.played ? Math.round((s.won / s.played) * 100) + '%' : '–'})`],
        ['Longest streak', fmtNum(s.bestStreak)],
      ],
      actions: [{ label: 'Close', primary: true }],
    });
  }

  onKey(e) {
    const k = e.key.toLowerCase();
    const d = { arrowup: 0, w: 0, arrowright: 1, d: 1, arrowdown: 2, s: 2, arrowleft: 3, a: 3 }[k];
    if (d != null) { e.preventDefault(); this.step(d); }
    else if ((k === 'z' && (e.ctrlKey || e.metaKey)) || k === 'u') { e.preventDefault(); this.undo(); }
    else if (k === 'h') this.showHint();
    else if (k === 'r') this.askRestart();
  }
}
