// The pond behind Klondike: three koi under the cards, ripples that spread from
// each move, and one koi that comes up when a card goes home. It holds still for
// reduced motion.
//
// A small game of its own (Jack, 2026-12-08: "essentially, this is like a mini game in
// klondike"): a tap on open water makes a ripple and now and then drops food (a small
// handful each deal), which floats a moment and then sinks; koi startle at a splash close
// by, come to look at one further off, and swim up to eat food, floating or sinking. Tapped
// too hard, a koi dies and rolls belly up: three quick taps on it, or, where the device can
// feel pressure (an App Store build, a pen), three hard presses. Dead koi come back one at a
// time every few minutes, and all at once on a win, a reload, or a new deal. A lost game
// kills them all, one of five ways; a won game is one of five scenes.
//
// Jack's ideas list, all here: a koi shows Hint (it swims under the card to move, facing
// where it goes); koi grow with what they eat; they learn where you tap and keep near it;
// a long pause brings rain; a win streak of three or more brings blossom petals; a koi
// follows a card you carry. And the hidden ones: tap the moon's reflection (at night)
// seven times for a ghost koi; every 52nd pellet eaten brings a golden koi; draw a circle
// on the water and the koi swim it; now and then a turtle comes up for a look; press and
// hold a koi for its name and age; a dragonfly lands on the king of hearts if it lies
// untouched a minute.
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
  kohaku: { len: 66, name: 'Hana', marks: [[0.17, 0.13, 'r'], [0.47, 0.17, 'r'], [0.74, 0.09, 'r']] },
  tancho: { len: 54, name: 'Yuki', marks: [[0.12, 0.085, 'r'], [0.5, 0.05, 'k'], [0.62, 0.04, 'k']] },
  ogon:   { len: 44, name: 'Kin', marks: [[0.3, 0.12, 'p'], [0.62, 0.09, 'p']] },
  // visitors: they cannot be hurt, and do not stay
  ghost:  { len: 58, name: 'Tsuki', marks: [] },
  golden: { len: 62, name: 'Taiyo', marks: [[0.3, 0.12, 'p'], [0.6, 0.1, 'p']] },
};
const HOME = ['kohaku', 'tancho', 'ogon'];
const WINS = ['circle', 'leap', 'lotus', 'lanterns', 'spiral'];
const LOSSES = ['still', 'ink', 'rain', 'slow', 'fog'];
const KING_OF_HEARTS = 50;                 // (13 - 1) * 4 + hearts

// What lasts only while the app is open: a ghost koi, once called up.
const session = { ghost: false };

let uid = 0;

class Koi {
  constructor(pond, kind, x, y, visitor = false) {
    this.pond = pond;
    this.kind = kind;
    this.visitor = visitor;
    this.base = this.L = KINDS[kind].len;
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
    this.g = svg('g', { class: 'koi koi-' + this.kind + (this.visitor ? ' visitor' : '') });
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

    // a leap: seen from above, the koi grows as it rises toward the eye, and comes down
    if (this.leap) {
      const p = Math.min(1, this.leap.t / this.leap.dur), [mx, my] = sp[Math.round(SEG * 0.4)], s = 1 + 0.42 * Math.sin(Math.PI * p);
      this.g.setAttribute('transform', `translate(${mx.toFixed(1)} ${my.toFixed(1)}) scale(${s.toFixed(3)}) translate(${(-mx).toFixed(1)} ${(-my).toFixed(1)})`);
      this.lifted = true;
    } else if (this.lifted) { this.g.removeAttribute('transform'); this.lifted = false; }
  }

  // Grows a little with all it has eaten, up to a third longer (Jack's "koi grow").
  grow(fed) { this.L = this.base * (1 + Math.min(0.3, fed / 300)); }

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
        // eats what is at its mouth, or just ahead of it: a koi sucks food in from a little way
        // off, so it does not circle a pellet it cannot quite turn onto
        const fd = Math.hypot(f.x - this.x, f.y - this.y), ahead = Math.abs(wrap(Math.atan2(f.y - this.y, f.x - this.x) - this.h)) < 1.1;
        if (fd < this.L * 0.12 + 5 || (ahead && fd < this.L * 0.32 + 6)) { P.eat(f, this); this.mode = 'rest'; this.wait = rand(1, 3.5); this.food = null; }
      }
    }
    if (this.leap) {
      this.leap.t += dt;
      if (this.leap.t >= this.leap.dur) { this.leap = null; P.splash(this); }
    }
    if (this.mode === 'follow') {
      // keeps under a card being carried, or behind the koi ahead in a line
      const d = Math.hypot(this.target[0] - this.x, this.target[1] - this.y);
      this.cruise = Math.min(80, 10 + d * 0.55);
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
        this.target = P.wander(this, Math.random() < 0.35 ? 70 : 220);
      }
    } else {
      if (this.mode === 'circle') {
        // the win: swimming round together, each a third of the way round from the next
        const C = this.ring;
        C.a += C.w * dt;
        C.r += (C.grow || 0) * dt;
        this.target = [C.x + Math.cos(C.a) * C.r, C.y + Math.sin(C.a) * C.r * (C.sy || 0.8)];
        this.cruise = Math.min(75, Math.abs(C.w) * C.r * 1.1 + Math.hypot(this.target[0] - this.x, this.target[1] - this.y) * 0.6);
      }
      const [gx, gy] = this.target;
      const dx = gx - this.x, dy = gy - this.y, dist = Math.hypot(dx, dy);
      // steer around the other koi: away from any body ahead, slowing as it comes close
      let near = this.mode === 'circle' ? { turn: 0, slow: 1, close: 0 } : P.avoid(this);
      if (this.guide) near = { turn: near.turn * 0.5, slow: Math.max(0.75, near.slow), close: 0 };   // showing Hint: it goes, and the others make room
      const want = Math.atan2(dy, dx) + near.turn;
      const turn = wrap(want - this.h);
      // a koi turns in an arc no tighter than about half its length: slowly when slow
      const [W, H] = P.size(), ex = this.x + Math.cos(this.h) * this.L, ey = this.y + Math.sin(this.h) * this.L;
      const edge = this.mode !== 'leave' && (ex < 0 || ex > W || ey > H);                   // heading out of the water: turn as hard as it can
      const most = edge ? this.turn + 0.6 : Math.min(this.turn, 0.12 + this.v / (this.L * 0.45));
      this.h += Math.max(-most * dt, Math.min(most * dt, turn));
      if (near.close > 1.5 && !this.guide && this.mode !== 'circle' && this.mode !== 'follow' && this.mode !== 'leave') {                                    // blocked: go somewhere else, or (come up to a card) stop here
        if (this.mode === 'swim') this.target = P.spot(this, 160);
        else if (dist < this.L * 2.5) this.target = [this.x, this.y];
      }
      // ease off when the turn is sharp, and slow down on arrival
      let v = this.cruise * (1 + 0.22 * Math.sin(time * 0.6 + this.seed)) * (1 - 0.6 * Math.min(1, Math.abs(turn) / 2)) * near.slow;
      const quick = this.mode === 'visit' || this.mode === 'flee' || this.mode === 'feed' || this.mode === 'follow';
      const going = this.mode === 'circle' || this.mode === 'feed' || this.mode === 'leave';
      const via = this.path && this.path.length;
      if (!going && !via) v *= Math.min(1, dist / (quick ? 70 : 50));
      this.v += (v - this.v) * Math.min(1, dt * (this.mode === 'flee' ? 4 : quick ? 1.6 : 0.8));
      if (via && dist < 16) this.target = this.path.shift();            // on to the next point of its way
      else if (!going && this.mode !== 'follow' && (dist < (this.guide ? 12 : 5) || (this.mode === 'swim' && Math.random() < dt * 0.04))) {
        // arrived, or simply lost interest on the way
        this.mode = 'rest';
        this.guide = false;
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
    this.path = null; this.guide = false;
    this.target = this.pond.inWater(this, this.x + Math.cos(a) * d, this.y + Math.sin(a) * d);
    this.cruise = rand(55, 80);
    this.turn = rand(2.2, 3);
    this.after = rand(2, 5);
  }

  // Curious: comes to see where the water moved, slowly, and stops short of it.
  look(x, y) {
    const a = Math.atan2(this.y - y, this.x - x), d = this.L * rand(0.5, 0.9);
    this.mode = 'visit';
    this.path = null;
    this.target = this.pond.inWater(this, x + Math.cos(a) * d, y + Math.sin(a) * d);
    this.cruise = rand(18, 30);
    this.turn = rand(0.9, 1.5);
    this.after = rand(3, 8);
  }

  // Goes for food it has noticed.
  hunt(f) {
    this.mode = 'feed';
    this.path = null;
    this.food = f;
    this.cruise = rand(26, 42);
    this.turn = rand(1.3, 1.9);
  }

  kill(now = false) {
    if (this.visitor) return;
    this.mode = 'dead';
    this.path = null; this.leap = null;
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
    this.path = null;
    this.guide = false;
    this.target = [x, y];
    this.cruise = rand(30, 55);
    this.turn = rand(1.2, 2.0);
    this.after = rand(4, 10);
  }
}

export class Pond {
  constructor(table, game = null) {
    this.table = table;
    this.game = game;
    const board = table.board;
    this.water = el('div', { class: 'pond-water', 'aria-hidden': 'true' });
    this.top = el('div', { class: 'pond-top', 'aria-hidden': 'true' });
    this.moon = el('div', { class: 'pond-moon' });
    this.svg = svg('svg', { class: 'pond-koi' });
    this.svg.append(this.defs());
    this.under = svg('g', { class: 'pond-under' });              // the turtle swims below the koi
    this.svg.append(this.under);
    this.water.append(this.moon, this.svg);
    board.prepend(this.water);
    board.append(this.top);
    this.still = reducedMotion();
    this.timers = new Set();
    this.dead = false;
    this.last = 0;
    this.lastVisitor = null;
    this.chance = rand(0.2, 0.5);
    this.pellets = 10;
    this.acts = [];                     // things that run each frame: petals, lotus, lanterns, the turtle
    this.feel = new Set();              // pressure readings seen: real ones vary
    this.idleAt = performance.now();
    this.moonTaps = [];
    this.ages = store.get('pond:age', {});
    this.fed = store.get('pond:fed', {});
    this.home = store.get('pond:spot', null);
    const [W, H] = this.size();
    this.koi = HOME.map((k, i) => new Koi(this, k, rand(0.15, 0.85) * W, (0.6 + i * 0.12) * H));
    for (const k of this.koi) { k.grow(this.fed[k.kind] || 0); this.svg.append(k.g); k.draw(); }
    // food floats on the surface, over the koi; petals, flowers and lanterns over that
    this.feed = svg('g', { class: 'pond-food' });
    this.over = svg('g', { class: 'pond-over' });
    this.svg.append(this.feed, this.over);
    this.food = [];
    // koi come back on a reload, as on a win or a new deal (Jack, 2026-12-08: "koi should
    // revive one at a time, every few minutes and on wins, reloads, and new deals")
    if (store.get('pond:dead', []).length) { for (const k of HOME) this.ages[k] = store.get('pond:dead', []).includes(k) ? 0 : this.ages[k]; store.set('pond:age', this.ages); store.set('pond:dead', []); }
    if (session.ghost && !this.still) this.ghost(false);
    // any touch anywhere on the table ends a pause (and the rain with it)
    this.woke = () => this.wake();
    board.addEventListener('pointerdown', this.woke, true);
    this.frame = this.frame.bind(this);
    if (!this.still) {
      this.raf = requestAnimationFrame(this.frame);
      this.later(() => this.drip(), rand(4000, 8000));
      this.later(() => this.tick(), 1000);
    }
    this.reviveLater();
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
    this.table.board.removeEventListener('pointerdown', this.woke, true);
    if (this.pressing) this.pressing.end();
    this.water.remove();
    this.top.remove();
  }

  later(fn, ms) {
    const t = setTimeout(() => { this.timers.delete(t); if (!this.dead) fn(); }, ms);
    this.timers.add(t);
    return t;
  }

  size() { const s = this.table.stage; return [s.clientWidth || 390, s.clientHeight || 700]; }

  // Top of the open water: just below the lowest card on the table.
  openTop() {
    const [, H] = this.size(), L = this.table.L;
    let low = H * 0.45;
    if (L) for (const c of this.table.cards.values()) low = Math.max(low, c.y + L.ch);
    return Math.min(low + 24, H * 0.82);
  }

  night() { return !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches); }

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
      const a = this.koi[i], b = this.koi[j];
      if (a.leap || b.leap) continue;                                     // one is in the air
      let px = 0, py = 0, deep = 0;
      for (const [ax, ay, ar] of bodies[i]) for (const [bx, by, br] of bodies[j]) {
        const dx = ax - bx, dy = ay - by, d = Math.hypot(dx, dy) || 0.001, over = ar + br + 3 - d;
        if (over > deep) { deep = over; px = dx / d; py = dy / d; }
      }
      if (deep <= 0) continue;
      // gently (at most about 45 pixels a second), and never out of the water: one at an
      // edge stays put and the other moves for both
      const m = Math.min(deep * 0.2, 1.5);
      const fa = this.room(a, px, py) && !a.guide, fb = this.room(b, -px, -py) && !b.guide, wa = fa === fb ? 1 : fa ? 2 : 0, wb = fa === fb ? 1 : fb ? 2 : 0;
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
      if (x > m && x < W - m && y > top && y < H - m * 0.6 && !this.crowded(k, x, y)) return [x, y];
    }
    return [rand(m, W - m), rand(top, Math.max(top + 1, H - m))];
  }

  crowded(k, x, y, f = 0.8) {
    return this.koi.some(o => o !== k && (Math.hypot(o.x - x, o.y - y) < (o.L + k.L) * f || (o.mode !== 'rest' && o.target && Math.hypot(o.target[0] - x, o.target[1] - y) < (o.L + k.L) * f)));
  }

  // Where a koi goes when it simply swims: mostly anywhere, but now and then back to where
  // you usually tap, once it has learned that (Jack's "they learn your spot").
  wander(k, reach) {
    const S = this.home;
    if (S && S.n >= 5 && !k.visitor && Math.random() < 0.3) {
      const [W, H] = this.size(), top = this.openTop();
      const x = S.x * W + rand(-45, 45), y = top + S.y * (H - top) + rand(-35, 35);
      if (!this.crowded(k, x, y)) return this.inWater(k, x, y);
    }
    return this.spot(k, reach);
  }

  // Remembers where taps land, as a slowly moving average.
  learn(x, y) {
    const [W, H] = this.size(), top = this.openTop();
    if (y < top) return;
    const sx = x / W, sy = (y - top) / Math.max(1, H - top), S = this.home || { x: sx, y: sy, n: 0 };
    const w = S.n ? 0.15 : 1;
    this.home = { x: S.x + (sx - S.x) * w, y: S.y + (sy - S.y) * w, n: Math.min(99, S.n + 1) };
    store.set('pond:spot', this.home);
  }

  frame(now) {
    if (this.dead) return;
    this.raf = requestAnimationFrame(this.frame);
    if (now - this.last < 30) return;                       // about 30 frames a second is plenty
    const dt = Math.min(0.06, (now - (this.last || now)) / 1000);
    this.last = now;
    this.tend(dt);
    this.acts = this.acts.filter(a => a(dt, now / 1000) !== false);
    for (const k of this.koi) k.step(dt, now / 1000);
    this.settle();
    for (const k of this.koi) k.draw();
    // a visitor on its way out is gone once it is past the edge
    const [W] = this.size();
    for (const k of this.koi.slice()) if (k.mode === 'leave' && (k.x < -k.L * 1.5 || k.x > W + k.L * 1.5)) this.part(k);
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

  // Once a second: the moon's place, rain after a long pause, petals on a streak, and the
  // dragonfly.
  tick() {
    this.later(() => this.tick(), 1000);
    const now = performance.now(), [W, H] = this.size();
    this.moon.style.left = (W * 0.78) + 'px'; this.moon.style.top = (H - 64) + 'px';
    if (document.hidden) return;
    if (!this.raining && !this.ending && now - this.idleAt > 40000) this.rain();
    if ((this.streak || 0) >= 3 && Math.random() < 1 / 25) this.petal();
    this.watchKing(now);
  }

  // ---- what the cards do to the water ----

  // A card has just landed. `to` is the pile it went to.
  moved(id, to) {
    this.wake();
    if (id === KING_OF_HEARTS) this.flyOff();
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
    this.wake();
    const L = this.table.L;
    if (this.dead || this.still || !L || !c) return;
    this.ring(this.top, c.x + L.cw / 2, c.y + L.ch * 0.55, 'lift');
  }

  // A card being carried (dx, dy from where it lay), or null when it is let go. Now and
  // then the nearest koi follows it, keeping under it in the open water.
  carried(c, dx = 0, dy = 0) {
    const L = this.table.L;
    if (!c) {
      const k = this.follower;
      this.follower = undefined;
      if (k && k.mode === 'follow') { k.mode = 'rest'; k.wait = rand(1.5, 4); }
      return;
    }
    if (c.id === KING_OF_HEARTS || (this.fly && this.fly.card === c)) this.flyOff();
    if (this.dead || this.still || !L) return;
    if (this.follower === undefined) {
      const x = c.x + dx + L.cw / 2;
      const pool = this.koi.filter(k => k.alive && !this.busy(k));
      pool.sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x));
      this.follower = Math.random() < 0.65 && pool[0] || null;
      if (this.follower) { const k = this.follower; k.mode = 'follow'; k.path = null; k.turn = rand(1.6, 2.2); k.target = [k.x, k.y]; }
    }
    const k = this.follower;
    if (k && k.mode === 'follow') k.target = this.inWater(k, c.x + dx + L.cw / 2, Math.max(this.openTop() + k.L * 0.3, c.y + dy + L.ch * 0.8));
  }

  // Busy: in a scene, eating, following, or on its way out.
  busy(k) { return k.mode === 'circle' || k.mode === 'feed' || k.mode === 'follow' || k.mode === 'leave' || !!k.leap; }

  // Hint (Jack's "koi as hints"): the koi nearest the card to move swims to the open water
  // under it and stops facing the place it goes. The ripple hint on the cards stays too,
  // and is all there is when no koi is alive.
  hint(h) {
    const t = this.table, L = t.L;
    if (this.dead || this.still || !L || !h || !h.lift || !h.lift.length || !this.game) return;
    const piles = this.game.state.piles, [pile, index] = h.lift[0], p = piles[pile] || [];
    const v = p[Math.max(0, index)], c = v != null && t.cards.get(v >> 1);
    if (!c) return;
    const sx = c.x + L.cw / 2;
    let tx = sx, ty = 0;
    const a = h.aim && h.aim[0], ap = a && piles[a], tc = ap && ap.length && t.cards.get(ap[ap.length - 1] >> 1);
    if (tc) { tx = tc.x + L.cw / 2; ty = tc.y + L.ch / 2; } else if (a && L.piles[a]) { tx = L.piles[a].x + L.cw / 2; ty = L.piles[a].y + L.ch / 2; }
    const pool = this.koi.filter(k => k.alive && !this.busy(k));
    if (!pool.length) return;
    pool.sort((p1, p2) => Math.abs(p1.x - sx) - Math.abs(p2.x - sx));
    const k = pool[0], [W, H] = this.size(), top = this.openTop();
    const sy = Math.min(H - k.L * 0.4, top + k.L * 0.45), x = Math.max(k.L * 0.5, Math.min(W - k.L * 0.5, sx));
    const dir = Math.atan2(ty - sy, tx - x);
    // come at it from below and a little behind, so it arrives nose up, leaning the way the
    // card goes
    const way = this.inWater(k, x - Math.cos(dir) * k.L * 0.6, sy + k.L * 1.2);
    if (Math.hypot(k.x - x, k.y - sy) < k.L * 2) { k.visit(x, sy); k.path = []; }    // already close: straight there
    else { k.visit(way[0], way[1]); k.path = [[x, sy]]; }
    k.guide = true;                                   // shows the way: it does not give up when others are near
    k.cruise = rand(55, 70);
    k.turn = 2.6;
    k.after = rand(3, 5);
    this.wake();
  }

  // ---- touch: taps, presses, circles ----

  // A press on open water (from CardTable), followed until the finger lifts: a short tap,
  // a long press (a koi says its name), or a path drawn on the water (a circle, the koi
  // swim it).
  press(e) {
    if (this.dead) return;
    const b = this.water.getBoundingClientRect(), board = this.table.board;
    const at = ev => [ev.clientX - b.left, ev.clientY - b.top];
    const P = { id: e.pointerId, pts: [at(e)], len: 0, force: this.force(e), long: false };
    const move = ev => {
      if (ev.pointerId !== P.id) return;
      const f = this.force(ev);
      if (f != null) P.force = Math.max(P.force || 0, f);
      const p = at(ev), q = P.pts[P.pts.length - 1], d = Math.hypot(p[0] - q[0], p[1] - q[1]);
      if (d < 4) return;
      P.len += d; P.pts.push(p);
      if (P.len > 30 && P.pts.length % 3 === 0) this.ring(this.water, p[0], p[1], 'trace');
    };
    const up = ev => {
      if (ev.pointerId !== P.id) return;
      P.end();
      if (ev.type === 'pointercancel' || P.long) return;
      if (P.len < 14) this.tap(P.pts[0][0], P.pts[0][1], P.force);
      else this.traced(P.pts);
    };
    P.end = () => {
      clearTimeout(P.timer); this.timers.delete(P.timer);
      board.removeEventListener('pointermove', move);
      board.removeEventListener('pointerup', up);
      board.removeEventListener('pointercancel', up);
      if (this.pressing === P) this.pressing = null;
    };
    if (this.pressing) this.pressing.end();
    this.pressing = P;
    board.addEventListener('pointermove', move);
    board.addEventListener('pointerup', up);
    board.addEventListener('pointercancel', up);
    P.timer = this.later(() => { if (P.len < 14) { P.long = true; this.held(P.pts[0][0], P.pts[0][1]); } }, 600);
  }

  // How hard a press is, 0 to 1, where the device can tell; null where it cannot. iPhone
  // Safari reports nothing useful for a finger (0, or the same 0.5 every time); a pen,
  // some Android phones, and an App Store build do. An App Store build passes the real
  // value through window.ArcadeNative.pressure(event), if it defines that. Readings
  // count as real only once they have varied.
  force(e) {
    const N = typeof window !== 'undefined' && window.ArcadeNative;
    if (N && typeof N.pressure === 'function') {
      const p = N.pressure(e);
      if (typeof p === 'number') { this.native = true; return Math.max(0, Math.min(1, p)); }
    }
    if (!e || e.pointerType === 'mouse' || !(e.pressure > 0) || e.pressure === 0.5) return null;
    this.feel.add(Math.round(e.pressure * 20));
    return this.feel.size >= 3 ? e.pressure : null;
  }

  // A tap on open water, in page coordinates (kept for checks and older callers).
  tapAt(cx, cy, force = null) {
    const b = this.water.getBoundingClientRect();
    this.tap(cx - b.left, cy - b.top, force);
  }

  // A tap on open water, in the pond's own coordinates.
  tap(x, y, force = null) {
    if (this.dead || this.still) return;
    const now = performance.now() / 1000;
    this.wake();
    this.ring(this.water, x, y);
    this.learn(x, y);
    if (this.atMoon(x, y)) return;
    if (this.turtleAt(x, y)) return;
    const hit = this.koiAt(x, y);
    if (hit) {
      if (!hit.alive) { hit.shift(rand(-2, 2), rand(-2, 2)); return; }           // a dead koi only bobs
      if (hit.visitor) { hit.startle(x, y); return; }                             // visitors cannot be hurt
      // too hard: where pressure can be felt, three hard presses (within four seconds);
      // elsewhere, three quick taps (within two)
      const felt = force != null && (this.native || this.feel.size >= 3);
      if (!felt || force >= 0.8) hit.pokes = hit.pokes.filter(t => now - t < (felt ? 4 : 2)).concat(now);
      if (hit.pokes.length >= 3) { hit.kill(); this.remember(); this.reviveLater(); return; }
      hit.startle(x, y);
      return;
    }
    // now and then the tap drops food: a few pellets, scattered a little, from a small
    // handful each deal
    const fed = this.pellets > 0 && Math.random() < this.chance;
    this.chance = rand(0.2, 0.5);
    if (fed) {
      const n = Math.min(this.pellets, 1 + Math.floor(Math.random() * 3));
      this.pellets -= n;
      for (let i = 0; i < n; i++) this.drop(x + rand(-9, 9), y + rand(-7, 7));
    }
    for (const k of this.koi) {
      if (!k.alive || this.busy(k)) continue;
      const d = Math.hypot(k.x - x, k.y - y);
      if (d < k.L * 0.9) k.startle(x, y);                                       // too close: a splash beside it
      else if (!fed && d < 220 && Math.random() < 0.55) k.look(x, y);
    }
  }

  // A press held still: a koi there says its name and age.
  held(x, y) {
    if (this.dead) return;
    const k = this.koiAt(x, y);
    if (k) return this.tag(k.x, k.y - k.L * 0.45, KINDS[k.kind].name + ' · ' + this.age(k));
    if (this.turtleAt(x, y, true)) return this.tag(this.shell.x, this.shell.y - 34, 'Kame · older than the pond');
  }

  age(k) {
    if (k.visitor) return 'just visiting';
    if (!k.alive) return 'back next deal';
    const n = this.ages[k.kind] || 0;
    return n === 0 ? 'first game' : n === 1 ? '1 game old' : n + ' games old';
  }

  tag(x, y, text) {
    const t = el('div', { class: 'pond-tag', text });
    const [W] = this.size();
    t.style.left = Math.max(60, Math.min(W - 60, x)) + 'px'; t.style.top = Math.max(16, y) + 'px';
    this.top.append(t);
    t.addEventListener('animationend', () => t.remove(), { once: true });
    if (this.still) this.later(() => t.remove(), 2600);
  }

  // A path drawn on the water. A rough circle: the koi swim it, a while.
  traced(pts) {
    if (this.dead || this.still || pts.length < 10 || this.ending) return;
    const n = pts.length, cx = pts.reduce((a, p) => a + p[0], 0) / n, cy = pts.reduce((a, p) => a + p[1], 0) / n;
    const rs = pts.map(p => Math.hypot(p[0] - cx, p[1] - cy)), r = rs.reduce((a, b) => a + b, 0) / n;
    const spread = Math.sqrt(rs.reduce((a, b) => a + (b - r) ** 2, 0) / n) / (r || 1);
    let sweep = 0;
    for (let i = 1; i < n; i++) sweep += wrap(Math.atan2(pts[i][1] - cy, pts[i][0] - cx) - Math.atan2(pts[i - 1][1] - cy, pts[i - 1][0] - cx));
    const shut = Math.hypot(pts[0][0] - pts[n - 1][0], pts[0][1] - pts[n - 1][1]) < r * 1.1;
    if (r < 28 || spread > 0.38 || Math.abs(sweep) < TAU * 0.8 || !shut) return;
    this.swimRing(cx, cy, r, Math.sign(sweep));
    return true;
  }

  swimRing(cx, cy, r, dir) {
    const live = this.koi.filter(k => k.alive && k.mode !== 'leave');
    const start = live.length ? Math.atan2(live[0].y - cy, live[0].x - cx) : 0, w = dir * Math.min(1.3, 55 / r);
    live.forEach((k, i) => { k.mode = 'circle'; k.path = null; k.turn = 2; k.ring = { x: cx, y: cy, r, w, sy: 1, a: start - i * TAU / live.length * dir }; });
    this.ring(this.water, cx, cy, 'win');
    const ring = live.map(k => k.ring);
    this.later(() => { for (const k of live) if (k.mode === 'circle' && ring.includes(k.ring)) { k.mode = 'swim'; k.cruise = rand(14, 24); k.turn = rand(0.6, 1.1); k.target = this.spot(k, 200); } }, rand(7000, 9000));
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
      if (!k.alive || this.busy(k) || k.mode === 'flee') continue;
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
    if (!k.visitor) {
      this.fed[k.kind] = (this.fed[k.kind] || 0) + 1;
      store.set('pond:fed', this.fed);
      k.grow(this.fed[k.kind]);
    }
    // every 52nd pellet eaten, across all games, brings the golden koi
    const all = store.get('pond:eaten', 0) + 1;
    store.set('pond:eaten', all);
    if (all % 52 === 0) this.golden();
  }

  // Keeps which koi are dead, from game to game.
  remember() { store.set('pond:dead', this.koi.filter(k => !k.alive).map(k => k.kind)); }

  // While any koi is dead, one comes back by itself every three to five minutes.
  reviveLater() {
    if (this.reviving || this.dead || !this.koi.some(k => !k.alive)) return;
    this.reviving = true;
    this.later(() => {
      this.reviving = false;
      const dead = this.koi.filter(k => !k.alive);
      if (dead.length && !this.ending) { const k = pick(dead); this.bringBack(k); this.remember(); }
      this.reviveLater();
    }, rand(180000, 300000));
  }

  bringBack(k) {
    if (k.alive) return;
    k.revive(); k.draw();
    this.ages[k.kind] = 0;
    store.set('pond:age', this.ages);
    this.ring(this.water, k.x, k.y, 'faint');
  }

  // A new deal: koi that lived through the last one are a game older; dead ones come back
  // (Jack's "2b"); a fresh handful of food; and, rarely, the turtle.
  dealt() {
    if (this.dead) return;
    this.clearEnding();
    for (const k of this.koi) if (!k.visitor) {
      if (k.alive) this.ages[k.kind] = (this.ages[k.kind] || 0) + 1;
      else this.bringBack(k);
    }
    store.set('pond:age', this.ages);
    this.remember();
    this.pellets = 8 + Math.floor(Math.random() * 5);
    this.streak = this.game && this.game.streak ? this.game.streak() : 0;
    this.wake();
    if (!this.still && Math.random() < 0.02) this.later(() => this.turtle(), rand(8000, 45000));
  }

  // ---- a long pause: rain ----

  wake() {
    this.idleAt = performance.now();
    if (this.raining) { this.raining = null; for (const r of this.top.querySelectorAll('.ring.rain')) r.remove(); }
  }

  rain(heavy = 0) {
    if (this.still) return;
    const R = this.raining = { t0: performance.now(), heavy };
    const drop = () => {
      if (this.raining !== R) return;
      const [W, H] = this.size(), k = R.heavy ? 1 : Math.min(1, (performance.now() - R.t0) / 12000);
      if (!document.hidden) {
        const onTop = Math.random() < 0.35;
        this.ring(onTop ? this.top : this.water, rand(0, W), rand(0, H), 'rain');
      }
      this.later(drop, R.heavy ? rand(25, 60) : rand(0.6, 1.4) * (900 - 650 * k));
    };
    drop();
  }

  // ---- petals, on a win streak of three or more ----

  petal(x, y) {
    if (this.still) return;
    const [W, H] = this.size();
    const p = svg('path', { class: 'petal', d: 'M0-6C4-6 6-1 3 5L0 3-3 5C-6-1-4-6 0-6Z' });
    this.over.append(p);
    const P = { x: x ?? rand(-10, W * 0.3), y: y ?? rand(H * 0.1, H * 0.9), vx: rand(5, 12), vy: rand(-2, 3), a: rand(0, 360), va: rand(-30, 30), t: 0, life: rand(18, 30), s: rand(0.8, 1.25) };
    this.acts.push((dt, time) => {
      P.t += dt; P.x += (P.vx + Math.sin(time * 0.7 + P.a) * 3) * dt; P.y += P.vy * dt; P.a += P.va * dt;
      const fade = Math.min(1, P.t / 1.5, (P.life - P.t) / 3);
      p.setAttribute('transform', `translate(${P.x.toFixed(1)} ${P.y.toFixed(1)}) rotate(${P.a.toFixed(0)}) scale(${P.s.toFixed(2)})`);
      p.style.opacity = Math.max(0, fade).toFixed(2);
      if (P.t > P.life || P.x > W + 20) { p.remove(); return false; }
    });
  }

  // ---- the hidden ones ----

  // The moon's reflection (night only): seven taps within eight seconds call up a ghost koi,
  // which stays while the app is open.
  atMoon(x, y) {
    if (!this.night()) return false;
    const b = this.moon.getBoundingClientRect(), w = this.water.getBoundingClientRect();
    const mx = b.left - w.left + b.width / 2, my = b.top - w.top + b.height / 2;
    if (!b.width || Math.hypot(x - mx, (y - my) * 1.6) > 36) return false;
    const now = performance.now();
    this.moonTaps = this.moonTaps.filter(t => now - t < 8000).concat(now);
    this.moon.classList.remove('shiver'); void this.moon.offsetWidth; this.moon.classList.add('shiver');
    if (this.moonTaps.length >= 7 && !this.koi.some(k => k.kind === 'ghost')) { this.moonTaps = []; this.ghost(true); }
    return true;
  }

  ghost(arrive) {
    session.ghost = true;
    const [W, H] = this.size(), b = this.moon.getBoundingClientRect(), w = this.water.getBoundingClientRect();
    const x = arrive && b.width ? b.left - w.left + b.width / 2 : rand(0.2, 0.8) * W, y = arrive && b.width ? b.top - w.top : rand(0.7, 0.9) * H;
    const k = new Koi(this, 'ghost', x, y, true);
    this.koi.push(k);
    this.svg.insertBefore(k.g, this.feed);
    k.draw();
    if (arrive) { this.ring(this.water, x, y, 'win'); k.mode = 'swim'; k.cruise = 20; k.turn = 0.9; k.target = this.spot(k, 200); }
  }

  // Every 52nd pellet: the golden koi swims in from one side, stays about forty seconds,
  // and swims off the other way.
  golden() {
    if (this.still || this.koi.some(k => k.kind === 'golden')) return;
    const [W, H] = this.size(), top = this.openTop(), left = Math.random() < 0.5;
    const k = new Koi(this, 'golden', left ? -40 : W + 40, rand(top + 30, H - 40), true);
    k.h = left ? 0 : Math.PI;
    k.trail = k.trail.map((p, i) => [k.x - Math.cos(k.h) * i * k.L / 10, k.y]);
    this.koi.push(k);
    this.svg.insertBefore(k.g, this.feed);
    k.mode = 'swim'; k.cruise = 26; k.turn = 0.9; k.target = this.inWater(k, left ? W * 0.35 : W * 0.65, k.y);
    this.later(() => {
      if (!this.koi.includes(k)) return;
      const out = Math.random() < 0.5;
      k.mode = 'leave'; k.path = null; k.cruise = 24; k.turn = 0.8; k.target = [out ? -k.L * 3 : W + k.L * 3, k.y];
    }, rand(38000, 48000));
  }

  // A visitor leaves the pond.
  part(k) {
    this.koi = this.koi.filter(o => o !== k);
    k.g.remove();
    if (this.lastVisitor === k) this.lastVisitor = null;
  }

  // The turtle: about one deal in fifty it comes up somewhere in open water, looks about,
  // and goes back down. A tap sends it down early.
  turtle() {
    if (this.dead || this.still || this.shell) return;
    const [W, H] = this.size(), top = this.openTop();
    const T = this.shell = { x: rand(W * 0.2, W * 0.8), y: rand(top + 40, Math.max(top + 41, H - 50)), h: rand(-40, 40) + (Math.random() < 0.5 ? 0 : 180), t: 0, life: rand(9, 13) };
    const g = svg('g', { class: 'turtle' });
    for (const [x, y, a] of [[-14, -12, -40], [14, -12, 40], [-12, 14, -140], [12, 14, 140]]) g.append(svg('ellipse', { class: 'turtle-limb', cx: x, cy: y, rx: 4.5, ry: 8, transform: `rotate(${a} ${x} ${y})` }));
    const head = svg('g'); head.append(svg('ellipse', { class: 'turtle-limb', cx: 0, cy: -26, rx: 5.5, ry: 7 }));
    g.append(head, svg('ellipse', { class: 'turtle-shell', cx: 0, cy: 0, rx: 16, ry: 20 }),
      svg('path', { class: 'turtle-mark', d: 'M0-9 7-4V5L0 10-7 5V-4ZM0-9V-19M7-4 15-7M7 5 14 9M0 10V19M-7 5-14 9M-7-4-15-7' }));
    this.under.append(g);
    T.g = g;
    this.ring(this.water, T.x, T.y, 'faint');
    this.acts.push((dt, time) => {
      T.t += dt;
      const up = Math.min(1, T.t / 2), down = Math.max(0, Math.min(1, (T.t - (T.life - 2.5)) / 2.5)), s = 0.7 + 0.3 * up - 0.15 * down;
      T.x += Math.cos((T.h - 90) * Math.PI / 180) * 3 * dt; T.y += Math.sin((T.h - 90) * Math.PI / 180) * 3 * dt;
      g.setAttribute('transform', `translate(${T.x.toFixed(1)} ${T.y.toFixed(1)}) rotate(${T.h.toFixed(0)}) scale(${s.toFixed(3)})`);
      g.style.opacity = (0.9 * up * (1 - down)).toFixed(2);
      head.setAttribute('transform', `rotate(${(Math.sin(time * 1.3) * 28 * up * (1 - down)).toFixed(1)} 0 -20)`);
      if (T.t > T.life - 2.5 && !T.sank) { T.sank = true; this.ring(this.water, T.x, T.y, 'faint'); }
      if (T.t >= T.life) { g.remove(); this.shell = null; return false; }
    });
  }

  turtleAt(x, y, quiet = false) {
    const T = this.shell;
    if (!T || Math.hypot(x - T.x, y - T.y) > 30) return false;
    if (!quiet && T.t < T.life - 2.5) T.t = T.life - 2.5;          // ducks back down
    return true;
  }

  // The dragonfly: when the king of hearts has lain face up and untouched for a minute, a
  // dragonfly lands on it; it flies off when the card moves.
  watchKing(now) {
    const c = this.table.cards.get(KING_OF_HEARTS), L = this.table.L;
    const key = c && L && c.up ? Math.round(c.x) + ',' + Math.round(c.y) : null;
    if (!key || (this.king && this.king.key !== key)) { this.king = null; this.flyOff(); }
    if (!key) return;
    if (!this.king) this.king = { key, since: now };
    if (!this.fly && !this.ending && !this.table.drag && now - this.king.since > 60000) this.land(c);
  }

  land(c) {
    const L = this.table.L, [W] = this.size();
    if (this.fly || this.still || !L) return;
    const d = el('div', { class: 'pond-fly flying', html: '<svg viewBox="-20 -20 40 40"><g class="wings"><ellipse cx="-9" cy="-5" rx="9" ry="2.6" transform="rotate(-10 -9 -5)"/><ellipse cx="9" cy="-5" rx="9" ry="2.6" transform="rotate(10 9 -5)"/><ellipse cx="-8" cy="1" rx="8" ry="2.3" transform="rotate(12 -8 1)"/><ellipse cx="8" cy="1" rx="8" ry="2.3" transform="rotate(-12 8 1)"/></g><path class="fly-body" d="M0-9V17"/><circle class="fly-head" cy="-11" r="2.8"/></svg>' });
    const x = c.x + L.cw * 0.62, y = c.y + L.ch * 0.34, from = x > W / 2 ? -W * 0.7 : W * 0.7;
    d.style.left = (x - 20) + 'px'; d.style.top = (y - 20) + 'px';
    this.top.append(d);
    this.fly = { el: d, card: c };
    const a = d.animate([{ transform: `translate(${from}px,-260px) rotate(${from < 0 ? 60 : -60}deg)` }, { transform: `translate(${from * 0.3}px,-90px) rotate(${from < 0 ? 20 : -20}deg)`, offset: 0.6 }, { transform: 'translate(0,0) rotate(-24deg)' }], { duration: 2400, easing: 'cubic-bezier(.2,.6,.3,1)', fill: 'forwards' });
    a.onfinish = () => d.classList.remove('flying');
  }

  flyOff() {
    const F = this.fly;
    if (!F) return;
    this.fly = null;
    const [W] = this.size(), to = Math.random() < 0.5 ? -W : W;
    F.el.classList.add('flying');
    const a = F.el.animate([{ transform: 'translate(0,0) rotate(-24deg)' }, { transform: `translate(${to * 0.2}px,-60px) rotate(${to < 0 ? -50 : 40}deg)`, offset: 0.25 }, { transform: `translate(${to}px,-320px) rotate(${to < 0 ? -60 : 60}deg)` }], { duration: 1400, easing: 'ease-in', fill: 'forwards' });
    a.onfinish = () => F.el.remove();
    if (this.still) F.el.remove();
  }

  // ---- endings ----

  clearEnding() {
    this.ending = null;
    if (this.raining && this.raining.heavy) this.raining = null;
    for (const n of this.water.querySelectorAll('.pond-ink, .pond-fog')) n.remove();
  }

  // A lost game: every koi dies, one of five ways, within about three seconds. Visitors
  // are spared: the golden koi swims off, the ghost stays.
  lose(way) {
    if (this.dead) return;
    const live = this.koi.filter(k => k.alive && !k.visitor);
    for (const k of this.koi) if (k.kind === 'golden' && k.mode !== 'leave') { k.mode = 'leave'; k.path = null; k.cruise = 40; k.turn = 1.2; k.target = [k.x < this.size()[0] / 2 ? -k.L * 3 : this.size()[0] + k.L * 3, k.y]; }
    if (this.still) { for (const k of live) k.kill(true); this.remember(); return; }
    way = way || this.pickWay('pond:lastLoss', LOSSES);
    this.ending = 'lose-' + way;
    this.wake();
    const [W, H] = this.size(), top = this.openTop(), cx = W / 2, cy = top + (H - top) * 0.5;
    const die = (k, ms) => this.later(() => { if (k.alive) { k.kill(); this.remember(); this.reviveLater(); } }, ms);
    const cloud = cls => { const c = el('div', { class: cls }); c.style.left = cx + 'px'; c.style.top = cy + 'px'; this.water.append(c); return c; };
    if (way === 'still') {
      // one after another, each simply stops
      live.forEach((k, i) => die(k, 300 + i * rand(350, 650) + rand(0, 250)));
    } else if (way === 'ink') {
      // ink blooms up through the water, and the koi die in it
      cloud('pond-ink');
      live.forEach((k, i) => { k.startle(cx, cy); die(k, 900 + i * rand(250, 450)); });
    } else if (way === 'rain') {
      // a sudden downpour; under it, one by one, they go still
      this.rain(1);
      this.later(() => { if (this.raining && this.raining.heavy) this.raining = null; }, 3200);
      live.forEach((k, i) => die(k, 1000 + i * rand(300, 500)));
    } else if (way === 'slow') {
      // they slow, and slow, and stop
      for (const k of live) { k.mode = 'rest'; k.path = null; k.wait = 99; }
      live.forEach((k, i) => die(k, 1600 + i * rand(200, 400)));
    } else {
      // fog comes down over the water; when it lifts they are gone belly up
      cloud('pond-fog');
      live.forEach((k, i) => die(k, 1100 + i * rand(120, 260)));
    }
  }

  // Five ways, never the same twice running.
  pickWay(key, ways) {
    const last = store.get(key, null), way = pick(ways.filter(w => w !== last));
    store.set(key, way);
    return way;
  }

  // A won game: one of five scenes on the water (Jack: "5 varied endings"), all timed to the
  // Pond Score's win (scores/quiet.js), which starts 0.3 s in and lands its home chord at
  // about 2 s. In each, dead koi first come back; the four kings drift down onto the water
  // and float a while before they sink, and the rest of each home dissolves like ink. A win
  // streak of three or more adds a flurry of petals. `order`: the cards, in the order they
  // leave. Returns { stop(), wait } (wait: when the "You won!" sheet may come up, in ms).
  celebrate(order, way) {
    const L = this.table.L;
    if (!this.dead) for (const k of this.koi) this.bringBack(k);
    this.remember();
    this.clearEnding();
    if (this.dead || this.still || !L) return null;
    way = way || this.pickWay('pond:lastWin', WINS);
    this.ending = 'win-' + way;
    this.wake();
    this.streak = this.game && this.game.streak ? this.game.streak() : this.streak;
    const [W, H] = this.size(), top = this.openTop();
    const cx = W / 2, cy = top + (H - top) * 0.45, r = Math.min(W * 0.17, (H - top) * 0.22);
    const anims = [], koi = this.koi.filter(k => k.mode !== 'leave'), dir = Math.random() < 0.5 ? 1 : -1;
    for (const k of koi) { k.path = null; k.leap = null; }
    this.scene[way].call(this, { koi, cx, cy, r, W, H, top, dir });
    this.cardsAway(order, cx, cy, r, anims);
    if ((this.streak || 0) >= 3) for (let i = 0; i < 16; i++) this.later(() => this.petal(rand(-20, W * 0.5), rand(top - 120, H - 30)), 1900 + i * rand(80, 160));
    this.later(() => this.scatter(), 8000);
    return {
      wait: 6500,
      stop: () => {
        for (const a of anims) a.cancel();
        if (!this.dead) this.scatter();
      },
    };
  }

  // The four kings drift down onto the water around the middle, and the rest dissolve.
  cardsAway(order, cx, cy, r, anims) {
    const L = this.table.L, [W, H] = this.size(), top = this.openTop();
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
  }

  // A koi comes down from a leap: a splash ring where it lands.
  splash(k) { this.ring(this.water, k.x, k.y, 'win'); }

  // After a scene: the koi go their own ways.
  scatter() {
    this.ending = null;
    for (const k of this.koi) if (k.mode === 'circle' || (k.mode === 'follow' && k !== this.follower) || k.mode === 'leap') { k.mode = 'swim'; k.path = null; k.cruise = rand(14, 24); k.turn = rand(0.6, 1.1); k.target = this.spot(k, 200); }
  }

  // One koi comes up: not always the same one, not always the same way, and it
  // stops somewhere a little different each time, under or near that column.
  visit(x) {
    const [W, H] = this.size(), top = this.openTop();
    const pool = this.koi.filter(k => k !== this.lastVisitor && k.alive && !this.busy(k));
    if (!pool.length) return;
    // usually the nearest of the others, sometimes any of them
    pool.sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x));
    const k = Math.random() < 0.6 ? pool[0] : pick(pool);
    this.lastVisitor = k;
    const m = k.L * 0.6;
    // somewhere clear of the others, where they are and where they are going
    let tx, ty, tries = 0;
    do {
      tx = Math.max(m, Math.min(W - m, x + rand(-50, 50) * (1 + tries * 0.3)));
      ty = Math.max(top, Math.min(H - m, top + rand(0.05, 0.75) * (H - top)));
    } while (this.crowded(k, tx, ty, 0.9) && ++tries < 10);
    k.visit(tx, ty);
  }
}

// The five winning scenes. Each is given the koi and the middle of the open water.
Pond.prototype.scene = {
  // the koi gather and swim round together, a wide ring on the home chord and another as
  // the theme comes back
  circle({ koi, cx, cy, r, dir }) {
    const start = koi.length ? Math.atan2(koi[0].y - cy, koi[0].x - cx) : 0;
    koi.forEach((k, i) => { k.mode = 'circle'; k.turn = 1.6; k.ring = { x: cx, y: cy, r, w: dir * 0.75, a: start - i * TAU / koi.length * dir }; });
    this.later(() => this.ring(this.water, cx, cy, 'win'), 1900);
    this.later(() => this.ring(this.water, cx, cy, 'win'), 3600);
  },
  // one after another the koi dash across the middle and leap, a splash where each lands
  leap({ koi, cx, cy, r, W }) {
    koi.forEach((k, i) => this.later(() => {
      if (!k.alive) return;
      const side = k.x < cx ? 1 : -1, y = cy + rand(-r, r) * 0.6;
      k.visit(...this.inWater(k, cx - side * r * 0.9, y));
      k.path = [this.inWater(k, cx + side * r * 1.6, y + rand(-20, 20))];
      k.cruise = 70; k.turn = 2.4; k.after = rand(2, 4);
      this.later(() => { if (k.alive && !k.leap) { k.leap = { t: 0, dur: 0.95 }; this.ring(this.water, k.x, k.y); } }, 1100);
    }, 900 + i * 900));
  },
  // lotus flowers open on the water, one by one, and the koi come to rest among them
  lotus({ koi, cx, cy, r, W, H, top }) {
    const n = 3 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + rand(-0.3, 0.3), x = Math.max(30, Math.min(W - 30, cx + Math.cos(a) * r * rand(1.2, 1.9))), y = Math.max(top + 20, Math.min(H - 30, cy + Math.sin(a) * r * rand(0.8, 1.2)));
      this.later(() => this.lotus(x, y), 1800 + i * rand(280, 420));
    }
    koi.forEach((k, i) => { k.mode = 'circle'; k.turn = 1.2; k.ring = { x: cx, y: cy, r: r * 0.6, w: 0.35 * (i % 2 ? 1 : -1), a: i * TAU / koi.length }; });
    this.later(() => this.ring(this.water, cx, cy, 'win'), 1900);
  },
  // paper lanterns float out over the water, and the koi follow them in a line
  lanterns({ koi, cx, cy, W, H, top }) {
    const n = 6, ls = [];
    for (let i = 0; i < n; i++) this.later(() => ls.push(this.lantern(rand(W * 0.15, W * 0.85), H + 20)), 1600 + i * rand(250, 450));
    const line = koi.slice();
    line.forEach((k, i) => { k.mode = 'follow'; k.path = null; k.turn = 1.8; k.target = [k.x, k.y]; });
    let t = 0;
    this.acts.push(dt => {
      t += dt;
      if (t > 8 || this.ending !== 'win-lanterns') return false;
      const lead = ls[0], head = line[0];
      if (!head || head.mode !== 'follow') return false;
      // the first koi follows the first lantern; each one after follows the koi ahead
      head.target = lead ? this.inWater(head, lead.x, lead.y + 30) : [cx + Math.cos(t * 0.6) * W * 0.25, cy + Math.sin(t * 0.6) * (H - top) * 0.2];
      for (let i = 1; i < line.length; i++) { const p = line[i - 1].trail[Math.min(line[i - 1].trail.length - 1, 40)]; if (line[i].mode === 'follow') line[i].target = [p[0], p[1]]; }
    });
  },
  // rings open one after another along a spiral from the middle, and the koi swim it outward
  spiral({ koi, cx, cy, r, dir }) {
    for (let i = 0; i < 22; i++) this.later(() => { const a = i * 0.62 * dir, d = 8 + i * r * 0.11; this.ring(this.water, cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.8, i % 4 ? 'faint' : ''); }, 1900 + i * 120);
    const start = koi.length ? Math.atan2(koi[0].y - cy, koi[0].x - cx) : 0;
    koi.forEach((k, i) => { k.mode = 'circle'; k.turn = 2; k.ring = { x: cx, y: cy, r: r * 0.3, grow: r * 0.32, w: dir * 1.1, a: start - i * TAU / koi.length * dir }; });
  },
};

// A lotus on its pad: it opens over a second and a half, floats, and fades.
Pond.prototype.lotus = function (x, y) {
  const g = svg('g', { class: 'lotus' }), bloom = svg('g');
  g.append(svg('path', { class: 'lotus-pad', d: 'M0 0 23-5A23.5 23.5 0 1 1 23 5Z', transform: `rotate(${rand(0, 360).toFixed(0)}) scale(1 .8)` }));
  for (let i = 0; i < 8; i++) bloom.append(svg('path', { class: 'lotus-petal', d: 'M0 0C-5-6-4-14 0-18 4-14 5-6 0 0Z', transform: `rotate(${i * 45})` }));
  for (let i = 0; i < 5; i++) bloom.append(svg('path', { class: 'lotus-in', d: 'M0 0C-4-5-3-10 0-12 3-10 4-5 0 0Z', transform: `rotate(${i * 72 + 20})` }));
  bloom.append(svg('circle', { class: 'lotus-heart', r: 2.6 }));
  g.append(bloom);
  this.over.append(g);
  this.ring(this.water, x, y, 'faint');
  let t = 0;
  const life = rand(7, 8.5), turn = rand(-20, 20);
  this.acts.push(() => {
    t += 1 / 30;
    const open = Math.min(1, t / 1.6), e = 1 - (1 - open) ** 3, fade = Math.max(0, Math.min(1, (life - t) / 1.5));
    g.setAttribute('transform', `translate(${x.toFixed(1)} ${(y + Math.sin(t * 1.4) * 1.2).toFixed(1)}) scale(.9 .72)`);
    bloom.setAttribute('transform', `rotate(${(turn * (1 - e)).toFixed(1)}) scale(${(0.15 + 0.85 * e).toFixed(3)})`);
    g.style.opacity = fade.toFixed(2);
    if (t >= life) { g.remove(); return false; }
  });
};

// A paper lantern, glowing, carried slowly up across the water.
Pond.prototype.lantern = function (x, y) {
  const g = svg('g', { class: 'lantern' });
  g.append(svg('circle', { class: 'lantern-glow', r: 18 }), svg('rect', { class: 'lantern-box', x: -6, y: -7.5, width: 12, height: 15, rx: 3 }));
  this.over.append(g);
  const L = { x, y, t: 0, life: rand(8, 10), s: rand(0.85, 1.15), ph: rand(0, TAU) };
  this.acts.push((dt, time) => {
    L.t += dt; L.y -= 34 * dt; L.x += Math.sin(time * 0.8 + L.ph) * 8 * dt;
    g.setAttribute('transform', `translate(${L.x.toFixed(1)} ${L.y.toFixed(1)}) scale(${L.s.toFixed(2)})`);
    g.style.opacity = Math.max(0, Math.min(1, L.t / 1.2, (L.life - L.t) / 1.5)).toFixed(2);
    if (L.t >= L.life) { g.remove(); return false; }
  });
  return L;
};
