// The marble labyrinth: tilt the phone to roll a marble through a walled board, past the
// holes, into the cup. Boards come in a numbered ladder, each made from its number, so
// board 12 is the same board for everyone and every time.
//
// The rules come first, with nothing in them that touches the screen (so Node can test
// them). The ball itself is js/core/marble.js; the lean comes from js/core/motion.js; the
// clock is js/core/realtime.js.

import { el, fmtNum, clamp, mulberry32 } from '../core/util.js';
import { store, stats } from '../core/store.js';
import { sound } from '../core/sound.js';
import { marble, place, stepMarble, wall, box, clear } from '../core/marble.js';
import { steer, keepAwake } from '../core/motion.js';
import { realtime } from '../core/realtime.js';
import { guideHint } from '../guides/index.js';

export const NAME = 'Labyrinth';
export const WIDTH = 300;                   // every board is this wide, in its own units
export const WALL = 5, BALL = 8, HOLE = 11, CUP = 13;
const N = 1, E = 2, S = 4, W = 8;
const SIDES = [[N, 0, -1], [E, 1, 0], [S, 0, 1], [W, -1, 0]];
const OPP = { [N]: S, [E]: W, [S]: N, [W]: E };

// How board n is set: squares across and down, how open it is, and how many holes lie
// beside the way (in the mouths of side passages) and on it (tucked against a wall, to
// be steered around). Board 1 has two holes and wide lanes; it tightens from there.
export function boardRules(n) {
  const k = Math.max(1, n | 0);
  const [cols, rows] = k <= 3 ? [5, 7] : k <= 10 ? [6, 9] : [7, 10];
  return {
    cols, rows,
    open: k <= 3 ? 0.24 : 0.2,
    beside: Math.min(12, 1 + Math.ceil(k * 0.8)),
    onWay: k < 4 ? 0 : Math.min(7, Math.floor((k - 1) / 3)),
  };
}

// The board for a number: its walls and holes (as js/core/marble.js wants them), where
// the marble starts, the cup, and the safe way through as points to draw and to follow.
export function makeBoard(n) {
  const R = boardRules(n), { cols, rows } = R, cell = WIDTH / cols, height = cell * rows;
  const rnd = mulberry32(7919 * n + 13);
  const pick = m => Math.floor(rnd() * m);
  const at = (c, r) => r * cols + c;
  const open = new Array(cols * rows).fill(0);
  const step = (i, [, dc, dr]) => {
    const c = (i % cols) + dc, r = Math.floor(i / cols) + dr;
    return c < 0 || c >= cols || r < 0 || r >= rows ? -1 : at(c, r);
  };
  // A maze with one way between any two squares...
  const seen = new Set([0]), stack = [0];
  while (stack.length) {
    const i = stack[stack.length - 1];
    const next = SIDES.filter(s => { const j = step(i, s); return j >= 0 && !seen.has(j); });
    if (!next.length) { stack.pop(); continue; }
    const s = next[pick(next.length)], j = step(i, s);
    open[i] |= s[0]; open[j] |= OPP[s[0]];
    seen.add(j); stack.push(j);
  }
  // ...then some walls taken out, so it is a board with rooms, not a maze to be solved.
  for (let i = 0; i < open.length; i++) {
    for (const s of [SIDES[1], SIDES[2]]) {
      const j = step(i, s);
      if (j >= 0 && !(open[i] & s[0]) && rnd() < R.open) { open[i] |= s[0]; open[j] |= OPP[s[0]]; }
    }
  }
  // The cup goes in the square farthest from the start, and the way is the shortest one.
  const from = new Array(open.length).fill(-2), queue = [0];
  from[0] = -1;
  let far = 0;
  for (let q = 0; q < queue.length; q++) {
    const i = queue[q];
    far = i;
    for (const s of SIDES) { const j = step(i, s); if (j >= 0 && open[i] & s[0] && from[j] === -2) { from[j] = i; queue.push(j); } }
  }
  const way = [];
  for (let i = far; i >= 0; i = from[i]) way.unshift(i);
  const onWay = new Set(way);
  const center = i => [((i % cols) + 0.5) * cell, (Math.floor(i / cols) + 0.5) * cell];

  // Holes beside the way: in a square off the way that opens onto it.
  const beside = [];
  for (let i = 0; i < open.length; i++) {
    if (onWay.has(i)) continue;
    const touches = SIDES.filter(s => open[i] & s[0] && onWay.has(step(i, s))).map(s => step(i, s));
    if (touches.length && !touches.includes(0) && !touches.includes(far)) beside.push(i);
  }
  // Holes on the way: against a wall of a square the way passes through, the way bending
  // around to the other side.
  const tucked = [];
  for (let k = 2; k < way.length - 1; k++) {
    const i = way[k], shut = SIDES.filter(s => !(open[i] & s[0]));
    if (shut.length) tucked.push({ k, i, side: shut[pick(shut.length)] });
  }
  const take = (list, m) => { const out = []; while (out.length < m && list.length) out.push(list.splice(pick(list.length), 1)[0]); return out; };
  const holes = [];
  for (const i of take(beside, R.beside)) { const [x, y] = center(i); holes.push({ x, y, r: HOLE }); }
  const shift = new Map();
  const reach = cell / 2 - WALL / 2 - HOLE - 1.5;
  for (const t of take(tucked, R.onWay)) {
    const [x, y] = center(t.i), [, dx, dy] = t.side;
    holes.push({ x: x + dx * reach, y: y + dy * reach, r: HOLE, tucked: t.k });
    shift.set(t.k, [-dx * cell * 0.24, -dy * cell * 0.24]);
  }
  const [gx, gy] = center(far);
  const cup = { x: gx, y: gy, r: CUP, goal: true };

  // Walls: runs of shut sides joined end to end, and the box around the board.
  const walls = box(0, 0, WIDTH, height, WALL);
  for (let r = 1; r < rows; r++) {
    for (let c = 0, a = -1; c <= cols; c++) {
      const shut = c < cols && !(open[at(c, r)] & N);
      if (shut && a < 0) a = c;
      if (!shut && a >= 0) { walls.push(wall(a * cell, r * cell, c * cell, r * cell, WALL)); a = -1; }
    }
  }
  for (let c = 1; c < cols; c++) {
    for (let r = 0, a = -1; r <= rows; r++) {
      const shut = r < rows && !(open[at(c, r)] & W);
      if (shut && a < 0) a = r;
      if (!shut && a >= 0) { walls.push(wall(c * cell, a * cell, c * cell, r * cell, WALL)); a = -1; }
    }
  }

  const B = { n, cols, rows, cell, width: WIDTH, height, open, way, walls, holes: [...holes, cup], cup, start: center(0) };
  // Any hole that leaves no room to get by comes out again (rare; the tucked ones first).
  for (let guard = 0; guard < 40 && !passable(B); guard++) {
    const k = B.holes.findLastIndex(h => h.tucked != null), j = k >= 0 ? k : B.holes.findLastIndex(h => !h.goal);
    if (j < 0) break;
    if (B.holes[j].tucked != null) shift.delete(B.holes[j].tucked);
    B.holes.splice(j, 1);
  }
  B.route = way.map((i, k) => { const [x, y] = center(i), d = shift.get(k) || [0, 0]; return [x + d[0], y + d[1]]; });
  return B;
}

// Whether a marble can get from the start to the cup with room to spare: a search over
// points 4 apart, staying clear of every wall and a little wider of every hole.
export function passable(B) {
  const G = 4, cw = Math.floor(B.width / G), ch = Math.floor(B.height / G);
  const traps = B.holes.filter(h => !h.goal), world = { walls: B.walls, holes: [] };
  const free = (x, y) => clear(world, x, y, BALL + 0.5) && traps.every(h => Math.hypot(h.x - x, h.y - y) > h.r + 2.5);
  const id = (x, y) => Math.round(y / G) * (cw + 1) + Math.round(x / G);
  const snap = v => Math.round(v / G) * G;
  const s = [snap(B.start[0]), snap(B.start[1])], g = [snap(B.cup.x), snap(B.cup.y)];
  const seen = new Set([id(...s)]), queue = [s];
  for (let q = 0; q < queue.length; q++) {
    const [x, y] = queue[q];
    if (x === g[0] && y === g[1]) return true;
    for (const [dx, dy] of [[G, 0], [-G, 0], [0, G], [0, -G]]) {
      const a = x + dx, b = y + dy;
      if (a < 0 || b < 0 || a > cw * G || b > ch * G || seen.has(id(a, b))) continue;
      seen.add(id(a, b));
      if (free(a, b)) queue.push([a, b]);
    }
  }
  return false;
}

// How the marble rolls here: a little heavier and slower than the shared default, so a
// small lean is a small move.
const FEEL = { pull: 620, drag: 1.5, grip: 16, bounce: 0.32 };

// A try at a board: the marble, the clock, and how far along the way it has been.
export function newRun(n) {
  const B = makeBoard(n);
  return {
    B, n: B.n,
    world: { walls: B.walls, holes: B.holes, ...FEEL },
    ball: marble(B.start[0], B.start[1], BALL),
    time: 0, falls: 0, reached: 0, done: false, back: 0,
  };
}

// Which point of the way the marble is at: the one whose square it is in, if any.
const wayIndex = (B, x, y) => B.way.indexOf(Math.floor(clamp(y, 0, B.height - 1) / B.cell) * B.cols + Math.floor(clamp(x, 0, B.width - 1) / B.cell));

export const BACK = 0.9;         // seconds a fallen marble is gone before it is back at the start

// Moves a run on by dt with the board leaning x, y. Returns what happened, in order:
//   { type: 'knock', speed }   the marble met a wall (speed 0 to 1)
//   { type: 'step', k }        it reached a new square of the way (k counts from 1)
//   { type: 'fall', hole }     it dropped into a hole; it comes back at the start
//   { type: 'back' }           it is back at the start
//   { type: 'done' }           it dropped into the cup
export function tick(R, x, y, dt) {
  const out = [];
  if (R.done) return out;
  R.time += dt;
  if (R.back > 0) {
    R.back -= dt;
    if (R.back <= 0) { R.back = 0; place(R.ball, R.B.start[0], R.B.start[1]); out.push({ type: 'back' }); }
    return out;
  }
  for (const e of stepMarble(R.ball, R.world, x, y, dt)) {
    if (e.type === 'hit') out.push({ type: 'knock', speed: clamp(e.speed / 420, 0, 1) });
    else if (e.hole.goal) { R.done = true; out.push({ type: 'done' }); }
    else { R.falls++; R.back = BACK; out.push({ type: 'fall', hole: e.hole }); }
  }
  if (!R.ball.fell) {
    const k = wayIndex(R.B, R.ball.x, R.ball.y);
    if (k > R.reached) { R.reached = k; out.push({ type: 'step', k }); }
  }
  return out;
}

// How far along, for the music.
export const progress = R => (R.done ? 1 : clamp(R.reached / (R.B.way.length - 1), 0, 1));

// The lean that follows the drawn way: toward the next point, easing off as the marble
// gathers speed. Used by the tests to show every board can be finished, and it is what
// "Route" draws for the player to follow by hand.
export function follow(R, mem = { k: 1 }) {
  const pts = R.B.route, b = R.ball;
  if (b.fell || R.back > 0) { mem.k = 1; return [0, 0]; }
  while (mem.k < pts.length - 1 && Math.hypot(pts[mem.k][0] - b.x, pts[mem.k][1] - b.y) < 7) mem.k++;
  const [tx, ty] = pts[mem.k];
  let x = (tx - b.x) * 0.045 - b.vx * 0.012, y = (ty - b.y) * 0.045 - b.vy * 0.012;
  const m = Math.hypot(x, y);
  if (m > 0.55) { x *= 0.55 / m; y *= 0.55 / m; }
  return [x, y];
}

// ---------- what is kept ----------

const KEY = 'labyrinth';
export const fmtSecs = t => { const s = Math.max(0, t); return `${Math.floor(s / 60)}:${(s % 60 < 10 ? '0' : '') + (s % 60).toFixed(1)}`; };
const bests = () => store.get('labyrinth:best', {}) || {};

// ---------- the picture ----------

// The looks. Jack chose maple and walnut, with the name, notes-only sound and leaning
// shadows ("1a 2a 3a 4a", 2026-12-07). The other two stay drawn; set LOOK to offer one.
export const LOOKS = { wood: 'Maple and walnut', ink: 'Ink on paper', felt: 'Brass on felt' };
export let LOOK = 'wood';
export const setLook = id => { if (LOOKS[id]) LOOK = id; };

const f1 = v => Math.round(v * 10) / 10;
const wallPath = walls => walls.map(s => `M${f1(s.x1)} ${f1(s.y1)}L${f1(s.x2)} ${f1(s.y2)}`).join('');

// The board as layers of SVG, bottom to top: floor (holes, cup, start), the shadows the
// walls cast (moved with the lean), the route, and the walls.
export function boardSvg(B) {
  const vb = `viewBox="${-WALL} ${-WALL} ${B.width + WALL * 2} ${f1(B.height + WALL * 2)}"`;
  const p = wallPath(B.walls);
  const holes = B.holes.filter(h => !h.goal).map(h =>
    `<circle class="lb-rim" cx="${f1(h.x)}" cy="${f1(h.y)}" r="${h.r + 1.4}"/><circle class="lb-hole" cx="${f1(h.x)}" cy="${f1(h.y)}" r="${h.r}"/>`).join('');
  const c = B.cup, [sx, sy] = B.start;
  const cup = `<circle class="lb-cup-ring" cx="${f1(c.x)}" cy="${f1(c.y)}" r="${c.r + 4}"/><circle class="lb-cup" cx="${f1(c.x)}" cy="${f1(c.y)}" r="${c.r}"/>` +
    `<path class="lb-flag-pole" d="M${f1(c.x)} ${f1(c.y)}v-24"/><path class="lb-flag" d="M${f1(c.x)} ${f1(c.y - 24)}l13 4.500-13 4.500z"/>`;
  const route = 'M' + B.route.map(([x, y]) => `${f1(x)} ${f1(y)}`).join('L');
  return {
    floor: `<svg ${vb} aria-hidden="true"><rect class="lb-floor" x="${-WALL}" y="${-WALL}" width="${B.width + WALL * 2}" height="${f1(B.height + WALL * 2)}" rx="7"/>` +
      `<circle class="lb-start" cx="${f1(sx)}" cy="${f1(sy)}" r="${BALL + 4}"/>${holes}${cup}</svg>`,
    shade: `<svg ${vb} aria-hidden="true"><path class="lb-shade" d="${p}"/></svg>`,
    route: `<svg ${vb} aria-hidden="true"><path class="lb-route" d="${route}"/></svg>`,
    walls: `<svg ${vb} aria-hidden="true"><path class="lb-wall-edge" d="${p}"/><path class="lb-wall" d="${p}"/></svg>`,
  };
}

// ---------- screen ----------

export default class Labyrinth {
  constructor(ctx) {
    this.ctx = ctx;
    this.shell = ctx.shell;
    this.stage = ctx.stage;
    this.dead = false;
    this.R = null;
    this.asked = false;            // motion has been asked for since the app opened
    this.touch = store.get('opt:labyrinth:touch', false);
    this.lean = { x: 0, y: 0 };
    this.lastKnock = 0;
    this.shown = -1;

    this.look = LOOKS[store.get('opt:labyrinth:look')] ? store.get('opt:labyrinth:look') : LOOK;
    this.wrap = el('div', { class: 'lb-wrap lb-' + this.look });
    this.board = el('div', { class: 'lb-board' });
    this.layers = ['floor', 'shade', 'route', 'walls'].map(k => el('div', { class: 'lb-layer lb-l-' + k }));
    this.shadow = el('div', { class: 'lb-ball-shadow' });
    this.ballEl = el('div', { class: 'lb-ball' });
    this.board.append(this.layers[0], this.layers[1], this.layers[2], this.shadow, this.ballEl, this.layers[3]);
    this.banner = el('button', { class: 'rt-banner lb-banner', type: 'button', hidden: true });
    this.wrap.append(this.board, this.banner);
    this.stage.append(this.wrap);
    // A click, not a touch going down: an iPhone only lets a page ask for motion from one.
    this.banner.addEventListener('click', () => this.go());
    this.board.addEventListener('click', () => { if (this.loop.held && !this.banner.hidden) this.go(); });
    this.wrap.addEventListener('touchmove', e => e.preventDefault(), { passive: false });

    this.input = steer({ target: this.board, fullAt: store.get('opt:labyrinth:full', 18) });
    const level = store.get('opt:labyrinth:level');
    if (level) this.input.level = level;
    this.loop = realtime({
      tick: dt => this.tick(dt),
      draw: () => this.draw(),
      onHold: why => this.held(why),
    });
    this.ro = new ResizeObserver(() => this.fit());
    this.ro.observe(this.stage);
  }

  get rules() {
    return 'Goal: Roll the marble into the cup with the flag.\n' +
      'Play: Tilt the phone and the marble rolls downhill. The way you’re holding the phone when you start counts as flat. Tap Set flat to set it again.\n' +
      'Holes: A marble that drops into a hole starts the board again. The clock keeps running.\n' +
      'Without tilting: Drag on the board and it leans the way you drag. Lift your finger to level it. On a keyboard, use the arrow keys.\n\n' +
      'Hint shows the way through for a few seconds. Each board keeps your best time and whether you finished it without a fall.';
  }

  start() {
    this.shell.tools([
      { id: 'again', label: 'Restart', onTap: () => this.open(this.R.n) },
      { id: 'level', label: 'Set flat', onTap: () => this.setLevel() },
      { id: 'route', label: 'Hint', onTap: () => this.showRoute() },
    ]);
    this.open(clamp(store.get('labyrinth:at', 1) | 0, 1, this.farthest()));
  }

  destroy() {
    this.dead = true;
    clearTimeout(this.routeTimer);
    this.loop.stop();
    this.input.stop();
    this.sleep();
    this.ro.disconnect();
    this.wrap.remove();
  }

  pause() { this.loop.hold('away'); }
  resume() {}

  farthest() { return Math.max(1, store.get('labyrinth:far', 1) | 0); }

  // Sets out board n, held, with its banner.
  open(n) {
    this.loop.hold();
    this.R = newRun(n);
    store.set('labyrinth:at', n);
    const svg = boardSvg(this.R.B);
    ['floor', 'shade', 'route', 'walls'].forEach((k, i) => { this.layers[i].innerHTML = svg[k]; });
    this.layers[2].classList.remove('on');
    this.ballEl.classList.remove('gone');
    this.shadow.classList.remove('gone');
    this.fit();
    this.draw();
    this.status(true);
    sound.play('deal');
    sound.progress(0);
    const best = bests()[n];
    this.say(`Board ${n}`,
      (this.touch ? 'Drag on the board to lean it. ' : 'Tilt the phone. ') + 'Roll the marble into the cup.' + (best ? ` Best ${fmtSecs(best.t)}.` : ''),
      'Tap to start');
  }

  say(title, line, tap) {
    this.banner.replaceChildren(el('b', { text: title }), el('span', { text: line }), el('i', { text: tap }));
    this.banner.hidden = false;
  }

  // The first tap of a launch asks for motion; every start takes the phone's hold as level.
  async go() {
    if (this.dead || this.going) return;
    if (this.R.done) { this.open(this.R.n + 1); return; }
    this.going = true;
    try {
      if (!this.touch) {
        const first = !this.asked;
        const how = await this.input.ask();           // first thing in the tap
        this.asked = true;
        if (how === 'tilt') {
          if (first || !store.get('opt:labyrinth:level')) this.input.setLevel();
        } else if (first && 'ontouchstart' in window) this.shell.toast('No tilt on this phone right now. Drag on the board to lean it.');
      } else this.input.use('touch');
      if (this.dead) return;
      this.banner.hidden = true;
      this.input.rest();
      this.wake();
      this.loop.go();
    } finally { this.going = false; }
  }

  held(why) {
    this.sleep();
    if (this.dead || this.R.done) return;
    this.say('Paused', 'The marble is waiting.', 'Tap to go on');
  }

  wake() { if (!this.awake) this.awake = keepAwake(); }
  sleep() { const a = this.awake; this.awake = null; if (a) a.then(r => r.release && r.release()); }

  setLevel() {
    if (this.input.mode !== 'tilt') { this.shell.toast(this.touch ? 'Set flat is for tilting. You’re steering by touch.' : 'Start the board first, then tap Set flat.'); return; }
    this.input.setLevel();
    store.set('opt:labyrinth:level', this.input.level);
    this.input.rest();
    sound.play('select');
    this.shell.toast('Flat is now how you’re holding the phone.');
  }

  showRoute() {
    clearTimeout(this.routeTimer);
    this.layers[2].classList.add('on');
    sound.play('select');
    this.routeTimer = setTimeout(() => this.layers[2].classList.remove('on'), 5000);
  }

  // The board as large as the stage allows.
  fit() {
    const B = this.R && this.R.B;
    const W = this.stage.clientWidth, H = this.stage.clientHeight;
    if (!B || !W || !H) return;
    const fw = B.width + WALL * 2, fh = B.height + WALL * 2;
    this.scale = Math.min((W - 20) / fw, (H - 20) / fh, 2.4);
    const s = this.board.style;
    s.width = fw * this.scale + 'px';
    s.height = fh * this.scale + 'px';
    const d = BALL * 2 * this.scale;
    for (const e of [this.ballEl, this.shadow]) { e.style.width = d + 'px'; e.style.height = d + 'px'; }
    this.draw();
  }

  tick(dt) {
    const R = this.R, lean = this.input.read(dt);
    this.lean = lean;
    for (const e of tick(R, lean.x, lean.y, dt)) {
      if (e.type === 'knock') {
        // Walls are notes too: a soft one, louder for a harder knock, and not too often.
        if (e.speed > 0.12 && R.time - this.lastKnock > 0.14) { this.lastKnock = R.time; sound.play('knock', { hard: e.speed }); }
      } else if (e.type === 'step') {
        sound.play('roll', { k: e.k });
        sound.progress(progress(R));
      } else if (e.type === 'fall') {
        this.drop(e.hole);
        sound.play('drop');
      } else if (e.type === 'back') {
        this.ballEl.classList.remove('gone');
        this.shadow.classList.remove('gone');
      } else if (e.type === 'done') this.finish();
    }
    this.status();
  }

  drop(hole) {
    const R = this.R;
    R.ball.x = hole.x; R.ball.y = hole.y;
    this.ballEl.classList.add('gone');
    this.shadow.classList.add('gone');
  }

  draw() {
    const R = this.R;
    if (!R || !this.scale) return;
    const k = this.scale, b = R.ball, l = this.lean;
    const x = (b.x + WALL - BALL) * k, y = (b.y + WALL - BALL) * k;
    this.ballEl.style.transform = `translate3d(${x}px,${y}px,0)`;
    // Shadows fall the way the board leans: that is how the lean shows.
    const ox = (2 + l.x * 4) * k * 0.5, oy = (3 + l.y * 4) * k * 0.5;
    this.shadow.style.transform = `translate3d(${x + ox * 1.6}px,${y + oy * 1.6}px,0)`;
    this.layers[1].style.transform = `translate3d(${ox}px,${oy}px,0)`;
  }

  status(force) {
    const R = this.R, t = Math.floor(R.time);
    if (!force && t === this.shown) return;
    this.shown = t;
    this.shell.status([['Board', R.n], ['Time', `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`], ['Falls', R.falls]]);
  }

  finish() {
    const R = this.R;
    this.drop(R.B.cup);
    this.loop.hold('done');
    this.status(true);
    const all = bests(), old = all[R.n];
    const best = !old || R.time < old.t;
    all[R.n] = { t: best ? Math.round(R.time * 10) / 10 : old.t, clean: (old && old.clean) || R.falls === 0 };
    store.set('labyrinth:best', all);
    if (R.n >= this.farthest()) store.set('labyrinth:far', R.n + 1);
    const s = stats.get(KEY);
    s.played++; s.won++;
    s.falls = (s.falls || 0) + R.falls;
    stats.put(KEY, s);
    sound.progress(1);
    sound.play(best && old ? 'win' : 'clear', { n: 20 });
    const falls = R.falls === 0 ? 'no falls' : R.falls === 1 ? '1 fall' : `${R.falls} falls`;
    this.say(`Board ${R.n} done!`, `${fmtSecs(R.time)}, ${falls}.` + (best && old ? ' New best!' : ''), 'Tap for the next board');
  }

  setTouch(on) {
    this.touch = on;
    store.set('opt:labyrinth:touch', on);
    this.input.use(on ? 'touch' : 'tilt');
    this.input.rest();
  }

  pickBoard() {
    const far = this.farthest(), all = bests();
    const list = [];
    for (let n = far; n >= 1 && list.length < 60; n--) {
      const b = all[n];
      list.push({ label: `Board ${n}` + (b ? `: ${fmtSecs(b.t)}${b.clean ? ', no falls' : ''}` : ''), onTap: () => this.open(n) });
    }
    this.shell.dialog({ title: 'Boards', text: 'Any board you’ve reached.', center: true, buttons: list, actions: [{ label: 'Close' }] });
  }

  menu() {
    this.loop.hold('menu');
    return [
      { label: 'Restart this board', onTap: () => this.open(this.R.n) },
      { label: 'Steer', seg: [
        { label: 'Tilt', checked: () => !this.touch, onTap: () => this.setTouch(false) },
        { label: 'Touch', checked: () => this.touch, onTap: () => this.setTouch(true) },
      ], note: () => (this.touch ? 'Drag on the board. No tilting.' : '') },
      { label: 'Boards', hint: `Reached ${this.farthest()}`, onTap: () => this.pickBoard() },
      { label: 'Statistics', onTap: () => this.showStats() },
      { label: 'How to play', onTap: () => this.shell.howto('labyrinth', NAME, this.rules) },
      { label: 'Strategy', hint: guideHint('labyrinth'), onTap: () => this.shell.guide('labyrinth') },
    ];
  }

  showStats() {
    const s = stats.get(KEY), all = Object.values(bests());
    this.shell.dialog({
      title: 'Statistics',
      rows: [
        ['Boards finished', fmtNum(all.length)],
        ['Finished with no falls', fmtNum(all.filter(b => b.clean).length)],
        ['Farthest board reached', fmtNum(this.farthest())],
        ['Runs finished', fmtNum(s.won)],
        ['Falls', fmtNum(s.falls || 0)],
      ],
      actions: [{ label: 'Close', primary: true }],
    });
  }

  onKey(e) {
    const k = e.key.toLowerCase();
    if (k === ' ' || k === 'enter') { if (this.loop.held) { e.preventDefault(); this.go(); } }
    else if (k === 'r') this.open(this.R.n);
    else if (k === 'h') this.showRoute();
  }
}
