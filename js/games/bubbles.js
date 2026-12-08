// Bubbles: shoot a colored bubble up into the field. Three or more of a color touching
// pop, and any bubbles left hanging from nothing drop. A shot that pops nothing is a
// miss; after a few misses the ceiling comes down a row. Clear the field for the next
// board; the game ends when a bubble reaches the line above the launcher.
//
// The rules come first, with nothing in them that touches the screen (so Node can test
// them). A shot is settled the moment it is fired: where it flies, bounces and lands is
// worked out in one go, and the screen then only shows it happening.
//
// Lengths are in bubble radii. The field is 16 wide: rows of 8 bubbles, and between them
// rows of 7 set half a bubble in.

import { el, fmtNum, clamp } from '../core/util.js';
import { store, stats } from '../core/store.js';
import { sound } from '../core/sound.js';
import { haptics } from '../core/haptics.js';
import { realtime, tapToGo } from '../core/realtime.js';
import { guideHint } from '../guides/index.js';
import { bubbleUrl, NAMES } from './bubblesart.js';

export const COLS = 8, ROWS = 14, LIMIT = 12, WID = COLS * 2;
export const RH = Math.sqrt(3);
// The launcher: the middle of the bottom, a little below the line.
export const LX = WID / 2, LY = LIMIT * RH + 2.3, FIELD_H = LY + 1.5;
export const MIN_ANGLE = 0.16;                 // radians above level, on either side
const TOUCH = 1.76;                            // centers this close have hit (a little under 2, so a shot can slip through a gap)
const STEP = 0.06;

export const rowLen = r => (r & 1 ? COLS - 1 : COLS);
export const idx = (r, c) => r * COLS + c;
export const rowOf = i => Math.floor(i / COLS), colOf = i => i % COLS;
export const inField = (r, c) => r >= 0 && r < ROWS && c >= 0 && c < rowLen(r);
// The center of square i, with the ceiling `drop` rows down.
export const cx = i => 1 + 2 * colOf(i) + (rowOf(i) & 1);
export const cy = (i, drop = 0) => 1 + (rowOf(i) + drop) * RH;

export function neighbors(i) {
  const r = rowOf(i), c = colOf(i), a = r & 1 ? c : c - 1, out = [];
  for (const [rr, cc] of [[r, c - 1], [r, c + 1], [r - 1, a], [r - 1, a + 1], [r + 1, a], [r + 1, a + 1]]) {
    if (inField(rr, cc)) out.push(idx(rr, cc));
  }
  return out;
}

// A small seeded generator whose whole state is one number, so a saved game goes on the
// same way after it is reopened.
export function rand(S) {
  let t = (S.r = (S.r + 0x6D2B79F5) | 0);
  t = Math.imul(t ^ (t >>> 15), 1 | t);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

// How each board is set. Board 1 is gentle: four colors, five rows, five misses before
// the ceiling moves. Later boards add colors and rows and allow fewer misses.
export function boardRules(n) {
  const k = n - 1;
  return {
    colors: Math.min(6, 4 + Math.floor(k / 2)),
    rows: Math.min(9, 5 + Math.floor(k / 2)),
    allow: Math.max(2, 5 - Math.floor(k / 3)),
  };
}

export function newGame(seed = 1) {
  const S = { r: seed | 0, board: 0, score: 0, cleared: 0, shots: 0, popped: 0 };
  newBoard(S);
  return S;
}

export function newBoard(S) {
  S.board++;
  const R = boardRules(S.board);
  S.allow = R.allow; S.miss = 0; S.drop = 0; S.ended = false;
  S.grid = new Array(ROWS * COLS).fill(0);
  // Colors come in patches: a bubble often takes the color of one beside or above it.
  for (let r = 0; r < R.rows; r++) {
    for (let c = 0; c < rowLen(r); c++) {
      const i = idx(r, c), near = neighbors(i).filter(j => j < i && S.grid[j]);
      S.grid[i] = near.length && rand(S) < 0.42 ? S.grid[near[Math.floor(rand(S) * near.length)]] : 1 + Math.floor(rand(S) * R.colors);
    }
  }
  S.start = count(S);
  S.cur = drawColor(S);
  S.next = drawColor(S);
  return S;
}

export const count = S => S.grid.reduce((n, v) => n + (v ? 1 : 0), 0);
export function colorsLeft(S) {
  const seen = new Set();
  for (const v of S.grid) if (v) seen.add(v);
  return [...seen].sort((a, b) => a - b);
}
// The next bubble is always a color still in the field.
function drawColor(S) {
  const left = colorsLeft(S);
  return left.length ? left[Math.floor(rand(S) * left.length)] : 1;
}

// Where a shot goes. `angle` is in radians: 0 points right, a quarter turn straight up.
// Returns { points, cell, bounces }: the line it flies along (corners at the walls, the
// last point where it stops) and the square it settles in, or cell -1 if there is none.
export function shotPath(S, angle) {
  const a = Math.max(MIN_ANGLE, Math.min(Math.PI - MIN_ANGLE, angle));
  let x = LX, y = LY, dx = Math.cos(a) * STEP, dy = -Math.sin(a) * STEP;
  const points = [[x, y]], top = S.drop * RH + 1;
  const filled = [];
  for (let i = 0; i < S.grid.length; i++) if (S.grid[i]) filled.push([cx(i), cy(i, S.drop)]);
  let bounces = 0;
  for (let n = 0; n < 4000; n++) {
    x += dx; y += dy;
    if (x < 1) { x = 2 - x; dx = -dx; points.push([1, y]); bounces++; }
    else if (x > WID - 1) { x = 2 * (WID - 1) - x; dx = -dx; points.push([WID - 1, y]); bounces++; }
    if (y <= top) { y = top; break; }
    let hit = false;
    for (const [bx, by] of filled) {
      const ex = bx - x, ey = by - y;
      if (ey > -TOUCH && ex * ex + ey * ey < TOUCH * TOUCH) { hit = true; break; }
    }
    if (hit) break;
  }
  points.push([x, y]);
  // Settle in the nearest empty square that touches the ceiling or another bubble.
  let cell = -1, best = Infinity;
  for (let i = 0; i < S.grid.length; i++) {
    if (S.grid[i] || !inField(rowOf(i), colOf(i))) continue;
    const ex = cx(i) - x, ey = cy(i, S.drop) - y, d = ex * ex + ey * ey;
    if (d >= best || d > 9) continue;
    if (rowOf(i) === 0 || neighbors(i).some(j => S.grid[j])) { best = d; cell = i; }
  }
  return { points, cell, bounces, angle: a };
}

// Bubbles of one color joined to square i, nearest first.
export function group(grid, i) {
  const v = grid[i], out = [i], seen = new Set([i]);
  for (let k = 0; k < out.length; k++) {
    for (const j of neighbors(out[k])) if (grid[j] === v && !seen.has(j)) { seen.add(j); out.push(j); }
  }
  return out;
}
// Bubbles no longer held up: not joined, through any bubbles, to the top row.
export function hanging(grid) {
  const held = new Set(), list = [];
  for (let c = 0; c < COLS; c++) if (grid[c]) { held.add(c); list.push(c); }
  for (let k = 0; k < list.length; k++) {
    for (const j of neighbors(list[k])) if (grid[j] && !held.has(j)) { held.add(j); list.push(j); }
  }
  const out = [];
  for (let i = 0; i < grid.length; i++) if (grid[i] && !held.has(i)) out.push(i);
  return out;
}

// What a bubble of color v would do if it settled in square i: { popped, dropped }.
export function outcome(grid, i, v) {
  const g = grid.slice();
  g[i] = v;
  const same = group(g, i);
  if (same.length < 3) return { popped: [], dropped: [] };
  for (const j of same) g[j] = 0;
  return { popped: same, dropped: hanging(g) };
}

export const lowest = S => { for (let i = S.grid.length - 1; i >= 0; i--) if (S.grid[i]) return rowOf(i); return -1; };
// Rows of room between the lowest bubble and the line.
export const room = S => LIMIT - 1 - (lowest(S) + S.drop);

// Fires the bubble in the launcher. Returns null if it can't be fired, else what happened:
// { path, cell, color, popped, dropped, lowered, cleared, over, gain }.
export function fire(S, angle) {
  if (S.ended) return null;
  const path = shotPath(S, angle);
  if (path.cell < 0) return null;
  const color = S.cur, i = path.cell;
  const { popped, dropped } = outcome(S.grid, i, color);
  S.grid[i] = color;
  for (const j of popped) S.grid[j] = 0;
  for (const j of dropped) S.grid[j] = 0;
  S.shots++;
  const gain = popped.length * 10 + dropped.length * 20;
  S.score += gain;
  S.popped += popped.length + dropped.length;
  let lowered = false, cleared = false, over = false;
  if (!popped.length && ++S.miss >= S.allow) { S.miss = 0; S.drop++; lowered = true; }
  if (!count(S)) {
    cleared = true; S.ended = true; S.cleared++; S.score += 100;
  } else if (room(S) < 0) {
    over = true; S.ended = true; S.over = true;
  }
  S.cur = S.next;
  if (!cleared) {
    if (!colorsLeft(S).includes(S.cur)) S.cur = drawColor(S);
    S.next = drawColor(S);
  }
  return { path, cell: i, color, popped, dropped, lowered, cleared, over, gain: gain + (cleared ? 100 : 0) };
}

export function swap(S) {
  if (S.ended || S.cur === S.next) return false;
  [S.cur, S.next] = [S.next, S.cur];
  return true;
}

// Every square a bubble can be sent to from the launcher, each with the middle of the
// widest range of aim that reaches it: [{ cell, angle, width, bounces }].
const SWEEP = 420;
export function reach(S) {
  const best = new Map();
  let run = null;
  const close = () => {
    if (!run) return;
    const width = run.b - run.a, old = best.get(run.cell);
    // A straight shot beats a bounced one unless the bounce is much easier to make.
    const worth = width / (1 + run.bounces * 0.6);
    if (!old || worth > old.worth) best.set(run.cell, { cell: run.cell, angle: (run.a + run.b) / 2, width, bounces: run.bounces, worth });
    run = null;
  };
  for (let k = 0; k <= SWEEP; k++) {
    const a = MIN_ANGLE + (Math.PI - 2 * MIN_ANGLE) * k / SWEEP;
    const p = shotPath(S, a);
    if (run && (run.cell !== p.cell || run.bounces !== p.bounces)) close();
    if (p.cell < 0) continue;
    if (!run) run = { cell: p.cell, bounces: p.bounces, a, b: a };
    else run.b = a;
  }
  close();
  return [...best.values()];
}

// The shot to make, and why. It looks at every square the bubble can reach:
//   - a shot that pops: the one that removes the most (a dropped bubble counts double),
//     preferring a straight shot and a wide margin of aim
//   - nothing pops with this color but the waiting one can: swap
//   - else set it beside one of its own color, to pop with the next of that color
//   - else put it high and out of the way
// It does not look past this shot.
const NARROW = 0.012;
function bestPop(S, v, spots) {
  let best = null;
  for (const s of spots) {
    if (s.width < NARROW) continue;
    const o = outcome(S.grid, s.cell, v);
    if (!o.popped.length) continue;
    const value = o.popped.length + o.dropped.length * 2 - s.bounces * 0.4 + Math.min(s.width, 0.08) * 6;
    if (!best || value > best.value) best = { ...s, value, popped: o.popped.length, dropped: o.dropped.length };
  }
  return best;
}
export function hint(S) {
  if (S.ended) return null;
  const spots = reach(S);
  if (!spots.length) return null;
  const pop = bestPop(S, S.cur, spots);
  if (pop) return { why: pop.dropped ? 'drop' : 'pop', ...pop };
  if (S.next !== S.cur) {
    const other = bestPop(S, S.next, spots);
    if (other) return { why: 'swap', ...other, cell: -1 };
  }
  let best = null;
  for (const s of spots) {
    if (s.width < NARROW) continue;
    const r = rowOf(s.cell), same = neighbors(s.cell).filter(j => S.grid[j] === S.cur).length;
    const value = (same ? 6 : 0) - r - s.bounces * 0.5 - (r + S.drop >= LIMIT - 1 ? 50 : 0) + Math.min(s.width, 0.08) * 6;
    if (!best || value > best.value) best = { ...s, value, why: same ? 'pair' : 'park' };
  }
  return best || { ...spots[0], why: 'park' };
}

export function hintWords(S, h, names) {
  if (!h) return '';
  const side = h.angle > Math.PI / 2 ? 'left' : 'right';
  const how = h.bounces ? `Bounce it off the ${side} wall` : 'Aim here';
  if (h.why === 'pop') return `${how} to pop ${h.popped}.`;
  if (h.why === 'drop') return `${how} to pop ${h.popped}. ${h.dropped === 1 ? 'One more drops' : h.dropped + ' more drop'} with them.`;
  if (h.why === 'swap') return `The ${names[S.cur]} bubble pops nothing from here. Swap to the ${names[S.next]} one.`;
  if (h.why === 'pair') return `Nothing pops this turn. Put it beside another ${names[S.cur]} one, so the next ${names[S.cur]} pops both.`;
  return 'Nothing pops this turn. Put it high up, out of the way.';
}

// How far along the run is, for the music: each board is a fifth, and within a board it
// is the share of the field cleared.
export const progress = S => Math.max(0, Math.min(1, (S.cleared + (S.ended && !S.over ? 0 : 1 - count(S) / Math.max(1, S.start))) / 5));

export function valid(S) {
  return !!S && Array.isArray(S.grid) && S.grid.length === ROWS * COLS && S.cur >= 1 && S.cur <= 6 && S.next >= 1 && S.next <= 6 &&
    S.board >= 1 && S.drop >= 0 && S.allow >= 1;
}

// ---------- screen ----------

const STYLE = 'glass';
export const AIMS = { short: 'Short aim line', full: 'Whole aim line' };
const SPEED = 46;                              // radii a second
const SHORT = 6.5;                             // length of the short aim line

const statRows = () => {
  const s = stats.get('bubbles');
  return [
    ['Games played', fmtNum(s.played)],
    ['Best score', s.bestScore == null ? '–' : fmtNum(s.bestScore)],
    ['Most boards in a game', fmtNum(s.bestBoard || 0)],
    ['Boards cleared', fmtNum(s.boards || 0)],
    ['Bubbles cleared', fmtNum(s.bubbles || 0)],
  ];
};

export default class Bubbles {
  constructor(ctx) {
    this.ctx = ctx;
    this.shell = ctx.shell;
    this.stage = ctx.stage;
    this.S = null;
    this.dead = false;
    this.aimMode = store.get('opt:bubbles:aim', 'short');
    if (!AIMS[this.aimMode]) this.aimMode = 'short';
    this.els = new Map();          // square -> its bubble on the screen
    this.aim = null;               // the angle being aimed at, or null
    this.keyAim = Math.PI / 2;
    this.shown = null;             // the hint on show
    this.fly = null;               // the shot in the air
    this.R = 20;

    this.wrap = el('div', { class: 'bb-wrap' });
    this.field = el('div', { class: 'bb-field' });
    this.ceil = el('div', { class: 'bb-ceil' });
    this.line = el('div', { class: 'bb-limit' });
    this.aimEl = el('div', { class: 'bb-aim', html: '<svg aria-hidden="true"><polyline fill="none"/><circle fill="none"/></svg>' });
    this.poly = this.aimEl.querySelector('polyline');
    this.ring = this.aimEl.querySelector('circle');
    this.curEl = el('div', { class: 'bb-b bb-cur' });
    this.nextEl = el('div', { class: 'bb-b bb-next' });
    this.nextLbl = el('span', { class: 'bb-lbl bb-nextlbl', text: 'Next' });
    this.missEl = el('div', { class: 'bb-lbl bb-miss' });
    this.flyEl = el('div', { class: 'bb-b bb-fly', hidden: true });
    this.field.append(this.ceil, this.line, this.aimEl, this.missEl, this.nextEl, this.nextLbl, this.curEl, this.flyEl);
    this.wrap.append(this.field);
    this.stage.append(this.wrap);
    const s = this.wrap.style;
    for (let n = 1; n <= 6; n++) s.setProperty('--b' + n, bubbleUrl(n, STYLE));

    this.banner = tapToGo(this.wrap, () => this.nextBoard());

    // Drag to aim, let go to shoot. A plain tap shoots at the spot tapped.
    this.wrap.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      if (e.target === this.nextEl) { this.swap(); return; }
      this.pointer = e.pointerId;
      try { this.wrap.setPointerCapture(e.pointerId); } catch { /* fine */ }
      this.aimAt(e);
    });
    this.wrap.addEventListener('pointermove', e => { if (e.pointerId === this.pointer) this.aimAt(e); });
    this.wrap.addEventListener('pointerup', e => {
      if (e.pointerId !== this.pointer) return;
      this.pointer = null;
      this.aimAt(e);
      const a = this.aim;
      this.setAim(null);
      if (a != null) this.shoot(a);
    });
    this.wrap.addEventListener('pointercancel', e => { if (e.pointerId === this.pointer) { this.pointer = null; this.setAim(null); } });
    this.wrap.addEventListener('touchstart', e => haptics.hold(e), { passive: false });

    // The loop only carries a shot through the air. The shot was settled when it was
    // fired, so if anything holds the loop, the bubble simply arrives.
    this.loop = realtime({
      tick: dt => this.tick(dt),
      draw: alpha => this.drawFly(alpha),
      onHold: why => { if (why !== 'landed' && this.fly) this.land(); },
    });

    this.ro = new ResizeObserver(() => this.fit());
    this.ro.observe(this.stage);
  }

  get rules() {
    return 'Goal: Clear every bubble from the field.\nPlay: Drag to aim and let go to shoot, or tap where the bubble should go. Bubbles bounce off the side walls. Three or more of one color touching pop, and any bubbles left hanging from nothing drop.\nMisses: A shot that pops nothing is a miss. When the misses run out, the ceiling comes down a row and the misses start again.\nEnd: Clear the field and the next board starts, with more to clear. The game ends when a bubble reaches the dashed line.\nScore: 10 for each bubble popped, 20 for each one dropped, 100 for a board.\n\nSwap trades the bubble in the launcher for the one waiting. Hint shows a good shot and says why.';
  }

  start() {
    this.shell.tools([
      { id: 'new', label: 'New', onTap: () => this.askNew() },
      { id: 'hint', label: 'Hint', onTap: () => this.showHint() },
      { id: 'swap', label: 'Swap', onTap: () => this.swap() },
    ]);
    const saved = store.get('save:bubbles');
    if (valid(saved) && !saved.over) {
      this.S = saved;
      this.build();
      if (saved.ended) this.showCleared();
    } else this.newGame();
  }

  destroy() {
    this.dead = true;
    this.loop.stop();
    clearTimeout(this.hintTimer);
    clearTimeout(this.endTimer);
    this.ro.disconnect();
    this.pause();
    this.wrap.remove();
  }

  pause() { if (this.S && !this.S.over) store.set('save:bubbles', this.S); }

  askNew() {
    const S = this.S;
    if (S && !S.over && (S.board > 1 || S.shots > 5)) {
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
    if (old && !old.over && old.shots) this.record(old);
    if (this.fly) { this.fly = null; this.loop.hold('landed'); }
    clearTimeout(this.endTimer);
    this.S = newGame((Math.random() * 2147483646) | 0);
    sound.play('deal');
    this.build();
    this.pause();
  }

  nextBoard() {
    const S = this.S;
    if (this.dead || !S || !S.ended || S.over) return;
    newBoard(S);
    sound.play('deal');
    this.build();
    this.pause();
  }

  build() {
    this.banner.hide();
    this.flyEl.hidden = true;
    this.setHint(null);
    for (const b of this.els.values()) b.remove();
    this.els.clear();
    this.field.querySelectorAll('.bb-gone').forEach(n => n.remove());
    this.S.grid.forEach((v, i) => { if (v) this.addBubble(i, v); });
    this.fit();
    this.refresh();
    sound.progress(progress(this.S));
  }

  // Bubbles as large as the stage allows.
  fit() {
    const W = this.stage.clientWidth, H = this.stage.clientHeight;
    if (!W || !H) return;
    const R = clamp(Math.floor(Math.min((W - 8) / WID, (H - 8) / FIELD_H) * 2) / 2, 9, 32);
    this.R = R;
    this.wrap.style.setProperty('--r', R + 'px');
    this.field.style.width = WID * R + 'px';
    this.field.style.height = FIELD_H * R + 'px';
    this.line.style.top = (2 + (LIMIT - 1) * RH + 0.12) * R + 'px';
    const svg = this.aimEl.firstChild;
    svg.setAttribute('width', WID * R); svg.setAttribute('height', FIELD_H * R);
    this.place(this.curEl, LX, LY);
    this.place(this.flyEl, 0, 0);
    this.place(this.nextEl, LX + 3.5, LY + 0.3);
    this.nextLbl.style.left = (LX + 4.6) * R + 'px'; this.nextLbl.style.top = (LY - 0.1) * R + 'px';
    this.missEl.style.left = 0.4 * R + 'px'; this.missEl.style.top = (LY - 0.7) * R + 'px';
    this.layout();
    this.paintAim();
  }

  place(node, x, y) { node.style.left = x * this.R + 'px'; node.style.top = y * this.R + 'px'; }

  layout() {
    const S = this.S;
    if (!S) return;
    this.ceil.style.height = S.drop * RH * this.R + 'px';
    for (const [i, b] of this.els) this.place(b, cx(i), cy(i, S.drop));
  }

  addBubble(i, v) {
    const b = el('div', { class: 'bb-b c' + v });
    this.place(b, cx(i), cy(i, this.S.drop));
    this.field.insertBefore(b, this.aimEl);
    this.els.set(i, b);
    return b;
  }

  status() {
    const S = this.S;
    return [['Board', S.board], ['Left', count(S)], ['Score', fmtNum(S.score)]];
  }

  refresh() {
    const S = this.S;
    this.shell.status(this.status());
    this.shell.tool('hint', { disabled: !!S.ended });
    this.shell.tool('swap', { disabled: !!S.ended || S.cur === S.next });
    this.curEl.className = 'bb-b bb-cur c' + S.cur;
    this.nextEl.className = 'bb-b bb-next c' + S.next;
    this.curEl.hidden = this.nextEl.hidden = this.nextLbl.hidden = !!S.ended;
    const left = S.allow - S.miss;
    const pips = '●'.repeat(left) + '○'.repeat(S.miss);
    const html = `Misses left<b aria-label="${left} of ${S.allow}">${pips}</b>`;
    if (this.missEl._html !== html) { this.missEl._html = html; this.missEl.innerHTML = html; }
    this.missEl.classList.toggle('last', left === 1);
    this.line.classList.toggle('near', room(S) <= 1);
  }

  // ----- aiming -----

  // The angle from the launcher to where the finger is; none if it is below the launcher.
  aimAt(e) {
    const box = this.field.getBoundingClientRect();
    const x = (e.clientX - box.left) / this.R, y = (e.clientY - box.top) / this.R;
    if (y > LY - 0.6 || !this.S || this.S.ended) { this.setAim(null); return; }
    const a = clamp(Math.atan2(LY - y, x - LX), MIN_ANGLE, Math.PI - MIN_ANGLE);
    this.keyAim = a;
    this.setAim(a);
  }

  setAim(a) {
    this.aim = a;
    if (a != null && this.shown) this.setHint(null);
    this.paintAim();
  }

  // The dotted line: the hint's whole path if one is showing, else the line being aimed.
  paintAim() {
    const S = this.S, R = this.R, h = this.shown;
    const a = h ? h.angle : this.aim;
    if (!S || S.ended || a == null) { this.aimEl.hidden = true; return; }
    const whole = !!h || this.aimMode === 'full';
    const p = shotPath(S, a);
    let pts = p.points;
    if (!whole) {
      const [x0, y0] = pts[0], [x1, y1] = pts[1], len = Math.hypot(x1 - x0, y1 - y0), k = Math.min(1, SHORT / len);
      pts = [[x0, y0], [x0 + (x1 - x0) * k, y0 + (y1 - y0) * k]];
    }
    this.poly.setAttribute('points', pts.map(([x, y]) => `${(x * R).toFixed(1)},${(y * R).toFixed(1)}`).join(' '));
    if (whole && p.cell >= 0) {
      this.ring.setAttribute('cx', cx(p.cell) * R); this.ring.setAttribute('cy', cy(p.cell, S.drop) * R); this.ring.setAttribute('r', R - 2);
      this.ring.style.display = '';
    } else this.ring.style.display = 'none';
    this.aimEl.classList.toggle('hint', !!h);
    this.aimEl.hidden = false;
  }

  // ----- a shot -----

  shoot(angle) {
    const S = this.S;
    if (this.dead || !S || S.ended || this.fly) return;
    const color = S.cur;
    const res = fire(S, angle);
    if (!res) { sound.play('invalid'); return; }
    this.setHint(null);
    sound.play('shoot');
    // The line it flies along, with the square it settles in as the last point.
    const pts = res.path.points.slice();
    pts.push([cx(res.cell), cy(res.cell, S.drop - (res.lowered ? 1 : 0))]);
    const lens = [];
    let total = 0;
    for (let k = 1; k < pts.length; k++) { const d = Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]); lens.push(d); total += d; }
    this.fly = { res, pts, lens, total, at: 0, color };
    this.flyEl.className = 'bb-b bb-fly c' + color;
    this.flyEl.hidden = false;
    this.drawFly(0);
    // The launcher shows the next bubble at once.
    this.curEl.className = 'bb-b bb-cur c' + S.cur;
    this.nextEl.className = 'bb-b bb-next c' + S.next;
    this.pause();
    this.loop.go();
    if (this.loop.held) this.land();           // something is on top: no flight, it just arrives
  }

  tick(dt) {
    const f = this.fly;
    if (!f) { this.loop.hold('landed'); return; }
    f.at += SPEED * dt;
    if (f.at >= f.total) this.land();
  }

  drawFly(alpha = 0) {
    const f = this.fly;
    if (!f) return;
    let d = Math.min(f.total, f.at + alpha * SPEED / 60), k = 0;
    while (k < f.lens.length - 1 && d > f.lens[k]) d -= f.lens[k++];
    const t = f.lens[k] ? Math.min(1, d / f.lens[k]) : 1, a = f.pts[k], b = f.pts[k + 1];
    this.flyEl.style.transform = `translate3d(${((a[0] + (b[0] - a[0]) * t) * this.R).toFixed(1)}px,${((a[1] + (b[1] - a[1]) * t) * this.R).toFixed(1)}px,0)`;
  }

  // The bubble arrives: it pops with its group, or stays; then the ceiling, then the end.
  land() {
    const f = this.fly, S = this.S;
    if (!f) return;
    this.fly = null;
    this.loop.hold('landed');
    this.flyEl.hidden = true;
    if (this.dead) return;
    const { res } = f;
    const b = this.addBubble(res.cell, f.color);
    if (res.lowered) this.place(b, cx(res.cell), cy(res.cell, S.drop - 1));
    if (res.popped.length) {
      res.popped.forEach((i, k) => this.leave(i, 'pop', k * 0.035));
      res.dropped.forEach((i, k) => this.leave(i, 'fall', res.popped.length * 0.035 + 0.05 + k * 0.025));
      // In a Score: a pop is a bell, higher for a bigger group; bubbles dropping are a peal.
      sound.play('pop', { n: res.popped.length, drop: res.dropped.length });
    } else {
      b.classList.add('stuck');
      sound.play(res.lowered ? 'lower' : 'stick');
    }
    if (res.lowered) {
      this.wrap.classList.add('lowering');
      void this.field.offsetWidth;
      this.layout();
      clearTimeout(this.lowerTimer);
      this.lowerTimer = setTimeout(() => this.wrap.classList.remove('lowering'), 320);
    }
    sound.progress(progress(S));
    this.refresh();
    this.paintAim();
    if (res.cleared) this.endBoard();
    else if (res.over) this.endGame();
    else this.pause();
  }

  // A bubble leaving the field: popped where it is, or falling away.
  leave(i, how, delay) {
    const b = this.els.get(i);
    if (!b) return;
    this.els.delete(i);
    b.classList.add('bb-gone', how);
    b.style.animationDelay = delay + 's';
    setTimeout(() => b.remove(), (delay + 0.6) * 1000);
  }

  endBoard() {
    const S = this.S;
    sound.play('clear', { n: 30 });
    store.set('save:bubbles', S);
    this.endTimer = setTimeout(() => { if (!this.dead && this.S === S && S.ended) this.showCleared(); }, 500);
  }

  showCleared() {
    const S = this.S, R = boardRules(S.board + 1), was = boardRules(S.board);
    const more = R.colors > was.colors ? `Board ${S.board + 1} adds a color.` : R.rows > was.rows ? `Board ${S.board + 1} has another row.` : R.allow < was.allow ? `Board ${S.board + 1} allows one miss fewer.` : `Board ${S.board + 1} is next.`;
    this.refresh();
    this.banner.show(`Board ${S.board} cleared!`, `Score ${fmtNum(S.score)}. ${more}`);
  }

  endGame() {
    const S = this.S;
    store.del('save:bubbles');
    const rec = this.record(S);
    sound.play(rec.best ? 'win' : 'over', { delay: 0.3 });
    this.endTimer = setTimeout(() => {
      if (this.dead || this.S !== S) return;
      this.shell.dialog({
        title: rec.best ? 'New best!' : 'Game over',
        text: `A bubble reached the line on board ${S.board}.`,
        rows: [
          ['Score', fmtNum(S.score)],
          ['Boards cleared', fmtNum(S.cleared)],
          ['Best score', fmtNum(rec.stats.bestScore)],
        ],
        actions: [{ label: 'Close' }, { label: 'New game', primary: true, onTap: () => this.newGame() }],
      });
    }, 900);
  }

  // Counts a finished or abandoned run, once.
  record(S) {
    if (S.recorded) return { best: false, stats: stats.get('bubbles') };
    S.recorded = true;
    const s = stats.get('bubbles');
    s.played++;
    s.boards = (s.boards || 0) + S.cleared;
    s.bubbles = (s.bubbles || 0) + S.popped;
    s.bestBoard = Math.max(s.bestBoard || 0, S.cleared);
    const better = S.score > 0 && stats.better(S.score, s.bestScore, false);
    if (better) s.bestScore = S.score;
    const best = better && S.cleared > 0;          // a best with no board cleared is kept, but not cheered
    stats.put('bubbles', s);
    return { best, stats: s };
  }

  // ----- tools -----

  swap() {
    const S = this.S;
    if (this.dead || !S || S.ended) return;
    if (!swap(S)) { sound.play('invalid'); return; }
    this.setHint(null);
    sound.play('select');
    this.refresh();
    this.paintAim();
  }

  showHint() {
    const S = this.S;
    if (this.dead || !S || S.ended || this.fly) return;
    const h = hint(S);
    if (!h) return;
    sound.play('select');
    this.setHint(h.why === 'swap' ? { swap: true } : h);
    this.shell.toast(hintWords(S, h, NAMES));
  }

  setHint(h) {
    clearTimeout(this.hintTimer);
    this.shown = h && !h.swap ? h : null;
    this.nextEl.classList.toggle('hint', !!(h && h.swap));
    if (h) this.hintTimer = setTimeout(() => this.setHint(null), 6000);
    this.paintAim();
  }

  setAimMode(id) {
    this.aimMode = id;
    store.set('opt:bubbles:aim', id);
    this.paintAim();
  }

  menu() {
    return [
      ...Object.keys(AIMS).map(id => ({ label: AIMS[id], hint: id === 'short' ? 'You judge the rest' : 'Shows the bounce and where it lands', checked: id === this.aimMode, onTap: () => this.setAimMode(id) })),
      { label: 'New game', onTap: () => this.askNew() },
      { label: 'Statistics', onTap: () => this.shell.dialog({ title: 'Statistics', rows: statRows(), actions: [{ label: 'Close', primary: true }] }) },
      { label: 'How to play', onTap: () => this.shell.dialog({ title: 'Bubbles', text: this.rules, actions: [{ label: 'Close', primary: true }] }) },
      { label: 'Strategy', hint: guideHint('bubbles'), onTap: () => this.shell.guide('bubbles') },
    ];
  }

  onKey(e) {
    const k = e.key.toLowerCase(), S = this.S;
    if (k === 'n') this.askNew();
    else if (k === 'h') this.showHint();
    else if (k === 's') this.swap();
    else if (k === 'arrowleft' || k === 'arrowright') {
      e.preventDefault();
      this.keyAim = clamp(this.keyAim + (k === 'arrowleft' ? 1 : -1) * (e.shiftKey ? 0.005 : 0.025), MIN_ANGLE, Math.PI - MIN_ANGLE);
      this.setAim(this.keyAim);
    } else if (k === ' ' || k === 'enter' || k === 'arrowup') {
      e.preventDefault();
      if (S && S.ended && !S.over && this.banner.shown) this.nextBoard();
      else { const a = this.shown ? this.shown.angle : this.aim != null ? this.aim : this.keyAim; this.setAim(null); this.shoot(a); }
    }
  }
}
