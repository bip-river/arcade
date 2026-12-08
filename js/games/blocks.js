// Blocks: shapes of two, three and four squares fall into a well nine squares wide.
// Slide and turn each one as it falls; a full row clears. The game speeds up every eight
// rows and ends when a new shape has no room to come in. The rules come first, with
// nothing in them that touches the screen (so Node can test them).
//
// This is the arcade's own game of its kind: its own set of ten shapes (the small ones
// are what make a nine-wide well work), a row of three shapes to come along the top, and
// Keep, which sets one shape aside for later.
//
// It is the first game on the shared real-time loop (js/core/realtime.js): the rules move
// only in tick(), a fixed step at a time.

import { el, fmtNum, clamp } from '../core/util.js';
import { store, stats } from '../core/store.js';
import { sound } from '../core/sound.js';
import { haptics } from '../core/haptics.js';
import { realtime, tapToGo } from '../core/realtime.js';
import { guideHint } from '../guides/index.js';
import { blockSvg, WELL } from './blocksart.js';

export const COLS = 9, ROWS = 15, QUEUE = 3;
export const LEVEL_ROWS = 8;             // rows cleared for each level
export const REST = 0.5;                 // seconds a shape may sit before it is set down
export const MOVES_AT_REST = 10;         // slides and turns that put that off, for one shape
export const CLEAR_TIME = 0.3;           // seconds a full row shows before it goes

// The ten shapes, as squares [x, y] in the first of their turns. `fam` picks the face:
// mirror twins share one. `weight` is how often each comes up.
const BASE = [
  { name: 'two', fam: 0, weight: 1, cells: [[0, 0], [1, 0]] },
  { name: 'three', fam: 1, weight: 1.4, cells: [[0, 0], [1, 0], [2, 0]] },
  { name: 'corner', fam: 2, weight: 1.6, cells: [[0, 0], [0, 1], [1, 1]] },
  { name: 'four', fam: 3, weight: 1, cells: [[0, 0], [1, 0], [2, 0], [3, 0]] },
  { name: 'square', fam: 4, weight: 1, cells: [[0, 0], [1, 0], [0, 1], [1, 1]] },
  { name: 'tee', fam: 5, weight: 1, cells: [[0, 0], [1, 0], [2, 0], [1, 1]] },
  { name: 'step', fam: 6, weight: 1, cells: [[1, 0], [2, 0], [0, 1], [1, 1]] },
  { name: 'step, mirrored', fam: 6, weight: 1, cells: [[0, 0], [1, 0], [1, 1], [2, 1]] },
  { name: 'hook', fam: 7, weight: 1, cells: [[0, 0], [0, 1], [1, 1], [2, 1]] },
  { name: 'hook, mirrored', fam: 7, weight: 1, cells: [[2, 0], [0, 1], [1, 1], [2, 1]] },
];
const turned = cells => {
  const h = Math.max(...cells.map(c => c[1])) + 1;
  return cells.map(([x, y]) => [h - 1 - y, x]).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
};
const size = cells => [Math.max(...cells.map(c => c[0])) + 1, Math.max(...cells.map(c => c[1])) + 1];
// Each shape's distinct turns: { cells, w, h }.
export const SHAPES = BASE.map(b => {
  const turns = [];
  let cells = b.cells.slice().sort((a, c) => a[1] - c[1] || a[0] - c[0]);
  for (let k = 0; k < 4; k++) {
    const key = JSON.stringify(cells);
    if (turns.some(t => t.key === key)) break;
    const [w, h] = size(cells);
    turns.push({ key, cells, w, h });
    cells = turned(cells);
  }
  return { ...b, turns };
});
const WEIGHT = SHAPES.reduce((t, s) => t + s.weight, 0);

// A small seeded generator whose whole state is one number, so a saved game deals the
// same shapes after it is reopened.
export function rand(S) {
  let t = (S.r = (S.r + 0x6D2B79F5) | 0);
  t = Math.imul(t ^ (t >>> 15), 1 | t);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
// The next shape: by weight, but never the same one three times running.
function draw(S) {
  for (let tries = 0; ; tries++) {
    let x = rand(S) * WEIGHT, p = 0;
    for (; p < SHAPES.length - 1; p++) { if ((x -= SHAPES[p].weight) < 0) break; }
    if (tries < 4 && p === S.last && p === S.last2) continue;
    S.last2 = S.last; S.last = p;
    return p;
  }
}

// Rows a second the shapes fall at each level.
export const speed = level => Math.min(14, 0.9 * Math.pow(1.2, level - 1));
// Points for rows cleared by one shape, times the level.
export const ROW_POINTS = [0, 100, 250, 450, 700];

export function newGame(seed = 1) {
  const S = { r: seed | 0, last: -1, last2: -1, grid: new Array(COLS * ROWS).fill(0), queue: [], kept: -1, swapped: false,
    rows: 0, level: 1, score: 0, pieces: 0, most: 0, over: false, clearing: null, cur: null };
  for (let i = 0; i < QUEUE; i++) S.queue.push(draw(S));
  spawn(S);
  return S;
}

const cellsOf = (p, o) => SHAPES[p].turns[o].cells;
export function fits(S, p, o, x, y) {
  for (const [cx, cy] of cellsOf(p, o)) {
    const X = x + cx, Y = y + cy;
    if (X < 0 || X >= COLS || Y >= ROWS || (Y >= 0 && S.grid[Y * COLS + X])) return false;
    if (Y < 0) return false;
  }
  return true;
}
// The squares the falling shape covers, as [x, y].
export const squares = (S, c = S.cur) => cellsOf(c.p, c.o).map(([cx, cy]) => [c.x + cx, c.y + cy]);

function enter(S, p) {
  const t = SHAPES[p].turns[0];
  S.cur = { p, o: 0, x: Math.floor((COLS - t.w) / 2), y: 0, f: 0, rest: 0, moves: 0 };
  if (!fits(S, p, 0, S.cur.x, 0)) { S.over = true; return false; }
  return true;
}
function spawn(S) {
  const p = S.queue.shift();
  S.queue.push(draw(S));
  S.swapped = false;
  return enter(S, p);
}

const live = S => !S.over && !S.clearing && S.cur;
const grounded = S => !fits(S, S.cur.p, S.cur.o, S.cur.x, S.cur.y + 1);
// A slide or turn while the shape sits gives it a little longer, a limited number of times.
function touched(S) {
  const c = S.cur;
  if (c.rest > 0 && c.moves < MOVES_AT_REST) { c.rest = 0; c.moves++; }
  if (grounded(S)) c.f = 0;
}

// Slides the shape one square left (-1) or right (1). Returns whether it moved.
export function slide(S, dx) {
  if (!live(S)) return false;
  const c = S.cur;
  if (!fits(S, c.p, c.o, c.x + dx, c.y)) return false;
  c.x += dx;
  touched(S);
  return true;
}

// Turns the shape a quarter turn (1 clockwise, -1 the other way), nudging it a square or
// two sideways, or one up, if a wall or the stack is in the way.
const NUDGES = [[0, 0], [-1, 0], [1, 0], [0, -1], [-2, 0], [2, 0]];
export function turn(S, dir = 1) {
  if (!live(S)) return false;
  const c = S.cur, n = SHAPES[c.p].turns.length;
  if (n === 1) return false;
  const o = (c.o + dir + n) % n, a = SHAPES[c.p].turns[c.o], b = SHAPES[c.p].turns[o];
  // keep the middle of the shape where it was, as nearly as whole squares allow
  const x = c.x + Math.floor((a.w - b.w) / 2), y = Math.max(0, c.y + Math.floor((a.h - b.h) / 2));
  for (const [dx, dy] of NUDGES) {
    if (fits(S, c.p, o, x + dx, y + dy)) { c.o = o; c.x = x + dx; c.y = y + dy; touched(S); return true; }
  }
  return false;
}

// The row the shape would come to rest in if it fell straight down from where it is.
export function landing(S, c = S.cur) {
  let y = c.y;
  while (fits(S, c.p, c.o, c.x, y + 1)) y++;
  return y;
}

// Moves the shape down by up to n rows (a slow drag). Returns the rows moved.
export function lower(S, n = 1) {
  if (!live(S)) return 0;
  const c = S.cur;
  let k = 0;
  while (k < n && fits(S, c.p, c.o, c.x, c.y + 1)) { c.y++; k++; }
  if (k) { c.f = 0; c.rest = 0; }
  return k;
}

// Sends the shape straight down and sets it there. Returns what happened (see tick).
export function drop(S) {
  if (!live(S)) return [];
  const c = S.cur, y = landing(S);
  S.score += y - c.y;
  c.y = y; c.f = 0;
  return set(S);
}

// Keep: sets the falling shape aside and brings back the one kept before (or the next
// to come). Once for each shape that comes in.
export function keep(S) {
  if (!live(S) || S.swapped) return false;
  const p = S.cur.p, back = S.kept;
  S.kept = p;
  if (back < 0) spawn(S); else enter(S, back);
  S.swapped = true;
  return true;
}

// Sets the falling shape into the stack and clears any full rows.
function set(S) {
  const c = S.cur, fam = SHAPES[c.p].fam + 1, cells = squares(S), out = [];
  for (const [x, y] of cells) S.grid[y * COLS + x] = fam;
  S.pieces++;
  S.cur = null;
  const full = [...new Set(cells.map(q => q[1]))].filter(y => { for (let x = 0; x < COLS; x++) if (!S.grid[y * COLS + x]) return false; return true; }).sort((a, b) => a - b);
  const ev = { set: cells, fam: fam - 1, rows: full, n: full.length };
  out.push(ev);
  if (full.length) {
    S.score += ROW_POINTS[full.length] * S.level;
    S.rows += full.length;
    S.most = Math.max(S.most, full.length);
    const level = 1 + Math.floor(S.rows / LEVEL_ROWS);
    if (level > S.level) { S.level = level; ev.level = level; }
    S.clearing = { rows: full, t: CLEAR_TIME };
  } else if (!spawn(S)) out.push({ over: true });
  return out;
}

// Takes the full rows out and lets everything above them down.
function collapse(S) {
  const gone = new Set(S.clearing.rows), g = new Array(COLS * ROWS).fill(0);
  let to = ROWS - 1;
  for (let y = ROWS - 1; y >= 0; y--) {
    if (gone.has(y)) continue;
    for (let x = 0; x < COLS; x++) g[to * COLS + x] = S.grid[y * COLS + x];
    to--;
  }
  S.grid = g;
  S.clearing = null;
}

// Moves the game on by dt seconds. Returns what happened, in order:
//   { set: squares, fam, rows: [y...], n, level? }   a shape was set down (n rows are full)
//   { cleared: n }                                    the full rows have gone
//   { landed: true }                                  the shape touched down (not yet set)
//   { over: true }                                    no room for the next shape
export function tick(S, dt) {
  if (S.over) return [];
  if (S.clearing) {
    S.clearing.t -= dt;
    if (S.clearing.t > 0) return [];
    const n = S.clearing.rows.length;
    collapse(S);
    return spawn(S) ? [{ cleared: n }] : [{ cleared: n }, { over: true }];
  }
  const c = S.cur;
  if (grounded(S)) {
    c.f = 0;
    c.rest += dt;
    return c.rest >= REST ? set(S) : [];
  }
  c.rest = 0;
  c.f += speed(S.level) * dt;
  let landed = false;
  while (c.f >= 1) {
    c.y++; c.f -= 1;
    if (grounded(S)) { c.f = 0; landed = true; break; }
  }
  return landed ? [{ landed: true }] : [];
}

// ---------- Hint ----------

// What the stack would look like with a shape set at (o, x), dropped straight down.
function tryPlace(grid, p, o, x) {
  const t = SHAPES[p].turns[o], G = { grid };
  if (x < 0 || x + t.w > COLS || !fits(G, p, o, x, 0)) return null;
  let y = 0;
  while (fits(G, p, o, x, y + 1)) y++;
  const g = grid.slice();
  for (const [cx, cy] of t.cells) g[(y + cy) * COLS + x + cx] = 1;
  // flush: every square under the shape's underside is filled (or is the floor)
  let flush = true;
  for (const [cx, cy] of t.cells) {
    const below = y + cy + 1;
    if (below < ROWS && !g[below * COLS + x + cx]) flush = false;
  }
  let rows = 0;
  for (let r = ROWS - 1; r >= 0; r--) {
    let full = true;
    for (let c = 0; c < COLS; c++) if (!g[r * COLS + c]) { full = false; break; }
    if (!full) continue;
    rows++;
    g.copyWithin(COLS, 0, r * COLS);
    g.fill(0, 0, COLS);
    r++;
  }
  return { grid: g, y, rows, flush };
}
// How good a stack is: low, flat and without covered gaps.
export function measure(grid) {
  const top = new Array(COLS).fill(0);
  let gaps = 0;
  for (let c = 0; c < COLS; c++) {
    let seen = false;
    for (let r = 0; r < ROWS; r++) {
      if (grid[r * COLS + c]) { if (!seen) { seen = true; top[c] = ROWS - r; } } else if (seen) gaps++;
    }
  }
  let height = 0, bumps = 0;
  for (let c = 0; c < COLS; c++) { height += top[c]; if (c) bumps += Math.abs(top[c] - top[c - 1]); }
  return { gaps, height, bumps, tallest: Math.max(...top) };
}
const worth = (m, rows) => 0.76 * rows - 0.51 * m.height / 4 - 1.4 * m.gaps - 0.18 * m.bumps - (m.tallest > ROWS - 4 ? (m.tallest - (ROWS - 4)) * 2 : 0);
function bestFor(grid, p, deeper) {
  let best = null;
  const turns = SHAPES[p].turns;
  for (let o = 0; o < turns.length; o++) {
    for (let x = 0; x + turns[o].w <= COLS; x++) {
      const r = tryPlace(grid, p, o, x);
      if (!r) continue;
      const m = measure(r.grid);
      let v = worth(m, r.rows);
      if (deeper != null) { const next = bestFor(r.grid, deeper, null); v = next ? v * 0.4 + next.v + 0.76 * r.rows : v - 50; }
      if (!best || v > best.v) best = { v, o, x, y: r.y, rows: r.rows, flush: r.flush, gaps: m.gaps };
    }
  }
  return best;
}

// Where the falling shape is best set down, and why:
//   rows   it completes one or more rows
//   flush  it sits flat on what is there, leaving no gap
//   low    nothing fits flat; here it leaves no covered gap and keeps the stack low
//   least  every place leaves a gap; this leaves the fewest
// It weighs each resting place by the stack it leaves (rows cleared, covered gaps, height,
// bumpiness) and by the best place that stack then offers the next shape. It only looks
// at places reached by a straight drop, not at slides under an overhang.
export function hint(S) {
  if (!live(S)) return null;
  const before = measure(S.grid).gaps;
  const b = bestFor(S.grid, S.cur.p, S.queue[0]);
  if (!b) return null;
  const why = b.rows ? 'rows' : b.gaps > before ? 'least' : b.flush ? 'flush' : 'low';
  return { o: b.o, x: b.x, y: b.y, n: b.rows, why, cells: cellsOf(S.cur.p, b.o).map(([cx, cy]) => [b.x + cx, b.y + cy]) };
}
export function hintWords(h) {
  if (!h) return '';
  if (h.why === 'rows') return h.n === 1 ? 'Here it completes a row.' : `Here it completes ${h.n} rows.`;
  if (h.why === 'flush') return 'It sits flat here and leaves no gap.';
  if (h.why === 'low') return 'Nothing fits flat. Here it covers no gap and keeps the stack low.';
  return 'Every place leaves a gap. This one leaves the fewest.';
}

// How far along the game is, for the music: level 6 is the end of the piece.
export const progress = S => clamp(S.rows / (LEVEL_ROWS * 5), 0, 1);

export function valid(S) {
  return !!S && Array.isArray(S.grid) && S.grid.length === COLS * ROWS && Array.isArray(S.queue) && S.queue.length === QUEUE &&
    S.queue.every(p => SHAPES[p]) && (S.clearing || (S.cur && SHAPES[S.cur.p] && SHAPES[S.cur.p].turns[S.cur.o])) && S.level >= 1;
}

// ---------- screen ----------

const STYLE = 'enamel';
const KEY = 'blocks';
const CONTROLS = 'Drag to slide. Tap to turn. Swipe down to drop.';

const statRows = () => {
  const s = stats.get(KEY);
  return [
    ['Games played', fmtNum(s.played)],
    ['Best score', s.bestScore == null ? '–' : fmtNum(s.bestScore)],
    ['Most rows in a game', fmtNum(s.bestRows || 0)],
    ['Highest level', fmtNum(s.bestLevel || 0)],
    ['Rows cleared', fmtNum(s.rows || 0)],
  ];
};

// A small picture of one shape, for the row of shapes to come and the one kept.
function shapeSvg(p, cell) {
  if (p == null || p < 0) return '';
  const t = SHAPES[p].turns[0];
  return `<svg width="${t.w * cell}" height="${t.h * cell}" viewBox="0 0 ${t.w * 100} ${t.h * 100}" aria-hidden="true">` +
    t.cells.map(([x, y]) => `<g transform="translate(${x * 100} ${y * 100})">${blockSvg(SHAPES[p].fam, STYLE)}</g>`).join('') + '</svg>';
}

export default class Blocks {
  constructor(ctx) {
    this.ctx = ctx;
    this.shell = ctx.shell;
    this.stage = ctx.stage;
    this.S = null;
    this.dead = false;
    this.cell = 32;
    this.sprites = [];
    this.hinted = null;
    this.flash = null;

    this.wrap = el('div', { class: 'bk-wrap bk-' + STYLE });
    this.nextEl = el('div', { class: 'bk-next' });
    this.keptEl = el('div', { class: 'bk-kept' });
    this.top = el('div', { class: 'bk-top' }, this.nextEl, this.keptEl);
    this.canvas = el('canvas', { class: 'bk-well' });
    this.say = el('div', { class: 'bk-say', role: 'status', hidden: true });
    this.well = el('div', { class: 'bk-frame' }, this.canvas, this.say);
    this.wrap.append(this.top, this.well);
    this.stage.append(this.wrap);
    this.banner = tapToGo(this.wrap, () => this.go());
    this.g = this.canvas.getContext('2d');

    this.loop = realtime({
      tick: dt => this.tick(dt),
      draw: () => this.paint(),
      onHold: () => this.held(),
    });

    this.drag = null;
    this.wrap.addEventListener('pointerdown', e => this.down(e));
    this.wrap.addEventListener('pointermove', e => this.moved(e));
    this.wrap.addEventListener('pointerup', e => this.up(e));
    this.wrap.addEventListener('pointercancel', () => { this.drag = null; });
    this.wrap.addEventListener('touchstart', e => haptics.hold(e), { passive: false });

    this.ro = new ResizeObserver(() => { this.fit(); this.paint(); });
    this.ro.observe(this.stage);
  }

  get rules() {
    return 'Goal: Fill rows. A full row clears and scores. Two or more at once score extra.\nPlay: Drag left or right to slide the falling shape. Tap to turn it. Drag down to lower it, or swipe down to drop it. The dashed outline shows where it will land.\nKeep: Sets the falling shape aside and brings back the one you kept. Once for each shape.\nSpeed: Every 8 rows is a new level, and the shapes fall faster.\nEnd: The game ends when a new shape has no room to come in.\n\nHint outlines a good place for the falling shape and says why. Leaving the game or opening a menu pauses it until you tap.';
  }

  start() {
    this.shell.tools([
      { id: 'new', label: 'New', onTap: () => this.askNew() },
      { id: 'hint', label: 'Hint', onTap: () => this.showHint() },
      { id: 'keep', label: 'Keep', onTap: () => this.keep() },
      { id: 'pause', label: 'Pause', onTap: () => this.loop.hold() },
    ]);
    const saved = store.get('save:blocks');
    if (valid(saved) && !saved.over) {
      this.S = saved;
      this.build(true);
    } else this.newGame();
  }

  destroy() {
    this.dead = true;
    this.save();
    this.loop.stop();
    clearTimeout(this.overTimer);
    clearTimeout(this.hintTimer);
    this.ro.disconnect();
    this.wrap.remove();
  }

  // The shell calls these when the app is left and come back to; the loop has already held.
  pause() { this.loop.hold('away'); this.save(); }
  resume() { this.showBanner(); }

  save() {
    const S = this.S;
    if (S && !S.over && (S.pieces || S.kept >= 0)) store.set('save:blocks', S);
  }

  askNew() {
    const S = this.S;
    if (S && !S.over && S.pieces > 8) {
      this.loop.hold();
      this.shell.dialog({
        title: 'Start a new game?',
        text: `You’ll lose this game and its score of ${fmtNum(S.score)}.`,
        center: true,
        actions: [{ label: 'Keep playing' }, { label: 'New game', primary: true, onTap: () => this.newGame() }],
      });
    } else this.newGame();
  }

  newGame() {
    const old = this.S;
    if (old && !old.over && old.pieces) this.record(old);
    clearTimeout(this.overTimer);
    this.loop.hold();
    store.del('save:blocks');
    this.S = newGame((Math.random() * 2147483646) | 0);
    sound.play('deal');
    this.build(false);
  }

  build(back) {
    this.setHint(null);
    this.flash = null;
    this.fresh = !back;
    this.fit();
    this.paintSide();
    this.refresh();
    this.paint();
    this.showBanner();
    sound.progress(progress(this.S));
  }

  // Squares as large as the stage allows, under the row of shapes to come.
  fit() {
    const W = this.stage.clientWidth, H = this.stage.clientHeight;
    if (!W || !H) return;
    const cell = Math.floor(clamp(Math.min((W - 20) / COLS, (H - 78) / ROWS), 14, 46));
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    if (cell === this.cell && dpr === this.dpr && this.sprites.length) return;
    this.cell = cell; this.dpr = dpr;
    const c = this.canvas;
    c.width = Math.round(COLS * cell * dpr); c.height = Math.round(ROWS * cell * dpr);
    c.style.width = COLS * cell + 'px'; c.style.height = ROWS * cell + 'px';
    this.top.style.width = COLS * cell + 'px';
    this.makeSprites();
    this.paintSide();
  }

  // Each face drawn once at the size of a square, then stamped.
  makeSprites() {
    const px = Math.round(this.cell * this.dpr);
    this.sprites = [];
    for (let k = 0; k < 8; k++) {
      const img = new Image();
      img.onload = () => {
        const s = document.createElement('canvas');
        s.width = s.height = px;
        s.getContext('2d').drawImage(img, 0, 0, px, px);
        this.sprites[k] = s;
        if (this.loop.held && !this.dead) this.paint();
      };
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="0 0 100 100">${blockSvg(k, STYLE)}</svg>`);
    }
  }

  paintSide() {
    const S = this.S;
    if (!S) return;
    const n = Math.max(9, Math.round(this.cell * 0.4));
    const next = '<span class="bk-lbl">Next</span>' + S.queue.map((p, i) => `<span class="bk-q${i ? '' : ' first'}">${shapeSvg(p, n)}</span>`).join('');
    if (this.nextEl._html !== next) { this.nextEl._html = next; this.nextEl.innerHTML = next; }
    const kept = '<span class="bk-lbl">Kept</span><span class="bk-q">' + shapeSvg(S.kept, n) + '</span>';
    if (this.keptEl._html !== kept) { this.keptEl._html = kept; this.keptEl.innerHTML = kept; }
    this.keptEl.classList.toggle('used', !!S.swapped);
  }

  stamp(fam, x, y, alpha = 1) {
    const g = this.g, px = this.cell * this.dpr, s = this.sprites[fam];
    if (alpha !== 1) g.globalAlpha = alpha;
    if (s) g.drawImage(s, Math.round(x * px), Math.round(y * px), Math.round(px), Math.round(px));
    else { g.fillStyle = '#8a7a5c'; g.fillRect(x * px + 1, y * px + 1, px - 2, px - 2); }
    if (alpha !== 1) g.globalAlpha = 1;
  }
  outline(cells, color, dashed, width = 2) {
    const g = this.g, px = this.cell * this.dpr, in_ = 2.5 * this.dpr;
    g.save();
    g.strokeStyle = color; g.lineWidth = width * this.dpr;
    g.setLineDash(dashed ? [4 * this.dpr, 3 * this.dpr] : []);
    for (const [x, y] of cells) {
      g.beginPath();
      if (g.roundRect) g.roundRect(x * px + in_, y * px + in_, px - 2 * in_, px - 2 * in_, 5 * this.dpr); else g.rect(x * px + in_, y * px + in_, px - 2 * in_, px - 2 * in_);
      g.stroke();
    }
    g.restore();
  }

  paint() {
    const S = this.S, g = this.g;
    if (!S || !g || this.dead) return;
    const W = WELL[STYLE], px = this.cell * this.dpr, w = this.canvas.width, h = this.canvas.height;
    g.fillStyle = W.back; g.fillRect(0, 0, w, h);
    g.fillStyle = W.line;
    for (let c = 1; c < COLS; c++) g.fillRect(Math.round(c * px), 0, Math.max(1, Math.round(this.dpr)), h);
    for (let r = 1; r < ROWS; r++) g.fillRect(0, Math.round(r * px), w, Math.max(1, Math.round(this.dpr)));
    const going = S.clearing ? new Set(S.clearing.rows) : null;
    const fade = S.clearing ? clamp(S.clearing.t / CLEAR_TIME, 0, 1) : 1;
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const v = S.grid[y * COLS + x];
        if (v) this.stamp(v - 1, x, y, going && going.has(y) ? fade : 1);
      }
    }
    if (going) {
      // full rows light up, then fade away
      g.fillStyle = `rgba(248,243,228,${0.55 * fade})`;
      for (const y of going) g.fillRect(0, y * px, w, px);
    }
    if (this.flash && this.loop.time < this.flash.until) {
      g.fillStyle = `rgba(248,243,228,${0.3 * (this.flash.until - this.loop.time) / 0.18})`;
      for (const [x, y] of this.flash.cells) g.fillRect(x * px, y * px, px, px);
    }
    if (this.hinted) this.outline(this.hinted.cells, '#c9a55b', false, 3);
    const c = S.cur;
    if (c && !S.over) {
      const ly = landing(S);
      if (ly !== c.y) this.outline(squares(S, { ...c, y: ly }), STYLE === 'ink' ? '#1c191788' : '#f8f3e488', true);
      for (const [x, y] of squares(S)) this.stamp(SHAPES[c.p].fam, x, y + c.f);
    }
  }

  status() {
    const S = this.S;
    return [['Level', S.level], ['Rows', fmtNum(S.rows)], ['Score', fmtNum(S.score)]];
  }
  refresh() {
    const S = this.S;
    this.shell.status(this.status());
    this.shell.tool('hint', { disabled: !!S.over });
    this.shell.tool('keep', { disabled: !!S.over || !!S.swapped });
    this.shell.tool('pause', { disabled: !!S.over || this.loop.held });
  }

  // ----- holding and going -----

  showBanner() {
    const S = this.S;
    if (!S || S.over || !this.loop.held) { this.banner.hide(); return; }
    if (this.fresh) this.banner.show('Blocks', CONTROLS);
    else this.banner.show('Paused', 'The blocks are waiting.');
  }
  held() {
    if (this.dead) return;
    this.drag = null;
    this.save();
    this.showBanner();
    this.refresh();
    this.paint();
  }
  go() {
    const S = this.S;
    if (this.dead || !S || S.over) return;
    this.fresh = false;
    this.banner.hide();
    this.loop.go();
    this.refresh();
  }

  // ----- one step of the rules, and what the screen and the music make of it -----

  tick(dt) {
    const S = this.S;
    if (!S || S.over) return;
    this.handle(tick(S, dt));
  }

  handle(events) {
    const S = this.S;
    for (const e of events) {
      if (e.set) {
        this.setHint(null);
        this.flash = { cells: e.set, until: this.loop.time + 0.18 };
        // In a Score: every shape set down is the tune. One that completes a row or two
        // adds a bell, higher for two; three or four rows at once are a peal; a new
        // level is a landmark.
        if (e.level) sound.play('level', { level: e.level });
        else if (e.n) sound.play('rows', { n: e.n });
        else sound.play('land');
        sound.progress(progress(S));
        this.paintSide();
        this.refresh();
        if (S.pieces % 5 === 0) this.save();
      }
      if (e.cleared) { this.paintSide(); this.refresh(); }
      if (e.over) this.end();
    }
  }

  end() {
    const S = this.S;
    S.over = true;
    this.setHint(null);
    this.loop.hold();
    this.banner.hide();
    store.del('save:blocks');
    this.refresh();
    this.paint();
    const rec = this.record(S);
    sound.play(rec.best ? 'win' : 'over', { delay: 0.3 });
    this.overTimer = setTimeout(() => {
      if (this.dead || this.S !== S) return;
      this.shell.dialog({
        title: rec.best ? 'New best!' : 'Game over',
        text: 'The well is full.',
        rows: [
          ['Score', fmtNum(S.score)],
          ['Rows', fmtNum(S.rows)],
          ['Level', fmtNum(S.level)],
          ['Best score', fmtNum(rec.stats.bestScore)],
        ],
        actions: [{ label: 'Close' }, { label: 'New game', primary: true, onTap: () => this.newGame() }],
      });
    }, 900);
  }

  // Counts a finished or abandoned game, once.
  record(S) {
    if (S.recorded) return { best: false, stats: stats.get(KEY) };
    S.recorded = true;
    const s = stats.get(KEY);
    s.played++;
    s.rows = (s.rows || 0) + S.rows;
    s.bestRows = Math.max(s.bestRows || 0, S.rows);
    s.bestLevel = Math.max(s.bestLevel || 0, S.level);
    const better = S.score > 0 && stats.better(S.score, s.bestScore, false);
    if (better) s.bestScore = S.score;
    const best = better && S.rows > 0;          // a best with no row cleared is kept, but not cheered
    stats.put(KEY, s);
    return { best, stats: s };
  }

  // ----- play -----

  can() { const S = this.S; return !this.dead && S && !S.over && !this.loop.held; }

  down(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (e.target.closest && e.target.closest('.rt-banner')) return;
    e.preventDefault();
    if (!this.S || this.S.over) return;
    if (this.loop.held) { this.go(); return; }
    try { this.wrap.setPointerCapture(e.pointerId); } catch { /* not every pointer can be held */ }
    this.drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, t: performance.now(), axis: '', cols: 0, rows: 0, far: 0, lastY: e.clientY, lastT: performance.now(), vy: 0 };
  }

  moved(e) {
    const d = this.drag;
    if (!d || e.pointerId !== d.id || !this.can()) return;
    const now = performance.now();
    if (now > d.lastT) d.vy = 0.6 * d.vy + 0.4 * (e.clientY - d.lastY) / (now - d.lastT);
    d.lastY = e.clientY; d.lastT = now;
    const dx = e.clientX - d.x0, dy = e.clientY - d.y0;
    d.far = Math.max(d.far, Math.abs(dx), Math.abs(dy));
    // The first clear direction of a drag is the one it keeps: slides never drop a shape.
    if (!d.axis && d.far > 9) d.axis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
    const step = Math.max(18, this.cell * 0.82);
    if (d.axis === 'x') {
      const cols = Math.trunc(dx / step);
      while (d.cols < cols) { if (!slide(this.S, 1)) break; d.cols++; }
      while (d.cols > cols) { if (!slide(this.S, -1)) break; d.cols--; }
      // against a wall: forget the extra, so coming back responds at once
      if (d.cols !== cols) { d.x0 = e.clientX - d.cols * step; }
    } else if (d.axis === 'y' && dy > 0) {
      const rows = Math.trunc(dy / this.cell);
      if (rows > d.rows) { lower(this.S, rows - d.rows); d.rows = rows; }
    }
  }

  up(e) {
    const d = this.drag;
    if (!d || e.pointerId !== d.id) return;
    this.drag = null;
    if (!this.can()) return;
    const dy = e.clientY - d.y0, quick = performance.now() - d.t < 320;
    if (!d.axis && quick) { if (turn(this.S, 1)) sound.play('turn'); else sound.play('invalid'); return; }
    // A swipe down: fast as the finger leaves, or a short quick flick.
    if (d.axis === 'y' && dy > 24 && (d.vy > 0.55 || (quick && dy > 40))) this.dropNow();
  }

  dropNow() {
    if (!this.can()) return;
    this.handle(drop(this.S));
  }

  keep() {
    if (!this.S || this.S.over) return;
    if (this.loop.held) this.go();
    if (!keep(this.S)) { sound.play('invalid'); return; }
    this.setHint(null);
    sound.play('select');
    this.paintSide();
    this.refresh();
    if (this.S.over) this.end();
  }

  showHint() {
    const S = this.S;
    if (this.dead || !S || S.over) return;
    if (this.loop.held) this.go();
    const h = hint(S);
    if (!h) return;
    sound.play('select');
    this.setHint(h);
  }

  // The outline and its reason show for a few seconds, or until the shape is set down.
  // The reason sits at the top of the well: a toast would cover the bottom rows, where
  // the outline usually is.
  setHint(h) {
    clearTimeout(this.hintTimer);
    this.hinted = h;
    this.say.hidden = !h;
    if (h) { this.say.textContent = hintWords(h); this.hintTimer = setTimeout(() => this.setHint(null), 4500); }
    if (this.loop.held && !this.dead) this.paint();
  }

  menu() {
    this.loop.hold('menu');
    return [
      { label: 'New game', onTap: () => this.askNew() },
      { label: 'Statistics', onTap: () => this.shell.dialog({ title: 'Statistics', rows: statRows(), actions: [{ label: 'Close', primary: true }] }) },
      { label: 'How to play', onTap: () => this.shell.dialog({ title: 'Blocks', text: this.rules, actions: [{ label: 'Close', primary: true }] }) },
      { label: 'Strategy', hint: guideHint('blocks'), onTap: () => this.shell.guide('blocks') },
    ];
  }

  onKey(e) {
    const k = e.key.toLowerCase(), S = this.S;
    if (k === 'n') { this.askNew(); return; }
    if (!S || S.over) return;
    if (this.loop.held) { if (k === ' ' || k === 'enter' || k === 'p') { e.preventDefault(); this.go(); } return; }
    if (k === 'arrowleft' || k === 'a') { e.preventDefault(); slide(S, -1); }
    else if (k === 'arrowright' || k === 'd') { e.preventDefault(); slide(S, 1); }
    else if (k === 'arrowup' || k === 'w') { e.preventDefault(); if (turn(S, 1)) sound.play('turn'); }
    else if (k === 'arrowdown' || k === 's') { e.preventDefault(); lower(S, 1); }
    else if (k === ' ') { e.preventDefault(); this.dropNow(); }
    else if (k === 'k') this.keep();
    else if (k === 'h') this.showHint();
    else if (k === 'p') this.loop.hold();
  }
}
