// The pond behind Klondike: three koi under the cards, ripples that spread from
// each move, and one koi that comes up when a card goes home. All of it is
// decoration: it never takes a tap, and it holds still for reduced motion.
//
// A koi is drawn fresh each frame from the path its head has swum: the body
// follows that path, so it bends through turns, and a swimming wave runs down it
// that grows with speed. Most of the time a koi rests, sculling its fins; now and
// then it swims slowly to another spot in open water.

import { el, reducedMotion } from '../core/util.js';

const NS = 'http://www.w3.org/2000/svg';
const SEG = 22;            // points along one side of the body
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
    const amp = L * 0.045 * (0.22 + Math.min(1, this.v / 28));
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
    const L = this.L, sp = this.spine();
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
    const open = 0.95 - 0.55 * tuck + 0.22 * Math.sin(this.fin) * (1 - tuck * 0.7);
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
    if (this.mode === 'rest') {
      this.v += (0 - this.v) * Math.min(1, dt * 1.1);
      this.h += Math.sin(time * 0.23 + this.seed) * 0.06 * dt;  // a slow, small drift of the nose
      this.wait -= dt;
      if (this.wait <= 0) {
        this.mode = 'swim';
        this.cruise = rand(9, 22);
        this.turn = rand(0.5, 1.1);
        this.target = P.spot(this, Math.random() < 0.35 ? 70 : 220);
      }
    } else {
      const [gx, gy] = this.target;
      const dx = gx - this.x, dy = gy - this.y, dist = Math.hypot(dx, dy);
      const want = Math.atan2(dy, dx);
      const turn = wrap(want - this.h);
      this.h += Math.max(-this.turn * dt, Math.min(this.turn * dt, turn));
      // ease off when the turn is sharp, and slow down on arrival
      let v = this.cruise * (1 + 0.22 * Math.sin(time * 0.6 + this.seed)) * (1 - 0.6 * Math.min(1, Math.abs(turn) / 2));
      v *= Math.min(1, dist / (this.mode === 'visit' ? 70 : 50));
      this.v += (v - this.v) * Math.min(1, dt * (this.mode === 'visit' ? 1.6 : 0.8));
      if (dist < 5 || (this.mode === 'swim' && Math.random() < dt * 0.04)) {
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
    const [W, H] = this.size();
    this.koi = ['kohaku', 'tancho', 'ogon'].map((k, i) =>
      new Koi(this, k, rand(0.15, 0.85) * W, (0.6 + i * 0.12) * H));
    this.koi.forEach(k => { this.svg.append(k.g); k.draw(); });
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

  // Somewhere in open water, within `reach` of the koi, away from the edges.
  spot(k, reach) {
    const [W, H] = this.size(), top = this.openTop(), m = k.L * 0.6;
    for (let i = 0; i < 8; i++) {
      const a = rand(0, TAU), r = rand(reach * 0.3, reach);
      const x = k.x + Math.cos(a) * r, y = k.y + Math.sin(a) * r;
      const near = this.koi && this.koi.some(o => o !== k && Math.hypot(o.x - x, o.y - y) < (o.L + k.L) * 0.8);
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
    for (const k of this.koi) { k.step(dt, now / 1000); k.draw(); }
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

  // One koi comes up: not always the same one, not always the same way, and it
  // stops somewhere a little different each time, under or near that column.
  visit(x) {
    const [W, H] = this.size(), top = this.openTop();
    const pool = this.koi.filter(k => k !== this.lastVisitor);
    // usually the nearest of the others, sometimes any of them
    pool.sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x));
    const k = Math.random() < 0.6 ? pool[0] : pick(pool);
    this.lastVisitor = k;
    const m = k.L * 0.6;
    const tx = Math.max(m, Math.min(W - m, x + rand(-50, 50)));
    let ty = Math.max(top, Math.min(H - m, top + rand(0.05, 0.6) * (H - top)));
    // don't pile onto a koi already resting there
    for (const o of this.koi) if (o !== k && Math.hypot(o.x - tx, o.y - ty) < (o.L + k.L) * 0.7) ty = Math.min(H - m, ty + (o.L + k.L) * 0.7);
    k.visit(tx, ty);
  }
}
