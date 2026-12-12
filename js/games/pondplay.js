// The pond's play, round two (Jack, 2026-12-08). Strokes on the water leave a wake that
// moves what floats; shapes drawn on the water each bring their own response; a fast
// circle stirs a whirlpool; taps on pads, flowers, koi, the turtle and food answer in more
// than one way; the dragonfly flies like one; and ten more hidden things. Jack's picks:
// "1b 2-all (and forgiving), 3ccbc, 4a, 5abcde f1 g3, 6: 1 through 10".
//
// Variety comes from rules, not dice alone: each koi has a temperament (Hana bold, Yuki
// shy, Kin greedy), a mood (how often it was startled lately, whether food fell recently),
// and what just happened. Installed onto Pond and Koi by extend() at the end of pond.js.

import { store } from '../core/store.js';
import { sound } from '../core/sound.js';
import { el } from '../core/util.js';
import { FROG, KINGFISHER, MAPLE, PETAL, DRAGONFLY } from './pondart.js';

export function extend(Pond, Koi, H) {
  const { svg, rand, pick, wrap, TAU, SQ, f1, KING_OF_HEARTS } = H;
  const CALM = 180;            // seconds at rest, undisturbed, before the dragonfly lays its eggs
  const now = () => performance.now() / 1000;

  // How each koi tends to answer: curious (comes to look), shy (hides, dives), greedy (begs,
  // waits for food), bold (rides the whirlpool, slaps the water).
  const TEMPER = {
    kohaku: { curious: 0.75, shy: 0.2, greedy: 0.4, bold: 0.8 },
    tancho: { curious: 0.3, shy: 0.8, greedy: 0.3, bold: 0.2 },
    ogon: { curious: 0.5, shy: 0.35, greedy: 0.9, bold: 0.45 },
    shusui: { curious: 0.6, shy: 0.4, greedy: 0.5, bold: 0.5 },
    chagoi: { curious: 0.85, shy: 0.1, greedy: 0.7, bold: 0.6 },
  };
  const base = k => TEMPER[k.kind] || TEMPER[k.breed] || { curious: 0.5, shy: 0.5, greedy: 0.3, bold: 0.4 };
  // what it has lived through shifts it (pondlife.js)
  const temper = k => (k.pond && k.pond.lifeTemper ? k.pond.lifeTemper(k, base(k)) : base(k));
  Pond.prototype.temperOf = base;
  // Its strongest trait, for the bell a touch of it rings (sound.water.koi); a koi scared
  // a lot lately answers as a shy one.
  Pond.prototype.nature = k => { const T = { ...temper(k), shy: shyness(k) }; return Object.keys(T).reduce((a, b) => (T[b] > T[a] ? b : a)); };
  // the mood on top: startled a lot lately, any koi turns shy
  const shyness = k => Math.min(1, temper(k).shy + 0.15 * (k.scared || 0));
  const choose = weights => {
    let sum = 0;
    for (const w of Object.values(weights)) sum += Math.max(0, w);
    let r = Math.random() * sum;
    for (const [k, w] of Object.entries(weights)) { r -= Math.max(0, w); if (r <= 0) return k; }
    return Object.keys(weights)[0];
  };

  // ---- Koi: held depths, wariness, a roll that flashes its side ----

  // A pad's own parts for play: its edge under the water, its wet top, how it tips and nods.
  Pond.prototype.padExtras = function (p) {
    p.sub = svg('ellipse', { class: 'pad-sub' });
    p.wet = svg('ellipse', { class: 'pad-wet' });
    p.g.append(p.sub, p.wet);
    p.tl = 0; p.tlv = 0; p.tang = 0; p.spin = 0; p.nod = 0; p.nodv = 0; p.bob = 0; p.drops = [];
  };

  const depth0 = Koi.prototype.depth;
  Koi.prototype.depth = function () {
    const t = now();
    if (this.zHold && t < this.zHold.until && !this.leapRun) return this.zHold.z;
    const d = depth0.call(this);
    if (this.wary && t < this.wary && this.mode !== 'feed' && !this.leapRun) return Math.max(d, 0.86);
    return d;
  };
  const look0 = Koi.prototype.look;
  Koi.prototype.look = function (x, y) {
    if (this.wary && now() < this.wary) return;            // wary: it keeps to the bottom
    look0.call(this, x, y);
  };
  const startle0 = Koi.prototype.startle;
  Koi.prototype.startle = function (x, y) {
    this.scared = Math.min(5, (this.scared || 0) + 1);
    this.scaredAt = now();
    startle0.call(this, x, y);
  };
  // Leave the koi to their own devices again: no held depth, no led path.
  Koi.prototype.release = function (wait = rand(2, 6)) {
    this.zHold = null; this.guide = false; this.path = null;
    if (this.alive && this.mode !== 'leave') { this.mode = 'rest'; this.wait = wait; }
  };
  // Darts off along a direction (a flick going past it).
  Koi.prototype.dart = function (ux, uy) {
    const P = this.pond, a = Math.atan2(uy, ux) + rand(-0.35, 0.35), d = rand(70, 130);
    this.scared = Math.min(5, (this.scared || 0) + 1); this.scaredAt = now();
    this.mode = 'flee'; this.path = null; this.guide = false;
    this.target = P.inWater(this, this.x + Math.cos(a) * d, this.y + Math.sin(a) * d);
    this.cruise = rand(60, 85); this.turn = rand(2.4, 3.2); this.after = rand(1.5, 4);
  };
  // Goes along a path and stops at its end, for a while.
  Koi.prototype.lead = function (path, cruise, after = rand(3, 7), guide = true) {
    if (!path.length) return;
    this.mode = 'visit'; this.guide = guide;
    this.path = path.slice(1); this.target = path[0];
    this.cruise = cruise; this.turn = rand(1.6, 2.2); this.after = after;
  };

  const P = Pond.prototype;

  Object.assign(P, {

    // ---- set up, once, from the Pond constructor ----
    playInit() {
      this.flows = [];
      this.strokes = [];
      this.striders = [];
      this.fireflies = [];
      this.fry = [];
      this.calmSince = now();
      this.frameMs = [];
      this.gaps = [];
      this.coinG = svg('g', { class: 'pond-coins' });
      this.svg.insertBefore(this.coinG, this.shadows);
      this.iceG = svg('g', { class: 'pond-ice' });
      this.surf.insertBefore(this.iceG, this.padG);
      this.whirlG = svg('g', { class: 'pond-whirl' });
      this.surf.insertBefore(this.whirlG, this.padG);
      this.wakeG = svg('g', { class: 'pond-wakes' });
      this.surf.insertBefore(this.wakeG, this.padG);
      this.lights = svg('g', { class: 'pond-lights' });
      this.rip.after(this.lights);
      for (const p of this.lilies) this.padExtras(p);
      this.padsReady = true;
      this.drawCoins();
      if (this.still) return;
      this.season = this.seasonNow();
      if (this.season === 'winter') this.makeIce();
      if (this.season === 'summer') this.water.append(el('div', { class: 'pond-haze' }));
      const F = store.get('pond:fry', null);
      if (F) this.spawnFry(F);
    },

    // Spring, summer, autumn or winter, by the calendar (northern seasons). `pond:season`
    // in storage picks one, for checks.
    seasonNow() {
      const o = store.get('pond:season', null);
      if (o) return o;
      const m = new Date().getMonth();
      return m >= 2 && m <= 4 ? 'spring' : m >= 5 && m <= 7 ? 'summer' : m >= 8 && m <= 10 ? 'autumn' : 'winter';
    },

    // ---- each frame ----
    playStep(dt, time) {
      for (const f of this.flows) f.t += dt;
      this.flows = this.flows.filter(f => f.t < f.life);
      this.wakeStep(time);
      // a finger held in real water: a dimple, and slow rings spreading from it (Jack's pick)
      const S = this.pressing;
      if (this.real && S && S.hold && S.pts && S.pts.length) {
        const [hx, hy] = S.pts[S.pts.length - 1];
        this.real.poke(hx, hy, 2.4, 0.05);
        if (time > (S.ringAt || 0)) { S.ringAt = time + 0.9; this.real.drop(hx, hy, 0.25, 'rain'); }
      }
      if (this.whirl) this.whirlStep(dt, time);
      // the water carries a koi just under the surface along with it
      if (this.flows.length) for (const k of this.koi) {
        if (!k.alive || k.leap || k.z > 0.35) continue;
        const w = this.flowAt(k.x, k.y), s = 1 - k.z / 0.35;
        if (w.px || w.py) k.shift(w.px * 22 * s * dt, w.py * 22 * s * dt);
      }
      for (const p of this.lilies) this.padPlay(p, dt);
      if (this.nibble) this.nibbleStep(time);
      if (this.striders.length) this.striderStep(dt, time);
      if (this.fireflies.length) this.fireflyStep(dt, time);
      if (this.shards) this.shardStep(dt, time);
      if (this.fly || this.mate || (this.leavers && this.leavers.length)) this.flyStep(dt, time);     // (one sent off still has to fly away)
      // calm: no rings, no strokes, no whirlpool
      if (this.waves.length || this.flows.length || this.whirl || this.raining) this.calmSince = time;
    },

    // ---- the water: flows left by strokes, and the whirlpool ----

    // What strokes and the whirlpool add to the surface at a point.
    extraWater(x, y, w) {
      for (const f of this.flows) {
        const dx = x - f.x, dy = (y - f.y) / SQ, g = Math.exp(-(dx * dx + dy * dy) / (f.r * f.r));
        if (g < 0.03) continue;
        const e = g * (1 - f.t / f.life) ** 1.5;
        w.px += f.vx * e; w.py += f.vy * e; w.a += e * f.m * 0.6;
      }
      const W = this.whirl;
      if (W && W.s > 0.01) {
        const dx = x - W.x, dy = (y - W.y) / SQ, d = Math.hypot(dx, dy) || 0.01;
        if (d < W.r * 2) {
          const g = W.s * (d < W.r ? d / W.r : Math.exp(-(((d - W.r) / (W.r * 0.45)) ** 2)));
          const tx = -dy / d * W.dir, ty = dx / d * W.dir;
          w.px += (tx * 1.5 - dx / d * 0.4) * g; w.py += (ty * 1.5 - dy / d * 0.4) * g * SQ;
          w.h -= W.s * Math.exp(-((d / (W.r * 0.4)) ** 2)) * 1.3;
          w.a += g;
        }
      }
      return w;
    },

    // Only the flows (for koi carried along).
    flowAt(x, y) {
      const w = { h: 0, px: 0, py: 0, a: 0 };
      for (const f of this.flows) {
        const dx = x - f.x, dy = (y - f.y) / SQ, g = Math.exp(-(dx * dx + dy * dy) / (f.r * f.r));
        if (g < 0.03) continue;
        const e = g * (1 - f.t / f.life) ** 1.5;
        w.px += f.vx * e; w.py += f.vy * e;
      }
      return w;
    },

    // ---- a stroke on the water ----

    strokeStart(S, x, y) {
      S.ts = [performance.now()];
      S.pad = this.padAt(x, y);
      S.frog = this.frogAt(x, y);
      if (S.frog) S.pad = null;
      S.onKoi = this.koiAt(x, y);
      S.turns = [];
      S.lastA = null;
      S.wake = { pts: [], g: null, thin: false, done: false };
      this.strokes.push(S.wake);
      // held still on the water (not on a koi): a fingertip dipped in the water. A koi may
      // come up to nibble at it.
      S.holdTimer = this.later(() => {
        if (this.pressing !== S || S.len > 8 || S.onKoi || S.pad || this.koiAt(x, y)) return;
        if (this.moonAt(x, y)) return;
        S.hold = true; S.wake.thin = true;
        this.fingertip(S, x, y);
      }, 650);
    },

    strokeMove(S, x, y, q) {
      const t = performance.now();
      S.ts.push(t);
      const dx = x - q[0], dy = y - q[1], d = Math.hypot(dx, dy) || 1, dtm = Math.max(8, t - (S.tq || t - 16));
      S.tq = t;
      const v = d / dtm * 1000;                                  // px a second
      if (S.pad) { S.pad.drag = [x, y]; S.pad.dragAt = t; }
      // the wake: each point remembers when it was made and which way the finger went
      // its direction eased, so a sharp corner fans the wake round instead of into a spike
      const lp = S.wake.pts[S.wake.pts.length - 1];
      let ux = dx / d, uy = dy / d;
      if (lp) { ux = lp.ux * 0.55 + ux * 0.45; uy = lp.uy * 0.55 + uy * 0.45; const m = Math.hypot(ux, uy) || 1; ux /= m; uy /= m; }
      S.wake.pts.push({ x, y, ux, uy, t: t / 1000, v });
      if (S.wake.pts.length > 160) S.wake.pts.shift();
      // and the water moves with the finger, a little
      if (!S.lastFlow || Math.hypot(x - S.lastFlow[0], y - S.lastFlow[1]) > 10) {
        S.lastFlow = [x, y];
        const m = Math.min(1.6, v / 600) * (S.hold ? 0.35 : 1);
        if (this.flows.length > 90) this.flows.shift();
        this.flows.push({ x, y, vx: dx / d * m, vy: dy / d * m, m, r: S.hold ? 14 : 24, t: 0, life: 1.3 });
      }
      if (S.nib) S.nib.at = [x, y];
      // real water: the finger parts it, and a V-shaped wake opens behind (Jack's pick)
      if (this.real && !S.pad && !S.frog) this.real.stroke(q[0], q[1], x, y, S.hold ? v * 0.35 : v);
      // turning: for the whirlpool, as it is drawn
      const a = Math.atan2(dy, dx);
      if (S.lastA != null) { const da = wrap(a - S.lastA); S.turns.push({ t, da, x, y, v }); if (S.whirled) S.spun = (S.spun || 0) + Math.abs(da); }
      S.lastA = a;
      while (S.turns.length && t - S.turns[0].t > 1500) S.turns.shift();
      if (S.pad || S.hold || S.frog) return;
      // heard: a run of notes that follow the finger (sound.water), and they keep going
      // once the circling becomes a whirlpool (Jack, 2026-12-12: "when user makes
      // whirlpool, the notes stop sounding"; his "silent" whirlpool meant no water noise,
      // not no notes)
      const [PW, PH] = this.size();
      sound.water.swipe(x / PW, y / PH, v);
      let sweep = 0, sp = 0, cx = 0, cy = 0;
      for (const u of S.turns) { sweep += u.da; sp += u.v; cx += u.x; cy += u.y; }
      const n = S.turns.length;
      if (n < 10) return;
      sp /= n; cx /= n; cy /= n;
      const loops = Math.abs(sweep) / TAU;
      if (loops >= 1.5 && sp > 330) {
        // round and round at about the same size (a spiral is read when the finger lifts)
        const rs = S.turns.map(u => Math.hypot(u.x - cx, u.y - cy)), rm = rs.reduce((x, y) => x + y, 0) / n;
        const cv = Math.sqrt(rs.reduce((x, y) => x + (y - rm) ** 2, 0) / n) / (rm || 1);
        const q = Math.max(2, Math.floor(n / 4)), avg = a => a.reduce((x, y) => x + y, 0) / a.length;
        if (cv > 0.3 || Math.abs(avg(rs.slice(-q)) - avg(rs.slice(0, q))) / (rm || 1) > 0.35) return;
        const r = Math.max(28, Math.min(110, rm * 1.25));
        S.whirled = true; S.whirlX = cx / PW;
        this.whirlUp(cx, cy, r, Math.sign(sweep), loops, sp);
        // every loop stirred since the whirlpool formed swells its notes (Jack, 2026-12-12)
        sound.water.whirl(1.5 + (S.spun || 0) / TAU);
      }
    },

    strokeEnd(S) {
      clearTimeout(S.holdTimer); this.timers.delete(S.holdTimer);
      if (S.wake) S.wake.done = true;
      if (S.pad) { S.pad.drag = null; if (S.len >= 14) return true; }       // dragged; a short press is a tap
      if (S.nib) { const k = S.nib.k; this.nibble = null; if (k.mode === 'follow') k.release(rand(1, 3)); return true; }
      if (S.hold) return true;
      if (this.whirl) this.whirl.held = false;
      if (S.whirled) return true;
      return false;
    },

    // Draws each stroke's wake: a dark trough along the line, smoothing out, and two crests
    // spreading from it like a boat's, so a fast stroke leaves a narrow V and a slow one a
    // wide one. In three bands of age, each fainter than the last.
    wakeStep(time) {
      const LIFE = 1.6;
      for (const W of this.strokes) {
        W.pts = W.pts.filter(p => time - p.t < LIFE);
        if (!W.pts.length) { if (W.g) W.g.remove(); W.g = null; continue; }
        if (!W.g) {
          W.g = svg('g', { class: 'wake' + (W.thin ? ' thin' : '') });
          W.parts = [0, 1, 2].map(() => { const tr = svg('path', { class: 'w-trough' }), cr = svg('path', { class: 'w-crest' }); W.g.append(tr, cr); return [tr, cr]; });
          this.wakeG.append(W.g);
        }
        const bands = [[], [], []];
        for (const p of W.pts) { const a = Math.max(0, time - p.t); bands[Math.min(2, Math.floor(a / LIFE * 3))].push([p, a]); }
        // let a band share its end point with the next, so the lines run on unbroken
        for (let b = 0; b < 3; b++) {
          const pts = bands[b], [tr, cr] = W.parts[b];
          if (b < 2 && bands[b + 1].length && pts.length) pts.unshift(bands[b + 1][bands[b + 1].length - 1]);
          if (pts.length < 2) { tr.setAttribute('d', ''); cr.setAttribute('d', ''); continue; }
          let dt = '', dl = '', dr = '';
          pts.forEach(([p, a], i) => {
            const spread = (W.thin ? 3 : 5) + a * (W.thin ? 14 : 30), back = a * 6;
            const nx = -p.uy, ny = p.ux * SQ;
            const c = i ? 'L' : 'M';
            dt += c + f1(p.x) + ' ' + f1(p.y);
            dl += c + f1(p.x + nx * spread - p.ux * back) + ' ' + f1(p.y + ny * spread - p.uy * back);
          });
          for (let i = pts.length - 1; i >= 0; i--) {
            const [p, a] = pts[i], spread = (W.thin ? 3 : 5) + a * (W.thin ? 14 : 30), back = a * 6;
            dr += (i === pts.length - 1 ? 'M' : 'L') + f1(p.x - (-p.uy) * spread - p.ux * back) + ' ' + f1(p.y - p.ux * SQ * spread - p.uy * back);
          }
          tr.setAttribute('d', dt); cr.setAttribute('d', dl + dr);
          const o = 1 - b / 3;
          tr.style.opacity = (0.5 * o * o).toFixed(2); cr.style.opacity = (0.7 * o).toFixed(2);
        }
      }
      this.strokes = this.strokes.filter(W => W.g || !W.done);
    },

    // ---- the whirlpool: a fast circle, two loops or more ----

    whirlUp(x, y, r, dir, loops, speed) {
      const t = now(), want = Math.max(0.25, Math.min(1.2, (loops - 1.2) * 0.3 + speed / 1800));
      let W = this.whirl;
      if (!W) {
        W = this.whirl = { x, y, r, dir, s: 0, want, held: true, fed: t, ang: rand(0, TAU), t0: t, met: new Set(), fade: rand(5, 8) };
        W.dip = svg('ellipse', { class: 'whirl-dip', fill: 'url(#pa-shade)' });
        W.arms = [0, 1, 2, 3].map(() => { const tr = svg('path', { class: 'w-trough' }), cr = svg('path', { class: 'w-crest' }); return [tr, cr]; });
        W.g = svg('g', { class: 'whirl' });
        W.g.append(W.dip, ...W.arms.flat());
        this.whirlG.append(W.g);
        this.ring(this.water, x, y, 'faint');
      } else {
        W.x += (x - W.x) * 0.15; W.y += (y - W.y) * 0.15; W.r += (r - W.r) * 0.1;
        W.want = Math.max(W.want, want); W.dir = dir; W.held = true; W.fed = t;
      }
      // the koi near it answer it, each by its nature
      for (const k of this.koi) if (!W.met.has(k) && k.alive && !k.leap && Math.hypot(k.x - W.x, k.y - W.y) < W.r * 2.8) this.whirlMeet(k, W);
    },

    whirlMeet(k, W) {
      W.met.add(k);
      if (k.mode === 'leave' || this.busy(k) && k.mode !== 'circle' && k.mode !== 'follow') return;
      const T = temper(k), t = now();
      const way = k.visitor ? 'ride' : choose({ ride: T.bold, dive: shyness(k), wait: T.greedy * 0.8 });
      const d = Math.max(W.r * 0.6, Math.min(W.r * 1.4, Math.hypot(k.x - W.x, k.y - W.y)));
      if (way === 'ride') {
        // carried round it, and enjoying it
        k.mode = 'circle'; k.path = null; k.turn = 2.2;
        k.ring = { x: W.x, y: W.y, r: d, w: W.dir * (0.9 + W.s), sy: SQ, a: Math.atan2((k.y - W.y) / SQ, k.x - W.x), whirl: W };
        k.zHold = { z: 0.12, until: t + 60 };
      } else if (way === 'dive') {
        // under it, to the bottom, and off
        const a = Math.atan2(k.y - W.y, k.x - W.x);
        k.mode = 'flee'; k.path = null;
        k.target = this.inWater(k, W.x + Math.cos(a) * (W.r * 2.5), W.y + Math.sin(a) * (W.r * 2));
        k.cruise = rand(45, 65); k.turn = 2.4; k.after = rand(6, 10);
        k.zHold = { z: 0.95, until: t + 12 };
      } else {
        // at the edge, waiting for what it throws out
        const a = Math.atan2(k.y - W.y, k.x - W.x);
        k.lead([this.inWater(k, W.x + Math.cos(a) * W.r * 1.5, W.y + Math.sin(a) * W.r * 1.2)], rand(30, 45), rand(5, 9), false);
        k.zHold = { z: 0.2, until: t + 10 };
      }
    },

    whirlStep(dt, time) {
      const W = this.whirl;
      if (W.held && time - W.fed > 0.3) W.held = false;
      if (W.held) W.s += (W.want - W.s) * Math.min(1, dt * 2.2);
      else { if (!W.s0) W.s0 = W.s; W.s -= W.s0 / W.fade * dt; }
      if (W.s <= 0.02 && !W.held) {
        // it slows and closes with a last gurgle
        W.g.remove(); this.whirl = null;
        this.ring(this.water, W.x, W.y, 'faint');
        this.bubbles(W.x, W.y, 0.35, 4);
        for (const k of W.met) {
          if (k.mode === 'circle' && k.ring && k.ring.whirl === W) { k.release(); k.mode = 'swim'; k.cruise = rand(14, 24); k.turn = rand(0.6, 1.1); k.target = this.spot(k, 200); }
          else k.zHold = null;
        }
        return;
      }
      W.ang += W.dir * (1.4 + 3.6 * W.s) * dt;
      for (const k of W.met) if (k.mode === 'circle' && k.ring && k.ring.whirl === W) { k.ring.x = W.x; k.ring.y = W.y; k.ring.w = W.dir * (0.6 + 1.4 * W.s); }
      // what floats near the middle is drawn down
      for (const f of this.food) if (Math.hypot(f.x - W.x, (f.y - W.y) / SQ) < W.r * 0.35) f.age += dt * 2 * W.s;
      const s = Math.min(1, W.s);
      W.dip.setAttribute('cx', f1(W.x)); W.dip.setAttribute('cy', f1(W.y));
      W.dip.setAttribute('rx', f1(W.r * (0.25 + 0.35 * s))); W.dip.setAttribute('ry', f1(W.r * (0.25 + 0.35 * s) * SQ));
      W.dip.style.opacity = (0.9 * s).toFixed(2);
      W.arms.forEach(([tr, cr], i) => {
        // a smooth curve through points along a spiral arm
        const P2 = [];
        for (let j = 0; j <= 20; j++) {
          const u = j / 20, rr = W.r * (0.12 + 0.95 * u), a = W.ang + i * TAU / 4 - W.dir * u * 2.6;
          P2.push([W.x + Math.cos(a) * rr, W.y + Math.sin(a) * rr * SQ]);
        }
        let d = 'M' + f1(P2[0][0]) + ' ' + f1(P2[0][1]);
        for (let j = 1; j < P2.length - 1; j++) d += 'Q' + f1(P2[j][0]) + ' ' + f1(P2[j][1]) + ' ' + f1((P2[j][0] + P2[j + 1][0]) / 2) + ' ' + f1((P2[j][1] + P2[j + 1][1]) / 2);
        tr.setAttribute('d', d); cr.setAttribute('d', d);
        tr.style.opacity = (0.45 * s).toFixed(2); cr.style.opacity = (0.7 * s).toFixed(2);
        cr.setAttribute('transform', `translate(0 ${f1(-1.6)})`);
      });
      // and it meets koi that swim into it
      for (const k of this.koi) if (!W.met.has(k) && k.alive && !k.leap && Math.hypot(k.x - W.x, k.y - W.y) < W.r * 1.6) this.whirlMeet(k, W);
    },

    // ---- shapes, read when the finger lifts (forgiving) ----

    shape(S) {
      const raw = S.pts, ts = S.ts;
      if (raw.length < 3 || this.ending) return false;
      // the path at even steps, for directions and corners
      const pts = [raw[0]];
      for (const p of raw) { const q = pts[pts.length - 1]; if (Math.hypot(p[0] - q[0], p[1] - q[1]) >= 8) pts.push(p); }
      const n = pts.length, Lp = S.len, dur = Math.max(60, ts[ts.length - 1] - ts[0]), speed = Lp / dur * 1000;
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, cx = 0, cy = 0;
      for (const [x, y] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); cx += x; cy += y; }
      cx /= n; cy /= n;
      const w = x1 - x0, h = y1 - y0, size = Math.max(w, h, 1);
      const chord = Math.hypot(pts[n - 1][0] - pts[0][0], pts[n - 1][1] - pts[0][1]);
      const closed = chord < Math.max(30, size * 0.38);
      const heads = [];
      for (let i = 1; i < n; i++) heads.push(Math.atan2(pts[i][1] - pts[i - 1][1], pts[i][0] - pts[i - 1][0]));
      let net = 0, abs = 0;
      const corners = [];
      for (let i = 1; i < heads.length; i++) { const d = wrap(heads[i] - heads[i - 1]); net += d; abs += Math.abs(d); }
      for (let i = 2; i < heads.length; i++) {
        const d = Math.abs(wrap(heads[i] - heads[i - 2]));
        if (d > 1.5 && (!corners.length || i - corners[corners.length - 1] > 2)) corners.push(i);
      }
      const straight = chord / Math.max(1, Lp);
      const info = { pts, raw, n, Lp, speed, cx, cy, x0, x1, y0, y1, w, h, size, closed, net, abs, corners, straight };
      const [W, Hh] = this.size();

      // a line that starts on a koi: it is led along it
      if (S.onKoi && S.onKoi.alive && Lp > 50) return this.leadKoi(S.onKoi, info);
      // along the bank: a current along the edge
      const nearBank = pts.filter(([x, y]) => x < 36 || x > W - 36 || y > Hh - 36).length / n;
      if (nearBank > 0.7 && Lp > 110) return this.bank(info);
      // a heart: closed, about one turn, a point at the bottom, begun at the top
      const bottomCorner = corners.some(i => pts[i][1] > y0 + h * 0.6);
      if (closed && Math.abs(net) > 1.2 * Math.PI && Math.abs(net) < 3.3 * Math.PI && corners.length >= 1 && corners.length <= 3 && bottomCorner && pts[0][1] < y0 + h * 0.5 && h > 30) return this.heart(info);
      // a figure eight: closed, turning both ways about equally
      if (chord < size * 0.5 && Math.abs(net) < 0.9 * Math.PI && abs > 2.2 * Math.PI && corners.length <= 2 && size > 50) return this.eight(info);
      // round and round
      if (Math.abs(net) >= 1.35 * Math.PI) {
        const third = Math.max(2, Math.floor(n / 3)), rad = (a, b) => { let r = 0; for (let i = a; i < b; i++) r += Math.hypot(pts[i][0] - cx, pts[i][1] - cy); return r / (b - a); };
        const r0 = rad(0, third), r1 = rad(n - third, n), loops = Math.abs(net) / TAU;
        if (loops >= 1.1 && r1 < r0 * 0.6) return this.spiral(info, true);
        if (loops >= 1.1 && r1 > r0 * 1.65) return this.spiral(info, false);
        return !!this.traced(S.pts);
      }
      // a zigzag or a scribble: choppy water
      if (corners.length >= 3 && straight < 0.65) return this.chop(info);
      // a line: a flick, or a slow drag
      if (straight >= 0.7) {
        if (speed > 420) return this.flick(info);
        if (speed < 280 && Lp > 80) return this.drag(info);
        return this.flick(info, 0.6);
      }
      if (speed < 280 && Lp > 120) return this.drag(info);
      return false;
    },

    // 1. A flick: koi near the line dart off the way it went; a greedy one may come to look
    // at floating food instead; deep down, a koi hardly notices.
    flick(I, strength = 1) {
      const [ax, ay] = I.pts[0], [bx, by] = I.pts[I.n - 1], L = Math.hypot(bx - ax, by - ay) || 1, ux = (bx - ax) / L, uy = (by - ay) / L;
      const floating = this.food.filter(f => !f.gone && (f.depth || 0) < 0.2);
      for (const k of this.koi) {
        if (!k.alive || k.leap || k.mode === 'leave') continue;
        const t = Math.max(0, Math.min(L, (k.x - ax) * ux + (k.y - ay) * uy)), d = Math.hypot(k.x - (ax + ux * t), k.y - (ay + uy * t));
        if (d > 100 * strength) continue;
        if (k.z > 0.65 && Math.random() < 0.7) continue;
        if (floating.length && temper(k).greedy > 0.6 && Math.random() < 0.6) { k.hunt(floating[0]); continue; }
        if (temper(k).curious > 0.6 && Math.random() < 0.3) { k.look(bx, by); continue; }
        k.dart(ux, uy);
      }
      return true;
    },

    // 2. A slow drag: a curious koi follows a little way behind, as it would a hand; a shy
    // one keeps its distance; sometimes nobody follows.
    drag(I) {
      const pool = this.koi.filter(k => k.alive && !this.busy(k) && k.mode !== 'flee').sort((a, b) => temper(b).curious - temper(a).curious);
      const k = pool.find(k => Math.random() < temper(k).curious * (1 - 0.15 * (k.scared || 0)));
      if (!k) return true;
      if (shyness(k) > 0.6) { const [x, y] = I.pts[I.n - 1]; k.look(x, y); return true; }
      k.lead(this.every(I.pts, 22).map(([x, y]) => this.inWater(k, x, y)), Math.max(16, Math.min(32, I.speed * 0.25)), rand(2, 5));
      k.zHold = { z: 0.15, until: now() + 12 };
      return true;
    },

    // 5. A zigzag or scribble: choppy water, the moon's light in pieces, and the koi go to
    // the bottom and stay wary there a while.
    chop(I) {
      for (let i = 0; i < 14; i++) this.later(() => this.ring(this.water, rand(I.x0, I.x1), rand(I.y0, I.y1), i % 3 ? 'rain' : 'faint'), i * rand(50, 110));
      for (let i = 0; i < 10; i++) this.flows.push({ x: rand(I.x0, I.x1), y: rand(I.y0, I.y1), vx: rand(-0.8, 0.8), vy: rand(-0.8, 0.8), m: 0.8, r: 30, t: 0, life: 1.6 });
      if (this.moonAt(I.cx, I.cy, 120)) { this.moonKick = 1.6; this.moonCalm = 0.5; }
      const t = now();
      for (const k of this.koi) {
        if (!k.alive || k.leap || k.mode === 'leave' || Math.hypot(k.x - I.cx, k.y - I.cy) > I.size / 2 + 160) continue;
        k.startle(I.cx, I.cy);
        k.wary = t + rand(20, 40) * (0.6 + shyness(k));
      }
      return true;
    },

    // 6. A spiral: inward, the koi wind down to the bottom and settle, as if to sleep;
    // outward, they rise toward the surface and bask.
    spiral(I, inward) {
      const live = this.koi.filter(k => k.alive && k.mode !== 'leave' && !k.leap);
      const r = Math.max(30, I.size / 2), dir = Math.sign(I.net), t = now();
      const start = live.length ? Math.atan2(live[0].y - I.cy, live[0].x - I.cx) : 0;
      live.forEach((k, i) => {
        k.mode = 'circle'; k.path = null; k.turn = 2;
        k.ring = { x: I.cx, y: I.cy, r: inward ? r : r * 0.35, grow: inward ? -r / 7 : r / 7, min: 14, max: r * 1.2, w: dir * Math.min(1.2, 55 / r), sy: SQ, a: start - i * TAU / live.length * dir };
        k.zHold = { z: inward ? 0.55 : 0.08, until: t + 30 };
      });
      this.ring(this.water, I.cx, I.cy, 'faint');
      const ring = live.map(k => k.ring);
      this.later(() => {
        const t2 = now();
        for (const k of live) if (k.mode === 'circle' && ring.includes(k.ring)) {
          k.release(inward ? rand(25, 40) : rand(10, 18));
          k.zHold = inward ? { z: 0.97, until: t2 + rand(25, 40) } : { z: 0.04, until: t2 + rand(12, 20) };
        }
      }, rand(5500, 7000));
      return true;
    },

    // 7. A figure eight: two koi swim it, crossing in the middle, then part. Now and then
    // all three, one behind another.
    eight(I) {
      // its long axis and its width
      let sxx = 0, syy = 0, sxy = 0;
      for (const [x, y] of I.pts) { const dx = x - I.cx, dy = y - I.cy; sxx += dx * dx; syy += dy * dy; sxy += dx * dy; }
      const th = 0.5 * Math.atan2(2 * sxy, sxx - syy), ux = Math.cos(th), uy = Math.sin(th);
      let A = 0, B = 0;
      for (const [x, y] of I.pts) { const dx = x - I.cx, dy = y - I.cy; A = Math.max(A, Math.abs(dx * ux + dy * uy)); B = Math.max(B, Math.abs(-dx * uy + dy * ux)); }
      A = Math.max(40, A); B = Math.max(24, B);
      const at = s => [I.cx + ux * A * Math.sin(s) - uy * B * Math.sin(2 * s), I.cy + uy * A * Math.sin(s) + ux * B * Math.sin(2 * s)];
      const live = this.koi.filter(k => k.alive && !this.busy(k) && k.mode !== 'flee').sort((a, b) => Math.hypot(a.x - I.cx, a.y - I.cy) - Math.hypot(b.x - I.cx, b.y - I.cy));
      const train = live.length >= 3 && Math.random() < 0.2;
      const who = train ? live.slice(0, 3) : live.slice(0, 2);
      who.forEach((k, i) => {
        const s0 = train ? -i * 0.55 : i * Math.PI, path = [];
        for (let s = s0; s <= s0 + TAU * 1.5; s += 0.3) path.push(this.inWater(k, ...at(s)));
        k.lead(path, rand(26, 32), rand(2, 5));
      });
      return true;
    },

    // 8. A heart: two koi meet nose to nose in the middle of it for a moment, and a blossom
    // petal comes down beside them.
    heart(I) {
      const live = this.koi.filter(k => k.alive && !this.busy(k) && k.mode !== 'flee' && !k.visitor).sort((a, b) => Math.hypot(a.x - I.cx, a.y - I.cy) - Math.hypot(b.x - I.cx, b.y - I.cy));
      const [a, b] = live;
      const cx = I.cx, cy = I.cy;
      if (a && b) {
        const [l, r] = a.x < b.x ? [a, b] : [b, a];
        l.lead([this.inWater(l, cx - l.L * 1.7, cy), this.inWater(l, cx - l.L * 0.55, cy)], 26, rand(5, 7));
        r.lead([this.inWater(r, cx + r.L * 1.7, cy), this.inWater(r, cx + r.L * 0.55, cy)], 26, rand(5, 7));
        l.zHold = r.zHold = { z: 0.06, until: now() + 14 };
      }
      this.later(() => { this.petal(cx + rand(-30, 30), cy - rand(20, 40)); this.ring(this.water, cx, cy, 'rain'); }, a && b ? 4500 : 600);
      return true;
    },

    // 9. A line that starts on a koi: it is led along it. A shy one may give up halfway.
    leadKoi(k, I) {
      let path = this.every(I.pts, 20).map(([x, y]) => this.inWater(k, x, y));
      if (Math.random() < shyness(k) * 0.6) path = path.slice(0, Math.max(2, Math.floor(path.length * rand(0.4, 0.7))));
      k.lead(path, Math.max(18, Math.min(40, I.speed * 0.35)), rand(2, 5));
      k.zHold = { z: 0.14, until: now() + 10 };
      return true;
    },

    // 11. Along the bank: a slow current runs along the edge; pads and petals drift with it.
    bank(I) {
      const pts = this.every(I.pts, 20);
      for (let i = 1; i < pts.length; i++) {
        const [x, y] = pts[i], dx = x - pts[i - 1][0], dy = y - pts[i - 1][1], d = Math.hypot(dx, dy) || 1;
        this.flows.push({ x, y, vx: dx / d * 0.7, vy: dy / d * 0.7, m: 0.4, r: 42, t: 0, life: 6.5 });
      }
      return true;
    },

    // Points along a path, about `step` apart.
    every(pts, step) {
      const out = [pts[0]];
      for (const p of pts) { const q = out[out.length - 1]; if (Math.hypot(p[0] - q[0], p[1] - q[1]) >= step) out.push(p); }
      if (out[out.length - 1] !== pts[pts.length - 1]) out.push(pts[pts.length - 1]);
      return out;
    },

    // 10. A fingertip held in the water, then trailed: a koi may come up and nibble at it.
    fingertip(S, x, y) {
      this.ring(this.water, x, y, 'rain');
      const pool = this.koi.filter(k => k.alive && !this.busy(k) && k.mode !== 'flee' && Math.hypot(k.x - x, k.y - y) < 320);
      pool.sort((a, b) => (temper(b).curious + temper(b).greedy) - (temper(a).curious + temper(a).greedy));
      const k = pool.find(k => Math.random() < (temper(k).curious + temper(k).greedy) / 2 * (1 - shyness(k) * 0.5) + 0.15);
      if (!k) return;
      k.mode = 'follow'; k.path = null; k.turn = rand(1.6, 2.2); k.target = this.inWater(k, x, y);
      k.zHold = { z: 0.03, until: now() + 60 };
      S.nib = this.nibble = { k, at: [x, y], next: 0 };
    },

    nibbleStep(time) {
      const N = this.nibble, k = N.k;
      if (!k.alive || k.mode !== 'follow') { this.nibble = null; return; }
      const [x, y] = N.at, a = Math.atan2(k.y - y, k.x - x);
      k.target = this.inWater(k, x + Math.cos(a) * k.L * 0.2, y + Math.sin(a) * k.L * 0.2);
      const [hx, hy] = k.sp ? k.sp[0] : [k.x, k.y];
      if (Math.hypot(hx - x, hy - y) < k.L * 0.35 && time > N.next) {
        N.next = time + rand(0.5, 1.1);
        this.ring(this.water, hx, hy, 'rain');
        if (Math.random() < 0.4) this.splashAt(hx, hy, 'gulp', 0.5);
      }
    },

    // ---- what a touch sounds like, and the light that goes with its note ----

    // A touch of the water, heard (sound.water): a note (a koi's lower, a pad's in the
    // middle, open water's by height), or the frog. When the note sounds (on the music's beat, a moment later), a
    // glint of light runs over the ring it made (Jack's 9a), so sight and sound land together.
    hearTap(x, y, force, ms) {
      const [W, H] = this.size(), hit = this.koiAt(x, y);
      let at = null;
      // only the frog has a voice of its own; the rest sound as the water does
      if (this.frogAt(x, y)) { sound.water.frog(x / W, this.frog.pitch); return; }
      if (hit && hit.alive && !hit.fry) at = sound.water.koi(this.nature(hit), x / W);
      else if (!hit && this.padAt(x, y)) at = sound.water.pad(x / W);
      else at = sound.water.tap(x / W, y / H, ms, force);
      if (at != null) this.glint(x, y, at);
    },
    glint(x, y, delay) {
      if (this.still) return;
      if (this.real) { this.real.bloom(x, y, delay); return; }       // a glint of the sun blooms in the water itself
      const g = svg('ellipse', { class: 'glint', rx: 0, ry: 0, cx: f1(x), cy: f1(y) });
      g.style.opacity = '0';
      this.rip.append(g);
      let t = -delay;
      this.acts.push(dt => {
        t += dt;
        if (t > 0.6 || !g.isConnected) { g.remove(); return false; }
        if (t < 0) return true;
        const r = 14 + t * 60;
        g.setAttribute('cx', f1(x + r * 0.5)); g.setAttribute('cy', f1(y - r * 0.12));
        g.setAttribute('rx', f1(6 + t * 12)); g.setAttribute('ry', '2.2');
        g.style.opacity = (0.8 * (1 - t / 0.6)).toFixed(2);
        return true;
      });
    },

    // ---- taps ----

    // A tap on a lily pad: at its middle, it dips (a film of water runs over it and beads
    // off, or it bobs twice); at its edge, it tips (that edge under, the far one lifting and
    // dripping) and rocks level; two quick taps turn it slowly on its stem. A koi resting
    // under it bolts, and the pad lurches. A frog on it may leap off.
    tapPad(p, x, y) {
      const t = now(), dx = x - p.x, dy = (y - p.y) / SQ, q = Math.hypot(dx, dy) / p.r;
      if (this.frog && this.frog.pad === p && Math.random() < 0.7 * (1 - this.frog.bold * 0.6)) this.later(() => this.frogLeap(false, this.frog && this.frog.bold < 0.3), 120);
      // the flower
      if (p.flower && Math.hypot(x - (p.x + p.r * 0.08), (y - (p.y - p.r * 0.03 * SQ)) / SQ) < p.r * 0.42) {
        if (this.isNight) { p.nodv += rand(3, 5) * (Math.random() < 0.5 ? -1 : 1); return; }
        if ((p.shed || 0) < 5) { p.shed = (p.shed || 0) + 1; p.nodv += rand(2, 3); this.later(() => this.petal(p.x + rand(-6, 6), p.y + rand(-4, 4), true), 250); return; }
      }
      const under = this.koi.find(k => k.alive && !this.busy(k) && Math.hypot(k.x - p.x, k.y - p.y) < p.r + k.L * 0.4);
      if (t - (p.lastTap || 0) < 0.45) {
        p.spin = rand(14, 24) * (Math.random() < 0.5 ? -1 : 1); p.spinT = rand(4, 6);
        p.lastTap = 0;
        return;
      }
      p.lastTap = t;
      if (under) {
        under.startle(x, y);
        const a = Math.atan2(under.y - p.y, under.x - p.x);
        p.vx -= Math.cos(a) * 26; p.vy -= Math.sin(a) * 18; p.dv -= 2.4; p.va += rand(-40, 40);
        return;
      }
      if (q > 0.55) {
        p.tang = Math.atan2(dy, dx); p.tl = 1; p.tlv = 0;
        p.dv -= 0.8;
        for (let i = 0; i < 3; i++) this.later(() => this.ring(this.water, p.x - Math.cos(p.tang) * p.r * 0.95 + rand(-5, 5), p.y - Math.sin(p.tang) * p.r * 0.95 * SQ + rand(-3, 3), 'rain'), 500 + i * rand(180, 320));
        return;
      }
      if (Math.random() < 0.55) {
        // a film of water over it, beading off at the edge
        p.dv -= 2.6; p.va += rand(-25, 25); p.wetT = 1.8;
        p.drops = [0, 1, 2, 3].map(() => ({ a: rand(0, TAU), r: rand(0.05, 0.3), v: rand(0.35, 0.6) }));
      } else {
        // down, and it bobs: twice up and back before it settles
        p.dv -= 2.2; p.bob = 1.6; p.va += rand(-20, 20);
      }
    },

    // Each frame for each pad: tipping, spinning on its stem, nodding flower, a wet film,
    // drops beading off, being dragged by a finger.
    padPlay(p, dt) {
      if (p.tl || p.tlv) {
        p.tlv += (-p.tl * 30 - p.tlv * 4.2) * dt; p.tl += p.tlv * dt;
        if (Math.abs(p.tl) < 0.005 && Math.abs(p.tlv) < 0.01) p.tl = p.tlv = 0;
      }
      if (p.spinT > 0) { p.spinT -= dt; p.va += (p.spin - p.va) * Math.min(1, dt * 2); if (p.spinT <= 0) p.spin = 0; }
      if (p.bob > 0) { p.bob -= dt; p.dv += p.dv * 3.2 * dt; }               // less damping: it bobs
      if (p.nod || p.nodv) {
        p.nodv += (-p.nod * 40 - p.nodv * 5) * dt; p.nod += p.nodv * dt;
        if (Math.abs(p.nod) < 0.003 && Math.abs(p.nodv) < 0.01) p.nod = p.nodv = 0;
      }
      if (p.drag) {
        // pulled through the water by a finger, its stem holding it back
        const [tx, ty] = p.drag, ox = tx - p.ax, oy = ty - p.ay, od = Math.hypot(ox, oy / SQ), most = p.r * 1.8;
        const k = od > most ? most / od : 1, gx = p.ax + ox * k, gy = p.ay + oy * k;
        p.vx += ((gx - p.x) * 9 - p.vx * 3) * dt; p.vy += ((gy - p.y) * 9 - p.vy * 3) * dt;
        if (Math.random() < dt * 4) this.ring(this.water, p.x - p.vx * 0.06, p.y - p.vy * 0.06, 'wake');
      }
      // the tipped edge under the water, the lifted one dripping
      const r = p.ir, c = Math.cos(p.tang), s = Math.sin(p.tang), sub = Math.max(0, p.tl), lift = Math.max(0, -p.tl);
      if (sub > 0.02 || lift > 0.02) {
        const side = sub >= lift ? 1 : -1, m = Math.max(sub, lift);
        p.sub.setAttribute('cx', f1(c * r * 0.78 * side)); p.sub.setAttribute('cy', f1(s * r * 0.78 * SQ * side));
        p.sub.setAttribute('rx', f1(r * 0.42)); p.sub.setAttribute('ry', f1(r * 0.2));
        p.sub.setAttribute('transform', `rotate(${(Math.atan2(s * SQ, c) * 180 / Math.PI + 90).toFixed(0)} ${f1(c * r * 0.78 * side)} ${f1(s * r * 0.78 * SQ * side)})`);
        p.sub.style.opacity = (0.7 * m).toFixed(2);
      } else if (p.sub.style.opacity !== '0') p.sub.style.opacity = '0';
      if (p.wetT > 0) {
        p.wetT -= dt;
        const o = Math.min(1, p.wetT / 1.2);
        p.wet.setAttribute('rx', f1(r * 0.62)); p.wet.setAttribute('ry', f1(r * 0.62 * SQ)); p.wet.style.opacity = (0.45 * o).toFixed(2);
        for (const d of p.drops) {
          if (d.done) continue;
          d.r += d.v * dt;
          if (d.r >= 0.95) { d.done = true; this.ring(this.water, p.x + Math.cos(d.a) * p.r, p.y + Math.sin(d.a) * p.r * SQ, 'rain'); }
        }
      } else if (p.wet.style.opacity !== '0') p.wet.style.opacity = '0';
    },

    // A tap on a koi that did not kill it: one of several answers, by its nature and mood.
    tapKoi(k, x, y) {
      const T = temper(k), fresh = now() - (this.fedAt || -99) < 20, t = now();
      const shy = shyness(k);
      const ways = k.visitor
        ? { dart: 1, roll: 0.6, curious: 0.5 }
        : { dart: 0.35 + shy * 0.4, roll: 0.25, hide: shy * 0.9, curious: T.curious * (1 - shy) * 0.8, beg: T.greedy * (fresh ? 1.1 : 0.35), slap: k.z < 0.5 ? T.bold * 0.4 : 0 };
      const way = choose(ways);
      if (way === 'dart') { k.startle(x, y); return; }
      if (way === 'roll') {
        // a quick half roll that flashes its side, and away
        k.rollT = 0.8; k.rollDur = 0.8;
        this.later(() => { if (k.alive && !this.busy(k)) k.startle(x, y); }, 450);
        return;
      }
      if (way === 'hide') {
        const pads = this.lilies.slice().sort((a, b) => Math.hypot(a.x - k.x, a.y - k.y) - Math.hypot(b.x - k.x, b.y - k.y));
        const p = pads[0];
        k.scared = Math.min(5, (k.scared || 0) + 1); k.scaredAt = t;
        k.lead([this.inWater(k, p.x, p.y)], rand(50, 70), rand(8, 15), false);
        k.zHold = { z: 0.5, until: t + rand(9, 16) };
        return;
      }
      if (way === 'curious') {
        // it turns and comes to see the finger
        const a = Math.atan2(k.y - y, k.x - x);
        k.lead([this.inWater(k, x + Math.cos(a) * k.L * 0.4, y + Math.sin(a) * k.L * 0.4)], rand(18, 26), rand(3, 6));
        k.zHold = { z: 0.08, until: t + 7 };
        return;
      }
      if (way === 'beg') { this.beg(k, x, y); return; }
      // a slap of the tail that throws water over the cards nearby
      if (k.sp) { const [tx, ty] = k.sp[22]; this.splashAt(tx, ty, 'slap', 1.7); this.ring(this.top, tx, ty, 'faint'); }
      k.startle(x, y);
    },

    // Comes up to a point and mouths at the surface, begging.
    beg(k, x, y) {
      const a = Math.atan2(k.y - y, k.x - x);
      k.lead([this.inWater(k, x + Math.cos(a) * k.L * 0.15, y + Math.sin(a) * k.L * 0.15)], rand(24, 34), rand(3, 5));
      k.zHold = { z: 0.02, until: now() + 8 };
      let n = Math.floor(rand(3, 6));
      const mouth = () => {
        if (!k.alive || !k.zHold || n-- <= 0) return;
        const [hx, hy] = k.sp ? k.sp[0] : [k.x, k.y];
        if (Math.hypot(hx - x, hy - y) < k.L * 0.6) this.ring(this.water, hx, hy, 'rain');
        this.later(mouth, rand(450, 800));
      };
      this.later(mouth, 900);
    },

    // A tap on floating food: it sinks sooner, and the nearest koi notices it.
    tapFood(x, y) {
      const f = this.food.find(f => !f.gone && (f.depth || 0) < 0.15 && Math.hypot(f.x - x, f.y - y) < 12);
      if (!f) return false;
      f.float = Math.min(f.float, f.age + 0.15); f.sink *= 0.7;
      const k = this.koi.filter(k => k.alive && !this.busy(k)).sort((a, b) => Math.hypot(a.x - f.x, a.y - f.y) - Math.hypot(b.x - f.x, b.y - f.y))[0];
      if (k) k.hunt(f);
      return true;
    },

    // The turtle: first tap, its head goes in; the second, it paddles off and dives.
    tapTurtle(x, y) {
      const T = this.shell;
      if (!T || T.z > 0.7 || Math.hypot(x - T.x, y - T.y) > 30 * T.s) return false;
      T.touch();
      return true;
    },

    // The moon's light, near a point (night only).
    moonAt(x, y, reach = 36) {
      if (!this.isNight) return false;
      const b = this.moon.getBoundingClientRect(), w = this.water.getBoundingClientRect();
      if (!b.width) return false;
      const mx = b.left - w.left + b.width / 2, my = b.top - w.top + b.height / 2;
      return Math.hypot(x - mx, (y - my) * 1.6) < reach;
    },

    // ---- the dragonfly (Jack's 5a-e, f1, g3) ----
    // It darts and hovers like a real one, looks the king over (down, up, and down again)
    // before it settles, lives at rest (wings, tail, head), now and then leaves to dip its
    // tail on the water and comes back, and once in a long while a koi leaps for it and
    // misses. By day only: at night the fireflies come instead.

    land(c) {
      const L = this.table.L;
      if (this.fly || this.still || !L || this.isNight) return;
      const [W] = this.size();
      const d = el('div', { class: 'pond-fly flying', html: '<svg viewBox="-26 -16 52 50">' + DRAGONFLY + '</svg>' });
      d.style.left = '0px'; d.style.top = '0px';
      this.top.append(d);
      const perch = () => [c.x + L.cw * 0.62, c.y + L.ch * 0.34];
      const [px, py] = perch(), from = px > W / 2 ? -40 : W + 40;
      const F = this.fly = { el: d, card: c, perch, x: from, y: py - rand(120, 220), a: from < 0 ? 90 : -90, aw: 0, mode: 'arrive', q: [], t: 0, hover: 0, z: 1, next: now() + rand(25, 50), dips: 0 };
      // a few darts across the table, then down to look at the king
      for (let i = 0; i < 2 + Math.floor(Math.random() * 3); i++) F.q.push({ to: [rand(0.1, 0.9) * W, py - rand(30, 200)], hover: rand(0.25, 0.9) });
      F.q.push({ to: 'over', hover: rand(0.5, 0.9) }, { to: 'perch', hover: 0.45, touch: true }, { to: 'over', hover: rand(0.3, 0.6) });
      if (Math.random() < 0.5) F.q.push({ to: [px + rand(-70, 70), py - rand(40, 90)], hover: rand(0.3, 0.6) }, { to: 'over', hover: 0.4 });
      F.q.push({ to: 'perch', settle: true });
      this.flyPlace(F);
      const pair = store.get('pond:flyPair', 0);
      if (pair > 0) { store.set('pond:flyPair', pair - 1); this.later(() => { if (this.fly === F) this.mateCome(); }, rand(1500, 4000)); }
    },

    // The second dragonfly (hatched from eggs laid in an earlier deal). It keeps to the open
    // water: darts and hovers, rests on a lily pad for a while, and goes when the first goes.
    // A touch near it sends it darting off to another place.
    mateCome() {
      if (this.mate || this.mateGone || this.still || this.isNight || !this.fly) return;
      const [W, H] = this.size(), top = this.openTop();
      const d = el('div', { class: 'pond-fly pond-fly-mate flying', html: '<svg viewBox="-26 -16 52 50">' + DRAGONFLY + '</svg>' });
      d.style.left = '0px'; d.style.top = '0px';
      this.top.append(d);
      const M = this.mate = { el: d, mate: true, x: Math.random() < 0.5 ? -40 : W + 40, y: top + rand(0, 80), a: 0, aw: 0, mode: 'roam', q: [], t: 0, hover: 0, z: 1, next: 0, dips: 0 };
      const pad = () => { const ps = this.lilies.filter(p => p.y > top + 10 && p.y < H - 20 && !(this.frog && this.frog.pad === p)); return ps.length ? pick(ps) : null; };      // (never the frog's pad)
      M.spot = pad();
      M.perch = () => (M.spot ? [M.spot.x + 4, M.spot.y - 2] : [W * 0.5, (top + H) / 2]);
      M.roam = () => {
        M.mode = 'roam'; M.el.classList.add('flying');
        for (let i = 0; i < 2 + Math.floor(Math.random() * 3); i++) M.q.push({ to: [rand(0.1, 0.9) * W, rand(top + 10, H - 30)], hover: rand(0.3, 1.1) });
        M.spot = pad();
        if (M.spot) M.q.push({ to: 'over', hover: rand(0.3, 0.6) }, { to: 'perch', settle: true });
      };
      M.roam();
      this.flyPlace(M);
    },

    // The second dragonfly, touched (Jack, 2026-12-10): it leaves, and does not come back this deal.
    mateOff(forDeal = false) {
      const M = this.mate;
      if (forDeal) this.mateGone = true;
      if (!M) return;
      this.mate = null; M.link = null;
      const [W] = this.size(), out = M.x < W / 2 ? -60 : W + 60;
      M.q = [{ to: [M.x + rand(-60, 60), M.y - rand(40, 90)], hover: rand(0.05, 0.2) }, { to: [out, M.y - rand(150, 300)], hover: 0, gone: true }];
      M.mode = 'leave'; M.seg = null; M.hover = 0; M.el.classList.add('flying');
      (this.leavers || (this.leavers = [])).push(M);
    },

    // A near miss (Jack, 2026-12-10, "startled by near misses"): a touch or a card landing
    // right beside the resting dragonfly. It hops up, hovers, and settles again; it does not
    // leave, and it is no more shy for it. Its quiet time starts over.
    flyHop() {
      const F = this.fly;
      if (!F || F.mode !== 'rest' || F.seg) return false;
      const [px, py] = F.perch();
      F.mode = 'hop'; F.calm = 0; F.el.classList.add('flying');
      F.q = [{ to: [px + rand(-26, 26), py - rand(30, 52)], hover: rand(0.5, 1.1) }, { to: 'over', hover: rand(0.3, 0.6) }, { to: 'perch', settle: true }];
      this.later(() => this.mateStartle(), rand(120, 320));
      return true;
    },

    // The first hops, and a moment later the second startles too (Jack, 2026-12-10): up off
    // its pad, a hover, and down again; in the air, a quick dart aside. It does not leave.
    mateStartle() {
      const M = this.mate;
      if (!M || M.link || M.mode === 'join') return false;
      const up = { to: [M.x + rand(-34, 34), M.y - rand(28, 56)], hover: rand(0.4, 0.9) };
      if (M.mode === 'rest') {
        M.mode = 'roam'; M.next = 0; M.el.classList.add('flying');
        M.q = this.frog && this.frog.pad === M.spot ? [up] : [up, { to: 'over', hover: rand(0.3, 0.6) }, { to: 'perch', settle: true }];
      } else M.q.unshift(up);
      M.startled = (M.startled || 0) + 1;
      return true;
    },

    // Now and then the two fly in tandem (Jack, 2026-12-10), as a pair of real ones does: the
    // second comes to the first on the king, the first lifts off, and they cross the open
    // water a few darts together, one close behind the other; then the first goes back to the
    // king and the second to the water. A touch on either ends it as a touch always does.
    mateTandem() {
      const F = this.fly, M = this.mate;
      if (!F || !M || M.link || F.mode !== 'rest' || F.seg || this.ending || this.still) return false;
      const [px, py] = F.perch();
      M.mode = 'join'; M.next = 0; M.el.classList.add('flying');
      M.q = [{ to: [px - 12, py - 22], hover: 0.35, join: true }];
      return true;
    },
    tandemGo() {
      const F = this.fly, M = this.mate;
      if (!M) return;
      if (!F || F.mode !== 'rest' || F.seg) { M.roam(); return; }      // (the first has gone or is busy: never mind)
      const [W, H] = this.size(), top = this.openTop();
      F.mode = 'tandem'; F.el.classList.add('flying');
      F.q = [{ to: 'over', hover: 0.3 }];
      for (let i = 0; i < 3 + Math.floor(Math.random() * 2); i++) F.q.push({ to: [rand(0.12, 0.88) * W, rand(top + 10, Math.max(top + 11, H - 40))], hover: rand(0.25, 0.7), slow: true });
      F.q.push({ to: 'over', hover: 0.45, part: true }, { to: 'perch', settle: true });
      M.link = F; M.q = []; M.seg = null; M.hover = 0; M.mode = 'tandem';
      this.tandems = (this.tandems || 0) + 1;
    },
    tandemEnd() {
      const M = this.mate;
      if (!M || !M.link) return;
      M.link = null; M.roam();
    },
    // Whether a point on the table is right beside the dragonfly (within about a card and a half), but not on it.
    flyNear(x, y) {
      const F = this.fly, L = this.table.L;
      return !!(F && L && F.mode === 'rest' && Math.hypot(x - F.x, y - F.y) < L.cw * 1.5);
    },

    flyOff(scared = false) {
      const F = this.fly;
      if (!F) return;
      this.fly = null;
      const D = this.shy || (this.shy = { scares: 0, back: 60000, gone: false });
      D.scares++; D.left = performance.now();
      D.back = 60000 * 2 ** D.scares * rand(0.8, 1.25) * (scared ? 1.3 : 1);
      if (Math.random() < Math.min(0.85, 0.25 * D.scares)) D.gone = true;
      if (this.still) { F.el.remove(); return; }
      // off it goes: a dart or two, then up and away
      const [W] = this.size(), out = Math.random() < 0.5 ? -60 : W + 60;
      F.q = [{ to: [F.x + rand(-80, 80), F.y - rand(40, 90)], hover: rand(0.05, 0.2) }, { to: [out, F.y - rand(150, 300)], hover: 0, gone: true }];
      F.mode = 'leave'; F.seg = null; F.hover = 0;
      F.el.classList.add('flying');
      (this.leavers || (this.leavers = [])).push(F);
      this.mateOff();
    },

    // Places the dragonfly: where it is, which way it faces, how high (bigger when high).
    flyPlace(F) {
      F.el.style.transform = `translate(${f1(F.x - 26)}px, ${f1(F.y - 20)}px) rotate(${F.a.toFixed(0)}deg) scale(${(0.9 + 0.2 * F.z).toFixed(3)})`;
      F.el.style.filter = `drop-shadow(${f1(1 + 6 * F.z)}px ${f1(3 + 14 * F.z)}px ${f1(2 + 2 * F.z)}px #0a1a2a${F.z > 0.5 ? '30' : '40'})`;
    },

    flyStep(dt, time) {
      const F = this.fly;
      if (F) {
        this.flyMove(F, dt, time);
        // left in peace (Jack, 2026-12-10, "reward patience"): three quiet minutes at rest on the
        // king and it lays its eggs; the next three dragonflies to come bring a second with them
        if (F.mode === 'rest') { F.calm = (F.calm || 0) + dt; if (F.calm > CALM && !F.laid && !this.ending) { F.laid = true; F.lay = true; this.flyEggs(F); } }
      }
      if (this.mate) this.flyMove(this.mate, dt, time);
      for (const L of this.leavers || []) this.flyMove(L, dt, time);
    },

    // One dragonfly, one frame: a dart to the next point (quick, a sharp turn first, an
    // abrupt stop), then a hover, trembling a little.
    flyMove(F, dt, time) {
      if (!F.el.isConnected) return;
      if (F.link) {                                      // in tandem: close behind the first, facing as it faces
        const L = F.link;
        if (this.fly !== L || L.mode !== 'tandem') { F.link = null; F.roam(); }
        else {
          const r = (L.a - 90) * Math.PI / 180, k = Math.min(1, dt * 16);
          F.x += (L.x - Math.cos(r) * 15 - F.x) * k; F.y += (L.y - Math.sin(r) * 15 - F.y) * k;
          F.a += wrap((L.a - F.a) * Math.PI / 180) * 180 / Math.PI * k; F.z = L.z;
          this.flyPlace(F);
          return;
        }
      }
      if (F.seg) {
        const S = F.seg;
        S.t += dt;
        // turn first (sharply), then go
        const turn = Math.min(1, S.t / 0.08);
        F.a = S.a0 + wrap((S.a1 - S.a0) * Math.PI / 180) * 180 / Math.PI * turn;
        const u = Math.max(0, Math.min(1, (S.t - 0.06) / S.dur)), e = 1 - (1 - u) ** 3;
        F.x = S.x0 + (S.x1 - S.x0) * e; F.y = S.y0 + (S.y1 - S.y0) * e;
        F.z += ((S.z1 ?? 1) - F.z) * Math.min(1, dt * 6);
        if (u >= 1) {
          F.seg = null; F.hover = S.hover;
          if (S.touch) { F.el.classList.remove('flying'); F.touchT = 0.45; }
          if (S.gone) { F.el.remove(); this.leavers = (this.leavers || []).filter(L => L !== F); return; }
          if (S.dip) this.flyDip(F, S.dip);
          if (S.join) this.tandemGo();
          if (S.part) this.tandemEnd();
          if (S.settle) { F.mode = 'rest'; F.el.classList.remove('flying'); F.hover = 0; F.z = 0; sound.water.fly(F.x / this.size()[0]); }
        }
      } else if (F.touchT > 0) {
        F.touchT -= dt;
        if (F.touchT <= 0) F.el.classList.add('flying');
      } else if (F.hover > 0) {
        F.hover -= dt;
        F.x += Math.sin(time * 41) * 0.35; F.y += Math.cos(time * 37) * 0.3;
      } else if (F.q.length) {
        const n = F.q.shift(), [px, py] = F.perch();
        let [tx, ty] = n.to === 'perch' ? [px, py] : n.to === 'over' ? [px + rand(-6, 6), py - rand(14, 24)] : n.to;
        const d = Math.hypot(tx - F.x, ty - F.y), a1 = Math.atan2(ty - F.y, tx - F.x) * 180 / Math.PI + 90;
        F.el.classList.add('flying');
        F.seg = { t: 0, x0: F.x, y0: F.y, x1: tx, y1: ty, a0: F.a, a1: n.to === 'perch' && n.settle ? -24 + rand(-10, 10) : a1, dur: Math.max(0.16, d / (n.slow ? rand(240, 330) : rand(420, 650))), hover: n.hover || 0, join: n.join, part: n.part, touch: n.touch, settle: n.settle, gone: n.gone, dip: n.dip, z1: n.to === 'perch' ? 0 : n.dip ? 0.15 : 1 };
      } else if (F.mate && F.mode === 'roam') {
        F.roam();                                       // (no pad to rest on: it keeps to the air)
      } else if (F.mode === 'rest') {
        // at rest on the king: now and then it goes to dip its tail on the water
        const [px, py] = F.perch();
        F.x = px; F.y = py;
        if (F.mate) { if (!F.next) F.next = time + rand(4, 10); else if (this.frog && this.frog.pad === F.spot) { F.next = 0; F.roam(); } else if (time > F.next) { F.next = 0; if (!(Math.random() < 0.3 && this.mateTandem())) F.roam(); } }      // (the frog lands on its pad: it is off at once)
        else if (time > F.next) {
          F.next = time + rand(25, 60);
          if (Math.random() < 0.5 && !this.ending) this.flyEggs(F);
        }
      }
      this.flyPlace(F);
    },

    // Off the card to lay eggs: down to open water, the tail touched to it two or three
    // times (tiny rings), and back to the king. Once in a while a koi leaps for it.
    flyEggs(F) {
      const [W, H] = this.size(), top = this.openTop();
      const x = rand(W * 0.15, W * 0.85), y = rand(top + 20, Math.max(top + 21, H - 40));
      F.mode = 'dip';
      F.q = [{ to: [x, y - 30], hover: rand(0.3, 0.6) }, { to: [x, y], hover: 0.2, dip: [x, y] }, { to: 'over', hover: 0.5 }, { to: 'perch', settle: true }];
    },

    flyDip(F, [x, y]) {
      if (F.lay) { F.lay = false; store.set('pond:flyPair', 3); this.later(() => this.tag(x, y - 18, 'Eggs'), 700); }
      const n = 2 + Math.floor(Math.random() * 2);
      for (let i = 0; i < n; i++) this.later(() => this.ring(this.water, x + rand(-4, 4) + i * 7, y + rand(-2, 2), 'rain'), i * 280);
      F.hover = n * 0.3;
      // a koi leaps for it, and misses (Jack's 5e: used sparingly)
      if (Math.random() < 0.12) {
        const k = this.koi.filter(k => k.alive && !k.visitor && !this.busy(k) && Math.hypot(k.x - x, k.y - y) < 220).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
        if (k) {
          k.h = Math.atan2(y - k.y, x - k.x);
          this.leapNow(k, 1.2);
          this.later(() => { if (this.fly === F) this.flyOff(true); }, 900);
        }
      }
    },

    // ---- easter eggs ----

    // 1. Fireflies (night): after a quiet half minute, a few come out over the water. Like
    // real ones, the males fly and flash in their own pattern: some a single slow flash on
    // a rising J (a dip, then a climb while lit), some a quick double flash, each with its
    // own rhythm, all dark and nearly invisible between. One or two females sit low by a
    // lily pad and answer a nearby male's flash about two seconds later; he turns toward
    // her. Some nights the males fall into step and flash together. A touch: that one goes
    // dark and darts up and away, and comes back later somewhere else.
    fireflyStart() {
      if (this.fireflies.length || this.still || this.lite) return;
      const [W, H] = this.size(), n = 4 + Math.floor(Math.random() * 3), sync = Math.random() < 0.25;
      const pads = (this.lilies || []).filter(p => p.r > 16);
      for (let i = 0; i < n; i++) {
        const g = svg('g', { class: 'firefly' }), halo = svg('circle', { r: 10, fill: 'url(#pa-glow)', class: 'ff-halo' }), core = svg('circle', { r: 1.6, class: 'ff-core' });
        g.append(halo, core);
        this.air.append(g);
        const glow = svg('ellipse', { class: 'ff-glow', rx: 14, ry: 14 * SQ, fill: 'url(#pa-glow)' });
        this.lights.append(glow);
        const female = i < 2 && pads.length && Math.random() < 0.7, p = female && pick(pads);
        this.fireflies.push({
          g, glow, halo, female, sync,
          x: female ? p.x + rand(-0.6, 0.6) * p.r : rand(0.1, 0.9) * W, y: female ? p.y + rand(-0.4, 0.4) * p.r * SQ : rand(0.2, 0.9) * H,
          h: female ? rand(2, 5) : rand(16, 34), dh: 0, head: rand(0, TAU), turn: 0, sp: rand(14, 30),
          kind: Math.random() < 0.55 ? 'j' : 'double', period: rand(4.5, 7.5), ph: rand(0, 7), bright: rand(0.75, 1.1), size: rand(0.8, 1.2),
          t: 0, life: rand(50, 90), off: 0, lit: 0, answer: -1,
        });
      }
    },

    fireflyStep(dt, time) {
      const [W, H] = this.size(), males = this.fireflies.filter(F => !F.female && F.off <= 0);
      for (const F of this.fireflies) {
        F.t += dt;
        if (F.off > 0) {                                           // touched: dark, darting up and away
          F.off -= dt; F.h += 60 * dt; F.x += Math.cos(F.head) * 70 * dt; F.y += Math.sin(F.head) * 40 * dt;
          if (F.off <= 0) { F.x = rand(0.1, 0.9) * W; F.y = rand(0.2, 0.9) * H; F.h = F.female ? 3 : rand(16, 34); F.ph = rand(0, F.period); }
        } else if (!F.female) {
          // wandering flight: the heading drifts, with pauses to hover
          F.turn += rand(-1, 1) * dt * 2; F.turn *= 1 - dt * 0.8; F.head += F.turn * dt;
          if (F.goal) { const a = Math.atan2(F.goal.y - F.y, F.goal.x - F.x); F.head += Math.atan2(Math.sin(a - F.head), Math.cos(a - F.head)) * dt * 1.5; if (time > F.goalUntil) F.goal = null; }
          if (F.x < 20 || F.x > W - 20 || F.y < 30 || F.y > H - 20) F.head += Math.PI * dt;
          const hover = 0.55 + 0.45 * Math.sin(time * 0.7 + F.ph * 3);
          F.x += Math.cos(F.head) * F.sp * hover * dt; F.y += Math.sin(F.head) * F.sp * hover * SQ * dt;
          F.x = Math.max(10, Math.min(W - 10, F.x)); F.y = Math.max(20, Math.min(H - 10, F.y));
        }
        // the flash
        let lit = 0;
        if (F.off <= 0) {
          if (F.female) {
            if (F.answer >= 0) { F.answer -= dt; if (F.answer < 0) F.flash = 0.0001; }
            if (F.flash) { F.flash += dt; lit = Math.sin(Math.PI * Math.min(1, F.flash / 0.5)); if (F.flash > 0.5) F.flash = 0; }
          } else {
            F.ph += dt;
            if (F.ph >= F.period) {
              F.ph -= F.period;
              // in step with the others, some nights: each nudges its rhythm toward theirs
              if (F.sync) for (const M of males) if (M !== F) M.ph += (M.period - M.ph) * 0.18;
              for (const Q of this.fireflies) if (Q.female && Q.off <= 0 && Q.answer < 0 && Math.hypot(Q.x - F.x, Q.y - F.y) < 170 && Math.random() < 0.6) { Q.answer = rand(1.7, 2.3); F.goal = Q; F.goalUntil = time + 6; }
            }
            const u = F.ph;
            if (F.kind === 'j') { lit = u < 0.6 ? Math.sin(Math.PI * u / 0.6) : 0; F.dh = u < 0.25 ? -8 * Math.sin(Math.PI * u / 0.5) : u < 0.8 ? 10 * Math.sin(Math.PI * (u - 0.25) / 1.1) : 0; }
            else { lit = u < 0.18 ? Math.sin(Math.PI * u / 0.18) : u > 0.5 && u < 0.68 ? Math.sin(Math.PI * (u - 0.5) / 0.18) : 0; F.dh = 0; }
          }
        }
        F.lit += (lit - F.lit) * Math.min(1, dt * 20);
        const life = Math.max(0, Math.min(1, F.t / 3, (F.life - F.t) / 4)), o = life * (0.08 + 0.92 * F.lit) * F.bright * (F.off > 0 ? 0.15 : 1);
        F.g.setAttribute('transform', `translate(${f1(F.x)} ${f1(F.y - F.h - F.dh)}) scale(${(F.size * (0.85 + 0.3 * F.lit)).toFixed(2)})`);
        F.g.style.opacity = o.toFixed(2);
        F.halo.style.opacity = (0.25 + 0.75 * F.lit).toFixed(2);
        F.glow.setAttribute('cx', f1(F.x)); F.glow.setAttribute('cy', f1(F.y));
        F.glow.style.opacity = (life * F.lit * 0.5 * F.bright * (F.off > 0 ? 0 : 1)).toFixed(2);
      }
      const gone = this.fireflies.filter(F => F.t >= F.life || !this.isNight);
      for (const F of gone) { F.g.remove(); F.glow.remove(); }
      if (gone.length) this.fireflies = this.fireflies.filter(F => !gone.includes(F));
    },

    // A press anywhere (board coordinates): a firefly there goes dark and darts away.
    fireflyAt(x, y) {
      const F = this.fireflies.find(F => F.off <= 0 && Math.hypot(F.x - x, F.y - F.h - y) < 24);
      if (!F) return false;
      F.off = rand(6, 12); F.lit = 0; F.flash = 0; F.answer = -1;
      F.head = Math.atan2(F.y - y, F.x - x) || rand(0, TAU);
      return true;
    },

    // 2. A frog (rare): sits on a lily pad, breathing (its sides rise and fall), blinking,
    // now and then turning on the spot or snapping at a gnat. Each frog has its own size,
    // colour, breath and nerve. Touched, it croaks (its call, in tune with the music); a
    // bold one puffs up and turns to face the finger, staying put; most leap to another
    // pad, legs stretched in the air, and the pad dips as it lands; a shy one dives in with
    // a plop, swims under with kicks of its legs, and climbs out onto another pad.
    frogCome() {
      if (this.frog || this.still || this.ending) return;
      const p = pick(this.lilies.filter(p => p.r > 20));
      if (!p) return;
      const g = svg('g', { class: 'frog' });
      g.innerHTML = FROG;
      const bronze = Math.random() < 0.35;
      if (bronze) g.classList.add('frog-bronze');
      const F = this.frog = {
        g, pad: p, a: rand(0, 360), u: rand(-0.3, 0.3), v: rand(-0.3, 0.2), until: now() + rand(120, 240),
        size: rand(0.8, 1.2), bold: Math.random(), breath: rand(1.4, 2.4), pitch: rand(0.9, 1.1),
        torso: g.querySelector('.fr-torso'), hind: g.querySelector('.fr-hind'), lids: [...g.querySelectorAll('.fr-lid')], tongue: g.querySelector('.fr-tongue'),
        blink: rand(2, 6), fidget: rand(4, 9), snap: rand(8, 20), puff: 0, turn: 0, mode: 'sit', kick: 0, stretch: 0,
      };
      this.frogSeat(F);
      this.ring(this.water, p.x, p.y, 'faint');
      this.acts.push((dt, time) => this.frogStep(F, dt, time));
    },

    frogSeat(F) {
      const p = F.pad, s = 0.9 * F.size / (p.k || 1);
      F.g.setAttribute('transform', `translate(${f1(F.u * p.ir)} ${f1(F.v * p.ir * SQ)}) rotate(${F.a.toFixed(0)}) scale(${s.toFixed(3)})`);
      p.g.append(F.g);
    },

    frogStep(F, dt, time) {
      if (this.frog !== F) return false;
      // breathing: the sides swell and ease; faster after a leap or a fright
      F.puff = Math.max(0, F.puff - dt * 0.8); F.stretch += ((F.mode === 'air' ? 1 : 0) - F.stretch) * Math.min(1, dt * 14);
      const rate = F.breath * (1 + F.puff * 1.5), b = 0.5 + 0.5 * Math.sin(time * TAU / rate * 1.6 + F.size * 9);
      if (F.torso) F.torso.setAttribute('transform', `scale(${(1 + 0.05 * b + 0.18 * F.puff).toFixed(3)} ${(1 + 0.02 * b + 0.08 * F.puff).toFixed(3)})`);
      if (F.hind) {
        const k = F.mode === 'swim' ? 0.5 + 0.5 * Math.sin(F.kick) : F.stretch;
        F.hind.setAttribute('transform', `translate(0 ${(4 * k).toFixed(2)}) scale(${(1 - 0.35 * k).toFixed(3)} ${(1 + 0.9 * k).toFixed(3)})`);
      }
      if (F.mode !== 'sit') return;
      F.blink -= dt; const lid = F.blink < 0 ? 1 : 0; if (F.blink < -0.15) F.blink = rand(2.5, 7);
      for (const l of F.lids) l.style.opacity = lid;
      // now and then: a turn on the spot (a little shuffle), or a snap at a gnat
      F.fidget -= dt;
      if (F.fidget <= 0) { F.fidget = rand(4, 10) * (0.6 + F.bold); F.turn = rand(-70, 70); }
      if (F.turn) { const d = Math.sign(F.turn) * Math.min(Math.abs(F.turn), 180 * dt); F.a += d; F.turn -= d; this.frogSeat(F); }
      F.snap -= dt;
      if (F.tongue) {
        const s = F.snap < 0 ? Math.sin(Math.PI * Math.min(1, -F.snap / 0.16)) : 0;
        F.tongue.setAttribute('transform', `scale(1 ${(s * 1.0).toFixed(3)})`); F.tongue.style.opacity = s > 0.02 ? 1 : 0;
        if (F.snap < -0.16) F.snap = rand(10, 25);
      }
    },

    frogAt(x, y) {
      const F = this.frog;
      if (!F || F.mode !== 'sit') return false;
      const p = F.pad;
      return Math.hypot(x - (p.x + F.u * p.r), y - (p.y + F.v * p.r * SQ)) < 18 * F.size;
    },

    // A touch on the frog: its call, and what its nerve says to do.
    frogTouch(x, y) {
      const F = this.frog;
      if (!F || F.mode !== 'sit') return;
      if (F.bold > 0.7 && !F.touched) {
        F.touched = true; F.puff = 1;
        const p = F.pad, fx = p.x + F.u * p.r, fy = p.y + F.v * p.r * SQ;
        F.turn = ((Math.atan2(y - fy, x - fx) * 180 / Math.PI + 90 - F.a + 540) % 360) - 180;
        return;
      }
      this.frogLeap(false, F.bold < 0.3);
    },

    frogLeap(away = false, dive = false) {
      const F = this.frog;
      if (!F || F.mode !== 'sit') return;
      const from = F.pad, sx = from.x + F.u * from.r, sy = from.y + F.v * from.r * SQ;
      const pads = this.lilies.filter(p => p !== from && p.r > 18);
      const to = away ? null : pads.sort((p, q) => Math.hypot(p.x - sx, p.y - sy) - Math.hypot(q.x - sx, q.y - sy))[Math.floor(Math.random() * Math.min(3, pads.length))];
      const [W, H] = this.size(), top = this.openTop();
      // where it comes down: the next pad, or (diving, or leaving) the water short of it
      let ex = to ? to.x + rand(-0.25, 0.25) * to.r : rand(W * 0.2, W * 0.8), ey = to ? to.y + rand(-0.2, 0.2) * to.r * SQ : rand(top + 20, H - 30);
      if (dive && to) { const f = rand(0.3, 0.5); ex = sx + (ex - sx) * f; ey = sy + (ey - sy) * f; }
      const wet = !to || dive;
      F.mode = 'air'; F.puff = 0.6;
      this.air.append(F.g);
      from.dv -= 1.2 * F.size;
      const d = Math.hypot(ex - sx, ey - sy), dur = 0.35 + Math.min(0.45, d / 400), hgt = 16 + Math.min(40, d * 0.25);
      const a = Math.atan2(ey - sy, ex - sx) * 180 / Math.PI + 90;
      let t = 0;
      this.acts.push(dt => {
        if (this.frog !== F) return false;
        t += dt;
        const u = Math.min(1, t / dur), x = sx + (ex - sx) * u, y = sy + (ey - sy) * u - Math.sin(Math.PI * u) * hgt;
        F.g.setAttribute('transform', `translate(${f1(x)} ${f1(y)}) rotate(${a.toFixed(0)}) scale(${(F.size * (0.9 + 0.35 * Math.sin(Math.PI * u))).toFixed(3)})`);
        if (u < 1) return;
        this.ring(this.water, ex, ey, wet ? '' : 'faint');
        if (!wet) {
          to.dv -= 1.8 * F.size;
          F.pad = to; F.u = (ex - to.x) / to.r; F.v = (ey - to.y) / (to.r * SQ); F.a = a; F.mode = 'sit'; F.touched = false;
          this.frogSeat(F);
          const k = this.koi.filter(k => k.alive && !this.busy(k)).sort((p, q) => Math.hypot(p.x - ex, p.y - ey) - Math.hypot(q.x - ex, q.y - ey))[0];
          if (k && Math.random() < 0.5) { k.look(ex, ey); k.zHold = { z: 0.1, until: now() + 6 }; }
        } else {
          this.splashAt(ex, ey, 'gulp', 0.8);
          if (!to) { F.g.remove(); this.frog = null; return false; }
          this.frogSwim(F, ex, ey, to);
        }
        return false;
      });
    },

    // Under the water: kicks of the hind legs, a glide after each, to the pad's edge, then up.
    frogSwim(F, x, y, to) {
      F.mode = 'swim';
      this.under.append(F.g);
      F.g.style.opacity = '0.55';
      let kickT = 0;
      // (added after this frame's list of things to run is done: it is being walked now)
      Promise.resolve().then(() => this.acts.push(dt => {
        if (this.frog !== F) return false;
        const tx = to.x + rand(-1, 1) * 0.01, ty = to.y, d = Math.hypot(tx - x, ty - y);
        kickT += dt; F.kick = kickT * TAU * 1.6;
        const push = Math.max(0, Math.sin(F.kick)) * 70 + 12, a = Math.atan2(ty - y, tx - x);
        x += Math.cos(a) * push * dt; y += Math.sin(a) * push * dt;
        F.g.setAttribute('transform', `translate(${f1(x)} ${f1(y)}) rotate(${(a * 180 / Math.PI + 90).toFixed(0)}) scale(${(F.size * 0.85).toFixed(3)})`);
        if (d > to.r * 0.7) return;
        F.g.style.opacity = '';
        to.dv -= 1.2;
        this.ring(this.water, x, y, 'faint');
        F.pad = to; F.u = (x - to.x) / to.r * 0.8; F.v = (y - to.y) / (to.r * SQ) * 0.8; F.a = a * 180 / Math.PI + 90; F.mode = 'sit'; F.touched = false; F.puff = 1;
        this.frogSeat(F);
        return false;
      }));
    },

    // 3. Water striders: on calm water, a few skate about. Each one rows with its long
    // middle legs in quick strokes, glides, and rests, turning on the spot; each has its own
    // size, strength and patience, and they keep a little apart. A small ripple draws them
    // toward it (real striders hunt by the ripples of insects caught in the water); a big
    // one, close by, sends them off in a burst of strokes, and they settle again further on.
    // Touched, one leaps and skates away fast, and the near ones scatter. After a while
    // they leave.
    striderStart() {
      if (this.striders.length || this.still || this.lite || this.ending) return;
      const [W, H] = this.size(), top = this.openTop(), n = 3 + Math.floor(Math.random() * 3);
      const cx = rand(W * 0.25, W * 0.75), cy = rand(top + 40, Math.max(top + 41, H - 60));
      for (let i = 0; i < n; i++) {
        const g = svg('g', { class: 'strider' });
        g.innerHTML = '<path class="st-leg" d="M-.6-2.6L-2.6-6M.6-2.6L2.6-6M-.5 1.5L-3 7.5-4.5 12M.5 1.5L3 7.5 4.5 12"/><g class="st-ml"><path class="st-leg" d="M-.8-.6L-7-2.5-12 1"/><ellipse class="st-dimple" cx="-12" cy="1" rx="1.7" ry="1.1"/></g><g class="st-mr"><path class="st-leg" d="M.8-.6L7-2.5 12 1"/><ellipse class="st-dimple" cx="12" cy="1" rx="1.7" ry="1.1"/></g><ellipse class="st-dimple" cx="-4.5" cy="12" rx="1.3" ry=".9"/><ellipse class="st-dimple" cx="4.5" cy="12" rx="1.3" ry=".9"/><ellipse class="st-body" rx="1.1" ry="3.6"/>';
        this.over.append(g);
        this.striders.push({
          g, ml: g.querySelector('.st-ml'), mr: g.querySelector('.st-mr'),
          x: cx + rand(-90, 90), y: cy + rand(-60, 60) * SQ, vx: 0, vy: 0, a: rand(0, 360), turn: 0,
          size: rand(0.8, 1.25), power: rand(45, 80), rest: rand(0.5, 1.6), nerve: rand(0.12, 0.3),
          next: rand(0.2, 1.5), row: 0, t: 0, flee: 0, life: rand(40, 75), hop: 0,
        });
      }
    },

    // A water strider under a finger.
    striderAt(x, y) {
      return this.striders.some(s => s.t > 0.5 && s.leave == null && Math.hypot(s.x - x, s.y - y) < 22);
    },
    striderTouch(x, y) {
      if (!this.striderAt(x, y)) return false;
      for (const s of this.striders) {
        const d = Math.hypot(s.x - x, s.y - y);
        if (d < 22) { s.hop = 1; this.striderFlee(s, x, y, 1.4); }
        else if (d < 90) this.striderFlee(s, x, y, 0.9);
      }
      return true;
    },
    striderFlee(s, x, y, k) {
      const a = Math.atan2(s.y - y, s.x - x) || rand(0, TAU);
      s.flee = rand(0.8, 1.3) * k; s.fleeA = a; s.next = 0; s.a = a * 180 / Math.PI + 90;
    },

    striderStep(dt, time) {
      const [W, H] = this.size(), top = this.openTop();
      for (const s of this.striders) {
        s.t += dt;
        const w = this.sample(s.x, s.y);
        // a ripple: small ones are prey, worth a look; big ones near are danger
        if (!s.flee && s.t > 1 && s.leave == null) {
          if (w.a > s.nerve) this.striderFlee(s, s.x - w.px * 10, s.y - w.py * 10, 1);
          else if (w.a > 0.05 && Math.random() < dt * 2) { s.turn = ((Math.atan2(-w.py, -w.px) * 180 / Math.PI + 90 - s.a + 540) % 360) - 180; s.next = Math.min(s.next, 0.2); }
        }
        if (s.leave == null && s.t > s.life) s.leave = 1.2;
        s.next -= dt;
        if (s.next <= 0) {
          // a stroke: both middle legs sweep back at once
          let a, v;
          if (s.flee > 0) { a = s.fleeA + rand(-0.3, 0.3); v = s.power * 2.2; s.next = rand(0.12, 0.2); }
          else {
            // keep a little apart from the others, and off the banks
            let px = 0, py = 0;
            for (const o of this.striders) if (o !== s) { const d = Math.hypot(o.x - s.x, o.y - s.y); if (d < 40 && d > 0) { px += (s.x - o.x) / d; py += (s.y - o.y) / d; } }
            if (s.x < 30) px += 1; if (s.x > W - 30) px -= 1; if (s.y < top + 20) py += 1; if (s.y > H - 20) py -= 1;
            const ha = (s.a - 90) * Math.PI / 180;
            a = px || py ? Math.atan2(py, px) : ha + rand(-0.6, 0.6);
            v = s.power * rand(0.6, 1.1); s.next = s.rest * rand(0.6, 1.5);
          }
          s.vx += Math.cos(a) * v; s.vy += Math.sin(a) * v * SQ; s.a = a * 180 / Math.PI + 90; s.row = 1;
        }
        if (s.flee > 0) s.flee -= dt;
        if (s.turn) { const d = Math.sign(s.turn) * Math.min(Math.abs(s.turn), 240 * dt); s.a += d; s.turn -= d; }
        s.vx -= s.vx * 3.2 * dt; s.vy -= s.vy * 3.2 * dt;
        s.x += (s.vx + w.px * 30) * dt; s.y += (s.vy + w.py * 30) * dt;
        if (s.leave == null) { s.x = Math.max(8, Math.min(W - 8, s.x)); s.y = Math.max(top, Math.min(H - 8, s.y)); }
        s.row = Math.max(0, s.row - dt * 7); s.hop = Math.max(0, s.hop - dt * 4);
        const sw = Math.sin(Math.PI * s.row) * 28;
        s.ml.setAttribute('transform', `rotate(${(-sw).toFixed(1)})`); s.mr.setAttribute('transform', `rotate(${sw.toFixed(1)})`);
        if (s.leave != null) s.leave -= dt;
        const o = s.leave != null ? Math.max(0, s.leave / 1.2) : Math.min(1, s.t / 1.5);
        const sc = s.size * (1 + 0.5 * Math.sin(Math.PI * s.hop));
        s.g.setAttribute('transform', `translate(${f1(s.x)} ${f1(s.y + w.h - 6 * Math.sin(Math.PI * s.hop))}) rotate(${s.a.toFixed(0)}) scale(${sc.toFixed(3)})`);
        s.g.style.opacity = o.toFixed(2);
      }
      const gone = this.striders.filter(s => s.leave != null && s.leave <= 0);
      for (const s of gone) s.g.remove();
      if (gone.length) { this.striders = this.striders.filter(s => !gone.includes(s)); if (!this.striders.length) this.striderRest = time + 25; }
    },

    // 4. Kingfisher (very rare): a koi that lingers just under the surface a long while may
    // see a flash of blue dive at it, and miss. It bolts deep and stays wary.
    kingfisher(k) {
      if (this.still || this.ending || !k.alive) return;
      const g = svg('g', { class: 'kingfisher' });
      g.innerHTML = KINGFISHER;
      this.air.append(g);
      const [W] = this.size(), sx = k.x < W / 2 ? W + 40 : -40, sy = k.y - 260, ex = k.x + rand(-10, 10), ey = k.y + rand(-8, 8);
      const a = Math.atan2(ey - sy, ex - sx) * 180 / Math.PI + 90;
      let t = 0, hit = false;
      this.acts.push(dt => {
        t += dt;
        let x, y, s;
        if (t < 0.45) { const u = t / 0.45; x = sx + (ex - sx) * u ** 1.6; y = sy + (ey - sy) * u ** 1.6; s = 1.6 - 0.75 * u; }
        else if (t < 0.6) { x = ex; y = ey; s = 0.85; if (!hit) { hit = true; this.splashAt(ex, ey, 'land', 0.9); if (k.alive) { k.startle(ex, ey); k.zHold = { z: 0.95, until: now() + 35 }; k.wary = now() + 45; } } }
        else { const u = (t - 0.6) / 0.6; x = ex + (sx - ex) * 0.6 * u; y = ey - 220 * u; s = 0.85 + 0.8 * u; }
        g.setAttribute('transform', `translate(${f1(x)} ${f1(y)}) rotate(${(t < 0.6 ? a : a + 180).toFixed(0)}) scale(${s.toFixed(3)})`);
        g.style.opacity = t > 1.0 ? Math.max(0, 1 - (t - 1) / 0.2).toFixed(2) : '1';
        if (t > 1.2) { g.remove(); return false; }
      });
    },

    // 5. Seasons. Winter: a rim of thin ice at the bank that cracks into plates when tapped.
    makeIce() {
      this.iceG.textContent = '';
      this.ice = [];
      const [W, H] = this.size();
      // thin, clear plates along the bank, each with a ragged inner edge and a few
      // frost lines; narrow, so the open water stays open
      const edge = (x0, y0, x1, y1, nx, ny) => {
        const len = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.round(len / rand(30, 44)));
        for (let i = 0; i < n; i++) {
          const a = i / n, b = (i + 1) / n, P0 = [x0 + (x1 - x0) * a, y0 + (y1 - y0) * a], P1 = [x0 + (x1 - x0) * b, y0 + (y1 - y0) * b];
          const inner = [];
          for (let j = 4; j >= 0; j--) {
            const u = j / 4, d = rand(5, 14) * (j === 0 || j === 4 ? 0.8 : 1);
            inner.push([P0[0] + (P1[0] - P0[0]) * u + nx * d + rand(-2, 2) * ny, P0[1] + (P1[1] - P0[1]) * u + ny * d + rand(-2, 2) * nx]);
          }
          const pts = [P0, P1, ...inner];
          const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
          const g = svg('g', { class: 'ice-plate' });
          const body = svg('path', { class: 'ice', d: 'M' + pts.map(p => f1(p[0]) + ' ' + f1(p[1])).join('L') + 'Z' });
          let frost = '';
          for (let k = 0; k < 2; k++) { const u = rand(0.2, 0.8), q = [P0[0] + (P1[0] - P0[0]) * u, P0[1] + (P1[1] - P0[1]) * u]; frost += `M${f1(q[0] + nx * 2)} ${f1(q[1] + ny * 2)}l${f1(nx * rand(3, 7) + ny * rand(-4, 4))} ${f1(ny * rand(3, 7) + nx * rand(-4, 4))}`; }
          g.append(body, svg('path', { class: 'ice-frost', d: frost }));
          this.iceG.append(g);
          this.ice.push({ pts, el: g, cx, cy });
        }
      };
      const top = H * 0.42;
      edge(-1, top, -1, H + 1, 1, 0); edge(W + 1, top, W + 1, H + 1, -1, 0); edge(-1, H + 1, W + 1, H + 1, 0, -1);
    },

    iceAt(x, y) {
      if (!this.ice) return null;
      const [W, H] = this.size();
      if (x > 24 && x < W - 24 && y < H - 24) return null;
      return this.ice.find(I => Math.hypot(x - I.cx, y - I.cy) < 26) || this.ice.find(I => {
        let inside = false;
        const P = I.pts;
        for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
          if ((P[i][1] > y) !== (P[j][1] > y) && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) inside = !inside;
        }
        return inside;
      }) || null;
    },

    crackIce(I, x, y) {
      this.ice = this.ice.filter(o => o !== I);
      I.el.remove();
      this.ring(this.water, x, y, 'faint');
      // into plates: wedges from the point tapped, each floating off on its own, melting
      x = (x + I.cx) / 2; y = (y + I.cy) / 2;                     // from about where it was struck
      const P = I.pts, shards = this.shards || (this.shards = []);
      for (let i = 0; i < P.length; i++) {
        const a = P[i], b = P[(i + 1) % P.length];
        const pts = [[x, y], a, [(a[0] + b[0]) / 2 + rand(-3, 3), (a[1] + b[1]) / 2 + rand(-3, 3)], b];
        const cx = (x + a[0] + b[0]) / 3, cy = (y + a[1] + b[1]) / 3;
        const el2 = svg('path', { class: 'ice shard', d: 'M' + pts.map(p => f1(p[0] - cx) + ' ' + f1(p[1] - cy)).join('L') + 'Z' });
        this.iceG.append(el2);
        const out = Math.atan2(cy - y, cx - x);
        shards.push({ el: el2, x: cx, y: cy, vx: Math.cos(out) * rand(6, 14), vy: Math.sin(out) * rand(4, 10), a: 0, va: rand(-14, 14), t: 0, life: rand(50, 80) });
      }
    },

    shardStep(dt) {
      for (const s of this.shards) {
        s.t += dt;
        const w = this.sample(s.x, s.y);
        s.vx += (w.px * 30 - s.vx * 0.5) * dt; s.vy += (w.py * 30 - s.vy * 0.5) * dt;
        s.x += s.vx * dt; s.y += s.vy * dt; s.a += s.va * dt; s.va *= 1 - 0.3 * dt;
        const melt = Math.max(0, Math.min(1, (s.life - s.t) / 15));
        s.el.setAttribute('transform', `translate(${f1(s.x)} ${f1(s.y + w.h)}) rotate(${s.a.toFixed(1)}) scale(${(0.6 + 0.4 * melt).toFixed(2)})`);
        s.el.style.opacity = melt.toFixed(2);
        if (s.t >= s.life) s.el.remove();
      }
      this.shards = this.shards.filter(s => s.t < s.life);
      if (!this.shards.length) this.shards = null;
    },

    // Autumn: a maple leaf floats across, carried by the water.
    leaf() {
      if (this.still) return;
      const [W, H] = this.size(), g = svg('g', { class: 'leaf' });
      g.innerHTML = MAPLE;
      this.over.append(g);
      const L = { x: rand(-10, W * 0.3), y: rand(H * 0.3, H * 0.9), vx: rand(4, 10), vy: rand(-2, 2), a: rand(0, 360), va: rand(-20, 20), t: 0, life: rand(22, 34), s: rand(0.9, 1.3), hue: Math.floor(rand(0, 3)) };
      g.classList.add('mp' + L.hue);
      this.acts.push((dt, time) => {
        const w = this.sample(L.x, L.y);
        L.t += dt; L.x += (L.vx + w.px * 40 + Math.sin(time * 0.6 + L.a) * 2) * dt; L.y += (L.vy + w.py * 40) * dt; L.a += (L.va + w.a * 30) * dt;
        g.setAttribute('transform', `translate(${f1(L.x)} ${f1(L.y + w.h)}) rotate(${L.a.toFixed(0)}) scale(${L.s.toFixed(2)})`);
        g.style.opacity = Math.max(0, Math.min(1, L.t / 1.5, (L.life - L.t) / 3)).toFixed(2);
        if (L.t > L.life || L.x > W + 20) { g.remove(); return false; }
      });
    },

    // 6. Fry: after three wins, a few tiny fry; they grow a little each deal, over weeks,
    // until one is a new koi with its own name (kept between visits).
    spawnFry(F) {
      for (const k of this.fry) this.part(k);
      this.fry = [];
      const [W, H] = this.size(), top = this.openTop(), n = Math.min(F.n, this.lite ? 2 : 3);
      for (let i = 0; i < n; i++) {
        const k = new Koi(this, 'fry', rand(0.2, 0.8) * W, rand(top + 20, H - 20), true);
        k.fry = true;
        k.base = k.L = 8 + F.age * 0.9;
        k.z = 0.3;
        this.koi.push(k); this.fry.push(k); this.add(k);
      }
    },

    // Each new deal: the fry are a game older; grown, one becomes a koi of the pond.
    fryDeal() {
      const F = store.get('pond:fry', null);
      if (!F) return;
      F.age++;
      if (F.age >= 30) {
        const extra = store.get('pond:extra', []), kind = ['shusui', 'chagoi'].find(k => !extra.includes(k));
        store.set('pond:fry', null);
        for (const k of this.fry) this.part(k);
        this.fry = [];
        if (kind) {
          store.set('pond:extra', extra.concat(kind));
          const [W, H] = this.size(), k = new Koi(this, kind, rand(0.3, 0.7) * W, rand(this.openTop() + 30, H - 30));
          this.koi.push(k); this.add(k);
          this.ring(this.water, k.x, k.y, 'win');
        }
        return;
      }
      store.set('pond:fry', F);
      for (const k of this.fry) k.base = k.L = 8 + F.age * 0.9;
    },

    // A win: counted, and the third brings fry (unless the pond is already full).
    fryWin() {
      const wins = store.get('pond:wins', 0) + 1;
      store.set('pond:wins', wins);
      if (wins >= 3 && !store.get('pond:fry', null) && store.get('pond:extra', []).length < 2 && !this.fry.length) {
        const F = { age: 0, n: 3 + Math.floor(Math.random() * 2) };
        store.set('pond:fry', F);
        store.set('pond:wins', 0);
        this.later(() => this.spawnFry(F), 7000);
      }
    },

    // 7. A wish: a long press on the moon's light drops a coin, one a day; it sinks, and
    // stays glinting on the bottom, so the bottom slowly gathers them.
    wish(x, y) {
      const day = new Date().toDateString();
      if (store.get('pond:wishDay', '') === day) { this.ring(this.water, x, y, 'faint'); return; }
      store.set('pond:wishDay', day);
      const [W, H] = this.size(), coins = store.get('pond:coins', []);
      const fx = (x + rand(-14, 14)) / W, fy = Math.min(0.98, (y + rand(16, 40)) / H);
      coins.push({ x: +fx.toFixed(4), y: +fy.toFixed(4), a: Math.round(rand(0, 180)) });
      while (coins.length > 60) coins.shift();
      store.set('pond:coins', coins);
      this.ring(this.water, x, y, '');
      // the coin going down: smaller, softer, toward where it will lie
      const c = svg('ellipse', { class: 'coin sinking', rx: 5, ry: 3.2 });
      this.under.append(c);
      let t = 0;
      this.acts.push(dt => {
        t += dt;
        const u = Math.min(1, t / 2.6), cx = x + (fx * W - x) * u + Math.sin(t * 5) * 3 * (1 - u), cy = y + (fy * H - y) * u;
        c.setAttribute('cx', f1(cx)); c.setAttribute('cy', f1(cy));
        c.setAttribute('rx', f1(5 - 1.6 * u)); c.setAttribute('ry', f1(3.2 - 1 * u));
        c.style.opacity = (1 - 0.4 * u).toFixed(2);
        if (u >= 1) { c.remove(); this.drawCoins(); return false; }
      });
    },

    drawCoins() {
      this.coinG.textContent = '';
      const [W, H] = this.size();
      for (const [i, c] of store.get('pond:coins', []).entries()) {
        const e = svg('ellipse', { class: 'coin', cx: f1(c.x * W), cy: f1(c.y * H), rx: 3.4, ry: 2.2, transform: `rotate(${c.a} ${f1(c.x * W)} ${f1(c.y * H)})` });
        e.style.animationDelay = (-(i * 2.3) % 9).toFixed(1) + 's';
        this.coinG.append(e);
      }
    },

    // 8. A shooting star (night): when a suit is completed, a streak crosses the moon's light.
    shootingStar() {
      if (!this.isNight || this.still) return;
      const mx = this.mx || 0, my = this.my || 0, sx = mx - rand(70, 110), sy = my - rand(16, 30), ex = mx + rand(30, 60), ey = my + rand(4, 14);
      const p = svg('path', { class: 'shoot', d: `M${f1(sx)} ${f1(sy)}L${f1(ex)} ${f1(ey)}` });
      this.rip.append(p);
      const L = Math.hypot(ex - sx, ey - sy);
      p.style.strokeDasharray = `${f1(L * 0.3)} ${f1(L * 2)}`;
      let t = 0;
      this.acts.push(dt => {
        t += dt;
        const u = Math.min(1, t / 0.8);
        p.style.strokeDashoffset = f1(L * 0.3 - (L * 1.3) * u);
        p.style.opacity = (Math.sin(Math.PI * u) * 0.9).toFixed(2);
        if (u >= 1) { p.remove(); return false; }
      });
      this.moonKick = Math.max(this.moonKick || 0, 0.6);
    },

    // 9. A rainbow (day): when rain stops, a faint one lies on the water for a few seconds.
    rainbow() {
      if (this.isNight || this.still) return;
      const [W, H] = this.size(), g = svg('g', { class: 'rainbow' }), cx = W * rand(0.4, 0.6), cy = H * 1.05, R = W * 0.75;
      ['#e8504a', '#f0a040', '#f2dd5a', '#6cc070', '#5aa0e0', '#8a6ad0'].forEach((c, i) => {
        const r = R - i * 5;
        g.append(svg('path', { d: `M${f1(cx - r)} ${f1(cy)}A${f1(r)} ${f1(r * SQ)} 0 0 1 ${f1(cx + r)} ${f1(cy)}`, stroke: c, class: 'rb' }));
      });
      this.rip.append(g);
      let t = 0;
      this.acts.push(dt => {
        t += dt;
        g.style.opacity = (0.2 * Math.min(1, t / 1.5, Math.max(0, (6.5 - t) / 2))).toFixed(3);
        if (t > 6.5) { g.remove(); return false; }
      });
    },

    // ---- the once-a-second checks for all of these ----
    playTick(time) {
      if (this.still || this.ending) return;
      const idle = (performance.now() - this.idleAt) / 1000;
      // the dragonfly keeps to the day
      if (this.isNight && this.fly) this.flyOff();
      if (this.isNight && idle > 30 && !this.raining && Math.random() < 0.15) this.fireflyStart();
      if (time - this.calmSince > 8 && time > (this.striderRest || 0) && !this.isNight && Math.random() < 0.08) this.striderStart();
      // the kingfisher: a koi lingering just under the surface (once a deal, a third of the time)
      for (const k of this.koi) {
        if (!k.alive || k.visitor || k.z > 0.16 || k.leap) { k.upSince = 0; continue; }
        if (!k.upSince) k.upSince = time;
        if (time - k.upSince > 25 && !this.kfDone) { this.kfDone = true; if (Math.random() < 0.33) this.kingfisher(k); }
      }
      if (this.frog && this.frog.mode === 'sit' && time > this.frog.until) this.frogLeap(true);
      if (this.season === 'spring' && Math.random() < 1 / 45) this.petal();
      if (this.season === 'autumn' && Math.random() < 1 / 35) this.leaf();
      // startled koi calm down again, slowly
      for (const k of this.koi) if (k.scared && time - (k.scaredAt || 0) > 60) { k.scared--; k.scaredAt = time; }
      // too slow for this phone (well under 30 frames a second, or the pond's own work too
      // long): leave out the extras
      if (this.frameMs.length >= 60 && this.gaps.length >= 60) {
        const avg = this.frameMs.reduce((a, b) => a + b, 0) / this.frameMs.length, gap = this.gaps.reduce((a, b) => a + b, 0) / this.gaps.length;
        this.frameMs = []; this.gaps = [];
        if ((avg > 18 || gap > 48) && !this.lite) {
          for (const k of this.fry.slice(2)) this.part(k);
          this.fry = this.fry.slice(0, 2);
          for (const F of this.fireflies) { F.g.remove(); F.glow.remove(); }
          this.fireflies = [];
          this.lite = true;
          // and real water gives way to the drawn rings (Jack's pick)
          if (this.real) { this.real.unmount(); this.real = null; }
          for (const s of this.striders) s.g.remove();
          this.striders = [];
        }
      }
    },

    // A new deal: the extras that belong to a deal go; a frog may come; the fry grow; the
    // oldest koi may come to greet the first tap.
    playDeal() {
      if (this.whirl) { this.whirl.held = false; this.whirl.s0 = this.whirl.s; this.whirl.fade = 1.5; }
      for (const s of this.striders) s.g.remove();
      this.striders = [];
      if (this.frog) this.frogLeap(true);
      this.kfDone = false;
      for (const k of this.koi) { k.scared = 0; k.wary = 0; }
      for (const p of this.lilies) p.shed = 0;
      if (this.season === 'winter' && !this.still) { this.makeIce(); for (const s of this.shards || []) s.el.remove(); this.shards = null; }
      this.fryDeal();
      if (!this.still && Math.random() < 0.12) this.later(() => this.frogCome(), rand(10000, 60000));
      const old = this.koi.filter(k => k.alive && !k.visitor).sort((a, b) => (this.ages[b.kind] || 0) - (this.ages[a.kind] || 0))[0];
      this.greet = old && (this.ages[old.kind] || 0) >= 25 ? old : null;
    },
  });
}
