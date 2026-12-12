// Nonograms: the numbers beside each row and above each column say how many squares are
// filled there, in runs, in order. Work them out and a picture appears, stitched on linen.
// The rules come first, with nothing in them that touches the screen (so Node can test
// them); the screen is at the end. The logic is in js/solve/nonogram.js and the pictures
// in nonopics.js.

import { el, fmtNum, fmtTime, clamp } from '../core/util.js';
import { store, stats } from '../core/store.js';
import { sound } from '../core/sound.js';
import { guideHint } from '../guides/index.js';
import { UNKNOWN, FILLED, CROSSED, cluesOf, colOf, lineDone, matches, mistakes, nextStep, blank } from '../solve/nonogram.js';
import { CHAPTERS, THREADS } from './nonopics.js';

// ---------- the pictures ----------

const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
// Every picture, chapter by chapter, smallest first in each: { id, name, chapter, rows, size }.
export const PICTURES = CHAPTERS.flatMap(ch => ch.pics
  .map(p => ({ id: `${ch.id}-${slug(p.name)}`, name: p.name, chapter: ch.id, rows: p.rows, size: p.rows.length })));
export const COUNT = PICTURES.length;
export const pictureOf = id => PICTURES.find(p => p.id === id) || null;

const cache = new Map();
// The picture as numbers (0 empty, 1 filled), its colours and its clues.
export function puzzleOf(id) {
  if (cache.has(id)) return cache.get(id);
  const p = pictureOf(id);
  const pic = p.rows.map(r => [...r].map(ch => (ch === '.' ? 0 : 1)));
  const colours = p.rows.map(r => [...r].map(ch => (ch === '.' ? null : THREADS[ch])));
  const out = { ...p, pic, colours, clues: cluesOf(pic) };
  cache.set(id, out);
  return out;
}

// ---------- a game ----------

// A game: one picture, the board (0 unknown, 1 filled, 2 crossed), the strokes made and
// the time spent. A stroke is a list of [row, column, was, now]: one drag, or one tap.
export function begin(id) {
  const P = puzzleOf(id);
  return { id, board: blank(P.clues.W, P.clues.H), log: [], hints: 0, t: 0 };
}

// Sets the squares in `cells` ([[r, c], ...]) to `v`, as one stroke. A drag that paints
// leaves alone squares already marked the other way; one that clears (v = 0) clears
// whatever it crosses. Returns the stroke, or null if nothing changed.
export function stroke(S, cells, v) {
  const st = [];
  for (const [r, c] of cells) {
    const was = S.board[r][c];
    if (was === v) continue;
    if (v !== UNKNOWN && was !== UNKNOWN) continue;
    S.board[r][c] = v;
    st.push([r, c, was, v]);
  }
  if (!st.length) return null;
  S.log.push(st);
  return st;
}

export function undo(S) {
  const st = S.log.pop();
  if (!st) return null;
  for (let i = st.length - 1; i >= 0; i--) { const [r, c, was] = st[i]; S.board[r][c] = was; }
  return st;
}

export const solved = S => matches(puzzleOf(S.id).pic, S.board);

// The rows and columns whose clue the filled squares already give: { rows: Set, cols: Set }.
export function doneLines(S) {
  const { clues } = puzzleOf(S.id);
  const rows = new Set(), cols = new Set();
  clues.rows.forEach((cl, r) => { if (lineDone(cl, S.board[r])) rows.add(r); });
  clues.cols.forEach((cl, c) => { if (lineDone(cl, colOf(S.board, c))) cols.add(c); });
  return { rows, cols };
}

// What to suggest. A mistake comes first: the picture can't be finished over one.
//   { kind: 'mistake', line: 'row', i, cell: [r, c] }
//   { kind: 'step', line: 'row' | 'col', i, cells: [[r, c, value]], fills, crosses, fresh }
// A step is a line that can be worked out further from its clue and what's marked. Among
// them it picks the one that settles the most squares.
export function hintFor(S) {
  const P = puzzleOf(S.id);
  const bad = mistakes(P.pic, S.board);
  if (bad.length) { const [r, c] = bad[0]; return { kind: 'mistake', line: 'row', i: r, cell: [r, c] }; }
  const step = nextStep(P.clues, S.board);
  if (!step || step.wrong) return null;
  const line = step.kind === 'row' ? S.board[step.i] : colOf(S.board, step.i);
  const fills = step.cells.filter(x => x[2] === FILLED).length;
  return { kind: 'step', line: step.kind, i: step.i, cells: step.cells, fills, crosses: step.cells.length - fills,
    fresh: line.every(v => v === UNKNOWN), length: line.length };
}

const squares = n => (n === 1 ? 'one square' : `${n} squares`);
// What a hint says, in words.
export function hintWords(S, h) {
  if (!h) return '';
  const P = puzzleOf(S.id);
  const name = (h.line === 'row' ? 'Row ' : 'Column ') + (h.i + 1);
  if (h.kind === 'mistake') return `Something in row ${h.i + 1} doesn’t fit the picture. Undo back to it, or look at that row again.`;
  const clue = h.line === 'row' ? P.clues.rows[h.i] : P.clues.cols[h.i];
  const what = !clue.length ? 'The 0' : clue.length === 1 ? `The ${clue[0]}` : `The runs ${clue.join(', ')}`;
  const where = h.line === 'row' ? 'row' : 'column';
  if (!clue.length) return `${name}: nothing is filled here. Cross off every square.`;
  if (h.fresh && h.fills === h.length) return `${name}: ${what.toLowerCase()} fills the whole ${where}.`;
  if (h.fresh) return `${name}: however ${what.toLowerCase()} ${clue.length === 1 ? 'sits' : 'sit'}, ${squares(h.fills)} ${h.fills === 1 ? 'is' : 'are'} always filled.`;
  const parts = [];
  if (h.fills) parts.push(`${squares(h.fills)} ${h.fills === 1 ? 'is' : 'are'} filled`);
  if (h.crosses) parts.push(`${squares(h.crosses)} ${h.crosses === 1 ? 'is' : 'are'} empty`);
  return `${name}: with what’s marked, ${what.toLowerCase()} can only fit a few ways, and in all of them ${parts.join(' and ')}.`;
}

// ---------- records ----------

// Solved pictures: { id: { t: seconds, hints, at } }. The strokes of each solve are kept
// too ('nonogram:log:<id>', each stroke [[r, c, value]]), so the sampler can replay it.
export const records = () => store.get('nonogram:done', {});
export const solvedCount = (best = records()) => PICTURES.filter(p => best[p.id]).length;
// The picture to open: the first not yet solved, after `from` (going round), else `from`.
export function nextUnsolved(best = records(), from = null) {
  const i = from ? PICTURES.findIndex(p => p.id === from) : -1;
  for (let k = 1; k <= COUNT; k++) {
    const p = PICTURES[(i + k + COUNT) % COUNT];
    if (!best[p.id]) return p.id;
  }
  return from || PICTURES[0].id;
}

const valid = S => S && pictureOf(S.id) && Array.isArray(S.board) && Array.isArray(S.log) &&
  S.board.length === pictureOf(S.id).size && S.board.every(r => r.length === pictureOf(S.id).size);

// ---------- screen ----------

const LINEN = '#efe5cf', LINEN_DK = '#e3d6b9', HOLE = '#c6b48f', INK = '#3b2f22', FADED = '#b1a487',
  THREAD = '#2d3a5a', RING = 'rgba(178, 69, 44, 0.20)', WRONG = '#b2452c';
const TINT = 0.35;                                  // the share of a finished line's true colour
const BLOOM_MS = 1600;
const mix = (a, b, t) => {
  const p = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16));
  const x = p(a), y = p(b);
  return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join(',')})`;
};

export default class Nonogram {
  constructor(ctx) {
    this.ctx = ctx;
    this.shell = ctx.shell;
    this.stage = ctx.stage;
    this.S = null;
    this.P = null;
    this.mode = FILLED;
    this.drag = null;
    this.ring = null;
    this.flash = null;
    this.bloom = 0;
    this.dead = false;
    this.L = {};

    this.wrap = el('div', { class: 'ng-wrap' });
    this.title = el('div', { class: 'ng-title', 'aria-live': 'polite' });
    this.cv = el('canvas', { class: 'ng-board', role: 'img', 'aria-label': 'Picture puzzle' });
    this.cx = this.cv.getContext('2d');
    this.sampler = el('div', { class: 'ng-sampler', hidden: '' });
    this.wrap.append(this.title, this.cv, this.sampler);
    this.stage.append(this.wrap);

    this.cv.addEventListener('pointerdown', e => this.down(e));
    this.cv.addEventListener('pointermove', e => this.moveDrag(e));
    const end = e => this.up(e);
    this.cv.addEventListener('pointerup', end);
    this.cv.addEventListener('pointercancel', end);
    this.cv.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
    this.sampler.addEventListener('click', e => this.pickFromSampler(e));

    this.ro = new ResizeObserver(() => { this.fit(); this.draw(); });
    this.ro.observe(this.stage);
  }

  get rules() {
    return 'Goal: Fill the squares that make the picture.\nNumbers: The numbers beside a row, or above a column, are the runs of filled squares in it, in order. 3 1 means three filled in a row, a gap of at least one, then one more.\nFill and cross: Drag along a row or column to fill a run. Switch to Cross to mark squares you know are empty.\nPicture: A finished row or column takes on a hint of colour. Solve the whole picture and it blooms into full colour.\n\nEvery picture can be solved one row or column at a time, with no guessing. Hint points to a line you can work out now and says why. Mistakes aren’t shown, but Hint finds them.';
  }

  start() {
    this.shell.tools([
      { id: 'mode', label: 'Fill or cross', seg: [{ label: 'Fill', value: 'fill' }, { label: 'Cross', value: 'cross' }], value: 'fill',
        onChange: v => { this.mode = v === 'cross' ? CROSSED : FILLED; } },
      { id: 'undo', label: 'Undo', onTap: () => this.undo() },
      { id: 'hint', label: 'Hint', onTap: () => this.showHint() },
      { id: 'replay', label: 'Replay', hidden: true, onTap: () => this.replay() },
      { id: 'pictures', label: 'Pictures', onTap: () => this.toggleSampler() },
    ]);
    const saved = store.get('save:nonogram');
    if (valid(saved) && !saved.won) { this.S = saved; this.open(); } else this.load(nextUnsolved());
  }

  destroy() {
    this.dead = true;
    cancelAnimationFrame(this.raf);
    clearTimeout(this.ringTimer);
    clearTimeout(this.replayTimer);
    this.ro.disconnect();
    this.pause();
    this.wrap.remove();
  }

  pause() { if (this.S && !this.S.won && this.S.log.length) store.set('save:nonogram', this.S); }

  load(id) {
    this.S = begin(id);
    sound.play('deal');
    this.open();
  }

  open() {
    this.P = puzzleOf(this.S.id);
    this.ring = null;
    this.flash = null;
    this.bloom = this.S.won ? 1 : 0;
    this.replaying = false;
    this.showSampler(false);
    this.fit();
    this.refresh();
    this.tellProgress();
  }

  // The board as large as the stage allows: clue numbers at the left and top, squares
  // no larger than 44 points.
  fit() {
    if (!this.P) return;
    const W = this.stage.clientWidth, H = this.stage.clientHeight - 34;
    if (W <= 0 || H <= 0) return;
    const { clues } = this.P, n = clues.W;
    const maxR = Math.max(1, ...clues.rows.map(c => c.length)), maxC = Math.max(1, ...clues.cols.map(c => c.length));
    // Clue text scales with the squares, within readable limits.
    let cell = 44, fs = 15;
    for (let k = 0; k < 4; k++) {
      fs = clamp(Math.round(cell * 0.5), 11, 16);
      const left = maxR * fs * 0.95 + 12, top = maxC * fs * 1.12 + 10;
      cell = Math.floor(Math.min(44, (W - 16 - left) / n, (H - 16 - top) / n));
    }
    cell = Math.max(12, cell);
    const left = Math.ceil(maxR * fs * 0.95 + 12), top = Math.ceil(maxC * fs * 1.12 + 10);
    const w = left + cell * n + 8, h = top + cell * n + 8;
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    this.L = { left, top, cell, fs, w, h, n };
    this.cv.width = Math.round(w * dpr); this.cv.height = Math.round(h * dpr);
    this.cv.style.width = w + 'px'; this.cv.style.height = h + 'px';
    this.cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.draw();
  }

  refresh() {
    const S = this.S, best = records(), r = best[S.id];
    const filled = S.board.flat().filter(v => v === FILLED).length;
    this.shell.status([['Size', `${this.P.size} × ${this.P.size}`], ['Filled', fmtNum(filled)], ['Solved', `${fmtNum(solvedCount(best))} of ${fmtNum(COUNT)}`]]);
    this.shell.tool('undo', { disabled: !S.log.length || !!S.won || this.replaying });
    this.shell.tool('hint', { hidden: !!S.won, disabled: this.replaying });
    this.shell.tool('replay', { hidden: !S.won, disabled: this.replaying });
    this.shell.tool('mode', { hidden: !!S.won });
    this.title.textContent = S.won || r ? this.P.name : '';
    this.cv.setAttribute('aria-label', S.won ? `Solved: ${this.P.name}` : `Picture puzzle, ${this.P.size} by ${this.P.size}`);
  }

  // How far along: the share of rows and columns whose clue is already given.
  tellProgress() {
    const d = doneLines(this.S), n = this.P.clues.W + this.P.clues.H;
    sound.progress(clamp((d.rows.size + d.cols.size) / n, 0, 1));
  }

  // ---- drawing: linen, a grid of holes, stitched crosses ----

  draw() {
    const { cx } = this, L = this.L, S = this.S, P = this.P;
    if (!P || !L.cell) return;
    const { left, top, cell: s, fs, n } = L;
    cx.clearRect(0, 0, L.w, L.h);
    // the cloth, with a woven texture
    cx.fillStyle = LINEN_DK; cx.fillRect(0, 0, L.w, L.h);
    cx.fillStyle = LINEN; cx.fillRect(left, top, s * n, s * n);
    cx.strokeStyle = 'rgba(120, 100, 70, 0.09)'; cx.lineWidth = 1;
    cx.beginPath();
    for (let i = 1.5; i < s * n; i += 3) { cx.moveTo(left + i, top); cx.lineTo(left + i, top + s * n); cx.moveTo(left, top + i); cx.lineTo(left + s * n, top + i); }
    cx.stroke();
    const d = doneLines(S);
    // a hint's line, ringed across its clue too
    if (this.ring) {
      cx.fillStyle = RING;
      if (this.ring.line === 'row') cx.fillRect(0, top + this.ring.i * s, left + s * n, s);
      else cx.fillRect(left + this.ring.i * s, 0, s, top + s * n);
    }
    // the grid: faint lines, heavier every fifth, and holes where threads go through
    const won = !!S.won;
    if (!won || this.bloom < 1) {
      cx.globalAlpha = won ? 1 - this.bloom : 1;
      for (let i = 0; i <= n; i++) {
        const heavy = i % 5 === 0;
        cx.strokeStyle = heavy ? HOLE : 'rgba(0, 0, 0, 0.07)'; cx.lineWidth = heavy ? 1.4 : 1;
        cx.beginPath(); cx.moveTo(left + i * s + 0.5, top); cx.lineTo(left + i * s + 0.5, top + s * n);
        cx.moveTo(left, top + i * s + 0.5); cx.lineTo(left + s * n, top + i * s + 0.5); cx.stroke();
      }
      cx.fillStyle = HOLE;
      for (let r = 0; r <= n; r++) for (let c = 0; c <= n; c++) cx.fillRect(left + c * s - 1, top + r * s - 1, 2, 2);
      cx.globalAlpha = 1;
    }
    // the stitches
    const wrongAt = this.flash ? this.flash[0] + ',' + this.flash[1] : null;
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      const v = S.board[r][c], x = left + c * s, y = top + r * s;
      if (v === FILLED) {
        const col = P.colours[r][c];
        const share = won ? this.bloom : (d.rows.has(r) || d.cols.has(c)) && col ? TINT : 0;
        const ink = r + ',' + c === wrongAt ? WRONG : col && share ? mix(THREAD, col, share) : THREAD;
        this.stitch(x, y, s, ink);
      } else if (v === CROSSED && !won) {
        cx.fillStyle = '#9c8c6c';
        const k = Math.max(2, s * 0.1);
        cx.fillRect(x + s / 2 - k / 2, y + s / 2 - k / 2, k, k);
      } else if (r + ',' + c === wrongAt) {
        cx.strokeStyle = WRONG; cx.lineWidth = 2; cx.strokeRect(x + 2, y + 2, s - 4, s - 4);
      }
    }
    // the clues: a line already given fades
    cx.font = `${fs}px "Libre Caslon Text", Georgia, serif`;
    cx.textAlign = 'center'; cx.textBaseline = 'middle';
    if (!won) {
      P.clues.rows.forEach((cl, r) => {
        cx.fillStyle = d.rows.has(r) ? FADED : INK;
        const list = cl.length ? cl : [0];
        list.forEach((v, j) => cx.fillText(v, left - 8 - (list.length - 1 - j) * fs * 0.95 - fs * 0.32, top + r * s + s / 2 + 1));
      });
      P.clues.cols.forEach((cl, c) => {
        cx.fillStyle = d.cols.has(c) ? FADED : INK;
        const list = cl.length ? cl : [0];
        list.forEach((v, j) => cx.fillText(v, left + c * s + s / 2, top - 7 - (list.length - 1 - j) * fs * 1.12 - fs * 0.38));
      });
    }
  }

  // One cross-stitch: two diagonal threads, the top one catching the light.
  stitch(x, y, s, ink) {
    const { cx } = this, m = s * 0.18;
    cx.lineCap = 'round';
    cx.strokeStyle = ink; cx.lineWidth = Math.max(2, s * 0.17);
    cx.beginPath();
    cx.moveTo(x + m, y + m); cx.lineTo(x + s - m, y + s - m);
    cx.moveTo(x + s - m, y + m); cx.lineTo(x + m, y + s - m);
    cx.stroke();
    cx.strokeStyle = 'rgba(255, 255, 255, 0.22)'; cx.lineWidth = Math.max(1, s * 0.05);
    cx.beginPath(); cx.moveTo(x + s - m - 1, y + m + 1); cx.lineTo(x + m + 1, y + s - m - 1); cx.stroke();
  }

  // ---- filling: a drag paints along one row or column ----

  cellAt(e) {
    const b = this.cv.getBoundingClientRect(), L = this.L;
    const c = Math.floor((e.clientX - b.left - L.left) / L.cell), r = Math.floor((e.clientY - b.top - L.top) / L.cell);
    return r >= 0 && c >= 0 && r < L.n && c < L.n ? [r, c] : null;
  }

  down(e) {
    if (this.dead || this.S.won || this.drag || this.replaying) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const at = this.cellAt(e);
    if (!at) return;
    const [r, c] = at, cur = this.S.board[r][c];
    // Starting on a square already marked (either way) clears instead.
    const v = cur === UNKNOWN ? this.mode : UNKNOWN;
    this.drag = { r, c, v, id: e.pointerId, dir: null, cells: [[r, c]] };
    this.ring = null;
    try { this.cv.setPointerCapture(e.pointerId); } catch { /* not every browser needs it */ }
    this.preview();
  }

  moveDrag(e) {
    const d = this.drag;
    if (!d || e.pointerId !== d.id) return;
    const at = this.cellAt(e);
    if (!at) return;
    let [r, c] = at;
    if (!d.dir) { if (r === d.r && c === d.c) return; d.dir = Math.abs(r - d.r) > Math.abs(c - d.c) ? 'v' : 'h'; }
    if (d.dir === 'h') r = d.r; else c = d.c;
    const cells = [];
    if (d.dir === 'h') for (let x = Math.min(c, d.c); x <= Math.max(c, d.c); x++) cells.push([r, x]);
    else for (let y = Math.min(r, d.r); y <= Math.max(r, d.r); y++) cells.push([y, c]);
    d.cells = cells;
    this.preview();
  }

  // Shows the drag's squares as they'd be, without making a stroke yet.
  preview() {
    const d = this.drag, S = this.S;
    if (!this.base) this.base = S.board.map(row => row.slice());
    S.board = this.base.map(row => row.slice());
    for (const [r, c] of d.cells) {
      const was = S.board[r][c];
      if (d.v === UNKNOWN || was === UNKNOWN) S.board[r][c] = d.v;
    }
    this.draw();
  }

  up(e) {
    const d = this.drag;
    if (!d || (e && e.pointerId !== d.id)) return;
    this.drag = null;
    if (this.base) { this.S.board = this.base; this.base = null; }
    this.mark(d.cells, d.v);
  }

  mark(cells, v) {
    const S = this.S;
    const before = doneLines(S);
    const st = stroke(S, cells, v);
    if (!st) { this.draw(); return; }
    if (!S.counted) { S.counted = true; stats.played('nonogram'); }
    const now = Date.now();
    if (S.last) S.t += Math.min(60, (now - S.last) / 1000);
    S.last = now;
    if (solved(S)) { this.win(); return; }
    // A stroke is one note of the tune; one that finishes rows or columns adds a bell.
    const after = doneLines(S);
    const fresh = [...after.rows].filter(r => !before.rows.has(r)).length + [...after.cols].filter(c => !before.cols.has(c)).length;
    if (v === FILLED) sound.play('stitch', fresh ? { lines: fresh } : undefined);
    else sound.play('tack');
    this.draw();
    this.refresh();
    this.tellProgress();
    this.pause();
  }

  undo() {
    const S = this.S;
    if (this.dead || S.won || this.replaying || !undo(S)) return;
    this.ring = null;
    sound.play('undo');
    this.draw();
    this.refresh();
    this.tellProgress();
    this.pause();
  }

  restart() {
    const S = this.S;
    if (this.dead || this.replaying) return;
    if (S.won) { this.load(S.id); return; }
    if (!S.log.length) return;
    S.board = blank(this.P.clues.W, this.P.clues.H);
    S.log = [];
    this.ring = null;
    sound.play('gather');
    this.draw();
    this.refresh();
    this.tellProgress();
    this.pause();
  }

  // Rings a line that can be worked out now and says why; a mistake comes first.
  showHint() {
    const S = this.S;
    if (this.dead || S.won || this.replaying) return;
    const h = hintFor(S);
    if (!h) return;
    S.hints++;
    this.ring = { line: h.line, i: h.i };
    this.flash = h.kind === 'mistake' ? h.cell : null;
    sound.play('select');
    this.shell.toast(hintWords(S, h));
    this.draw();
    clearTimeout(this.ringTimer);
    this.ringTimer = setTimeout(() => { this.ring = null; this.flash = null; this.draw(); }, 6000);
    this.pause();
  }

  win() {
    const S = this.S, P = this.P;
    S.won = true;
    this.ring = null; this.flash = null;
    for (const row of S.board) for (let c = 0; c < row.length; c++) if (row[c] === CROSSED) row[c] = UNKNOWN;
    store.del('save:nonogram');
    const best = records(), first = !best[S.id];
    const t = Math.round(S.t);
    if (first || t < best[S.id].t) best[S.id] = { t, hints: S.hints, at: Date.now() };
    store.set('nonogram:done', best);
    store.set('nonogram:log:' + S.id, S.log.map(st => st.map(([r, c, , v]) => [r, c, v])));
    const rec = stats.won('nonogram', { time: t });
    sound.play('win', { delay: 0.1 });
    this.refresh();
    this.bloomIn(() => {
      if (this.dead || this.S !== S) return;
      const next = nextUnsolved(best, S.id);
      this.shell.dialog({
        title: `${P.name}!`,
        center: true,
        rows: [
          ['Time', fmtTime(t)],
          ...(S.hints ? [['Hints', fmtNum(S.hints)]] : []),
          ['Pictures solved', `${fmtNum(solvedCount(best))} of ${fmtNum(COUNT)}`],
          ['Solved in a row', fmtNum(rec.stats.streak)],
        ],
        actions: [
          { label: 'Replay my solve', onTap: () => this.replay() },
          next !== S.id ? { label: 'Next picture', primary: true, onTap: () => this.goTo(next) } : { label: 'Close', primary: true },
        ],
      });
    });
  }

  // The finished picture blooms from thread into its true colours.
  bloomIn(then) {
    cancelAnimationFrame(this.raf);
    if (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) { this.bloom = 1; this.draw(); then && then(); return; }
    const t0 = performance.now();
    const tick = now => {
      if (this.dead) return;
      this.bloom = Math.min(1, (now - t0) / BLOOM_MS);
      this.draw();
      if (this.bloom < 1) this.raf = requestAnimationFrame(tick); else if (then) then();
    };
    this.bloom = 0;
    this.raf = requestAnimationFrame(tick);
  }

  // The picture stitched again, stroke by stroke, in the order the player made it.
  replay(id = this.S.id) {
    if (this.dead || this.replaying) return;
    const log = store.get('nonogram:log:' + id, null);
    if (!log) return;
    if (id !== this.S.id) { this.S = { ...begin(id), won: true }; this.P = puzzleOf(id); this.fit(); }
    this.showSampler(false);
    this.replaying = true;
    const S = this.S, n = this.P.size;
    const final = S.board;
    S.board = blank(n, n);
    this.bloom = 0;
    this.refresh();
    const flat = log.flat(), per = clamp(4500 / Math.max(1, flat.length), 18, 160);
    let i = 0;
    const tick = () => {
      if (this.dead || this.S !== S) return;
      if (i >= flat.length) {
        S.board = final.every(r => r.every(v => v !== CROSSED)) && matches(this.P.pic, final) ? final : this.P.pic.map(r => r.map(v => (v ? FILLED : UNKNOWN)));
        this.replaying = false;
        this.refresh();
        this.bloomIn();
        return;
      }
      const [r, c, v] = flat[i++];
      S.board[r][c] = v === FILLED ? FILLED : UNKNOWN;
      this.bloom = (i / flat.length) * 0.6;
      this.draw();
      this.replayTimer = setTimeout(tick, per);
    };
    tick();
  }

  // ---- the sampler: every picture's place on one cloth, chapter by chapter ----

  toggleSampler() { this.showSampler(this.sampler.hidden); }

  showSampler(on) {
    this.sampler.hidden = !on;
    this.cv.hidden = on;
    this.title.hidden = on;
    this.shell.tool('pictures', { label: on ? 'Back' : 'Pictures' });
    if (!on) return;
    const best = records();
    this.sampler.replaceChildren(
      el('h2', { text: 'Your sampler' }),
      el('p', { class: 'ng-sub', text: `${fmtNum(solvedCount(best))} of ${fmtNum(COUNT)} pictures stitched. Tap one to play it.` }),
      ...CHAPTERS.map(ch => el('section', {},
        el('h3', { text: ch.name }),
        el('div', { class: 'ng-row' }, PICTURES.filter(p => p.chapter === ch.id).map(p => {
          const done = !!best[p.id], here = this.S && this.S.id === p.id && !this.S.won;
          const b = el('button', { type: 'button', class: 'ng-spot' + (done ? ' done' : '') + (here ? ' here' : ''), dataset: { id: p.id },
            'aria-label': done ? `${p.name}, solved` : `${p.size} by ${p.size}, not solved yet` });
          b.append(done ? this.miniature(p.id) : el('span', { text: `${p.size}` }));
          return b;
        })))),
    );
  }

  miniature(id) {
    const P = puzzleOf(id), n = P.size, k = Math.max(2, Math.floor(40 / n));
    const c = el('canvas', { width: n * k, height: n * k });
    const g = c.getContext('2d');
    P.colours.forEach((row, r) => row.forEach((col, x) => { if (col) { g.fillStyle = col; g.fillRect(x * k, r * k, k, k); } }));
    return c;
  }

  pickFromSampler(e) {
    const b = e.target.closest('.ng-spot');
    if (!b) return;
    const id = b.dataset.id, done = records()[id];
    if (this.S && this.S.id === id && !this.S.won) { this.showSampler(false); return; }
    if (done) {
      let close = null;
      close = this.shell.dialog({
        title: pictureOf(id).name,
        center: true,
        rows: [['Time', fmtTime(done.t)], ...(done.hints ? [['Hints', fmtNum(done.hints)]] : [])],
        actions: [
          { label: 'Replay', onTap: () => this.askLeave(() => this.replay(id)) },
          { label: 'Solve again', primary: true, onTap: () => this.goTo(id) },
        ],
      });
      return close;
    }
    this.goTo(id);
  }

  askLeave(go) {
    const S = this.S;
    if (S && S.counted && !S.won && S.log.length > 3) {
      this.shell.dialog({
        title: 'Leave this picture?',
        text: 'Your work on it so far will be lost.',
        center: true,
        actions: [{ label: 'Keep stitching' }, { label: 'Leave', primary: true, onTap: () => { stats.lost('nonogram'); go(); } }],
      });
    } else go();
  }

  goTo(id) { this.askLeave(() => this.load(id)); }

  menu() {
    return [
      { label: 'Restart', onTap: () => this.restart() },
      { label: 'Pictures', onTap: () => this.showSampler(true) },
      { label: 'Statistics', onTap: () => this.showStats() },
      { label: 'How to play', onTap: () => this.shell.howto('nonogram', 'Nonograms', this.rules) },
      { label: 'Strategy', hint: guideHint('nonogram'), onTap: () => this.shell.guide('nonogram') },
    ];
  }

  showStats() {
    const best = records(), list = Object.values(best), s = stats.get('nonogram');
    const noHint = list.filter(r => !r.hints).length;
    this.shell.dialog({
      title: 'Statistics',
      rows: [
        ['Pictures solved', `${fmtNum(solvedCount(best))} of ${fmtNum(COUNT)}`],
        ['Solved with no hints', fmtNum(noHint)],
        ...CHAPTERS.map(ch => [ch.name, `${fmtNum(ch.pics.filter(p => best[`${ch.id}-${slug(p.name)}`]).length)} of ${fmtNum(ch.pics.length)}`]),
        ['Most solved in a row', fmtNum(s.bestStreak)],
      ],
      actions: [{ label: 'Close', primary: true }],
    });
  }

  onKey(e) {
    const k = e.key.toLowerCase();
    if ((k === 'z' && (e.ctrlKey || e.metaKey)) || k === 'u') { e.preventDefault(); this.undo(); }
    else if (k === 'h') this.showHint();
    else if (k === 'x') { this.mode = this.mode === FILLED ? CROSSED : FILLED; this.shell.tool('mode', { value: this.mode === FILLED ? 'fill' : 'cross' }); }
    else if (k === 'p') this.toggleSampler();
  }
}
