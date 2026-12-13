// Walls: balls bounce around a field. Swipe to grow a wall from under your finger, both
// ways at once. When a wall reaches both sides, any part of the field left with no ball
// in it is fenced off. Fence off enough and the board is cleared; the next has one more
// ball. A ball that hits a wall still growing breaks that half of it.
// The rules come first, with nothing in them that touches the screen (so Node can test
// them). They are exact: the same state stepped the same number of times gives the same
// result, which is what lets Hint try a wall out before suggesting it.

import { el, fmtNum, clamp } from '../core/util.js';
import { store, stats } from '../core/store.js';
import { sound } from '../core/sound.js';
import { guideHint } from '../guides/index.js';
import { realtime, tapToGo } from '../core/realtime.js';

export const COLS = 22, ROWS = 30;
export const DT = 1 / 120;          // one step of the rules, in seconds (two to each step of the shared loop)
export const R = 0.42;              // a ball's half-width, in squares
export const GROW = 13;             // squares a second each end of a wall grows
export const TARGET = 0.75;
const OPEN = 0, WALL = 1, FENCED = 2;

// A small seeded generator whose whole state is one number (as in Pipes).
export function rand(S) {
  let t = (S.r = (S.r + 0x6D2B79F5) | 0);
  t = Math.imul(t ^ (t >>> 15), 1 | t);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

// How each board is set: board 1 has two balls, each board one more, a little faster.
// Each board starts with one more life than it has balls.
export function boardRules(n) {
  const balls = Math.min(9, n + 1);
  return { balls, lives: balls + 1, speed: Math.min(11, 6 + 0.5 * (n - 1)) };
}

export function newGame(seed = 1) {
  const S = { r: seed | 0, board: 0, score: 0, cleared: 0, lives: 0, walls: 0 };
  newBoard(S);
  return S;
}

export function newBoard(S) {
  S.board++;
  const B = boardRules(S.board);
  S.grid = new Array(COLS * ROWS).fill(OPEN);
  S.lives = B.lives;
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
export function fence(S, list) {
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
  for (let i = 0; i < seen.length; i++) if (S.grid[i] === OPEN && !seen[i]) { S.grid[i] = FENCED; n++; if (list) list.push(i); }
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
  const cells = S.quiet ? null : [];
  const fenced = fence(S, cells);
  S.score += laid + fenced;
  out.push({ built: k, dir: w.dir, laid, fenced, cells, rect: [x0, y0, x1, y1].map(Math.round), part: fencedPart(S) });
  if (fencedPart(S) >= TARGET && !S.done) {
    S.done = true; S.cleared++;
    // Past the goal, every extra square counts five times; lives left and a quick board count too.
    const extra = Math.round((fencedPart(S) - TARGET) * COLS * ROWS) * 5 + S.lives * 20 + Math.round(Math.max(0, 60 - S.t)) * 3;
    S.score += extra;
    out.push({ cleared: S.board, extra });
  }
}

// Moves everything on by one step of DT seconds. Returns what happened, in order:
//   { bounce: ball index, x, y }             a ball came off a wall or the edge
//   { broke: end, ball, dir, rect }          a ball broke one end of the growing wall
//   { built: end, laid, fenced, cells, rect, part }   an end reached the side and became wall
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
        out.push({ broke: k, ball: i, dir: w.dir, rect: [x0, y0, x1, y1] });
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
  T.quiet = true; T.art = null;
  if (!startWall(T, c, r, dir)) return null;
  const before = T.solid;
  let broke = 0;
  for (let n = 0; n < 6 / DT && T.wall && !T.done && !T.ended; n++) for (const e of tick(T)) if (e.broke != null) broke++;
  return { c, r, dir, gain: T.solid - before, broke, cleared: T.done, secs: Math.round((T.t - S.t) * 100) / 100 };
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

// How long each end of the wall just started will take to reach the side if nothing breaks it,
// in seconds: [end 0, end 1]. The music holds the wall's note that long.
export const wallSecs = S => (S.wall ? [0, 1].map(k => +(room(S, S.wall, k) / GROW).toFixed(2)) : [0, 0]);
// Where a square is, left (-1) to right (1), for placing its sound.
export const panOf = c => +clamp((c + 0.5) / COLS * 2 - 1, -1, 1).toFixed(2);

// How far along the run is, for the music: each board cleared is a fifth.
export const progress = S => clamp((S.cleared - (S.done ? 1 : 0) + Math.min(1, fencedPart(S) / TARGET)) / 5, 0, 1);

export function valid(S) {
  return !!S && Array.isArray(S.grid) && S.grid.length === COLS * ROWS && Array.isArray(S.balls) && S.balls.length > 0 &&
    S.balls.every(b => [b.x, b.y, b.vx, b.vy].every(Number.isFinite)) && Number.isFinite(S.lives);
}

// ---------- screen ----------

// The window is drawn on a canvas: the glass (panes, lead, frame) once each time it
// changes, then the balls and the growing wall over it every frame.
const GLASS = ['#a3262a', '#1f4f9c', '#d9a02b', '#2b7d55', '#6b3a8c', '#c7682a'];
const LEAD = '#3d3c3f', LEAD_EDGE = '#15120f', CLEAR = '#141a26', GOLD = '#f3c552';

// Cuts a set of newly fenced squares into panes: [column, row, wide, tall, color].
// Every square ends up in exactly one pane.
export function cutPanes(cells, pick = Math.random) {
  const left = new Set(cells), out = [];
  for (const i of cells.slice().sort((a, b) => a - b)) {
    if (!left.has(i)) continue;
    const c = i % COLS, r = (i - c) / COLS;
    const maxW = 2 + Math.floor(pick() * 5), maxH = 2 + Math.floor(pick() * 6);
    let w = 0, h = 1;
    while (w < maxW && c + w < COLS && left.has(at(c + w, r))) w++;
    rows: while (h < maxH && r + h < ROWS) {
      for (let k = 0; k < w; k++) if (!left.has(at(c + k, r + h))) break rows;
      h++;
    }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) left.delete(at(c + x, r + y));
    let color = Math.floor(pick() * GLASS.length);
    if (out.length && out[out.length - 1][4] === color) color = (color + 1) % GLASS.length;
    out.push([c, r, w, h, color]);
  }
  return out;
}

export function hintWords(h) {
  if (!h) return 'No wall is safe right now. Tap to go on, and wait for the balls to move apart.';
  const way = h.dir === 'h' ? 'across' : 'up and down';
  const pct = Math.round(h.gain / (COLS * ROWS) * 100);
  if (h.cleared) return `A wall ${way} here is safe right now, and it clears the board. Swipe along it.`;
  if (pct < 2) return `A wall ${way} here is safe right now. It fences nothing off yet, but it leaves the balls less room. Swipe along it.`;
  return `A wall ${way} here is safe right now and fences off ${pct}%. Swipe along it.`;
}

const statRows = () => {
  const s = stats.get('walls');
  return [
    ['Games played', fmtNum(s.played)],
    ['Best score', s.bestScore == null ? '–' : fmtNum(s.bestScore)],
    ['Most boards in a game', fmtNum(s.bestBoard || 0)],
    ['Boards cleared', fmtNum(s.boards || 0)],
  ];
};
const pctOf = S => Math.floor(fencedPart(S) * 100 + 1e-9);

export default class Walls {
  constructor(ctx) {
    this.ctx = ctx;
    this.shell = ctx.shell;
    this.stage = ctx.stage;
    this.S = null;
    this.dead = false;
    this.cell = 16;
    this.ptr = null;
    this.ghost = null;
    this.fresh = [];      // panes just fenced, lit for a moment
    this.cracks = [];     // ends just broken, shown fading
    this.trails = [];

    this.wrap = el('div', { class: 'wl-wrap' });
    this.canvas = el('canvas', { class: 'wl-field' });
    this.wrap.append(this.canvas);
    this.stage.append(this.wrap);
    this.glass = document.createElement('canvas');
    this.banner = tapToGo(this.wrap, () => this.go());
    this.loop = realtime({
      tick: () => this.step(),
      draw: a => this.draw(a),
      onHold: why => this.onHold(why),
    });

    const cv = this.canvas;
    cv.addEventListener('pointerdown', e => this.down(e));
    cv.addEventListener('pointermove', e => this.move(e));
    cv.addEventListener('pointerup', e => this.up(e));
    cv.addEventListener('pointercancel', () => { this.ptr = null; this.redraw(); });
    this.wrap.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
    this.ro = new ResizeObserver(() => this.fit());
    this.ro.observe(this.stage);
  }

  get rules() {
    return 'Goal: Fence off 75% of the window. Each board has one more ball than the last.\n' +
      'Play: Swipe across or up and down. A wall grows both ways from where your finger started. When an end reaches the side, it sets.\n' +
      'Fencing: When a wall sets, every part of the window with no ball in it is fenced off and turns to colored glass.\n' +
      'Lives: A ball that hits an end still growing breaks that end and costs a life. Each board starts with one more life than it has balls. The game ends when the last life goes.\n' +
      'Score: One point for each square fenced. Clearing a board adds extra for squares past 75%, lives left and a quick finish.\n\n' +
      'Hint stops the balls and shows a wall that is safe to build right now. A game that uses Hint doesn’t count for best score.';
  }

  start() {
    this.shell.tools([
      { id: 'new', label: 'New', onTap: () => this.askNew() },
      { id: 'pause', label: 'Pause', onTap: () => this.pauseNow() },
      { id: 'hint', label: 'Hint', onTap: () => this.showHint() },
    ]);
    const saved = store.get('save:walls');
    if (valid(saved) && !saved.over && !saved.ended && saved.art) { this.S = saved; this.build(); }
    else this.newGame();
  }

  destroy() {
    this.dead = true;
    this.loop.stop();
    this.ro.disconnect();
    this.save();
    this.wrap.remove();
  }

  save() { const S = this.S; if (S && !S.over) store.set('save:walls', S); }
  pause() { this.loop.hold('away'); this.save(); }
  resume() { this.redraw(); }

  askNew() {
    const S = this.S;
    if (S && !S.over && (S.board > 1 || S.walls > 3)) {
      this.loop.hold('menu');
      this.shell.dialog({
        title: 'Start a new game?',
        text: `You’ll lose this run and its score of ${fmtNum(S.score)}.`,
        center: true,
        actions: [{ label: 'Keep playing' }, { label: 'New game', primary: true, onTap: () => this.newGame() }],
      });
    } else this.newGame();
  }

  newGame() {
    const old = this.S;
    if (old && !old.over && old.walls) this.record(old);
    this.loop.hold('new');
    this.S = newGame((Math.random() * 2147483646) | 0);
    this.S.art = { panes: [], leads: [] };
    sound.play('deal', { lives: this.S.lives });
    this.build();
    this.save();
  }

  build() {
    this.ghost = null; this.fresh = []; this.cracks = []; this.trails = []; this.ptr = null;
    this.fit();
    this.refresh();
    this.showBanner();
    sound.progress(progress(this.S));
  }

  // Squares as large as the stage allows.
  fit() {
    const W = this.stage.clientWidth, H = this.stage.clientHeight;
    if (!W || !H) return;
    const cell = Math.floor(clamp(Math.min((W - 12) / COLS, (H - 12) / ROWS), 6, 34));
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    this.cell = cell; this.u = cell * dpr;
    for (const cv of [this.canvas, this.glass]) { cv.width = Math.round(COLS * this.u); cv.height = Math.round(ROWS * this.u); }
    this.canvas.style.width = COLS * cell + 'px';
    this.canvas.style.height = ROWS * cell + 'px';
    this.paintGlass();
    this.redraw();
  }

  // ----- drawing -----

  paintGlass() {
    const S = this.S, u = this.u, g = this.glass.getContext('2d');
    if (!S || !u) return;
    const W = COLS * u, H = ROWS * u;
    g.fillStyle = CLEAR; g.fillRect(0, 0, W, H);
    // Clear glass has a faint lattice, so the open part still reads as a window.
    g.strokeStyle = '#ffffff0b'; g.lineWidth = Math.max(1, u * 0.05);
    g.beginPath();
    for (let k = -ROWS; k < COLS + ROWS; k += 4) { g.moveTo(k * u, 0); g.lineTo((k + ROWS) * u, H); g.moveTo(k * u, H); g.lineTo((k + ROWS) * u, 0); }
    g.stroke();
    const edge = u * 0.14;
    for (const [c, r, w, h, k] of S.art.panes) {
      const x = c * u, y = r * u, pw = w * u, ph = h * u;
      g.fillStyle = LEAD_EDGE; g.fillRect(x, y, pw, ph);
      g.fillStyle = GLASS[k]; g.fillRect(x + edge / 2, y + edge / 2, pw - edge, ph - edge);
      const sh = g.createLinearGradient(x, y, x + pw, y + ph);
      sh.addColorStop(0, '#ffffff48'); sh.addColorStop(0.5, '#ffffff00'); sh.addColorStop(1, '#00000038');
      g.fillStyle = sh; g.fillRect(x + edge / 2, y + edge / 2, pw - edge, ph - edge);
    }
    // Edges first, then the lead over them, so two ends that meet show no seam.
    for (const [x0, y0, x1, y1, dir] of S.art.leads) this.strip(g, x0, y0, x1, y1, dir, LEAD_EDGE, LEAD_EDGE);
    for (const [x0, y0, x1, y1, dir] of S.art.leads) this.strip(g, x0, y0, x1, y1, dir, LEAD);
    g.strokeStyle = LEAD; g.lineWidth = u * 0.36; g.strokeRect(0, 0, W, H);
  }

  // A strip of lead (or of a wall still growing) along the middle of its squares.
  strip(g, x0, y0, x1, y1, dir, fill, edge) {
    const u = this.u, inset = u * 0.24;
    const x = x0 * u + (dir === 'v' ? inset : 0), y = y0 * u + (dir === 'h' ? inset : 0);
    const w = (x1 - x0) * u - (dir === 'v' ? inset * 2 : 0), h = (y1 - y0) * u - (dir === 'h' ? inset * 2 : 0);
    g.fillStyle = fill; g.fillRect(x, y, w, h);
    if (edge) { g.strokeStyle = edge; g.lineWidth = Math.max(1, u * 0.07); g.strokeRect(x, y, w, h); }
  }

  redraw() { if (!this.dead && this.S && this.u) this.draw(0); }

  draw(alpha) {
    const S = this.S, u = this.u, g = this.canvas.getContext('2d');
    if (!S || !u) return;
    const now = performance.now();
    g.drawImage(this.glass, 0, 0);
    // Panes just fenced are lit for a moment.
    this.fresh = this.fresh.filter(f => now - f.t < 700);
    for (const f of this.fresh) {
      g.fillStyle = `rgba(255,250,225,${0.55 * (1 - (now - f.t) / 700)})`;
      for (const [c, r, w, h] of f.panes) g.fillRect(c * u, r * u, w * u, h * u);
    }
    // While a finger is down: where a wall from here would run, each way.
    const p = this.ptr;
    if (p && p.cell && !S.wall && !S.done) {
      const [c, r] = p.cell;
      g.fillStyle = '#ffffff1c';
      for (const dir of ['h', 'v']) {
        const w = { dir, c, r }, a = room(S, w, 0), b = room(S, w, 1);
        if (dir === 'h') g.fillRect((c - a) * u, (r + 0.3) * u, (a + b + 1) * u, 0.4 * u);
        else g.fillRect((c + 0.3) * u, (r - a) * u, 0.4 * u, (a + b + 1) * u);
      }
    }
    // The wall Hint suggests: a dashed line, with the square to start from marked.
    const h = this.ghost;
    if (h) {
      const w = { dir: h.dir, c: h.c, r: h.r }, a = room(S, w, 0), b = room(S, w, 1);
      const pulse = 0.65 + 0.35 * Math.sin(now / 180);
      g.save();
      g.strokeStyle = `rgba(255,250,225,${pulse})`; g.lineWidth = u * 0.3; g.setLineDash([u * 0.6, u * 0.45]); g.lineCap = 'round';
      g.beginPath();
      if (h.dir === 'h') { g.moveTo((h.c - a + 0.2) * u, (h.r + 0.5) * u); g.lineTo((h.c + b + 0.8) * u, (h.r + 0.5) * u); }
      else { g.moveTo((h.c + 0.5) * u, (h.r - a + 0.2) * u); g.lineTo((h.c + 0.5) * u, (h.r + b + 0.8) * u); }
      g.stroke();
      g.setLineDash([]); g.lineWidth = u * 0.14;
      g.beginPath(); g.arc((h.c + 0.5) * u, (h.r + 0.5) * u, u * 1.1, 0, Math.PI * 2); g.stroke();
      g.restore();
    }
    // The wall being grown: bright, molten, until it sets.
    if (S.wall) {
      g.save(); g.shadowColor = '#fff6d0'; g.shadowBlur = u * 0.7;
      for (let k = 0; k < 2; k++) if (S.wall.ends[k].state === 'grow') this.strip(g, ...endRect(S.wall, k), S.wall.dir, '#efe9da');
      g.restore();
    }
    this.cracks = this.cracks.filter(c => now - c.t < 450);
    for (const c of this.cracks) {
      g.globalAlpha = 1 - (now - c.t) / 450;
      this.strip(g, ...c.rect, c.dir, '#e0553f');
      g.globalAlpha = 1;
    }
    // The balls: points of gold light, with a short tail.
    S.balls.forEach((b, i) => {
      const moving = !this.loop.held;
      const x = (b.x + (moving ? b.vx * alpha * DT * 2 : 0)) * u, y = (b.y + (moving ? b.vy * alpha * DT * 2 : 0)) * u;
      const tr = this.trails[i] || (this.trails[i] = []);
      if (moving) { tr.push([x, y]); if (tr.length > 7) tr.shift(); }
      tr.forEach(([tx, ty], k) => {
        g.fillStyle = `rgba(243,197,82,${0.05 + 0.028 * k})`;
        g.beginPath(); g.arc(tx, ty, u * (0.22 + 0.025 * k), 0, Math.PI * 2); g.fill();
      });
      const glow = g.createRadialGradient(x, y, 0, x, y, u * 0.95);
      glow.addColorStop(0, '#fffbe0'); glow.addColorStop(0.42, GOLD); glow.addColorStop(1, 'rgba(243,197,82,0)');
      g.fillStyle = glow; g.beginPath(); g.arc(x, y, u * 0.95, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#fffdf0'; g.beginPath(); g.arc(x, y, u * 0.3, 0, Math.PI * 2); g.fill();
    });
    // A held game still has things fading or pulsing: keep drawing until they are done.
    if (this.loop.held && (this.ghost || this.fresh.length || this.cracks.length) && !this.still) {
      this.still = requestAnimationFrame(() => { this.still = 0; this.redraw(); });
    }
  }

  status() {
    const S = this.S;
    return [['Board', S.board], ['Fenced', `${pctOf(S)}% of ${Math.round(TARGET * 100)}%`], ['Lives', Math.max(0, S.lives)]];
  }

  refresh() {
    const S = this.S, off = !!S.ended || !!S.done;
    this.shell.status(this.status());
    this.shell.tool('hint', { disabled: off });
    this.shell.tool('pause', { disabled: off || this.loop.held });
  }

  // ----- holding and going -----

  showBanner() {
    const S = this.S;
    if (!S || S.ended) { this.banner.hide(); return; }
    if (S.done) this.banner.show(`Board ${S.board} cleared!`, `${pctOf(S)}% fenced. Score ${fmtNum(S.score)}.`);
    else if (S.t === 0) this.banner.show(`Board ${S.board}`, `Fence off ${Math.round(TARGET * 100)}% of the window. ${S.balls.length} balls, ${S.lives} lives.`);
    else this.banner.show('Paused', 'The balls are waiting.');
  }

  onHold(why) {
    if (this.dead || !this.S) return;
    this.ptr = null;
    if (why !== 'hint' && why !== 'new') this.showBanner();
    this.refresh();
    this.save();
    this.redraw();
  }

  pauseNow() {
    if (this.S && !this.S.ended && !this.loop.held) { sound.play('tap'); this.loop.hold('asked'); }
  }

  go() {
    const S = this.S;
    if (this.dead || !S || S.ended) return;
    if (S.done) { this.nextBoard(); return; }
    this.banner.hide();
    this.ghost = null;
    this.loop.go();
    this.refresh();
  }

  nextBoard() {
    const S = this.S;
    newBoard(S);
    S.art = { panes: [], leads: [] };
    this.trails = [];
    sound.play('board', { n: S.board, balls: S.balls.length, lives: S.lives });
    this.paintGlass();
    this.refresh();
    this.showBanner();
    this.redraw();
    this.save();
  }

  // One step of the shared loop is two of the rules.
  step() {
    const S = this.S;
    for (let n = 0; n < 2 && !S.done && !S.ended; n++) {
      const events = tick(S);
      if (events.length) this.happened(events);
    }
  }

  happened(events) {
    const S = this.S;
    let changed = false;
    for (const e of events) {
      if (e.bounce != null) {
        // a ball off a wall or the edge: in a Score, its own soft note (a single instrument
        // stays quiet). At most one every eighth of a second reaches the music, but every one
        // counts as play, so the music rests only once the balls have stopped.
        const now = performance.now();
        if (now - (this.bounced || 0) >= 120) { this.bounced = now; sound.play('bounce', { ball: e.bounce, pan: panOf(e.x) }); }
        continue;
      }
      if (e.built != null) {
        S.art.leads.push([...e.rect, e.dir]);
        if (e.cells && e.cells.length) {
          const panes = cutPanes(e.cells);
          S.art.panes.push(...panes);
          this.fresh.push({ t: performance.now(), panes });
          // A part fenced off rings bells, more for a larger part. `both`: the wall is finished
          // (its other end set or broke), so its held note lets go.
          sound.play('fence', { n: Math.max(1, Math.round(e.fenced / (COLS * ROWS) * 100)), pan: panOf((e.rect[0] + e.rect[2]) / 2), both: !S.wall });
        } else sound.play('set', { end: e.built, pan: panOf((e.rect[0] + e.rect[2]) / 2), both: !S.wall });
        this.paintGlass();
        changed = true;
      } else if (e.broke != null) {
        this.cracks.push({ t: performance.now(), rect: e.rect, dir: e.dir });
        sound.play('crack', { pan: panOf(e.rect[0]), lives: S.lives });
        changed = true;
      } else if (e.cleared != null) this.boardCleared();
      else if (e.lost) this.lost();
    }
    if (changed) { this.refresh(); sound.progress(progress(S)); }
  }

  boardCleared() {
    const S = this.S;
    sound.play('cleared', { board: S.board });
    sound.progress(progress(S));
    this.loop.hold('done');
  }

  lost() {
    const S = this.S;
    S.over = true;
    this.loop.hold('new');
    this.banner.hide();
    this.refresh();
    this.redraw();
    store.del('save:walls');
    const rec = this.record(S);
    sound.play(rec.best ? 'win' : 'over', { delay: 0.3 });
    setTimeout(() => {
      if (this.dead || this.S !== S) return;
      this.shell.dialog({
        title: rec.best ? 'New best!' : 'Game over',
        text: `The last life went on board ${S.board}, with ${pctOf(S)}% fenced.` + (S.hints ? ' Best score counts only games played without Hint.' : ''),
        rows: [
          ['Score', fmtNum(S.score)],
          ['Boards cleared', fmtNum(S.cleared)],
          ['Best score', fmtNum(rec.stats.bestScore || 0)],
        ],
        actions: [{ label: 'Close' }, { label: 'New game', primary: true, onTap: () => this.newGame() }],
      });
    }, 900);
  }

  // Counts a finished or abandoned run, once.
  record(S) {
    if (S.recorded) return { best: false, stats: stats.get('walls') };
    S.recorded = true;
    const s = stats.get('walls');
    s.played++;
    s.boards = (s.boards || 0) + S.cleared;
    s.bestBoard = Math.max(s.bestBoard || 0, S.cleared);
    // Hint tries walls out with the balls stopped, so a run that used it sets no best score.
    const better = S.score > 0 && !S.hints && stats.better(S.score, s.bestScore, false);
    if (better) s.bestScore = S.score;
    const best = better && S.cleared > 0;          // a best with no board cleared is kept, but not cheered
    stats.put('walls', s);
    return { best, stats: s };
  }

  // ----- play -----

  // The square under a touch. A touch that lands on wall or glass (easy to do beside a
  // wall, on squares this small) moves to the nearest open square next to it.
  squareAt(e) {
    const S = this.S, box = this.canvas.getBoundingClientRect();
    const fx = (e.clientX - box.left) / this.cell, fy = (e.clientY - box.top) / this.cell;
    const c = Math.floor(fx), r = Math.floor(fy);
    if (!solidAt(S, c, r)) return [c, r];
    let best = null, bd = 1.3;
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      if (solidAt(S, c + dc, r + dr)) continue;
      const d = Math.hypot(c + dc + 0.5 - fx, r + dr + 0.5 - fy);
      if (d < bd) { bd = d; best = [c + dc, r + dr]; }
    }
    return best;
  }

  down(e) {
    const S = this.S;
    if (this.dead || !S || S.ended || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.preventDefault();
    try { this.canvas.setPointerCapture(e.pointerId); } catch { /* fine */ }
    this.ptr = { id: e.pointerId, x: e.clientX, y: e.clientY, cell: S.done ? null : this.squareAt(e) };
    this.redraw();
  }

  move(e) {
    const S = this.S, p = this.ptr;
    if (!p || p.id !== e.pointerId || !S || S.ended) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    if (Math.hypot(dx, dy) < Math.max(10, this.cell * 0.6)) return;
    this.ptr = null;
    if (S.done) { this.go(); return; }
    const dir = Math.abs(dx) >= Math.abs(dy) ? 'h' : 'v';
    let cell = p.cell;
    // A swipe along the hinted wall builds exactly that wall.
    const h = this.ghost;
    if (h && cell && h.dir === dir && Math.abs(cell[0] - h.c) <= 3 && Math.abs(cell[1] - h.r) <= 3) cell = [h.c, h.r];
    if (this.loop.held) this.go();
    // A wall: its note is held as long as the wall will take to grow.
    if (cell && startWall(S, cell[0], cell[1], dir)) { sound.play('grow', { secs: wallSecs(S), pan: panOf(cell[0]), lives: S.lives }); this.swiped = true; }
    else if (!S.wall) sound.play('invalid');
    this.redraw();
  }

  up(e) {
    const p = this.ptr;
    this.ptr = null;
    if (!p || p.id !== e.pointerId || this.dead || !this.S || this.S.ended) return;
    // A touch that didn't move: carries a held game on, or says how to play.
    if (this.loop.held) this.go();
    else if (!this.swiped && !this.told) { this.told = true; this.shell.toast('Swipe across or up and down to build a wall.'); }
    this.redraw();
  }

  showHint() {
    const S = this.S;
    if (this.dead || !S || S.ended || S.done) return;
    if (S.wall) { this.shell.toast('Wait for this wall to finish.'); return; }
    this.loop.hold('hint');
    this.banner.hide();
    this.ghost = hint(S);
    S.hints = (S.hints || 0) + 1;
    sound.play('select');
    this.shell.toast(hintWords(this.ghost));
    this.refresh();
    this.redraw();
  }

  menu() {
    this.loop.hold('menu');
    return [
      { label: 'New game', onTap: () => this.askNew() },
      { label: 'Statistics', onTap: () => this.shell.dialog({ title: 'Statistics', rows: statRows(), actions: [{ label: 'Close', primary: true }] }) },
      { label: 'How to play', onTap: () => this.shell.howto('walls', 'Walls', this.rules) },
      { label: 'Strategy', hint: guideHint('walls'), onTap: () => this.shell.guide('walls') },
    ];
  }

  onKey(e) {
    const k = e.key.toLowerCase();
    if (k === 'n') this.askNew();
    else if (k === 'h') this.showHint();
    else if (k === 'p') this.pauseNow();
    else if (k === ' ' && this.loop.held) { e.preventDefault(); this.go(); }
  }
}
