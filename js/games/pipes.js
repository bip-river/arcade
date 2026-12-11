// Pipes: lay pipe from a queue of pieces so the water flowing out of the tank has
// somewhere to go. A board is cleared when the water has run through enough pipe before
// it spills; the run goes on, board after board, each a little harder. The rules come
// first, with nothing in them that touches the screen (so Node can test them).
//
// Two ways for the water to move:
//   clock  it starts after a countdown and flows on by itself, faster each board
//   steps  no clock: after a head start of a few pieces, each piece laid moves it on
// Jack chose the clock (2026-12-07), so the app offers only that. The rules for steps are
// kept and tested; to offer both, add 'steps' to OFFERED.

import { el, fmtNum, clamp } from '../core/util.js';
import { store, stats } from '../core/store.js';
import { sound } from '../core/sound.js';
import { haptics } from '../core/haptics.js';
import { guideHint } from '../guides/index.js';
import { squareSvg, channels, N, E, S as SOUTH, W } from './pipesart.js';

export const COLS = 7, ROWS = 9, QUEUE = 5;
export const MODES = { clock: 'On a clock', steps: 'In steps' };
export const OFFERED = ['clock'];
const SIDES = [N, E, SOUTH, W];
export const opp = d => (d <= 2 ? d << 2 : d >> 2);
const DR = { [N]: -1, [E]: 0, [SOUTH]: 1, [W]: 0 }, DC = { [N]: 0, [E]: 1, [SOUTH]: 0, [W]: -1 };
export const next = (i, d) => {
  const r = Math.floor(i / COLS) + DR[d], c = (i % COLS) + DC[d];
  return r < 0 || r >= ROWS || c < 0 || c >= COLS ? -1 : r * COLS + c;
};

// The pieces and how often each comes up: straights 3, each corner 2, the crossing 1.5.
const PIECES = [[E | W, 3], [N | SOUTH, 3], [N | E, 2], [E | SOUTH, 2], [SOUTH | W, 2], [W | N, 2], [15, 1.5]];
const WEIGHT = PIECES.reduce((t, [, w]) => t + w, 0);

// A small seeded generator whose whole state is one number, so a saved game deals the
// same pieces after it is reopened.
export function rand(S) {
  let t = (S.r = (S.r + 0x6D2B79F5) | 0);
  t = Math.imul(t ^ (t >>> 15), 1 | t);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
function drawPiece(S) {
  let x = rand(S) * WEIGHT;
  for (const [m, w] of PIECES) { if ((x -= w) < 0) return m; }
  return E | W;
}

// How each board is set. Board 1 is gentle; every board asks for two more pipes, and
// on the clock gives less time before the water starts and lets it run faster.
export function boardRules(n, mode) {
  const k = n - 1;
  return {
    target: Math.min(28, 6 + 2 * k),
    rocks: Math.min(7, k),
    wait: mode === 'steps' ? Math.max(5, 10 - k) : Math.max(10, 25 - 2 * k),   // pieces, or seconds
    speed: Math.max(1.1, 4 * Math.pow(0.87, k)),                            // seconds a pipe, on the clock
    rate: Math.min(1, 0.4 + 0.08 * k),                                       // pipes a piece, in steps
  };
}

export function newGame(mode = 'clock', seed = 1) {
  const S = { mode: MODES[mode] ? mode : 'clock', r: seed | 0, board: 0, score: 0, cleared: 0, laid: 0 };
  newBoard(S);
  return S;
}

export function newBoard(S) {
  S.board++;
  const R = boardRules(S.board, S.mode);
  S.target = R.target; S.speed = R.speed; S.rate = R.rate; S.wait = R.wait;
  S.grid = new Array(COLS * ROWS).fill(0);
  S.filled = 0; S.pending = 0; S.fast = false; S.spilt = null; S.held = true; S.ended = false;
  // The tank sits away from the edges and points somewhere with room.
  let tank, dir;
  do {
    tank = (1 + Math.floor(rand(S) * (ROWS - 2))) * COLS + 1 + Math.floor(rand(S) * (COLS - 2));
    dir = SIDES[Math.floor(rand(S) * 4)];
  } while (next(next(tank, dir), dir) < 0);
  S.tank = tank;
  S.grid[tank] = { tank: dir, w: [null] };
  S.head = { i: tank, from: 0, ch: 0, f: 0 };
  const keep = new Set([tank, next(tank, dir), next(next(tank, dir), dir)]);
  for (let n = 0; n < R.rocks; n++) {
    let i, guard = 0;
    do { i = Math.floor(rand(S) * COLS * ROWS); } while ((keep.has(i) || S.grid[i]) && ++guard < 200);
    if (!S.grid[i]) S.grid[i] = { rock: 1 };
  }
  if (!S.queue) S.queue = Array.from({ length: QUEUE }, () => drawPiece(S));
  return S;
}

export const isPipe = x => !!x && typeof x.m === 'number';
const wet = x => !!x && x.w && x.w.some(Boolean);

// The channel of square x entered by side `from`, or -1 if it has no opening there.
export function channelFrom(x, from) {
  if (!isPipe(x) || !(x.m & from)) return -1;
  return x.m === 15 ? (from & (E | W) ? 0 : 1) : 0;
}
// Where water entering by `from` leaves.
export function exitOf(x, from) {
  if (x.tank) return x.tank;
  const [a, b] = channels(x.m)[channelFrom(x, from)];
  return a === from ? b : a;
}

// Lays the next piece at square i, onto an empty square or over a dry pipe.
// Returns null if it can't go there, else { swapped }.
export function lay(S, i) {
  if (S.ended || i < 0 || i >= S.grid.length) return null;
  const x = S.grid[i];
  if (x && (!isPipe(x) || wet(x) || S.head.i === i)) return null;
  const m = S.queue.shift();
  S.queue.push(drawPiece(S));
  S.grid[i] = { m, w: m === 15 ? [null, null] : [null] };
  S.laid++;
  // In steps, each piece laid uses up the head start, then moves the water on.
  if (S.mode === 'steps') {
    if (S.wait >= 1) S.wait--;
    else S.pending += S.rate;
  }
  return { swapped: !!x, m };
}

// Moves the water on by `amount` pipes. Returns what happened, in order:
// { fill: i, cross, long } as the water enters a pipe; { spill: i, dir } when it can't go on.
export function flow(S, amount) {
  const out = [];
  while (amount > 1e-9 && !S.spilt) {
    const h = S.head, x = S.grid[h.i];
    const step = Math.min(amount, 1 - h.f);
    h.f += step; amount -= step;
    x.w[h.ch] = [h.from, Math.min(1, h.f)];
    if (h.f < 1 - 1e-9) break;
    const dir = exitOf(x, h.from), j = next(h.i, dir), y = j < 0 ? null : S.grid[j];
    const from = opp(dir), ch = channelFrom(y, from);
    if (ch < 0 || y.w[ch]) { S.spilt = { i: h.i, dir }; out.push({ spill: h.i, dir }); break; }
    const cross = y.m === 15 && y.w.some(Boolean);
    S.head = { i: j, from, ch, f: 0 };
    y.w[ch] = [from, 0];
    S.filled++;
    S.score += (S.filled > S.target ? 20 : 10) + (cross ? 50 : 0);
    out.push({ fill: j, cross, long: S.filled === S.target });
  }
  return out;
}

// The end of the pipe laid so far: follow it from the water's front, dry pipes included.
// Returns { i, from, length } where i is the square the pipe runs into (-1 off the board),
// `from` the side it would be entered by, and length the pipes between the front and there.
export function pipeEnd(S) {
  const seen = new Set();
  let i = S.head.i, from = S.head.from, length = 0;
  for (;;) {
    const x = S.grid[i], dir = exitOf(x, from), j = next(i, dir);
    if (j < 0) return { i: -1, from: opp(dir), length, at: i, dir };
    const y = S.grid[j], ch = channelFrom(y, opp(dir));
    const key = j * 2 + Math.max(0, ch);
    // `own`: the pipe runs back into itself, so the square there is not one to lay over.
    if (ch >= 0 && (y.w[ch] || seen.has(key))) return { i: j, from: opp(dir), length, at: i, dir, own: true };
    if (ch < 0) return { i: j, from: opp(dir), length, at: i, dir, own: !!y && isPipe(y) && (wet(y) || seen.has(j * 2) || seen.has(j * 2 + 1)) };
    seen.add(key);
    i = j; from = opp(dir); length++;
  }
}

// Pipes the water will pass through if nothing more is laid.
export const ahead = S => S.filled + pipeEnd(S).length;

// Where to lay the next piece, and why. It looks at the five pieces showing: for each,
// either lay it at the end of the pipe or set it aside, and keeps the order of the two that
// makes the longest pipe that still leads into open space. Then:
//   - the pipe is long enough already: say so, and that Flow finishes the board
//   - the best plan lays this piece at the end: lay it there (over a dry piece if one is in the way)
//   - else park it a square beyond the end, facing the pipe, off the planned route
//   - else put it out of the way, far from the pipe
const OPEN_CAP = 24;
function openness(S, end) {
  if (end.i < 0 || end.own) return -1;
  const y = S.grid[end.i];
  if (y && !(isPipe(y) && !wet(y))) return -1;
  const seen = new Set([end.i]), list = [end.i];
  for (let k = 0; k < list.length && seen.size < OPEN_CAP; k++) {
    for (const d of SIDES) { const j = next(list[k], d); if (j >= 0 && !seen.has(j) && !S.grid[j]) { seen.add(j); list.push(j); } }
  }
  return seen.size;
}
function search(S, k, route) {
  const end = pipeEnd(S);
  if (k >= S.queue.length) {
    const open = openness(S, end), len = S.filled + end.length;
    return { score: len * 10 + (open < 0 ? (len >= S.target ? -20 : -80) : Math.min(open, 12)), route };
  }
  const m = S.queue[k];
  let best = search(S, k + 1, route);
  best.score -= 0.5;                                   // a piece set aside is a piece spent
  if (end.i >= 0 && !end.own && (m & end.from)) {
    const y = S.grid[end.i];
    if (!y || (isPipe(y) && !wet(y))) {
      const T = { ...S, grid: S.grid.slice(), head: S.head };
      T.grid[end.i] = { m, w: m === 15 ? [null, null] : [null] };
      const r = search(T, k + 1, [...route, end.i]);
      if (r.score > best.score) best = { ...r, lay: true };
      if (k === 0) best.first = r.score >= best.score;
    }
  }
  return best;
}
export function hint(S) {
  if (S.ended) return null;
  const end = pipeEnd(S), m = S.queue[0];
  const total = S.filled + end.length;
  if (total >= S.target && !S.spilt) return { why: 'long', i: -1, total };
  const best = search({ ...S, queue: S.queue.slice() }, 0, []);
  if (best.first && end.i >= 0 && !end.own) return { why: S.grid[end.i] ? 'swap' : 'extend', i: end.i };
  const route = new Set(best.route || []);
  if (end.i >= 0) route.add(end.i);
  // Squares one step on from the end: the piece there should open back toward the end
  // square and on to open space.
  if (end.i >= 0 && !end.own && !S.grid[end.i]) {
    let park = null;
    for (const d1 of SIDES) {
      const j = next(end.i, d1);
      if (j < 0 || S.grid[j] || d1 === end.from || route.has(j) || !(m & opp(d1))) continue;
      const room = SIDES.filter(d => d !== opp(d1) && m & d).reduce((t, d) => { const k = next(j, d); return t + (k >= 0 && !S.grid[k] ? 1 : 0); }, 0);
      if (room && (!park || room > park.room)) park = { i: j, room };
    }
    if (park) return { why: 'park', i: park.i };
  }
  // Out of the way: the empty square farthest from the end of the pipe and the tank.
  const ref = end.i >= 0 ? end.i : end.at;
  const dist = (a, b) => Math.abs(Math.floor(a / COLS) - Math.floor(b / COLS)) + Math.abs((a % COLS) - (b % COLS));
  let far = -1, fd = -1;
  for (let i = 0; i < S.grid.length; i++) {
    if (S.grid[i] || route.has(i)) continue;
    const d = Math.min(dist(i, ref), dist(i, S.tank) + 1) * 10 - (i % COLS === 0 || i % COLS === COLS - 1 ? 0 : 1);
    if (d > fd) { fd = d; far = i; }
  }
  return far < 0 ? null : { why: end.i < 0 || end.own ? 'dead' : 'aside', i: far };
}

export function hintWords(S, h) {
  if (!h) return '';
  if (h.why === 'long') return `Your pipe is ${h.total} long, enough for this board. Lay more for extra points, or tap Start water to finish.`;
  if (h.why === 'extend') return 'This piece fits the end of your pipe. Lay it there.';
  if (h.why === 'swap') return 'The piece at the end of your pipe doesn’t connect. Lay this one over it.';
  if (h.why === 'park') return 'This piece doesn’t fit the end yet. Lay it one square beyond, so the pipe can reach it.';
  if (h.why === 'dead') return 'Your pipe runs into a dead end, and this piece can’t fix it. Put it out of the way.';
  return 'This piece doesn’t fit near your pipe. Put it out of the way.';
}

// How far along the run is, for the music: each board cleared is a fifth.
export const progress = S => clamp((S.cleared + Math.min(1, S.filled / S.target)) / 5, 0, 1);

export function valid(S) {
  return !!S && MODES[S.mode] && Array.isArray(S.grid) && S.grid.length === COLS * ROWS && Array.isArray(S.queue) &&
    S.queue.length === QUEUE && S.head && S.grid[S.tank] && S.grid[S.tank].tank && S.grid[S.head.i];
}

// ---------- screen ----------

const statRows = id => {
  const s = stats.get('pipes-' + id);
  return [
    ['Games played', fmtNum(s.played)],
    ['Best score', s.bestScore == null ? '–' : fmtNum(s.bestScore)],
    ['Most boards in a game', fmtNum(s.bestBoard || 0)],
    ['Boards cleared', fmtNum(s.boards || 0)],
  ];
};

const STYLE = 'brass';

export default class Pipes {
  constructor(ctx) {
    this.ctx = ctx;
    this.shell = ctx.shell;
    this.stage = ctx.stage;
    this.S = null;
    this.dead = false;
    this.mode = store.get('opt:pipes:mode', 'clock');
    if (!OFFERED.includes(this.mode)) this.mode = 'clock';
    this.cells = [];
    this.hinted = -1;
    this.last = 0;
    this.frame = 0;

    this.wrap = el('div', { class: 'pp-wrap' });
    this.queueEl = el('div', { class: 'pp-queue' });
    this.boardEl = el('div', { class: 'pp-board' });
    this.banner = el('div', { class: 'pp-banner', hidden: true });
    this.wrap.append(this.queueEl, this.boardEl, this.banner);
    this.stage.append(this.wrap);
    for (let i = 0; i < COLS * ROWS; i++) {
      const c = el('div', { class: 'pp-cell' });
      c.dataset.i = i;
      this.boardEl.append(c);
      this.cells.push(c);
    }
    this.spillEl = el('div', { class: 'pp-spill', hidden: true });
    this.boardEl.append(this.spillEl);
    this.boardEl.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const c = e.target.closest ? e.target.closest('.pp-cell') : null;
      if (c) { e.preventDefault(); this.tap(+c.dataset.i); }
    });
    this.banner.addEventListener('pointerdown', e => { e.preventDefault(); this.go(); });
    this.wrap.addEventListener('touchstart', e => haptics.hold(e), { passive: false });

    this.ro = new ResizeObserver(() => this.fit());
    this.ro.observe(this.stage);
    this.loop = t => this.step(t);
  }

  get rules() {
    return 'Goal: Lay pipe for the water to run through. Each board says how long the pipe must be.\nPlay: Tap a square to lay the next piece there. The pieces come in the order shown, and they can’t be turned. Tap a dry pipe to lay the next piece over it.\nWater: ' +
      (this.mode === 'steps'
        ? 'You get a head start of a few pieces. After that, every piece you lay moves the water on.'
        : 'It starts when the ring around the tank runs out, then flows on by itself, a little faster each board.') +
      ' A crossing can carry water both ways, for 50 extra points.\nEnd: When the water reaches an open end, the board is over. If it ran through enough pipe, the next board starts. If not, the game ends.\n\nFlow sends the water now, or hurries it once it’s running. Hint shows a good square for the next piece and says why.';
  }

  key(mode = this.S ? this.S.mode : this.mode) { return 'pipes-' + mode; }

  start() {
    this.shell.tools([
      { id: 'new', label: 'New', onTap: () => this.askNew() },
      { id: 'hint', label: 'Hint', onTap: () => this.showHint() },
      { id: 'flow', label: 'Start water', onTap: () => this.flowNow() },
    ]);
    const saved = store.get('save:pipes');
    if (valid(saved) && !saved.over && OFFERED.includes(saved.mode)) {
      this.S = saved;
      this.mode = saved.mode;
      if (!this.S.ended) this.S.held = true;
      this.build();
    } else this.newGame();
  }

  destroy() {
    this.dead = true;
    cancelAnimationFrame(this.raf);
    clearTimeout(this.hintTimer);
    clearTimeout(this.nextTimer);
    this.ro.disconnect();
    this.pause();
    this.wrap.remove();
  }

  // Leaving the app holds the water; coming back shows the board, waiting for a tap.
  pause() {
    const S = this.S;
    if (!S || S.over) return;
    if (!S.ended && !S.held) { S.held = true; this.showBanner(); }
    store.set('save:pipes', S);
  }
  resume() { if (this.S && !this.S.ended) this.showBanner(); }

  askNew() {
    const S = this.S;
    if (S && !S.over && (S.board > 1 || S.laid > 6)) {
      this.hold();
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
    if (old && !old.over && old.laid) this.record(old);
    clearTimeout(this.nextTimer);
    this.S = newGame(this.mode, (Math.random() * 2147483646) | 0);
    sound.play('deal');
    this.build();
    this.pause();
  }

  build() {
    this.hinted = -1;
    this.fit();
    this.paintAll();
    this.refresh();
    this.showBanner();
    sound.progress(progress(this.S));
  }

  // Squares as large as the stage allows, with the row of pieces above.
  fit() {
    const W = this.stage.clientWidth, H = this.stage.clientHeight;
    if (!W || !H) return;
    const size = Math.floor(clamp(Math.min((W - 16) / COLS, (H - 40) / (ROWS + 1.35)), 28, 76));
    this.size = size;
    const s = this.wrap.style;
    s.setProperty('--cell', size + 'px');
    s.setProperty('--q', Math.round(size * 0.78) + 'px');
    s.setProperty('--q0', Math.round(size * 1.08) + 'px');
    this.boardEl.style.width = COLS * size + 'px';
    this.boardEl.style.height = ROWS * size + 'px';
    this.cells.forEach((c, i) => { c.style.transform = `translate3d(${(i % COLS) * size}px,${Math.floor(i / COLS) * size}px,0)`; });
    this.placeSpill();
  }

  svgOf(i) {
    const S = this.S, x = S.grid[i];
    if (!x) return '';
    let body;
    if (x.rock) body = squareSvg({ kind: 'rock', style: STYLE });
    else if (x.tank) body = squareSvg({ kind: 'tank', mask: x.tank, water: x.w, wait: this.waitFrac(), style: STYLE });
    else body = squareSvg({ kind: 'pipe', mask: x.m, water: x.w, style: STYLE });
    return `<svg viewBox="0 0 100 100" aria-hidden="true">${body}</svg>`;
  }

  waitFrac() {
    const S = this.S, R = boardRules(S.board, S.mode);
    return S.wait > 0 ? S.wait / R.wait : 0;
  }

  paint(i) {
    const c = this.cells[i];
    if (!c) return;
    const html = this.svgOf(i);
    if (c._html !== html) { c._html = html; c.innerHTML = html; }
    const x = this.S.grid[i];
    let cls = 'pp-cell';
    if (!x) cls += ' empty';
    else if (isPipe(x) && !x.w.some(Boolean) && this.S.head.i !== i) cls += ' dry';
    if (i === this.hinted) cls += ' hint';
    if (c.className !== cls) c.className = cls;
  }

  paintAll() {
    for (let i = 0; i < this.cells.length; i++) this.paint(i);
    this.paintQueue();
    this.placeSpill();
  }

  paintQueue() {
    const q = this.S.queue;
    const html = '<span class="pp-next">Next</span>' + q.map((m, k) =>
      `<span class="pp-q${k ? '' : ' first'}"><svg viewBox="0 0 100 100" aria-hidden="true">${squareSvg({ kind: 'pipe', mask: m, style: STYLE })}</svg></span>`).join('');
    if (this.queueEl._html !== html) { this.queueEl._html = html; this.queueEl.innerHTML = html; }
  }

  placeSpill() {
    const S = this.S, sp = this.spillEl;
    if (!S || !S.spilt) { sp.hidden = true; return; }
    const size = this.size || 48, i = S.spilt.i, d = S.spilt.dir;
    const x = ((i % COLS) + 0.5 + DC[d] * 0.5) * size, y = (Math.floor(i / COLS) + 0.5 + DR[d] * 0.5) * size;
    sp.style.transform = `translate3d(${x}px,${y}px,0)`;
    sp.hidden = false;
  }

  status() {
    const S = this.S;
    return [['Board', S.board], ['Pipe', `${Math.min(S.filled, 999)} of ${S.target}`], ['Score', fmtNum(S.score)]];
  }

  refresh() {
    const S = this.S;
    this.shell.status(this.status());
    this.shell.tool('hint', { disabled: !!S.ended });
    this.shell.tool('flow', { disabled: !!S.ended || !!S.fast });
  }

  // ----- the board intro and holding -----

  showBanner() {
    const S = this.S;
    if (!S || S.ended || !S.held) { this.banner.hidden = true; return; }
    const fresh = !S.laid || (S.filled === 0 && S.head.f === 0 && !this.boardStarted());
    const line = S.mode === 'steps'
      ? `Lay ${S.target} pipes. The water waits for ${S.wait} pieces.`
      : `Lay ${S.target} pipes before the water reaches the end.`;
    this.banner.replaceChildren(
      el('b', { text: fresh ? `Board ${S.board}` : 'Paused' }),
      el('span', { text: fresh ? line : 'The water is waiting.' }),
      el('i', { text: 'Tap to go' }));
    this.banner.hidden = false;
  }
  boardStarted() { return this.S.grid.some(isPipe); }

  hold() {
    const S = this.S;
    if (!S || S.ended || S.held) return;
    S.held = true;
    this.showBanner();
  }

  go() {
    const S = this.S;
    if (!S || S.ended) return;
    S.held = false;
    this.banner.hidden = true;
    this.run();
  }

  run() {
    if (this.raf || this.dead) return;
    this.last = 0;
    this.raf = requestAnimationFrame(this.loop);
  }

  // One frame: the countdown, then the water.
  step(t) {
    this.raf = 0;
    const S = this.S;
    if (this.dead || !S || S.ended) return;
    // Any sheet or dialog on top holds the water.
    if (document.querySelector('.scrim')) { this.hold(); return; }
    if (S.held) return;
    const dt = this.last ? Math.min(0.1, (t - this.last) / 1000) : 0;
    this.last = t;
    let amount = 0;
    if (S.mode === 'clock') {
      if (S.wait > 0) {
        S.wait = Math.max(0, S.wait - dt);
        if (++this.frame % 3 === 0 || !S.wait) this.paint(S.tank);
        if (!S.wait) sound.play('flip');
      } else amount = S.fast ? dt / 0.09 : dt / S.speed;
    } else if (S.fast) amount = dt / 0.09;
    else if (S.pending > 0) { amount = Math.min(S.pending, dt * 2.5); S.pending -= amount; }
    if (amount > 0) this.advance(amount);
    if (!S.ended) this.raf = requestAnimationFrame(this.loop);
  }

  advance(amount) {
    const S = this.S, before = S.head.i;
    const events = flow(S, amount);
    this.paint(before);
    for (const e of events) {
      if (e.fill != null) {
        this.paint(e.fill);
        if (this.hinted === e.fill) this.setHint(-1);
        // In a Score: water through a crossing the second way rings a bell, and the pipe
        // that makes the board's length is a landmark. Every other pipe is a soft ornament.
        if (e.long) sound.play('flow', { long: true });
        else if (e.cross) sound.play('flow', { cross: true });
        else if (!S.fast) sound.play('flow');
        sound.progress(progress(S));
      }
      if (e.spill != null) { this.placeSpill(); this.endBoard(); }
    }
    this.refresh();
  }

  endBoard() {
    const S = this.S;
    S.ended = true;
    this.setHint(-1);
    this.refresh();
    if (S.filled >= S.target) {
      S.cleared++;
      sound.play('clear', { n: S.filled * 2 });
      sound.progress(progress(S));
      this.banner.replaceChildren(el('b', { text: `Board ${S.board} cleared!` }), el('span', { text: `${S.filled} pipes. Score ${fmtNum(S.score)}.` }));
      this.banner.hidden = false;
      store.set('save:pipes', S);
      this.nextTimer = setTimeout(() => {
        if (this.dead || this.S !== S) return;
        newBoard(S);
        this.paintAll();
        this.refresh();
        this.showBanner();
        store.set('save:pipes', S);
      }, 1600);
      return;
    }
    S.over = true;
    store.del('save:pipes');
    const rec = this.record(S);
    sound.play(rec.best ? 'win' : 'over', { delay: 0.3 });
    setTimeout(() => {
      if (this.dead || this.S !== S) return;
      this.shell.dialog({
        title: rec.best ? 'New best!' : 'Game over',
        text: `The water ran through ${S.filled} of the ${S.target} pipes board ${S.board} needed.`,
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
    const key = this.key(S.mode);
    if (S.recorded) return { best: false, stats: stats.get(key) };
    S.recorded = true;
    const s = stats.get(key);
    s.played++;
    s.boards = (s.boards || 0) + S.cleared;
    s.bestBoard = Math.max(s.bestBoard || 0, S.cleared);
    const better = S.score > 0 && stats.better(S.score, s.bestScore, false);
    if (better) s.bestScore = S.score;
    const best = better && S.cleared > 0;          // a best with no board cleared is kept, but not cheered
    stats.put(key, s);
    return { best, stats: s };
  }

  // ----- play -----

  tap(i) {
    const S = this.S;
    if (this.dead || !S || S.ended) return;
    if (S.held) { this.go(); return; }
    const res = lay(S, i);
    if (!res) { this.shake(i); sound.play('invalid'); return; }
    if (this.hinted >= 0) this.setHint(-1);
    this.paint(i);
    this.paintQueue();
    if (S.mode === 'steps') this.paint(S.tank);
    sound.play('lay', { swapped: res.swapped });
    this.refresh();
    this.run();
    if (S.laid % 4 === 0) store.set('save:pipes', S);
  }

  shake(i) {
    const c = this.cells[i];
    c.classList.remove('shake');
    void c.offsetWidth;
    c.classList.add('shake');
  }

  flowNow() {
    const S = this.S;
    if (this.dead || !S || S.ended) return;
    if (S.held) this.go();
    if (S.wait > 0) { S.wait = 0; S.pending = 0; this.paint(S.tank); sound.play('flip'); }
    else S.fast = true;
    this.refresh();
    this.run();
  }

  showHint() {
    const S = this.S;
    if (this.dead || !S || S.ended) return;
    const h = hint(S);
    if (!h) return;
    this.setHint(h.i);
    sound.play('select');
    this.shell.toast(hintWords(S, h));
  }

  setHint(i) {
    clearTimeout(this.hintTimer);
    const old = this.hinted;
    this.hinted = i;
    if (old >= 0) this.paint(old);
    if (i >= 0) { this.paint(i); this.hintTimer = setTimeout(() => this.setHint(-1), 4200); }
  }

  setMode(id) {
    if (id === this.mode && this.S && !this.S.laid) return;
    this.mode = id;
    store.set('opt:pipes:mode', id);
    this.newGame();
  }

  menu() {
    this.hold();
    return [
      ...(OFFERED.length < 2 ? [] : OFFERED).map(id => ({ label: MODES[id], hint: id === 'steps' ? 'No clock' : 'Water flows by itself', checked: id === this.mode, onTap: () => this.setMode(id) })),
      { label: 'New game', onTap: () => this.askNew() },
      { label: 'Statistics', onTap: () => this.showStats() },
      { label: 'How to play', onTap: () => this.shell.howto('pipes', 'Pipes', this.rules, { mode: this.S ? this.S.mode : this.mode }) },
      { label: 'Strategy', hint: guideHint('pipes'), onTap: () => this.shell.guide('pipes') },
    ];
  }

  showStats() {
    this.shell.dialog({
      title: 'Statistics',
      ...(OFFERED.length < 2 ? { rows: statRows(OFFERED[0]) } : { groups: OFFERED.map(id => ({ name: MODES[id], rows: statRows(id) })) }),
      actions: [{ label: 'Close', primary: true }],
    });
  }

  onKey(e) {
    const k = e.key.toLowerCase();
    if (k === 'n') this.askNew();
    else if (k === 'h') this.showHint();
    else if (k === 'f') this.flowNow();
    else if (k === ' ' && this.S && this.S.held) { e.preventDefault(); this.go(); }
  }
}
