// The pond behind Klondike: three koi under the cards, ripples that spread from
// each move, and one koi that comes up when a card goes home. It holds still for
// reduced motion.
//
// A small game of its own (Jack, 2026-12-08: "essentially, this is like a mini game in
// klondike"): a tap on open water makes a ripple and now and then drops food, which floats
// a moment and then sinks; koi startle at a splash close by, come to look at one further
// off, and swim up to eat food, floating or sinking. Three quick taps on the same koi kill
// it: it rolls belly up and floats. Dead koi stay dead from game to game; a win brings
// them back. A lost game kills them all, one after another.
//
// A koi is drawn fresh each frame from the path its head has swum: the body
// follows that path, so it bends through turns, and a swimming wave runs down it
// that grows with speed. Most of the time a koi rests, sculling its fins; now and
// then it swims slowly to another spot in open water.

import { el, reducedMotion } from '../core/util.js';
import { store } from '../core/store.js';

const NS = 'http://www.w3.org/2000/svg';
const SEG = 22;            // points along one side of the body
// How far a body may bend, nose to tail: a koi turns into a soft C, never a fold
// (Jack, 2026-12-08: "sometimes they ... fold in on themselves").
const BEND = 1.9, STEP_BEND = BEND / SEG;
const TAU = Math.PI * 2;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const wrap = a => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };
const svg = (name, attrs = {}) => { const n = document.createElementNS(NS, name); for (const k in attrs) n.setAttribute(k, attrs[k]); return n; };

// Half-width of the body along its length, as a share of the length (0 = nose).
const halfWidth = t => t < 0.36
  ? 0.105 * Math.sin(Math.min(1, t / 0.36) * Math.PI / 2) ** 0.5 + 0.002
  : 0.016 + 0.089 * (0.5 + 0.5 * Math.cos(Math.PI * (t - 0.36) / 0.64)) ** 0.85;

// Three kinds of koi: where their colour sits along the body (share of length,
// size, which colour). Colours come from css/pond.css so day and night differ.
const KINDS = {
  kohaku: { len: 66, marks: [[0.17, 0.13, 'r'], [0.47, 0.17, 'r'], [0.74, 0.09, 'r']] },
  tancho: { len: 54, marks: [[0.12, 0.085, 'r'], [0.5, 0.05, 'k'], [0.62, 0.04, 'k']] },
  ogon:   { len: 44, marks: [[0.3, 0.12, 'p'], [0.62, 0.09, 'p']] },
};

let uid = 0;

class Koi {
  constructor(pond, kind, x, y) {
    this.pond = pond;
    this.kind = kind;
    this.L = KINDS[kind].len;
    this.x = x; this.y = y;
    this.h = rand(0, TAU);
    this.v = 0;
    this.phase = rand(0, TAU);
    this.fin = rand(0, TAU);
    this.seed = rand(0, 100);
    this.mode = 'rest';
    this.wait = rand(2, 9);
    this.target = null;
    this.pokes = [];
    this.trail = [];
    for (let i = 0; i <= 12; i++) this.trail.push([x - Math.cos(this.h) * i * this.L / 10, y - Math.sin(this.h) * i * this.L / 10]);
    this.build();
  }

  build() {
    const id = 'koi' + (++uid);
    this.g = svg('g', { class: 'koi koi-' + this.kind });
    this.clip = svg('clipPath', { id });
    this.clipPath = svg('path');
    this.clip.append(this.clipPath);
    this.tail = svg('path', { class: 'koi-tail' });
    this.finL = svg('path', { class: 'koi-fin' });
    this.finR = svg('path', { class: 'koi-fin' });
    this.body = svg('path', { class: 'koi-body' });
    this.marks = svg('g', { 'clip-path': `url(#${id})` });
    this.dots = KINDS[this.kind].marks.map(([, , c]) => { const e = svg('ellipse', { fill: `url(#pond-${c})` }); this.marks.append(e); return e; });
    this.edge = svg('path', { class: 'koi-edge' });
    this.back = svg('path', { class: 'koi-back' });
    this.g.append(this.clip, this.tail, this.finL, this.finR, this.body, this.marks, this.back, this.edge);
  }

  // Points down the spine, following the swum path, with the swimming wave added.
  spine() {
    const L = this.L, tr = this.trail, pts = [];
    const amp = this.mode === 'dead' ? L * 0.02 * Math.max(0, 1 - this.die / 0.9) : L * 0.045 * (0.22 + Math.min(1, this.v / 28));
    let i = 0, acc = 0, ax = tr[0][0], ay = tr[0][1];
    for (let n = 0; n <= SEG; n++) {
      const s = n / SEG * L;
      while (i < tr.length - 1) {
        const [bx, by] = tr[i + 1], d = Math.hypot(bx - ax, by - ay);
        if (acc + d >= s) { const f = d ? (s - acc) / d : 0; pts.push([ax + (bx - ax) * f, ay + (by - ay) * f]); break; }
        acc += d; ax = bx; ay = by; i++;
      }
      if (pts.length <= n) {
        const [px, py] = tr[tr.length - 2] || [ax + 1, ay], dx = ax - px, dy = ay - py, d = Math.hypot(dx, dy) || 1;
        pts.push([ax + dx / d * (s - acc), ay + dy / d * (s - acc)]);
      }
    }
    // the body bends no more than BEND in all, and no more than its share at any one point:
    // where the swum path turns more sharply, the tail swings wide of it instead of folding
    let total = 0;
    for (let n = 1; n < SEG; n++) {
      const a0 = Math.atan2(pts[n][1] - pts[n - 1][1], pts[n][0] - pts[n - 1][0]);
      const a1 = Math.atan2(pts[n + 1][1] - pts[n][1], pts[n + 1][0] - pts[n][0]);
      let d = wrap(a1 - a0);
      const room = Math.max(0, BEND - total);
      d = Math.max(-Math.min(STEP_BEND * 1.6, room), Math.min(Math.min(STEP_BEND * 1.6, room), d));
      total += Math.abs(d);
      const len = L / SEG, a = a0 + d;
      pts[n + 1] = [pts[n][0] + Math.cos(a) * len, pts[n][1] + Math.sin(a) * len];
    }
    // tangents, then the wave along the normal
    const out = pts.map((p, n) => {
      const a = pts[Math.max(0, n - 1)], b = pts[Math.min(SEG, n + 1)];
      const ang = Math.atan2(a[1] - b[1], a[0] - b[0]);       // points toward the head
      const t = n / SEG, off = amp * t ** 1.6 * Math.sin(this.phase - t * 5);
      return [p[0] - Math.sin(ang) * off, p[1] + Math.cos(ang) * off, ang];
    });
    for (let n = 0; n <= SEG; n++) {                            // tangents again, after the wave
      const a = out[Math.max(0, n - 1)], b = out[Math.min(SEG, n + 1)];
      out[n][2] = Math.atan2(a[1] - b[1], a[0] - b[0]);
    }
    return out;
  }

  draw() {
    const L = this.L, sp = this.sp = this.spine();
    const left = [], right = [];
    sp.forEach(([x, y, a], n) => {
      const w = halfWidth(n / SEG) * L * 2;
      const nx = -Math.sin(a) * w, ny = Math.cos(a) * w;
      left.push([x + nx, y + ny]); right.push([x - nx, y - ny]);
    });
    const ring = left.concat(right.reverse());
    let d = `M${ring[0][0].toFixed(1)} ${ring[0][1].toFixed(1)}`;
    for (let n = 1; n < ring.length; n++) {
      const [x0, y0] = ring[n - 1], [x1, y1] = ring[n];
      d += `Q${x0.toFixed(1)} ${y0.toFixed(1)} ${((x0 + x1) / 2).toFixed(1)} ${((y0 + y1) / 2).toFixed(1)}`;
    }
    d += 'Z';
    this.body.setAttribute('d', d);
    this.edge.setAttribute('d', d);
    this.clipPath.setAttribute('d', d);
    // the dorsal fin, seen from above: a soft line down the middle of the back
    const back = sp.slice(Math.round(0.3 * SEG), Math.round(0.68 * SEG) + 1);
    this.back.setAttribute('d', back.map(([x, y], n) => (n ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1)).join(''));

    // Colour marks ride along the spine.
    KINDS[this.kind].marks.forEach(([t, r], i) => {
      const [x, y, a] = sp[Math.round(t * SEG)];
      const e = this.dots[i];
      e.setAttribute('cx', x.toFixed(1)); e.setAttribute('cy', y.toFixed(1));
      e.setAttribute('rx', (r * L * 1.25).toFixed(1)); e.setAttribute('ry', (r * L).toFixed(1));
      e.setAttribute('transform', `rotate(${(a * 180 / Math.PI).toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)})`);
    });

    // Tail: a soft fan from the end of the spine, lagging a little behind the body.
    const [tx, ty, ta] = sp[SEG], [, , tb] = sp[SEG - 3];
    const swish = wrap(ta - tb) * 1.4;
    const tang = ta + Math.PI + swish, k = L / 200;
    this.tail.setAttribute('transform', `translate(${tx.toFixed(1)} ${ty.toFixed(1)}) rotate(${(tang * 180 / Math.PI).toFixed(1)}) scale(${k.toFixed(3)})`);
    this.tail.setAttribute('d', 'M0 0C10-10 22-30 52-34 78-34 80-26 64-16 58-10 58-4 62 0 58 4 58 10 64 16 80 26 78 34 52 34 22 30 10 10 0 0Z');

    // Pectoral fins: slow sculling at rest, tucked in when swimming.
    const [fx, fy, fa] = sp[Math.round(0.27 * SEG)];
    const fw = halfWidth(0.27) * L * 1.6;
    const tuck = Math.min(1, this.v / 24);
    const open = this.mode === 'dead' ? 1.35 : 0.95 - 0.55 * tuck + 0.22 * Math.sin(this.fin) * (1 - tuck * 0.7);   // belly up: fins splayed
    const fin = (el, sgn) => {
      const ang = fa + Math.PI + sgn * open;
      const bx = fx - Math.sin(fa) * fw * sgn, by = fy + Math.cos(fa) * fw * sgn;
      el.setAttribute('transform', `translate(${bx.toFixed(1)} ${by.toFixed(1)}) rotate(${(ang * 180 / Math.PI).toFixed(1)}) scale(${(k * sgn).toFixed(3)} ${k.toFixed(3)})`);
      el.setAttribute('d', 'M0 2C6-10 24-24 40-24 50-24 50-14 42-8 30 0 14 4 0 2Z');
    };
    fin(this.finL, 1);
    fin(this.finR, -1);
  }

  step(dt, time) {
    const P = this.pond;
    if (this.mode === 'dead') {
      // a last twitch, then still, floating belly up and drifting with the water
      this.die += dt;
      const twitch = Math.max(0, 1 - this.die / 0.9);
      this.v += (0 - this.v) * Math.min(1, dt * 2);
      this.phase += dt * 14 * twitch;
      this.h += Math.sin(time * 0.11 + this.seed) * 0.02 * dt;
      this.shift(Math.sin(time * 0.07 + this.seed) * 1.2 * dt, Math.cos(time * 0.05 + this.seed * 2) * 0.8 * dt);
      return;
    }
    if (this.mode === 'feed') {
      const f = this.food;
      if (!f || f.gone) { this.mode = 'rest'; this.wait = rand(0.5, 2); this.food = null; }
      else {
        this.target = [f.x, f.y];
        if (Math.hypot(f.x - this.x, f.y - this.y) < this.L * 0.12 + 5) { P.eat(f, this); this.mode = 'rest'; this.wait = rand(1, 3.5); this.food = null; }
      }
    }
    if (this.mode === 'rest') {
      this.v += (0 - this.v) * Math.min(1, dt * 1.1);
      this.h += Math.sin(time * 0.23 + this.seed) * 0.06 * dt;  // a slow, small drift of the nose
      const [hx, hy] = this.trail[0], [bx, by] = this.trail[Math.min(6, this.trail.length - 1)];
      const body = Math.atan2(hy - by, hx - bx), off = wrap(this.h - body);
      if (Math.abs(off) > 0.35) this.h = body + Math.sign(off) * 0.35;                // never turned across its own body
      this.wait -= dt;
      if (this.wait <= 0) {
        this.mode = 'swim';
        this.cruise = rand(9, 22);
        this.turn = rand(0.5, 1.1);
        this.target = P.spot(this, Math.random() < 0.35 ? 70 : 220);
      }
    } else {
      if (this.mode === 'circle') {
        // the win: swimming round together, each a third of the way round from the next
        const C = this.ring;
        C.a += C.w * dt;
        this.target = [C.x + Math.cos(C.a) * C.r, C.y + Math.sin(C.a) * C.r * 0.8];
        this.cruise = Math.min(75, Math.abs(C.w) * C.r * 1.1 + Math.hypot(this.target[0] - this.x, this.target[1] - this.y) * 0.6);
      }
      const [gx, gy] = this.target;
      const dx = gx - this.x, dy = gy - this.y, dist = Math.hypot(dx, dy);
      // steer around the other koi: away from any body ahead, slowing as it comes close
      const near = this.mode === 'circle' ? { turn: 0, slow: 1, close: 0 } : P.avoid(this);
      const want = Math.atan2(dy, dx) + near.turn;
      const turn = wrap(want - this.h);
      // a koi turns in an arc no tighter than about half its length: slowly when slow
      const [W, H] = P.size(), ex = this.x + Math.cos(this.h) * this.L, ey = this.y + Math.sin(this.h) * this.L;
      const edge = ex < 0 || ex > W || ey > H;                   // heading out of the water: turn as hard as it can
      const most = edge ? this.turn + 0.6 : Math.min(this.turn, 0.12 + this.v / (this.L * 0.45));
      this.h += Math.max(-most * dt, Math.min(most * dt, turn));
      if (near.close > 1.5 && this.mode !== 'circle') {                                    // blocked: go somewhere else, or (come up to a card) stop here
        if (this.mode === 'swim') this.target = P.spot(this, 160);
        else if (dist < this.L * 2.5) this.target = [this.x, this.y];
      }
      // ease off when the turn is sharp, and slow down on arrival
      let v = this.cruise * (1 + 0.22 * Math.sin(time * 0.6 + this.seed)) * (1 - 0.6 * Math.min(1, Math.abs(turn) / 2)) * near.slow;
      const quick = this.mode === 'visit' || this.mode === 'flee' || this.mode === 'feed';
      if (this.mode !== 'circle' && this.mode !== 'feed') v *= Math.min(1, dist / (quick ? 70 : 50));
      this.v += (v - this.v) * Math.min(1, dt * (this.mode === 'flee' ? 4 : quick ? 1.6 : 0.8));
      if (this.mode !== 'circle' && this.mode !== 'feed' && (dist < 5 || (this.mode === 'swim' && Math.random() < dt * 0.04))) {
        // arrived, or simply lost interest on the way
        this.mode = 'rest';
        this.wait = this.after || rand(6, 18);
        this.after = 0;
      }
    }
    this.x += Math.cos(this.h) * this.v * dt;
    this.y += Math.sin(this.h) * this.v * dt;
    this.phase += dt * (1.6 + this.v * 0.32);
    this.fin += dt * (this.mode === 'rest' ? 2.2 : 3.2);
    const [lx, ly] = this.trail[0];
    if (Math.hypot(this.x - lx, this.y - ly) >= 1.2) {
      this.trail.unshift([this.x, this.y]);
      if (this.trail.length > 90) this.trail.length = 90;
    } else {
      // at rest the nose still turns a little; keep the head point at the nose
      this.trail[0] = [this.x, this.y];
    }
  }

  // Moved by the water, whole: nose, body and the path it is following.
  shift(dx, dy) {
    this.x += dx; this.y += dy;
    for (const p of this.trail) { p[0] += dx; p[1] += dy; }
  }

  // Startled by a splash: a quick dart away from it, then rest.
  startle(x, y) {
    const a = Math.atan2(this.y - y, this.x - x) + rand(-0.5, 0.5), d = rand(60, 120);
    this.mode = 'flee';
    this.target = this.pond.inWater(this, this.x + Math.cos(a) * d, this.y + Math.sin(a) * d);
    this.cruise = rand(55, 80);
    this.turn = rand(2.2, 3);
    this.after = rand(2, 5);
  }

  // Curious: comes to see where the water moved, slowly, and stops short of it.
  look(x, y) {
    const a = Math.atan2(this.y - y, this.x - x), d = this.L * rand(0.5, 0.9);
    this.mode = 'visit';
    this.target = this.pond.inWater(this, x + Math.cos(a) * d, y + Math.sin(a) * d);
    this.cruise = rand(18, 30);
    this.turn = rand(0.9, 1.5);
    this.after = rand(3, 8);
  }

  // Goes for food it has noticed.
  hunt(f) {
    this.mode = 'feed';
    this.food = f;
    this.cruise = rand(26, 42);
    this.turn = rand(1.3, 1.9);
  }

  kill(now = false) {
    this.mode = 'dead';
    this.die = now ? 99 : 0;
    this.food = null;
    this.g.classList.add('dead');
  }

  revive() {
    if (this.mode !== 'dead') return;
    this.g.classList.remove('dead');
    this.mode = 'rest';
    this.wait = rand(0.5, 2);
    this.pokes = [];
  }

  get alive() { return this.mode !== 'dead'; }

  // Swims over when a card goes home: from wherever it is, at its own pace.
  visit(x, y) {
    this.mode = 'visit';
    this.target = [x, y];
    this.cruise = rand(30, 55);
    this.turn = rand(1.2, 2.0);
    this.after = rand(4, 10);
  }
}

export class Pond {
  constructor(table) {
    this.table = table;
    const board = table.board;
    this.water = el('div', { class: 'pond-water', 'aria-hidden': 'true' });
    this.top = el('div', { class: 'pond-top', 'aria-hidden': 'true' });
    this.svg = svg('svg', { class: 'pond-koi' });
    this.svg.append(this.defs());
    this.water.append(this.svg);
    board.prepend(this.water);
    board.append(this.top);
    this.still = reducedMotion();
    this.timers = new Set();
    this.dead = false;
    this.last = 0;
    this.lastVisitor = null;
    this.chance = rand(0.2, 0.5);
    const [W, H] = this.size();
    this.koi = ['kohaku', 'tancho', 'ogon'].map((k, i) =>
      new Koi(this, k, rand(0.15, 0.85) * W, (0.6 + i * 0.12) * H));
    this.koi.forEach(k => { this.svg.append(k.g); k.draw(); });
    // food floats on the surface, over the koi
    this.feed = svg('g', { class: 'pond-food' });
    this.svg.append(this.feed);
    this.food = [];
    // koi that died in an earlier game are still dead
    const dead = new Set(store.get('pond:dead', []));
    for (const k of this.koi) if (dead.has(k.kind)) { k.kill(true); k.draw(); }
    this.frame = this.frame.bind(this);
    if (!this.still) {
      this.raf = requestAnimationFrame(this.frame);
      this.later(() => this.drip(), rand(4000, 8000));
    }
  }

  defs() {
    const d = svg('defs');
    for (const [id, cls] of [['pond-r', 'r'], ['pond-k', 'k'], ['pond-p', 'p']]) {
      const g = svg('radialGradient', { id });
      g.append(svg('stop', { offset: '0', class: 'm-' + cls }), svg('stop', { offset: '.6', class: 'm-' + cls + ' mid' }), svg('stop', { offset: '1', class: 'm-' + cls + ' out' }));
      d.append(g);
    }
    return d;
  }

  destroy() {
    this.dead = true;
    cancelAnimationFrame(this.raf);
    for (const t of this.timers) clearTimeout(t);
    this.water.remove();
    this.top.remove();
  }

  later(fn, ms) {
    const t = setTimeout(() => { this.timers.delete(t); if (!this.dead) fn(); }, ms);
    this.timers.add(t);
  }

  size() { const s = this.table.stage; return [s.clientWidth || 390, s.clientHeight || 700]; }

  // Top of the open water: just below the lowest card on the table.
  openTop() {
    const [, H] = this.size(), L = this.table.L;
    let low = H * 0.45;
    if (L) for (const c of this.table.cards.values()) low = Math.max(low, c.y + L.ch);
    return Math.min(low + 24, H * 0.82);
  }

  // Points down another koi's body, with how wide it is there (from its last drawn shape).
  static body(o) {
    const sp = o.sp || o.spine(), out = [];
    for (let n = 0; n <= SEG; n += 2) out.push([sp[n][0], sp[n][1], halfWidth(n / SEG) * o.L * 2]);
    return out;
  }

  // Which way to steer, and how much to slow, to keep clear of the other koi: points just
  // ahead of the nose are kept a body's width from every other body.
  avoid(k) {
    const c = Math.cos(k.h), s = Math.sin(k.h), gap = k.L * 0.3 + 10;
    let turn = 0, slow = 1;
    for (const o of this.koi) {
      if (o === k) continue;
      for (const [qx, qy, r] of Pond.body(o)) for (const [f, w] of [[0.15, 1], [0.6, 0.8], [1.1, 0.5]]) {
        const px = k.x + c * k.L * f, py = k.y + s * k.L * f, d = Math.hypot(qx - px, qy - py) - r, reach = gap * 2.2;
        if (d >= reach) continue;
        const push = w * (1 - Math.max(0, d) / reach);
        const side = c * (qy - k.y) - s * (qx - k.x);                // which side of the nose it lies
        turn += (side >= 0 ? -1 : 1) * push * 1.4;
        slow = Math.min(slow, 0.35 + 0.65 * Math.max(0, d) / reach);
      }
    }
    turn = Math.max(-1.4, Math.min(1.4, turn));
    k.blocked = slow < 0.5 ? (k.blocked || 0) + 1 / 30 : 0;
    return { turn, slow, close: k.blocked };
  }

  // Where two koi still touch (one turned its tail into another, or swam up beside one at
  // rest), the water eases them apart: each drifts a little away from the other, whole,
  // a few pixels a frame, until there is clear water between them.
  settle() {
    const bodies = this.koi.map(k => { k.sp = k.spine(); return Pond.body(k); });
    for (let i = 0; i < this.koi.length; i++) for (let j = i + 1; j < this.koi.length; j++) {
      let px = 0, py = 0, deep = 0;
      for (const [ax, ay, ar] of bodies[i]) for (const [bx, by, br] of bodies[j]) {
        const dx = ax - bx, dy = ay - by, d = Math.hypot(dx, dy) || 0.001, over = ar + br + 3 - d;
        if (over > deep) { deep = over; px = dx / d; py = dy / d; }
      }
      if (deep <= 0) continue;
      // gently (at most about 45 pixels a second), and never out of the water: one at an
      // edge stays put and the other moves for both
      const m = Math.min(deep * 0.2, 1.5), a = this.koi[i], b = this.koi[j];
      const fa = this.room(a, px, py), fb = this.room(b, -px, -py), wa = fa === fb ? 1 : fa ? 2 : 0, wb = fa === fb ? 1 : fb ? 2 : 0;
      a.shift(px * m * wa, py * m * wa); b.shift(-px * m * wb, -py * m * wb);
    }
  }

  // Whether a koi may be moved this way without leaving the water.
  room(k, dx, dy) {
    const [W, H] = this.size(), m = k.L * 0.4, x = k.x + dx * 4, y = k.y + dy * 4;
    return x > m && x < W - m && y < H - m * 0.5 && y > this.openTop() - k.L * 0.5;
  }

  // Somewhere in open water, within `reach` of the koi, away from the edges.
  spot(k, reach) {
    const [W, H] = this.size(), top = this.openTop(), m = k.L * 0.6;
    for (let i = 0; i < 8; i++) {
      const a = rand(0, TAU), r = rand(reach * 0.3, reach);
      const x = k.x + Math.cos(a) * r, y = k.y + Math.sin(a) * r;
      const near = this.koi && this.koi.some(o => o !== k && (Math.hypot(o.x - x, o.y - y) < (o.L + k.L) * 0.8 || (o.mode !== 'rest' && o.target && Math.hypot(o.target[0] - x, o.target[1] - y) < (o.L + k.L) * 0.8)));
      if (x > m && x < W - m && y > top && y < H - m * 0.6 && !near) return [x, y];
    }
    return [rand(m, W - m), rand(top, Math.max(top + 1, H - m))];
  }

  frame(now) {
    if (this.dead) return;
    this.raf = requestAnimationFrame(this.frame);
    if (now - this.last < 30) return;                       // about 30 frames a second is plenty
    const dt = Math.min(0.06, (now - (this.last || now)) / 1000);
    this.last = now;
    this.tend(dt);
    for (const k of this.koi) k.step(dt, now / 1000);
    this.settle();
    for (const k of this.koi) k.draw();
  }

  ring(layer, x, y, cls = '') {
    if (this.still) return;
    const r = el('div', { class: 'ring ' + cls });
    r.style.left = x + 'px'; r.style.top = y + 'px';
    layer.append(r);
    r.addEventListener('animationend', () => r.remove(), { once: true });
  }

  drip() {
    const [W, H] = this.size(), top = this.openTop();
    if (!document.hidden) this.ring(this.water, rand(0.1, 0.9) * W, rand(top, H - 20), 'faint');
    this.later(() => this.drip(), rand(7000, 14000));
  }

  // A card has just landed. `to` is the pile it went to.
  moved(id, to) {
    if (this.dead || this.still) return;
    this.later(() => {
      const t = this.table, L = t.L;
      if (!L) return;
      let x, y;
      const c = id == null ? null : t.cards.get(id);
      if (c) { x = c.x + L.cw / 2; y = c.y + L.ch / 2; }
      else if (L.piles[to]) { x = L.piles[to].x + L.cw / 2; y = L.piles[to].y + L.ch / 2; }
      else return;
      this.ring(this.top, x, y);
      if (to && to[0] === 'f') this.visit(x);
    }, 70);
  }

  // A card was lifted off the water: a ring spreads from where it lay.
  lifted(c) {
    const L = this.table.L;
    if (this.dead || this.still || !L || !c) return;
    this.ring(this.top, c.x + L.cw / 2, c.y + L.ch * 0.55, 'lift');
  }

  // ---- the mini game ----

  // A point a koi may swim to, kept in open water.
  inWater(k, x, y) {
    const [W, H] = this.size(), m = k.L * 0.5, top = this.openTop();
    return [Math.max(m, Math.min(W - m, x)), Math.max(top, Math.min(H - m * 0.6, y))];
  }

  // The koi at a point, if any (its body, a little generously).
  koiAt(x, y) {
    let best = null, bd = 1e9;
    for (const k of this.koi) for (const [qx, qy, r] of Pond.body(k)) {
      const d = Math.hypot(qx - x, qy - y) - r - 6;
      if (d < 0 && d < bd) { bd = d; best = k; }
    }
    return best;
  }

  // A tap on open water, in page coordinates.
  tapAt(cx, cy) {
    if (this.dead || this.still) return;
    const b = this.water.getBoundingClientRect(), x = cx - b.left, y = cy - b.top, now = performance.now() / 1000;
    this.ring(this.water, x, y);
    const hit = this.koiAt(x, y);
    if (hit) {
      if (!hit.alive) { hit.shift(rand(-2, 2), rand(-2, 2)); return; }           // a dead koi only bobs
      // three quick taps on the same koi, within two seconds: too hard, and it dies
      hit.pokes = hit.pokes.filter(t => now - t < 2).concat(now);
      if (hit.pokes.length >= 3) { hit.kill(); this.remember(); return; }
      hit.startle(x, y);
      return;
    }
    // now and then the tap drops food: a few pellets, scattered a little
    const fed = Math.random() < this.chance;
    this.chance = rand(0.2, 0.5);
    if (fed) for (let i = 0, n = 1 + Math.floor(Math.random() * 3); i < n; i++) this.drop(x + rand(-9, 9), y + rand(-7, 7));
    for (const k of this.koi) {
      if (!k.alive || k.mode === 'circle') continue;
      const d = Math.hypot(k.x - x, k.y - y);
      if (d < k.L * 0.9) k.startle(x, y);                                       // too close: a splash beside it
      else if (!fed && d < 220 && k.mode !== 'feed' && Math.random() < 0.55) k.look(x, y);
    }
  }

  drop(x, y) {
    const r = rand(3, 4.2), dot = svg('circle', { class: 'pellet', cx: x.toFixed(1), cy: y.toFixed(1), r: r.toFixed(1) });
    this.feed.append(dot);
    this.food.push({ x, y, r, el: dot, age: 0, float: rand(1.6, 3.6), sink: rand(2.6, 3.8), vx: rand(-2, 2), vy: rand(-1.5, 1.5), gone: false });
  }

  // Food drifts, then sinks and fades; hungry koi notice it and go for it.
  tend(dt) {
    for (const f of this.food) {
      f.age += dt; f.x += f.vx * dt; f.y += f.vy * dt;
      const s = Math.max(0, (f.age - f.float) / f.sink);
      if (s >= 1) { f.gone = true; f.el.remove(); continue; }
      f.el.setAttribute('cx', f.x.toFixed(1)); f.el.setAttribute('cy', f.y.toFixed(1));
      f.el.setAttribute('r', (f.r * (1 - 0.45 * s)).toFixed(2));
      f.el.style.opacity = (1 - s * 0.9).toFixed(2);
      f.depth = s;
    }
    this.food = this.food.filter(f => !f.gone);
    if (!this.food.length) return;
    for (const k of this.koi) {
      if (!k.alive || k.mode === 'feed' || k.mode === 'circle' || k.mode === 'flee') continue;
      let best = null, bd = 1e9;
      for (const f of this.food) {
        const d = Math.hypot(f.x - k.x, f.y - k.y), sense = 300 * (1 - 0.6 * (f.depth || 0));
        const taken = this.koi.some(o => o !== k && o.food === f && Math.hypot(f.x - o.x, f.y - o.y) < d);
        if (d < sense && d < bd && !taken) { bd = d; best = f; }
      }
      if (best && Math.random() < dt * 2.5) k.hunt(best);                     // a moment to notice it
    }
  }

  eat(f, k) {
    f.gone = true; f.el.remove();
    this.ring(this.water, f.x, f.y, 'faint');
  }

  // Keeps which koi are dead, from game to game.
  remember() { store.set('pond:dead', this.koi.filter(k => !k.alive).map(k => k.kind)); }

  // A lost game: every koi dies, one after another, within a couple of seconds.
  lose() {
    if (this.dead) return;
    const live = this.koi.filter(k => k.alive);
    live.forEach((k, i) => this.later(() => { if (k.alive) { k.kill(); this.remember(); } }, 300 + i * rand(350, 650) + rand(0, 250)));
    if (this.still) { for (const k of live) k.kill(true); this.remember(); }
  }

  // A won game (Jack picked "the win moment", 2026-12-08). Timed to the Pond Score's own win
  // (scores/quiet.js), which starts 0.3 s in: while its run climbs "the way home", the
  // three koi gather in the middle of the open water; on the home chord (about 2 s) a wide
  // ring opens there, the four kings drift down from the homes onto the water around the
  // koi, each with a small ring, and the rest of each home dissolves like ink into water;
  // the koi swim round together while the theme comes back (about 3.6 s, a second ring),
  // the kings float a while and sink, and the koi scatter. `order`: the cards, in the order they leave. Returns { stop(), wait } (wait:
  // when the "You won!" sheet may come up, in ms).
  celebrate(order) {
    const L = this.table.L;
    // a win brings dead koi back: they right themselves and join the others
    if (!this.dead && this.koi.some(k => !k.alive)) { for (const k of this.koi) { k.revive(); k.draw(); } this.remember(); }
    if (this.dead || this.still || !L) return null;
    const [W, H] = this.size(), top = this.openTop();
    const cx = W / 2, cy = top + (H - top) * 0.45, r = Math.min(W * 0.17, (H - top) * 0.22);
    const dir = Math.random() < 0.5 ? 1 : -1, w = dir * 0.75, start = Math.atan2(this.koi[0].y - cy, this.koi[0].x - cx);
    this.koi.forEach((k, i) => { k.mode = 'circle'; k.turn = 1.6; k.ring = { x: cx, y: cy, r, w, a: start + i * TAU / 3 * dir * -1 }; });
    const anims = [];
    this.later(() => this.ring(this.water, cx, cy, 'win'), 1900);
    this.later(() => this.ring(this.water, cx, cy, 'win'), 3600);
    // the four kings (the last card on each home) drift down onto the water, one to each
    // side of the koi; the rest of each home dissolves where it lies, like ink into water
    const kings = order.slice(0, 4), rest = order.slice(4);
    const spots = [-2.5, -0.65, 0.65, 2.5].sort(() => Math.random() - 0.5);
    kings.forEach((id, i) => this.later(() => {
      const c = this.table.cards.get(id);
      if (!c) return;
      const a = spots[i] + rand(-0.15, 0.15) + Math.PI / 2, d = r * rand(2.1, 2.35);
      const tx = Math.max(4, Math.min(W - L.cw * 0.8, cx + Math.cos(a) * d * 1.15 - L.cw * 0.4));
      const ty = Math.max(top - L.ch * 0.2, Math.min(H - L.ch * 0.8, cy + Math.sin(a) * d * 0.7 - L.ch * 0.4));
      const turn = rand(-28, 28), from = `translate3d(${c.x}px,${c.y}px,0)`;
      const mid = `translate3d(${(c.x + tx) / 2}px,${Math.min(c.y, ty) - 22}px,0) rotate(${turn * 0.6}deg) scale(.9)`;
      const land = `translate3d(${tx}px,${ty}px,0) rotate(${turn}deg) scale(.8)`, bob = `translate3d(${tx}px,${ty + 3}px,0) rotate(${turn + 3}deg) scale(.79)`;
      const drift = c.el.animate([{ transform: from }, { transform: mid, offset: 0.45 }, { transform: land }], { duration: 1500, easing: 'cubic-bezier(.3,.1,.3,1)', fill: 'forwards' });
      anims.push(drift);
      drift.onfinish = () => {
        if (this.dead) return;
        this.ring(this.water, tx + L.cw * 0.4, ty + L.ch * 0.4);
        // floats a while, rocking on the ring it made, then slowly sinks
        anims.push(c.el.animate([{ transform: land, opacity: 1, filter: 'blur(0)' }, { transform: bob, opacity: 1, filter: 'blur(0)', offset: 0.55 },
          { transform: land.replace('scale(.8)', 'scale(.74)'), opacity: 0, filter: 'blur(3px)' }], { duration: 6500, easing: 'ease-in-out', fill: 'forwards' }));
      };
    }, 1700 + i * 260));
    rest.forEach((id, i) => this.later(() => {
      const c = this.table.cards.get(id);
      if (c) anims.push(c.el.animate([{ opacity: 1, filter: 'blur(0)' }, { opacity: 0, filter: 'blur(4px)' }], { duration: 900, easing: 'ease-out', fill: 'forwards' }));
    }, 2000 + Math.floor(i / 4) * 160));
    this.later(() => this.scatter(), 8000);
    return {
      wait: 6500,
      stop: () => {
        for (const a of anims) a.cancel();
        if (!this.dead) this.scatter();
      },
    };
  }

  // After the win: the koi go their own ways.
  scatter() {
    for (const k of this.koi) if (k.mode === 'circle') { k.mode = 'swim'; k.cruise = rand(14, 24); k.turn = rand(0.6, 1.1); k.target = this.spot(k, 200); }
  }

  // One koi comes up: not always the same one, not always the same way, and it
  // stops somewhere a little different each time, under or near that column.
  visit(x) {
    const [W, H] = this.size(), top = this.openTop();
    const pool = this.koi.filter(k => k !== this.lastVisitor && k.alive && k.mode !== 'feed');
    if (!pool.length) return;
    // usually the nearest of the others, sometimes any of them
    pool.sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x));
    const k = Math.random() < 0.6 ? pool[0] : pick(pool);
    this.lastVisitor = k;
    const m = k.L * 0.6;
    // somewhere clear of the others, where they are and where they are going
    const taken = (tx, ty) => this.koi.some(o => o !== k && (Math.hypot(o.x - tx, o.y - ty) < (o.L + k.L) * 0.9
      || (o.mode !== 'rest' && o.target && Math.hypot(o.target[0] - tx, o.target[1] - ty) < (o.L + k.L) * 0.9)));
    let tx, ty, tries = 0;
    do {
      tx = Math.max(m, Math.min(W - m, x + rand(-50, 50) * (1 + tries * 0.3)));
      ty = Math.max(top, Math.min(H - m, top + rand(0.05, 0.75) * (H - top)));
    } while (taken(tx, ty) && ++tries < 10);
    k.visit(tx, ty);
  }
}
