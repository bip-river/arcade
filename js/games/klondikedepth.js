// Klondike in depth (Jack, 2026-12-09, picks "8b 9c 10c 11a" and "12ab 13b 14a 15b").
//
// The cards and the pond as things with weight, and each game as a small story:
//
//   Thickness   a stack shows its height: a paper edge under every card, a thicker one and
//               a wider shadow under the stock, the waste and the homes as they fill.
//   Lift        a carried card leans the way it is moved and springs flat when it lands; a
//               card turning face up rises a little as it turns.
//   Light       a sheen lies across the cards and slides as the phone tilts; under the
//               water, light from the surface plays on the bottom of the pond.
//   Parallax    tilting the phone moves the bottom of the pond more than the koi, and the
//               koi more than the surface: the water has depth under the cards.
//
//   The arc     a quiet deal; a stuck stretch, when the pond dims and the koi go deep, and
//               after a while one drifts near a card worth a look; breakthroughs (a column
//               cleared, the last card turned face up) answered by the water; light rising
//               through the game as cards go home; the pond warming once a win is certain
//               (every table card face up and the solver sure);
//               and when the deal can no longer be won, the koi stop and the light falls.
//
// Every moment of the arc is also sent as a window event, `klondike:arc`, with
// detail.kind one of stuck, unstuck, breakthrough, revealed, certain, lost, open,
// for the Score to follow (Klondike's own music is written elsewhere).
//
// Costs, for the iPhone: thickness, lift and sheen are styles on cards that are already
// drawn as layers; the light under water is two textures sliding (moved, never redrawn),
// and goes when the pond drops to its lite mode; parallax moves three layers. The win
// check runs the solver once, most of a second after a move, and never while a card is
// carried.

import { store } from '../core/store.js';
import { el, reducedMotion } from '../core/util.js';
import { askMotion, watchTilt } from '../core/motion.js';
import { isUp } from '../core/cards.js';
import { solveKlondike } from '../solve/klondike.js';

const STACKED = ['stock', 'waste', 'f0', 'f1', 'f2', 'f3'];
const TABLE = ['t0', 't1', 't2', 't3', 't4', 't5', 't6'];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// The light under the water: a tile of bright lines where light gathers, as it does
// under a rippled surface (the edges between cells of scattered points), drawn once.
let causticURL = null;
function caustics() {
  if (causticURL) return causticURL;
  const N = 192, c = document.createElement('canvas');
  c.width = c.height = N;
  const g = c.getContext('2d'), img = g.createImageData(N, N);
  let s = 7;
  const r = () => ((s = s * 16807 % 2147483647) / 2147483647);
  const pts = Array.from({ length: 14 }, () => [r() * N, r() * N]);
  const T = 2 * Math.PI / N;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    // the cells' edges bent into the soft curves light makes (each bend repeats with the tile)
    const wx = x + 9 * Math.sin(T * 2 * y + 1.3) + 4 * Math.sin(T * 5 * (x + y)), wy = y + 9 * Math.sin(T * 3 * x + 0.4) + 4 * Math.sin(T * 4 * (x - y));
    let d1 = 1e9, d2 = 1e9;
    for (const [px, py] of pts) for (let oy = -N; oy <= N; oy += N) for (let ox = -N; ox <= N; ox += N) {
      const d = Math.hypot(wx - px - ox, wy - py - oy);
      if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
    }
    const e = d2 - d1, a = 0.8 * Math.exp(-e / 3.2) + 0.2 * Math.exp(-e / 12);
    const i = (y * N + x) * 4;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
    img.data[i + 3] = Math.round(a * 255);
  }
  g.putImageData(img, 0, 0);
  try { causticURL = c.toDataURL('image/png'); } catch { causticURL = ''; }
  return causticURL;
}

export class Depth {
  constructor(game) {
    this.game = game;
    this.table = game.table;
    this.pond = game.pond;
    this.board = this.table.board;
    this.board.classList.add('deep');
    this.still = reducedMotion();
    this.dead = false;
    this.lean = { x: 0, y: 0 };            // the phone's tilt, -1 to 1, relative to how it is held
    this.shown = { x: 0, y: 0 };
    this.timers = new Set();
    // the light under the water, and the light over it that rises through the game
    const water = this.pond && this.pond.water;
    if (water) {
      this.under = el('div', { class: 'pond-caustics' });
      const url = this.still ? '' : caustics();
      if (url) {
        for (const cls of ['a', 'b']) {
          const layer = el('div', { class: 'caustic ' + cls });
          layer.style.backgroundImage = `url(${url})`;
          this.under.append(layer);
        }
        water.prepend(this.under);
      }
      this.glow = el('div', { class: 'pond-glow' });
      this.dim = el('div', { class: 'pond-dim' });
      water.insertBefore(this.glow, this.pond.surf);
      water.insertBefore(this.dim, this.pond.surf);
    }
    this.arc = { key: '', down: 21, home: 0, empty: 0, stuckSince: null, sinceMoves: 0, lastGood: 0, verdict: 'open', state: null, stuck: false, nudged: 0 };
    this.rise = 0;
    this.tiltOn = store.get('opt:klondike:tilt', null);
    // Phones that share their tilt without asking (most Androids) start it now; an iPhone
    // asks once, at the first tap on the table, and the menu can turn it off or on again.
    if (this.tiltOn !== false && !this.still) {
      const E = window.DeviceOrientationEvent;
      if (E && typeof E.requestPermission !== 'function') this.startTilt();
      else if (E && this.tiltOn === null) {
        this.askOnce = () => { this.board.removeEventListener('click', this.askOnce, true); this.askOnce = null; this.setTilt(true, true); };
        this.board.addEventListener('click', this.askOnce, true);
      } else if (E && this.tiltOn === true) this.setTilt(true, true);
    }
    this.loop = this.loop.bind(this);
    if (!this.still) this.raf = requestAnimationFrame(this.loop);
    this.tick();
  }

  destroy() {
    this.dead = true;
    cancelAnimationFrame(this.raf);
    for (const t of this.timers) clearTimeout(t);
    if (this.unwatch) this.unwatch();
    if (this.askOnce) this.board.removeEventListener('click', this.askOnce, true);
    for (const e of [this.under, this.glow, this.dim]) if (e) e.remove();
    this.board.classList.remove('deep', 'certain', 'lost', 'stuck');
  }

  later(fn, ms) {
    const t = setTimeout(() => { this.timers.delete(t); if (!this.dead) fn(); }, ms);
    this.timers.add(t);
    return t;
  }

  // ---- tilt ----

  async setTilt(on, quiet = false) {
    if (!on) {
      this.tiltOn = false; store.set('opt:klondike:tilt', false);
      if (this.unwatch) { this.unwatch(); this.unwatch = null; }
      this.lean = { x: 0, y: 0 };
      return true;
    }
    const answer = await askMotion();
    if (answer !== 'granted' && answer !== 'not needed') {
      this.tiltOn = false; store.set('opt:klondike:tilt', false);
      if (!quiet && this.game.shell) this.game.shell.toast('Motion is off for this app. You can allow it in Settings.');
      return false;
    }
    this.tiltOn = true; store.set('opt:klondike:tilt', true);
    this.startTilt();
    return true;
  }

  startTilt() {
    if (this.unwatch) return;
    // Lean is measured from how the phone has been held over the last few seconds, so any
    // way of holding it is level, and the water settles back when the phone is still.
    let base = null, last = 0;
    this.unwatch = watchTilt(t => {
      const now = performance.now(), dt = Math.min(0.2, (now - (last || now)) / 1000);
      last = now;
      if (!base) base = { side: t.side, front: t.front };
      const k = 1 - Math.exp(-dt / 2.5);
      base.side += (t.side - base.side) * k; base.front += (t.front - base.front) * k;
      this.lean = { x: clamp((t.side - base.side) / 14, -1, 1), y: clamp((t.front - base.front) / 14, -1, 1) };
    });
  }

  // ---- each frame: parallax, sheen, a carried card's lean ----

  loop(now) {
    if (this.dead) return;
    this.raf = requestAnimationFrame(this.loop);
    if (now - (this.last || 0) < 33) return;
    const dt = Math.min(0.1, (now - (this.last || now)) / 1000);
    this.last = now;
    if (document.hidden) return;
    // the water follows the tilt softly, as water would
    const s = this.shown, k = 1 - Math.exp(-dt * 5);
    s.x += (this.lean.x - s.x) * k; s.y += (this.lean.y - s.y) * k;
    if (Math.abs(s.x - (this.px || 0)) > 0.01 || Math.abs(s.y - (this.py || 0)) > 0.01) {
      this.px = s.x; this.py = s.y;
      const P = this.pond, mv = (e, d) => { if (e) e.style.transform = `translate3d(${(-s.x * d).toFixed(1)}px,${(-s.y * d).toFixed(1)}px,0)`; };
      mv(this.under, 14); if (P) { mv(P.svg, 8); mv(P.moon, 4); mv(P.surf, 3); }
      // the sheen on the cards slides the other way
      this.board.style.setProperty('--sheen', (s.x * 0.8 + s.y * 0.5).toFixed(3));
    }
    this.carryStep(dt);
  }

  // A card carried: it leans into the way it moves (a swing around the finger), and the
  // lean springs back when it slows. On release the style comes off and it settles flat.
  carried(dx, dy) {
    const d = this.table.drag;
    if (!d || !d.cards) return;
    const now = performance.now();
    const c = this.carry || (this.carry = { t: now, dx, dy, vx: 0, vy: 0, rx: 0, ry: 0, wx: 0, wy: 0, cards: d.cards });
    const dt = Math.max(0.008, (now - c.t) / 1000);
    c.vx = c.vx * 0.5 + ((dx - c.dx) / dt) * 0.5; c.vy = c.vy * 0.5 + ((dy - c.dy) / dt) * 0.5;
    c.t = now; c.dx = dx; c.dy = dy;
    c.cards = d.cards;
    if (this.still) return;
    if (!c.spring) this.carryStep(0);
  }

  carryStep(dt) {
    const c = this.carry;
    if (!c || !dt) return;
    // what the speed asks for: up to 16 degrees, toward the way it moves
    const W = this.table.L ? this.table.L.cw : 60;
    const want = v => clamp(v / (W * 14), -1, 1) * 16;
    const ty = want(c.vx), tx = -want(c.vy) * 0.7;
    // a damped spring toward it, so it swings and settles
    for (const [a, w, t] of [['ry', 'wy', ty], ['rx', 'wx', tx]]) {
      c[w] += ((t - c[a]) * 90 - c[w] * 11) * dt;
      c[a] += c[w] * dt;
    }
    c.vx *= Math.exp(-dt * 9); c.vy *= Math.exp(-dt * 9);
    const tf = `translateY(-3%) scale(1.06) rotateX(${c.rx.toFixed(1)}deg) rotateY(${c.ry.toFixed(1)}deg) rotateZ(${(c.ry * 0.18).toFixed(1)}deg)`;
    for (const card of c.cards) {
      const inn = card.el.firstChild;
      if (inn) inn.style.transform = tf;
      card.el.style.setProperty('--tilt', (c.ry / 16).toFixed(2));
    }
  }

  dropped() {
    const c = this.carry;
    this.carry = null;
    if (!c) return;
    for (const card of c.cards) {
      const inn = card.el.firstChild;
      if (!inn) continue;
      card.el.classList.add('settle');
      inn.style.transform = '';
      card.el.style.removeProperty('--tilt');
      this.later(() => card.el.classList.remove('settle'), 600);
    }
  }

  // ---- after every drawing of the table: thickness, and what the move meant ----

  rendered() {
    const t = this.table, L = t.L, S = this.game.state;
    if (!L || !S) return;
    for (const pid of STACKED.concat(TABLE)) {
      const p = S.piles[pid] || [], n = p.length;
      for (let i = 0; i < n; i++) {
        const c = t.cards.get(p[i] >> 1);
        if (!c) continue;
        // a stacked pile shows its height under its top card; a fanned card, its own edge
        const d = TABLE.includes(pid) ? 1 : i === n - 1 ? clamp(Math.ceil(n / 6), 1, 7) : 0;
        if (c.depth !== d) { c.depth = d; c.el.style.setProperty('--d', d); }
      }
    }
    this.arcStep();
  }

  // ---- the arc ----

  emit(kind, more = {}) {
    try { window.dispatchEvent(new CustomEvent('klondike:arc', { detail: { kind, ...more } })); } catch { /* old browsers */ }
  }

  arcStep() {
    const S = this.game.state, P = S.piles, A = this.arc;
    let down = 0, home = 0, empty = 0;
    for (const id of TABLE) { if (!P[id].length) empty++; for (const v of P[id]) if (!isUp(v)) down++; }
    for (const f of ['f0', 'f1', 'f2', 'f3']) home += P[f].length;
    const key = JSON.stringify(P);
    if (key === A.key) return;
    const fresh = A.state !== S && S.moves === 0;
    A.key = key;
    const now = performance.now();
    if (fresh || A.state === null) {
      // a new deal (or the game just opened): the story starts again, quietly
      Object.assign(A, { down, home, empty, stuckSince: null, sinceMoves: 0, lastGood: now, verdict: 'open', stuck: false, nudged: 0, state: S, moves: S.moves, best: { down, home, empty } });
      this.setStuck(0);
      this.board.classList.remove('certain', 'lost');
      this.rise = this.game.progress ? this.game.progress() : 0;
      this.paint();
      this.check();
      return;
    }
    A.state = S;
    const B = A.best;
    const turned = down < B.down, homed = home > B.home, cleared = empty > A.empty && P.stock.length + P.waste.length + down > 0;
    if (turned || homed) {
      A.lastGood = now; A.sinceMoves = 0;
      if (A.stuck) { A.stuck = false; this.setStuck(0); this.emit('unstuck'); }
    } else if (S.moves !== A.moves) A.sinceMoves++;
    if (cleared && !this.still) this.breakthrough(P);
    if (turned && down === 0) this.revealed();
    A.down = down; A.home = home; A.empty = empty; A.moves = S.moves;
    B.down = Math.min(B.down, down); B.home = Math.max(B.home, home); B.empty = Math.max(B.empty, empty);
    this.rise = this.game.progress ? this.game.progress() : home / 52;
    this.paint();
    this.check();
  }

  // Stuck: a dozen moves and most of a minute with no card turned up or sent home.
  tick() {
    this.later(() => this.tick(), 1000);
    const A = this.arc, S = this.game.state;
    if (!S || S.won || S.over || document.hidden) return;
    const quiet = (performance.now() - A.lastGood) / 1000;
    const level = A.sinceMoves < 10 || quiet < 40 ? 0 : clamp((A.sinceMoves - 10) / 14 + (quiet - 40) / 120, 0.25, 1);
    if (level > 0 && !A.stuck) { A.stuck = true; this.emit('stuck'); }
    if (A.stuck) {
      this.setStuck(level);
      // the koi keep to the bottom; after a while one comes to show a way (not every time)
      if (this.pond && level >= 0.55 && A.verdict !== 'lost' && performance.now() - A.nudged > 30000) { A.nudged = performance.now(); this.nudge(); }
    }
    // the under-water light goes when the pond is struggling to keep up
    if (this.under) this.under.classList.toggle('off', !!(this.pond && this.pond.lite));
  }

  setStuck(level) {
    this.stuckLevel = level;
    this.board.classList.toggle('stuck', level > 0);
    this.paint();
    if (!this.pond || this.still) return;
    for (const k of this.pond.koi) {
      if (!k.alive || k.visitor || k.guide) continue;
      if (level > 0) k.zHold = { z: 0.82 + 0.1 * level, until: performance.now() / 1000 + 6 };
      else if (k.zHold && k.zHold.z >= 0.82) k.zHold = null;
    }
  }

  // A koi drifts under a card worth a look: the same move Hint would suggest, but shown by
  // the koi alone, with no ring on the cards.
  nudge() {
    const g = this.game;
    if (!g.hint || g.table.busy || g.table.drag) return;
    const h = g.hint();
    if (h && h.lift && this.pond) this.pond.hint(h);
  }

  // A column cleared: rings spread from it and koi rush into the gap it leaves.
  breakthrough(P) {
    const L = this.table.L, P0 = this.pond;
    const id = TABLE.find(t => !P[t].length && L.piles[t]);
    if (!id || !P0) return;
    const x = L.piles[id].x + L.cw / 2, y = L.piles[id].y + L.ch / 2;
    P0.ring(P0.top, x, y, 'surface');
    this.later(() => P0.ring(P0.water, x, y + L.ch * 0.4, 'faint'), 260);
    const pool = P0.koi.filter(k => k.alive && !P0.busy(k)).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x)).slice(0, 2);
    for (const k of pool) { k.zHold = null; k.wary = 0; }
    P0.visit(x);
    if (pool[1]) this.later(() => P0.visit(x + (Math.random() < 0.5 ? -1 : 1) * L.cw * 0.6), 400);
    this.flash(0.5);
    this.emit('breakthrough', { column: id });
  }

  // The last face-down card turned up: the moon (or the sun) brightens and the water clears.
  revealed() {
    if (this.pond) { this.pond.wake(); this.pond.moonKick = 1; }
    this.flash(1);
    this.emit('revealed');
  }

  flash(amount) {
    if (!this.glow || this.still) return;
    this.glow.classList.remove('flash');
    void this.glow.offsetWidth;
    this.glow.style.setProperty('--flash', amount);
    this.glow.classList.add('flash');
  }

  // The light rises with the game; a stuck stretch dims it; a lost deal lets it fall.
  paint() {
    const lost = this.arc.verdict === 'lost';
    this.board.style.setProperty('--rise', (lost ? 0 : this.rise).toFixed(3));
    this.board.style.setProperty('--dim', (lost ? 0.55 : (this.stuckLevel || 0) * 0.45).toFixed(3));
  }

  // Most of a second after a move, the solver looks: a certain win warms the pond; a deal
  // that can no longer be won stills it. Undo can change either.
  check() {
    clearTimeout(this.checkT);
    this.timers.delete(this.checkT);
    const S = this.game.state;
    if (!S || S.won || S.over) return;
    this.checkT = this.later(() => {
      if (this.table.drag || this.table.busy || this.game.state !== S) { this.check(); return; }
      // A win counts as certain only once no card on the table is face down: before that the
      // solver's win leans on cards the player cannot see, and most deals would glow from
      // the start. A lost deal is lost whatever is hidden.
      let v = 'open';
      const r = this.arc.down === 0 ? solveKlondike(JSON.parse(JSON.stringify(S)), { nodes: 12000 }) : {};
      if (r.moves) v = 'win';
      else if (this.rise > 0.2) {
        const all = solveKlondike(JSON.parse(JSON.stringify(S)), { nodes: 12000, all: true });
        if (all.moves) v = this.arc.down === 0 ? 'win' : 'open';
        else if (!all.gaveUp) v = 'lost';
      }
      this.verdict(v);
    }, 900);
  }

  verdict(v) {
    const A = this.arc, was = A.verdict;
    A.verdict = v === 'win' ? 'certain' : v;
    if (A.verdict === was) return;
    this.board.classList.toggle('certain', A.verdict === 'certain');
    this.board.classList.toggle('lost', A.verdict === 'lost');
    this.paint();
    if (A.verdict === 'lost' && this.pond && !this.still) {
      // the koi stop where they are and sink a little: nothing left to show
      for (const k of this.pond.koi) if (k.alive && !k.visitor) { k.zHold = { z: 0.9, until: performance.now() / 1000 + 600 }; if (!this.pond.busy(k)) { k.mode = 'rest'; k.wait = 60; k.target = null; } }
    }
    if (was === 'lost' && A.verdict !== 'lost' && this.pond) for (const k of this.pond.koi) { if (k.zHold && k.zHold.z >= 0.9) k.zHold = null; if (k.mode === 'rest' && k.wait > 20) k.wait = 2; }
    this.emit(A.verdict);
  }
}
