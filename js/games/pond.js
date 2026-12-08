// The pond behind Klondike: koi that drift under the cards, ripples that spread from
// each move, and a koi that swims over when a card goes home. All of it is
// decoration: it never takes a tap, and it holds still for reduced motion.

import { el, reducedMotion } from '../core/util.js';

const KOI = '<svg viewBox="-2 -16 74 32" aria-hidden="true"><g class="koi-sway"><path d="M0 0C12-11 34-10 48 0 34 10 12 11 0 0Z"/><path d="M46 0C56-4 62-12 70-14 66-6 66 6 70 14 62 12 56 4 46 0Z"/><path class="fin" d="M14-8C18-18 26-20 30-18 26-14 24-10 24-8Z"/><path class="fin" d="M14 8C18 18 26 20 30 18 26 14 24 10 24 8Z"/></g></svg>';

const rand = (a, b) => a + Math.random() * (b - a);

export class Pond {
  constructor(table) {
    this.table = table;
    const board = table.board;
    this.water = el('div', { class: 'pond-water', 'aria-hidden': 'true' });
    this.top = el('div', { class: 'pond-top', 'aria-hidden': 'true' });
    board.prepend(this.water);
    board.append(this.top);
    this.still = reducedMotion();
    this.timers = new Set();
    this.dead = false;
    this.koi = ['a', 'b', 'c'].map((tone, i) => this.makeKoi(tone, i));
    this.onVis = () => { if (!document.hidden) this.koi.forEach(k => this.swim(k)); };
    document.addEventListener('visibilitychange', this.onVis);
    this.later(() => this.drip(), rand(1500, 3000));
  }

  destroy() {
    this.dead = true;
    for (const t of this.timers) clearTimeout(t);
    document.removeEventListener('visibilitychange', this.onVis);
    this.water.remove();
    this.top.remove();
  }

  later(fn, ms) {
    const t = setTimeout(() => { this.timers.delete(t); if (!this.dead) fn(); }, ms);
    this.timers.add(t);
  }

  size() { const s = this.table.stage; return [s.clientWidth || 390, s.clientHeight || 700]; }

  makeKoi(tone, i) {
    const body = el('div', { class: 'koi koi-' + tone });
    body.innerHTML = KOI;
    this.water.append(body);
    const [W, H] = this.size();
    const k = { body, tone, x: rand(0.1, 0.9) * W, y: (0.55 + i * 0.13) * H, ang: 0, scale: [1, 0.78, 0.6][i], busy: false, timer: null };
    this.place(k, 0);
    if (!this.still) this.later(() => this.swim(k), 400 + i * 900);
    return k;
  }

  place(k, ms, ang = k.ang) {
    k.ang = ang;
    k.body.style.transitionDuration = ms + 'ms, 900ms';
    k.body.style.transform = `translate(${k.x.toFixed(1)}px, ${k.y.toFixed(1)}px) rotate(${ang.toFixed(3)}rad) scale(${k.scale})`;
  }

  // Heads for a spot. The picture has its head on the left, so it turns half a circle.
  go(k, x, y, speed) {
    const dx = x - k.x, dy = y - k.y, dist = Math.hypot(dx, dy);
    if (dist < 4) return 0;
    let a = Math.atan2(dy, dx) + Math.PI;
    while (a - k.ang > Math.PI) a -= 2 * Math.PI;
    while (a - k.ang < -Math.PI) a += 2 * Math.PI;
    const ms = Math.max(1800, Math.min(16000, dist / speed * 1000));
    k.x = x; k.y = y;
    this.place(k, ms, a);
    return ms;
  }

  swim(k) {
    if (this.dead || this.still || document.hidden) return;
    clearTimeout(k.timer);
    const [W, H] = this.size();
    const low = Math.random() < 0.8;
    const ms = this.go(k, rand(0.06, 0.94) * W, (low ? rand(0.5, 0.95) : rand(0.2, 0.5)) * H, rand(16, 30));
    k.timer = setTimeout(() => this.swim(k), (ms || 1500) + rand(300, 2500));
    this.timers.add(k.timer);
  }

  ring(layer, x, y, strong) {
    if (this.still) return;
    const r = el('div', { class: 'ring' + (strong ? ' strong' : '') });
    r.style.left = x + 'px'; r.style.top = y + 'px';
    layer.append(r);
    r.addEventListener('animationend', () => r.remove(), { once: true });
  }

  drip() {
    if (this.still) return;
    const [W, H] = this.size();
    if (!document.hidden) this.ring(this.water, rand(0.1, 0.9) * W, rand(0.45, 0.95) * H, false);
    this.later(() => this.drip(), rand(2800, 6000));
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
      this.ring(this.top, x, y, false);
      this.later(() => this.ring(this.top, x, y, false), 220);
      if (to && to[0] === 'f') this.visit(x);
    }, 70);
  }

  // The nearest koi swims over to the open water under that column.
  visit(x) {
    const [W, H] = this.size();
    let best = null;
    for (const k of this.koi) if (!best || Math.abs(k.x - x) < Math.abs(best.x - x)) best = k;
    const tx = Math.max(24, Math.min(W - 24, x)), ty = H * 0.8;
    clearTimeout(best.timer);
    const ms = this.go(best, tx, ty, 120);
    this.later(() => this.ring(this.water, tx, ty, true), Math.max(0, ms - 200));
    best.timer = setTimeout(() => this.swim(best), ms + 2500);
    this.timers.add(best.timer);
  }
}
