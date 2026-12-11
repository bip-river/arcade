// Orrery's look and feel: points written where they were won, flecks of gold leaf and ink,
// flashes on the planets and slingshots, a light shake on big moments, a gilt pointing hand
// at each lit shot with what it's worth now, the score in its banner, and the page's quiet
// life (stars catching the light, a glint running down the ramp, the hands beckoning while
// a ball waits). All of it is ink and gold drawn on the atlas page (build 11, Jack's pick of
// the hand-colored atlas), never light added over it. Nothing here changes the game.
import * as P from './pinballrules.js';
import { INK, VERM, gold, font, goldStar, scoreBanner, tablePath, slingRubber, slingOut } from './pinballart.js';

// Jack's settings from the options page: spectacle 75%, hit feedback 70%, table shake 20%,
// at most three shots lit at once.
export const LOOK = { spectacle: 0.75, feedback: 0.7, shake: 0.2, lit: 3 };

// The shots, each with a pointing hand in front of it aimed the way in.
export const SHOTS = [
  { id: 'orbit', x: 0.078, y: 0.925, a: -Math.PI / 2, tx: 0.078, ty: 0.995 },
  { id: 'ramp', x: 0.22, y: 1.03, a: -Math.PI / 2, tx: 0.22, ty: 1.1 },
  { id: 'planets', x: 0.47, y: 0.965, a: -Math.PI / 2, tx: 0.47, ty: 1.035 },
  { id: 'moons', x: 0.705, y: 1.095, a: 0, tx: 0.62, ty: 1.095 },
];

const GOLD = '176,126,36', INKRGB = '43,29,16', PAPERRGB = '239,226,194';
const fmt = n => Math.round(n).toLocaleString('en-US');

// What each shot is worth now, and whether it's lit (the best few, up to LOOK.lit).
export function shotValues(S) {
  const M = S.ms || {}, step = M.on ? M.on.steps[M.on.k] : null, needs = k => !!step && step.ev === k;
  const left = (S.targets || []).filter(Boolean).length;
  const out = [];
  // the ramp
  {
    let pts = P.POINTS.climb, label = '', rank = 0;
    const H = S.hurry, Jk = S.jack && S.balls.length > 1 ? S.jack : null, worth = [];
    if (Jk) worth.push(['Jackpot', Jk.value]);
    if (H && H.at === 'ramp') worth.push(['Hurry-up', P.hurryValue(H, S.t)]);
    if (worth.length) { label = worth[0][0]; pts += worth.reduce((a, w) => a + w[1], 0); rank = 8.5; }
    else if (S.multi === 'lit') { label = 'Multiball'; rank = 8; }
    else if (S.multi === 'off' && S.balls.length === 1 && (S.locked || 0) < 2 && P.partOn(S, 'lock')) { label = 'Lock'; pts += P.POINTS.lock; rank = 3; }
    if (needs('climb')) { rank = Math.max(rank, 7); label = label || 'Mission'; }
    out.push({ id: 'ramp', pts, label, rank, value: !!worth.length && rank === 8.5 });
  }
  // the orbit, with the spinner in its lane
  {
    const H = S.hurry, J = S.jack, sup = J && J.superUntil && S.t < J.superUntil;
    let rank = needs('loop') || needs('spin') ? 7 : 1, pts = P.POINTS.loop, label = needs('loop') || needs('spin') ? 'Mission' : '';
    if (sup) { label = 'Super jackpot'; pts += J.superPts; rank = 9.5; }
    else if (H && H.at === 'orbit') { label = 'Hurry-up'; pts += P.hurryValue(H, S.t); rank = 8.5; }
    else if (P.partOn(S, 'mult') && P.multOf(S) < P.MULT.max) label = `×${P.multOf(S) + 1}`;
    out.push({ id: 'orbit', pts, label, rank, value: !!(sup || (H && H.at === 'orbit')) });
  }
  // the sun among the planets: shoot it to start a mission, or for the Grand Alignment
  {
    const offer = P.offering(S) >= 0, align = S.align === 'lit';
    const rank = align ? 9 : offer ? 6 : needs('sun') || needs('bumper') ? 7 : 0;
    const pts = align ? P.POINTS.align * ((M.round || 0) + 1) : offer || needs('sun') ? P.POINTS.sun : P.POINTS.bumper;
    out.push({ id: 'planets', pts, label: align ? 'Alignment' : offer || needs('sun') || needs('bumper') ? 'Mission' : '', rank });
  }
  // the three moons, and the kickback they light
  if (P.partOn(S, 'moons')) {
    const rank = needs('bank') ? 7 : !S.kick ? 4 : 0;
    out.push({ id: 'moons', pts: left * P.POINTS.target + P.POINTS.bank, label: needs('bank') ? 'Mission' : !S.kick ? 'Kickback' : '', rank });
  }
  // what a shot pays now, with the multiplier
  const m = P.multOf(S);
  for (const s of out) s.pts = Math.round(s.pts * m);
  const lit = out.filter(s => s.rank > 0).sort((a, b) => b.rank - a.rank || b.pts - a.pts).slice(0, LOOK.lit);
  for (const s of out) s.lit = lit.includes(s);
  return out;
}

// --- sounds with a punch: short thumps, snaps and whooshes beside the music ---
// Each is made as samples; every one starts and ends at zero, so nothing clicks.
function thump(rate, f0, f1, ms, noise = 0.25, seed = 1) {
  const n = Math.round(rate * ms / 1000), out = new Float32Array(n);
  let ph = 0, lp = 0, s = seed;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647 * 2 - 1; };
  for (let i = 0; i < n; i++) {
    const t = i / rate, e = i / n, f = f1 + (f0 - f1) * Math.exp(-t * 40);
    ph += 2 * Math.PI * f / rate;
    const att = Math.min(1, t / 0.0015), tail = Math.min(1, (n - i) / (rate * 0.006));
    lp += (rnd() - lp) * 0.35;
    out[i] = (Math.sin(ph) * Math.exp(-e * 5) + lp * noise * Math.exp(-t * 90)) * att * tail;
  }
  return out;
}
function whoosh(rate, ms, up = true) {
  const n = Math.round(rate * ms / 1000), out = new Float32Array(n);
  let a = 0, b = 0, s = 7;
  for (let i = 0; i < n; i++) {
    s = (s * 16807) % 2147483647;
    const e = i / n, cut = up ? 0.04 + 0.3 * e : 0.34 - 0.3 * e;
    a += ((s / 2147483647 * 2 - 1) - a) * cut; b += (a - b) * cut;
    out[i] = (a - b * 0.6) * Math.sin(Math.PI * e) ** 2 * 1.6;
  }
  return out;
}
export const PUNCH = {
  bumper: r => thump(r, 210, 82, 110, 0.35, 3),
  sling: r => thump(r, 320, 140, 60, 0.6, 5),
  snap: r => thump(r, 2700, 1500, 16, 1.0, 37),
  kicker: r => thump(r, 95, 44, 180, 0.45, 41),       // the kickback's deep coil
  // the ramp: a rolling grain for each height band (higher up, higher pitched), and a clatter
  // as the ball drops out of the far end
  ...Object.fromEntries([0, 1, 2, 3, 4].map(i => ['roll' + i, r => thump(r, 260 + i * 70, 230 + i * 60, 34, 1.4, 50 + i)])),
  clatter: r => { const a = thump(r, 1900, 1300, 12, 1.1, 61), b = thump(r, 1500, 1100, 12, 1.1, 62), c = thump(r, 2300, 1600, 10, 1.1, 63), n = Math.round(r * 0.12), out = new Float32Array(n);
    [[a, 0], [b, 0.045], [c, 0.085]].forEach(([s, at]) => { const o = Math.round(at * r); for (let i = 0; i < s.length && o + i < n; i++) out[o + i] += s[i] * 0.8; }); return out; },     // the rubber snapping back on top of the coil's thump
  flipper: r => thump(r, 140, 70, 55, 0.5, 9),
  click: r => thump(r, 3100, 2300, 14, 0.9, 19),   // the crisp click of the coil on top of the clack
  ratchet: r => thump(r, 2400, 1700, 9, 1.1, 23),   // one notch of the plunger drawn back
  thunk: r => thump(r, 170, 62, 120, 0.45, 29),     // the rod striking the ball
  target: r => thump(r, 420, 260, 50, 0.4, 11),
  tick: r => thump(r, 3900, 3100, 5, 1.0, 71),       // one half turn of the spinner's blade
  ramp: r => whoosh(r, 380, true),
  drain: r => whoosh(r, 520, false),
  boom: r => thump(r, 120, 42, 520, 0.3, 13),
};

// --- the effects ---
export class Juice {
  constructor() { this.reset(0); }
  reset(score) {
    this.pops = []; this.sparks = []; this.rings = [];
    this.sling = [0, 0]; this.planet = [0, 0, 0];
    this.slingAt = [null, null];   // when and where each slingshot's rubber was last struck
    this.shownScore = score || 0;
    this.kick = { amp: 0, t: 0, x: 0, y: 0 };
    this.glint = { next: 3, t0: -9 };
    this.chain = { n: 0, t: -9 };
  }

  // Points rising from where they were won; pops close together in place and time add up.
  pop(x, y, pts, label = '', big = false) {
    if (!(pts > 0) && !label) return;
    const now = performance.now();
    const near = !label && this.pops.find(p => !p.label && now - p.t0 < 260 && Math.hypot(p.x - x, p.y - y) < 0.07);
    if (near) { near.pts += pts; near.t0 = now; return; }
    this.pops.push({ x, y, pts, label, big, t0: now });
    if (this.pops.length > 24) this.pops.shift();
  }

  // A burst of sparks (and with `ring`, a ring of light going out).
  burst(x, y, rgbCol, n, speed = 0.5, ring = 0, still = false) {
    if (still) n = Math.min(n, 4);
    n = Math.round(n * (0.5 + LOOK.spectacle));
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = speed * (0.35 + Math.random() * 0.65);
      this.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, fade: 1.4 + Math.random() * 1.2, col: rgbCol, r: 0.003 + Math.random() * 0.004 });
    }
    if (ring) this.rings.push({ x, y, r: ring, col: rgbCol, t0: performance.now() });
    if (this.sparks.length > 360) this.sparks.splice(0, this.sparks.length - 360);
  }

  shake(amount, still) {
    if (still) return;
    const a = Math.random() * Math.PI * 2;
    this.kick = { amp: Math.min(1, Math.max(this.kick.amp, amount)), t: 0, x: Math.cos(a), y: Math.sin(a) };
  }
  // The table's offset now, in units of the table's width.
  shakeOffset() {
    const K = this.kick;
    if (K.amp < 0.01) return [0, 0];
    const w = Math.sin(K.t * 70) * K.amp * LOOK.shake * 0.035;
    return [K.x * w, K.y * w];
  }

  step(dt, S) {
    for (const s of this.sparks) { s.x += s.vx * dt; s.y += s.vy * dt; s.vx *= 1 - dt * 2.4; s.vy = s.vy * (1 - dt * 2.4) + dt * 0.25; s.life -= dt * s.fade; }
    this.sparks = this.sparks.filter(s => s.life > 0);
    this.sling = this.sling.map(f => Math.max(0, f - dt * 5));
    this.planet = this.planet.map(f => Math.max(0, f - dt * 4));
    this.kick.t += dt; this.kick.amp *= Math.exp(-dt * 9);
    // the score shown rolls up to the real one
    const d = S.score - this.shownScore;
    this.shownScore = d <= 0 ? S.score : this.shownScore + Math.max(1, d * Math.min(1, dt * 7));
    if (this.shownScore > S.score) this.shownScore = S.score;
  }

  slingHit(i, at = 0.5) { this.slingAt[i] = { t0: performance.now(), at }; }
  // How far a slingshot's rubber is bowed now: pressed in by the ball for an instant, then
  // snapping out past straight and settling (table units, + out toward the play).
  slingBow(i, still) {
    const h = this.slingAt[i];
    if (!h || still) return 0;
    const s = (performance.now() - h.t0) / 1000;
    if (s > 0.35) { this.slingAt[i] = null; return 0; }
    if (s < 0.02) return -0.014 * s / 0.02;
    const u = s - 0.02;
    return -0.014 * Math.exp(-u * 16) * Math.cos(u * 58);
  }

  // The slingshots' rubber, drawn each frame because it bows when struck, with a lamp under
  // a struck slingshot.
  drawRubber(g, k, still) {
    for (let i = 0; i < 2; i++) {
      const f = this.sling[i];
      if (f > 0) {
        // the lamp: a warm glow inside the block, fading with the flash
        const T = P.SLINGS[i], cx = (T[0][0] + T[1][0] + T[2][0]) / 3 * k, cy = (T[0][1] + T[1][1] + T[2][1]) / 3 * k;
        g.save(); g.beginPath(); T.forEach(([x, y], j) => g[j ? 'lineTo' : 'moveTo'](x * k, y * k)); g.closePath(); g.clip();
        const gr = g.createRadialGradient(cx, cy, 0, cx, cy, 0.11 * k);
        gr.addColorStop(0, `rgba(255,214,120,${0.9 * f})`); gr.addColorStop(1, 'rgba(255,214,120,0)');
        g.fillStyle = gr; g.fillRect(cx - 0.12 * k, cy - 0.12 * k, 0.24 * k, 0.24 * k); g.restore();
      }
      slingRubber(g, k, i, this.slingBow(i, still), this.slingAt[i] ? this.slingAt[i].at : 0.5);
    }
  }

  // Under the ball: a pointing hand at each shot.
  drawTable(g, k, S, t, still, attract) {
    const vals = shotValues(S);
    g.save(); tablePath(g, k); g.clip();
    SHOTS.forEach((sh, n) => {
      const v = vals.find(x => x.id === sh.id);
      // While a ball waits in the lane, the hands beckon one after another.
      const chase = attract && !still ? Math.max(0, Math.sin(t * 3 - n * 1.1)) : 0;
      hand(g, k, sh, v, t, still, chase);
    });
    g.restore();
  }

  // Over everything: flashes, flecks, rings, the points written and the glint on the ramp.
  drawOver(g, k, S, t, still) {
    const now = performance.now(), hair = Math.max(0.8, k / 1100);
    g.save(); tablePath(g, k); g.clip();
    const F = LOOK.feedback;
    // the planets: a ring of engraved rays thrown out when struck
    this.planet.forEach((f, i) => {
      if (f <= 0) return;
      const p = P.planetAt(S, i), x = p.x * k, y = p.y * k, r = p.r * k, out = r * (1.25 + (1 - f) * 0.9 * F);
      g.strokeStyle = `rgba(${INKRGB},${0.7 * f})`; g.lineWidth = hair * 1.2;
      for (let j = 0; j < 24; j++) { const a = j * Math.PI / 12, l = r * (j % 2 ? 0.14 : 0.26) * (0.6 + F); g.beginPath(); g.moveTo(x + Math.cos(a) * out, y + Math.sin(a) * out); g.lineTo(x + Math.cos(a) * (out + l), y + Math.sin(a) * (out + l)); g.stroke(); }
    });
    // the slingshots' rubber flashes vermilion and gold along its length
    this.sling.forEach((f, i) => {
      if (f <= 0) return;
      const [a, , c] = P.SLINGS[i], bow = this.slingBow(i, still), at = this.slingAt[i] ? this.slingAt[i].at : 0.5, [nx, ny] = slingOut(i);
      const px = a[0] + (c[0] - a[0]) * at + nx * bow * 2, py = a[1] + (c[1] - a[1]) * at + ny * bow * 2;
      const path = () => { g.beginPath(); g.moveTo(a[0] * k, a[1] * k); g.quadraticCurveTo(px * k, py * k, c[0] * k, c[1] * k); };
      g.lineCap = 'round';
      g.strokeStyle = `rgba(156,47,28,${0.8 * f})`; g.lineWidth = k * (0.008 + 0.01 * f * F);
      path(); g.stroke();
      g.strokeStyle = gold(g, a[0] * k, a[1] * k, c[0] * k, c[1] * k); g.globalAlpha = f; g.lineWidth = k * 0.004;
      path(); g.stroke(); g.globalAlpha = 1;
    });
    // rings going out, as ripples engraved round a point
    this.rings = this.rings.filter(R => now - R.t0 < 700);
    for (const R of this.rings) {
      const e = (now - R.t0) / 700;
      for (const d of [0, 0.12]) {
        const ee = Math.max(0, e - d);
        g.strokeStyle = `rgba(${R.col},${0.7 * (1 - ee) ** 2})`; g.lineWidth = Math.max(hair, k * 0.004 * (1 - ee));
        g.beginPath(); g.arc(R.x * k, R.y * k, R.r * k * (0.3 + ee * 1.2), 0, 7); g.stroke();
      }
    }
    // flecks: gold-leaf diamonds and ink motes thrown out, each trailing a fine stroke
    for (const s of this.sparks) {
      const a = Math.max(0, s.life), r = s.r * k * (0.5 + a), x = s.x * k, y = s.y * k;
      if (!still) { g.strokeStyle = `rgba(${s.col},${0.45 * a})`; g.lineWidth = hair; g.beginPath(); g.moveTo(x, y); g.lineTo(x - s.vx * 0.06 * k, y - s.vy * 0.06 * k); g.stroke(); }
      g.fillStyle = `rgba(${s.col},${0.9 * a})`;
      g.beginPath(); g.moveTo(x, y - r * 1.5); g.lineTo(x + r * 0.8, y); g.lineTo(x, y + r * 1.5); g.lineTo(x - r * 0.8, y); g.closePath(); g.fill();
    }
    // now and then a gilt glint runs down the ramp's rails
    if (!still) {
      if (S.t > this.glint.next) { this.glint = { t0: S.t, next: S.t + 6 + Math.random() * 5 }; }
      const e = (S.t - this.glint.t0) / 1.1;
      if (e >= 0 && e < 1) {
        const p = P.onRamp(P.RAMP.total * (1 - e)), al = Math.sin(Math.PI * e);
        g.globalAlpha = al;
        for (const o of [-0.023, 0.023]) sparkle(g, (p.x - p.ty * o) * k, (p.y + p.tx * o) * k, k * 0.016, hair);
        g.globalAlpha = 1;
      }
    }
    // points, written in ink where they were won; big moments in red with a gilt rule
    this.pops = this.pops.filter(p => now - p.t0 < (p.big ? 1500 : 1000));
    for (const p of this.pops) {
      const life = p.big ? 1500 : 1000, e = (now - p.t0) / life;
      const rise = still ? 0 : (1 - (1 - e) ** 2) * (p.big ? 0.09 : 0.06);
      const grow = still ? 1 : e < 0.12 ? 0.6 + 0.4 * e / 0.12 * 1.25 : 1.1 - 0.1 * Math.min(1, (e - 0.12) * 4);
      const size = (p.big ? 0.054 : p.pts >= 500 ? 0.042 : p.pts >= 100 ? 0.035 : 0.028) * grow;
      const al = e < 0.7 ? 1 : 1 - (e - 0.7) / 0.3;
      const text = p.label ? (p.pts > 0 ? `${p.label} +${fmt(p.pts)}` : p.label) : `+${fmt(p.pts)}`;
      const x = Math.min(0.86, Math.max(0.14, p.x)) * k, y = (Math.max(0.2, p.y) - 0.03 - rise) * k;
      g.font = font(p.label ? 'italic' : '', size * k); g.textAlign = 'center'; g.textBaseline = 'middle';
      g.globalAlpha = al;
      g.lineWidth = Math.max(3, size * k * 0.28); g.strokeStyle = `rgba(${PAPERRGB},.92)`; g.lineJoin = 'round';
      g.strokeText(text, x, y);
      g.fillStyle = p.big ? VERM : INK; g.fillText(text, x, y);
      if (p.big) {
        const w = Math.min(0.8 * k, g.measureText(text).width) / 2, yy = y + size * k * 0.62;
        g.strokeStyle = gold(g, x - w, yy, x + w, yy); g.lineWidth = Math.max(1.5, k * 0.003);
        g.beginPath(); g.moveTo(x - w, yy); g.lineTo(x + w, yy); g.stroke();
        goldStar(g, x, yy, k * 0.008, 6, hair);
      }
      g.globalAlpha = 1;
    }
    g.restore();
  }

  // The lit stars catch the light now and then (drawn in the chart's own turning frame).
  twinkle(g, k, C, lit, t, attract) {
    const keys = Object.keys(lit);
    const many = attract ? 14 : 6, hair = Math.max(0.8, k / 1100);
    if (!keys.length && !attract) return;
    g.save();
    for (let j = 0; j < many; j++) {
      // each slot picks a new star every couple of seconds
      const slot = Math.floor(t / 2.3 + j * 0.37), e = (t / 2.3 + j * 0.37) % 1;
      const pool = keys.length && !attract ? keys : C.panes.map((q, i) => i);
      const i = +pool[(slot * 7919 + j * 104729) % pool.length], q = C.panes[i];
      if (!q) continue;
      const al = Math.sin(Math.PI * e) ** 3, r = k * (0.016 + 0.01 * (q.big ? 1 : 0));
      g.globalAlpha = al; sparkle(g, q.x * k, q.y * k, r * (0.6 + al), hair);
    }
    g.restore();
  }

  // The score, written in the banner at the top of the page, in red while it rolls up.
  drawScore(g, k, S) {
    scoreBanner(g, k, fmt(this.shownScore), this.shownScore < S.score);
  }

  // A star lit: a run of them close together climbs a scale.
  chainStep(t) {
    const c = this.chain;
    c.n = t - c.t < 0.55 ? c.n + 1 : 1; c.t = t;
    return c.n;
  }
}

// A glint caught on gold: four fine ink rays and a small gilt point.
function sparkle(g, x, y, r, hair) {
  g.strokeStyle = INK; g.lineWidth = hair; g.lineCap = 'round';
  g.beginPath();
  for (let a = 0; a < 8; a++) { const an = a * Math.PI / 4, l = r * (a % 2 ? 0.45 : 1); g.moveTo(x + Math.cos(an) * r * 0.25, y + Math.sin(an) * r * 0.25); g.lineTo(x + Math.cos(an) * l, y + Math.sin(an) * l); }
  g.stroke();
  g.fillStyle = gold(g, x - r * 0.2, y - r * 0.2, x + r * 0.2, y + r * 0.2); g.beginPath(); g.arc(x, y, r * 0.2, 0, 7); g.fill();
}

// One shot's pointing hand (a manicule, as printers marked a passage), aimed into the shot:
// gilt while the shot is lit, a faint ink outline when not, with what it's worth beneath.
function hand(g, k, sh, v, t, still, chase) {
  const lit = v && v.lit, s = 0.034 * k, hair = Math.max(0.8, k / 1100);
  const nudge = lit && !still ? Math.sin(t * 5) * 0.004 * k : chase * 0.006 * k;
  g.save();
  g.translate(sh.x * k + Math.cos(sh.a) * nudge, sh.y * k + Math.sin(sh.a) * nudge + 0.01 * k); g.rotate(sh.a);
  const on = lit ? 1 : chase;
  g.globalAlpha = lit ? 1 : 0.35 + 0.65 * on;
  g.beginPath();
  g.moveTo(-s * 0.7, -s * 0.18); g.lineTo(s * 0.15, -s * 0.18); g.lineTo(s * 0.7, -s * 0.06); g.quadraticCurveTo(s * 0.82, 0, s * 0.7, s * 0.06); g.lineTo(s * 0.2, s * 0.06);
  g.quadraticCurveTo(s * 0.3, s * 0.2, s * 0.1, s * 0.26); g.lineTo(-s * 0.4, s * 0.26); g.quadraticCurveTo(-s * 0.7, s * 0.26, -s * 0.7, s * 0.05); g.closePath();
  if (on > 0.05) { g.fillStyle = gold(g, -s, -s * 0.3, s, s * 0.3); g.fill(); }
  g.strokeStyle = INK; g.lineWidth = hair * 1.3; g.lineJoin = 'round'; g.stroke();
  // the cuff, and the curled fingers
  g.beginPath(); g.rect(-s * 0.98, -s * 0.22, s * 0.28, s * 0.48);
  if (on > 0.05) { g.fillStyle = '#e7d3a1'; g.fill(); }
  g.stroke();
  g.lineWidth = hair * 0.8; g.beginPath();
  for (let i = 1; i < 4; i++) { g.moveTo(-s * 0.4 + i * s * 0.12, s * 0.06); g.lineTo(-s * 0.4 + i * s * 0.12, s * 0.26); }
  g.stroke();
  g.restore();
  if (!v || !(lit || chase > 0.3)) return;
  // the value, written under the hand (beside it for the moons); a lit shot in red
  const text = v.label ? v.label : `${fmt(v.pts)}`, size = lit ? 0.026 : 0.02;
  const x = (sh.id === 'moons' ? sh.x - 0.01 : sh.x) * k, y = (sh.id === 'moons' ? sh.y + 0.05 : sh.y + 0.06) * k;
  g.font = font(v.label ? 'italic' : '', size * k); g.textAlign = 'center'; g.textBaseline = 'middle';
  // keep the words on the page: a shot near the wall writes them a little inward
  const half = g.measureText(text).width / 2, xin = Math.max(x, 0.035 * k + half);
  g.lineWidth = Math.max(2.5, size * k * 0.28); g.strokeStyle = `rgba(${PAPERRGB},.9)`; g.lineJoin = 'round'; g.strokeText(text, xin, y);
  g.fillStyle = lit ? VERM : INK; g.fillText(text, xin, y);
  if (v.label && v.value) {
    // a jackpot or a hurry-up shows what it's worth, counting as it goes
    const t2 = fmt(v.pts), y2 = y + size * k * 1.05;
    g.font = font('', size * k * 0.9); g.strokeText(t2, xin, y2); g.fillStyle = INK; g.fillText(t2, xin, y2);
  }
}
