// Orrery's look and feel: points that pop where they were won, sparks and star bursts,
// bright flashes on the planets and slingshots, a light shake on big moments, lit brass
// arrows at each shot with what it's worth now, the live score, and the table's quiet
// life (twinkling stars, glints running down the ramp, a light show while a ball waits).
// Nothing here changes the game; it only shows it.
import * as P from './pinballrules.js';
import { STAR_COLORS, brass, tablePath } from './pinballart.js';

// Jack's settings from the options page: spectacle 75%, hit feedback 70%, table shake 20%,
// at most three shots lit at once.
export const LOOK = { spectacle: 0.75, feedback: 0.7, shake: 0.2, lit: 3 };

// The shots, each with a brass arrow in front of it pointing the way in.
export const SHOTS = [
  { id: 'orbit', x: 0.078, y: 0.925, a: -Math.PI / 2, tx: 0.078, ty: 0.995 },
  { id: 'ramp', x: 0.22, y: 1.03, a: -Math.PI / 2, tx: 0.22, ty: 1.1 },
  { id: 'planets', x: 0.47, y: 0.965, a: -Math.PI / 2, tx: 0.47, ty: 1.035 },
  { id: 'moons', x: 0.705, y: 1.095, a: 0, tx: 0.62, ty: 1.095 },
];

const GOLD = '255,214,120', WHITE = '255,248,228';
const rgb = hex => { const n = parseInt(hex.slice(1), 16); return `${n >> 16},${(n >> 8) & 255},${n & 255}`; };
const starRGB = c => rgb(STAR_COLORS[c] || STAR_COLORS[3]);
const fmt = n => Math.round(n).toLocaleString('en-US');

// What each shot is worth now, and whether it's lit (the best few, up to LOOK.lit).
export function shotValues(S) {
  const M = S.ms || {}, mis = M.on ? P.missionsOf(S)[M.on.i] : null, needs = k => mis && mis.kind === k;
  const comboOn = S.combo && S.t - S.combo.t < P.COMBO_SECS && S.combo.n >= 1;
  const comboPts = comboOn ? P.POINTS.combo * S.combo.n : 0;
  const left = (S.targets || []).filter(Boolean).length;
  const out = [];
  // the ramp
  {
    let pts = P.POINTS.climb + comboPts, label = '', rank = 0;
    if (S.align === 'lit') { label = 'Alignment'; pts += P.POINTS.align * ((M.round || 0) + 1); rank = 9; }
    else if (S.multi === 'lit') { label = 'Multiball'; rank = 8; }
    else if (S.multi === 'off' && S.balls.length === 1 && (S.locked || 0) < 2) { label = 'Lock'; pts += P.POINTS.lock; rank = 3; }
    if (needs('climb')) rank = Math.max(rank, 7);
    if (comboOn) rank = Math.max(rank, 5);
    out.push({ id: 'ramp', pts, label, rank });
  }
  // the orbit, with the spinner in its lane
  {
    let rank = needs('loop') ? 7 : comboOn ? 5 : 0;
    out.push({ id: 'orbit', pts: P.POINTS.loop + comboPts, label: '', rank });
  }
  // the planets: strike the glowing one for a mission
  {
    const offer = !M.on && S.align === 'off' && M.offer >= 0 && !(M.done || [])[M.offer];
    const rank = offer ? 6 : mis && mis.kind === 'bumper' ? 7 : 0;
    out.push({ id: 'planets', pts: P.POINTS.bumper, label: offer ? 'Mission' : '', rank });
  }
  // the three moons, and the kickback they light
  {
    let rank = needs('bank') ? 7 : !S.kick ? 4 : comboOn ? 2 : 0;
    out.push({ id: 'moons', pts: left * P.POINTS.target + P.POINTS.bank + comboPts, label: !S.kick ? 'Kickback' : '', rank });
  }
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
  flipper: r => thump(r, 140, 70, 55, 0.5, 9),
  target: r => thump(r, 420, 260, 50, 0.4, 11),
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

  // Under the ball: the shot arrows and the planets' flash.
  drawTable(g, k, S, t, still, attract) {
    const vals = shotValues(S);
    g.save(); tablePath(g, k); g.clip();
    SHOTS.forEach((sh, n) => {
      const v = vals.find(x => x.id === sh.id);
      // While a ball waits in the lane, the arrows chase one after another.
      const chase = attract && !still ? Math.max(0, Math.sin(t * 3 - n * 1.1)) : 0;
      arrow(g, k, sh, v, t, still, chase);
    });
    g.restore();
  }

  // Over everything: flashes, sparks, rings, pops and the glint on the ramp.
  drawOver(g, k, S, t, still) {
    const now = performance.now();
    g.save(); tablePath(g, k); g.clip();
    g.globalCompositeOperation = 'lighter';
    const F = LOOK.feedback;
    // the planets flare when struck
    this.planet.forEach((f, i) => {
      if (f <= 0) return;
      const p = P.planetAt(S, i), x = p.x * k, y = p.y * k, r = p.r * k;
      const gr = g.createRadialGradient(x, y, r * 0.6, x, y, r * (1.6 + 1.4 * F));
      gr.addColorStop(0, `rgba(${WHITE},${0.75 * f * F})`); gr.addColorStop(0.4, `rgba(${GOLD},${0.35 * f * F})`); gr.addColorStop(1, `rgba(${GOLD},0)`);
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r * (1.6 + 1.4 * F), 0, 7); g.fill();
    });
    // the slingshots' rubber lights along its length
    this.sling.forEach((f, i) => {
      if (f <= 0) return;
      const [a, , c] = P.SLINGS[i];
      g.lineCap = 'round';
      g.strokeStyle = `rgba(${GOLD},${0.35 * f * F})`; g.lineWidth = k * 0.05 * F;
      g.beginPath(); g.moveTo(a[0] * k, a[1] * k); g.lineTo(c[0] * k, c[1] * k); g.stroke();
      g.strokeStyle = `rgba(${WHITE},${0.9 * f})`; g.lineWidth = Math.max(2, k * 0.008);
      g.beginPath(); g.moveTo(a[0] * k, a[1] * k); g.lineTo(c[0] * k, c[1] * k); g.stroke();
    });
    // rings of light going out
    this.rings = this.rings.filter(R => now - R.t0 < 700);
    for (const R of this.rings) {
      const e = (now - R.t0) / 700;
      g.strokeStyle = `rgba(${R.col},${0.7 * (1 - e) ** 2})`; g.lineWidth = Math.max(1.5, k * 0.012 * (1 - e));
      g.beginPath(); g.arc(R.x * k, R.y * k, R.r * k * (0.3 + e * 1.2), 0, 7); g.stroke();
    }
    // sparks
    for (const s of this.sparks) {
      const a = Math.max(0, s.life), r = s.r * k * (0.5 + a);
      g.fillStyle = `rgba(${s.col},${0.85 * a})`;
      g.beginPath(); g.arc(s.x * k, s.y * k, r, 0, 7); g.fill();
      if (!still) { g.strokeStyle = `rgba(${s.col},${0.4 * a})`; g.lineWidth = r; g.beginPath(); g.moveTo(s.x * k, s.y * k); g.lineTo((s.x - s.vx * 0.05) * k, (s.y - s.vy * 0.05) * k); g.stroke(); }
    }
    // now and then a glint of light runs down the ramp's brass
    if (!still) {
      if (S.t > this.glint.next) { this.glint = { t0: S.t, next: S.t + 6 + Math.random() * 5 }; }
      const e = (S.t - this.glint.t0) / 1.1;
      if (e >= 0 && e < 1) {
        const p = P.onRamp(P.RAMP.total * (1 - e)), x = p.x * k, y = p.y * k, r = k * 0.03, al = Math.sin(Math.PI * e);
        const gr = g.createRadialGradient(x, y, 0, x, y, r);
        gr.addColorStop(0, `rgba(${WHITE},${0.7 * al})`); gr.addColorStop(1, `rgba(${WHITE},0)`);
        g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
        cross(g, x, y, r * 0.9, `rgba(${WHITE},${0.6 * al})`, Math.max(1, k / 400));
      }
    }
    g.globalCompositeOperation = 'source-over';
    // points that pop
    this.pops = this.pops.filter(p => now - p.t0 < (p.big ? 1500 : 1000));
    for (const p of this.pops) {
      const life = p.big ? 1500 : 1000, e = (now - p.t0) / life;
      const rise = still ? 0 : (1 - (1 - e) ** 2) * (p.big ? 0.09 : 0.06);
      const grow = still ? 1 : e < 0.12 ? 0.6 + 0.4 * e / 0.12 * 1.25 : 1.1 - 0.1 * Math.min(1, (e - 0.12) * 4);
      const size = (p.big ? 0.052 : p.pts >= 500 ? 0.04 : p.pts >= 100 ? 0.033 : 0.026) * grow;
      const al = e < 0.7 ? 1 : 1 - (e - 0.7) / 0.3;
      const text = p.label ? (p.pts > 0 ? `${p.label} +${fmt(p.pts)}` : p.label) : `+${fmt(p.pts)}`;
      const x = Math.min(0.86, Math.max(0.14, p.x)) * k, y = (Math.max(0.2, p.y) - 0.03 - rise) * k;
      g.font = `700 ${Math.round(size * k)}px Georgia, 'Times New Roman', serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.globalAlpha = al;
      g.lineWidth = Math.max(2, size * k * 0.18); g.strokeStyle = 'rgba(10,12,24,.85)'; g.lineJoin = 'round';
      g.strokeText(text, x, y);
      const gr = g.createLinearGradient(0, y - size * k / 2, 0, y + size * k / 2);
      gr.addColorStop(0, '#fff6dc'); gr.addColorStop(0.55, p.big ? '#ffd27a' : '#f3dc9a'); gr.addColorStop(1, '#c9a35a');
      g.fillStyle = gr; g.fillText(text, x, y);
      g.globalAlpha = 1;
    }
    g.restore();
  }

  // The lit stars twinkle now and then (drawn in the chart's own turning frame).
  twinkle(g, k, C, lit, t, attract) {
    const keys = Object.keys(lit);
    const many = attract ? 14 : 6;
    if (!keys.length && !attract) return;
    g.save(); g.globalCompositeOperation = 'lighter';
    for (let j = 0; j < many; j++) {
      // each slot picks a new star every couple of seconds
      const slot = Math.floor(t / 2.3 + j * 0.37), e = (t / 2.3 + j * 0.37) % 1;
      const pool = keys.length && !attract ? keys : C.panes.map((q, i) => i);
      const i = +pool[(slot * 7919 + j * 104729) % pool.length], q = C.panes[i];
      if (!q) continue;
      const al = Math.sin(Math.PI * e) ** 3, r = k * (0.012 + 0.01 * (q.big ? 1 : 0));
      cross(g, q.x * k, q.y * k, r * (0.6 + al), `rgba(${starRGB(lit[i] != null ? lit[i] : 3)},${0.8 * al})`, Math.max(1, k / 500));
    }
    g.restore();
  }

  // The score, engraved at the top of the table, rolling up as points come in.
  drawScore(g, k, S) {
    const text = fmt(this.shownScore), size = 0.046, x = 0.5 * k, y = 0.058 * k;
    g.font = `700 ${Math.round(size * k)}px Georgia, 'Times New Roman', serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = 'rgba(0,0,0,.7)'; g.fillText(text, x + 1, y + 1);
    const rolling = this.shownScore < S.score;
    g.fillStyle = rolling ? '#fff1c4' : brass(g, 0, y - size * k, 0, y + size * k);
    g.fillText(text, x, y);
  }

  // A star lit: a run of them close together climbs a scale.
  chainStep(t) {
    const c = this.chain;
    c.n = t - c.t < 0.55 ? c.n + 1 : 1; c.t = t;
    return c.n;
  }
}

function cross(g, x, y, r, style, w) {
  g.strokeStyle = style; g.lineWidth = w; g.lineCap = 'round';
  g.beginPath(); g.moveTo(x - r, y); g.lineTo(x + r, y); g.moveTo(x, y - r); g.lineTo(x, y + r); g.stroke();
}

// One shot's arrow: three brass chevrons; lit ones glow and chase toward the shot, with what
// the shot is worth written beside them.
function arrow(g, k, sh, v, t, still, chase) {
  const lit = v && v.lit, s = 0.022 * k;
  g.save();
  g.translate(sh.x * k, sh.y * k); g.rotate(sh.a + Math.PI / 2);
  for (let j = 0; j < 3; j++) {
    const y = (1 - j) * s * 0.95;
    const on = lit ? (still ? 0.85 : 0.35 + 0.65 * Math.max(0, Math.sin(t * 6 - j * 1.4))) : chase * (0.5 + 0.5 * Math.sin(t * 6 - j * 1.4));
    g.beginPath(); g.moveTo(-s, y + s * 0.55); g.lineTo(0, y - s * 0.25); g.lineTo(s, y + s * 0.55); g.lineTo(s, y + s * 0.95); g.lineTo(0, y + s * 0.15); g.lineTo(-s, y + s * 0.95); g.closePath();
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fill();
    if (on > 0.02) {
      g.shadowColor = `rgba(${GOLD},${on})`; g.shadowBlur = s * 1.2 * on;
      g.fillStyle = `rgba(255,${200 + 40 * on},${110 + 80 * on},${0.25 + 0.75 * on})`; g.fill();
      g.shadowBlur = 0;
    }
    g.strokeStyle = lit ? '#f3dc9a' : 'rgba(201,163,90,.55)'; g.lineWidth = Math.max(1, k / 380); g.stroke();
  }
  g.restore();
  if (!v) return;
  // the value, under the arrow (beside it for the moons)
  const text = v.label ? v.label : `${fmt(v.pts)}`, size = lit ? 0.022 : 0.018;
  const x = (sh.id === 'moons' ? sh.x - 0.005 : sh.x) * k, y = (sh.id === 'moons' ? sh.y + 0.05 : sh.y + 0.052) * k;
  g.font = `${lit ? 700 : 400} ${Math.round(size * k)}px Georgia, 'Times New Roman', serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = 'rgba(0,0,0,.7)'; g.fillText(text, x + 1, y + 1);
  g.fillStyle = lit ? '#ffe3a0' : 'rgba(201,163,90,.7)'; g.fillText(text, x, y);
}
