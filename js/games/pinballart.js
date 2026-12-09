// Orrery's picture: a brass model of the sky at night, drawn on canvas. Jack chose the
// Orrery world (2026-12-09): planets for bumpers, an orbit for the ramp, stars lit into
// constellations, and a finished game is a star chart.
//
// Three layers: the table (sky, engraved orbits, brass rails; redrawn on a resize or when
// the hour changes), the chart (stars and constellation lines; redrawn when a star is lit),
// and the moving parts, drawn every frame. Everything is in table units (1 wide, 2 tall)
// times k, the pixels a unit takes.

import {
  cometAt, COMET, SPINNER, onRamp, R, LANE, WALLS, starReach, OUT_L, BUMPERS, SUN, planetAt, MISSIONS, MISSION_SECS, ALIGN_SECS, BALLS, ballsOf, SLINGS, TARGETS, FLIPPERS, FLIP_LEN, FLIP_R, RAMP, ARCH, chartOf, varOn, NOVA_R, missionsOf, goalOf,
} from './pinballrules.js';
import { LEGS, LEG, legInfo, chartName } from './pinballsky.js';

// The light of the sky by the hour, and a touch of the season in the far stars.
export function skyNow(d = new Date()) {
  const h = d.getHours() + d.getMinutes() / 60, m = d.getMonth();
  const time = h >= 21 || h < 5 ? 'night' : h < 8 ? 'dawn' : h < 17 ? 'day' : 'dusk';
  const season = [11, 0, 1].includes(m) ? 'winter' : m < 5 ? 'spring' : m < 8 ? 'summer' : 'autumn';
  return { time, season };
}
const SKIES = {
  night: ['#060a17', '#0c1530', '#111d3d'],
  dawn: ['#0b1430', '#1d2a4f', '#4a3a5c'],
  day: ['#15264a', '#1f3765', '#2d4b7c'],
  dusk: ['#0d0f2a', '#24204a', '#4b2f52'],
};
const SEASON_TINT = { winter: '#a9c8ff', spring: '#c9f0c0', summer: '#ffe3a8', autumn: '#ffc29a' };
// The light a ball carries, by what it last struck: gold, pale blue, rose, white, amber, violet.
export const STAR_COLORS = ['#ffd27a', '#9fd0ff', '#ff9fb2', '#f4f1ff', '#ffb35c', '#c7a6ff'];
const BRASS = ['#f3dc9a', '#c9a35a', '#7c5a24'];

const mulberry = a => () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

export function tablePath(g, k) {
  g.beginPath();
  g.moveTo(0.04 * k, 2.06 * k);
  g.lineTo(0.04 * k, ARCH.cy * k);
  g.ellipse(ARCH.cx * k, ARCH.cy * k, ARCH.rx * k, ARCH.ry * k, 0, Math.PI, 2 * Math.PI);
  g.lineTo(0.96 * k, 2.06 * k);
  g.closePath();
}

export const brass = (g, x0, y0, x1, y1) => { const gr = g.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, BRASS[0]); gr.addColorStop(0.45, BRASS[1]); gr.addColorStop(1, BRASS[2]); return gr; };

// Each kind of chart paints its own backdrop, dim enough that the ball reads over it:
// the river of stars, the whirlpool's arms, nebulae round the sisters, a great moon over
// the giants, an aurora over the open sky.
function backdrop(g, k, C, pal) {
  const sh = C.shape, glow = pal.glow, rnd = mulberry(C.n * 31 + 5);
  const dust = (x, y, a) => { g.fillStyle = hexA(glow, a); g.beginPath(); g.arc(x * k, y * k, Math.max(0.5, (0.5 + rnd() * 0.9) * k / 420), 0, 7); g.fill(); };
  const gaussR = () => { let a = 0; for (let i = 0; i < 4; i++) a += rnd(); return (a - 2) / 0.577; };
  if (sh.kind === 'band') {
    const [ax, ay] = sh.a, [bx, by] = sh.b, L = Math.hypot(bx - ax, by - ay), ang = Math.atan2(by - ay, bx - ax);
    g.save(); g.translate((ax + bx) / 2 * k, (ay + by) / 2 * k); g.rotate(ang);
    for (const [w, a] of [[0.24, 0.10], [0.12, 0.12], [0.05, 0.10]]) {
      const gr = g.createLinearGradient(0, -w * k, 0, w * k);
      gr.addColorStop(0, hexA(glow, 0)); gr.addColorStop(0.5, hexA(glow, a)); gr.addColorStop(1, hexA(glow, 0));
      g.fillStyle = gr; g.fillRect(-L * 0.7 * k, -w * k, L * 1.4 * k, 2 * w * k);
    }
    // a dark lane of dust down the middle, as the real Milky Way has
    const dl = g.createLinearGradient(0, -0.03 * k, 0, 0.03 * k);
    dl.addColorStop(0, 'rgba(0,0,0,0)'); dl.addColorStop(0.5, 'rgba(0,0,0,.16)'); dl.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = dl; g.fillRect(-L * 0.7 * k, -0.03 * k + 0.012 * k, L * 1.4 * k, 0.06 * k);
    g.restore();
    for (let i = 0; i < 700; i++) { const f = rnd() * 1.4 - 0.2, o = gaussR() * 0.06; dust(ax + (bx - ax) * f - (by - ay) / L * o, ay + (by - ay) * f + (bx - ax) / L * o, 0.1 + rnd() * 0.35); }
  } else if (sh.kind === 'spiral') {
    const core = g.createRadialGradient(SUN.x * k, SUN.y * k, 0, SUN.x * k, SUN.y * k, 0.32 * k);
    core.addColorStop(0, hexA(glow, 0.22)); core.addColorStop(1, hexA(glow, 0));
    g.fillStyle = core; g.beginPath(); g.ellipse(SUN.x * k, SUN.y * k, 0.36 * k, 0.5 * k, 0, 0, 7); g.fill();
    for (let j = 0; j < 2; j++) for (let i = 0; i < 90; i++) {
      const f = i / 90, r = 0.12 + f * 0.56, a = sh.a0 + j * Math.PI + sh.turn * f * 4.2;
      const x = SUN.x + Math.cos(a) * r * 0.85, y = SUN.y + Math.sin(a) * r * 1.35, R0 = (0.05 + f * 0.05) * k;
      const gl = g.createRadialGradient(x * k, y * k, 0, x * k, y * k, R0); gl.addColorStop(0, hexA(glow, 0.05 * (1 - f * 0.6))); gl.addColorStop(1, hexA(glow, 0));
      g.fillStyle = gl; g.beginPath(); g.arc(x * k, y * k, R0, 0, 7); g.fill();
      for (let d = 0; d < 4; d++) dust(x + gaussR() * 0.02, y + gaussR() * 0.025, 0.15 + rnd() * 0.3);
    }
  } else if (sh.kind === 'clusters') {
    sh.at.forEach(([x, y], i) => {
      for (let p = 0; p < 4; p++) {
        const px = x + gaussR() * 0.05, py = y + gaussR() * 0.06, R0 = (0.1 + rnd() * 0.1) * k, hue = p % 2 ? glow : STAR_COLORS[(i + 2) % 6];
        const gl = g.createRadialGradient(px * k, py * k, 0, px * k, py * k, R0); gl.addColorStop(0, hexA(hue, 0.13)); gl.addColorStop(1, hexA(hue, 0));
        g.fillStyle = gl; g.beginPath(); g.arc(px * k, py * k, R0, 0, 7); g.fill();
      }
      for (let d = 0; d < 60; d++) dust(x + gaussR() * 0.06, y + gaussR() * 0.08, 0.15 + rnd() * 0.4);
    });
  } else if (sh.kind === 'giants') {
    const [mx, my] = sh.moon, r = 0.16 * k, x = mx * k, y = my * k;
    const halo = g.createRadialGradient(x, y, r * 0.8, x, y, r * 3); halo.addColorStop(0, hexA(glow, 0.14)); halo.addColorStop(1, hexA(glow, 0));
    g.fillStyle = halo; g.beginPath(); g.arc(x, y, r * 3, 0, 7); g.fill();
    // a waxing moon, its dark side faintly lit by the earth
    g.fillStyle = 'rgba(230,226,210,.07)'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    g.save(); g.beginPath(); g.arc(x, y, r, 0, 7); g.clip();
    const lit = g.createRadialGradient(x - r * 0.3, y - r * 0.3, 0, x, y, r * 1.2); lit.addColorStop(0, 'rgba(250,244,225,.30)'); lit.addColorStop(1, 'rgba(210,200,175,.16)');
    g.fillStyle = lit; g.beginPath(); g.arc(x, y, r, -Math.PI / 2, Math.PI / 2); g.ellipse(x, y, r * 0.45, r, 0, Math.PI / 2, -Math.PI / 2, true); g.fill();
    for (let m = 0; m < 7; m++) { g.fillStyle = 'rgba(120,110,90,.08)'; g.beginPath(); g.arc(x + (0.2 + rnd() * 0.7) * r, y + (rnd() - 0.5) * 1.4 * r, (0.06 + rnd() * 0.12) * r, 0, 7); g.fill(); }
    g.restore();
  } else {
    // aurora curtains under the arch
    for (let c = 0; c < 3; c++) {
      const base = 0.2 + c * 0.13, hue = c === 1 ? STAR_COLORS[5] : glow;
      for (let i = 0; i <= 60; i++) {
        const x = 0.06 + i / 60 * 0.82, y = base + Math.sin(i * 0.21 + c * 2 + C.n) * 0.05 + Math.sin(i * 0.07 + c) * 0.04, h = (0.12 + 0.1 * Math.sin(i * 0.33 + c)) * k;
        const gr = g.createLinearGradient(0, y * k - h, 0, y * k + 0.02 * k);
        gr.addColorStop(0, hexA(hue, 0)); gr.addColorStop(0.8, hexA(hue, 0.1)); gr.addColorStop(1, hexA(hue, 0));
        g.fillStyle = gr; g.fillRect(x * k, y * k - h, 0.82 / 60 * k + 1, h + 0.02 * k);
      }
    }
  }
}

// The table: sky, far stars, engraved orbits, the rails and the fixed parts with shadows.
// `lean` moves the shadows a little (the phone's tilt), so the parts stand up off the sky.
export function drawTable(g, k, sky, lean = { x: 0, y: 0 }, chart = null) {
  const Wd = k, Hd = 2 * k;
  g.save();
  g.fillStyle = '#05070d';
  g.fillRect(0, 0, Wd, Hd);
  tablePath(g, k);
  g.clip();
  // The chart's own painted sky; the hour lifts or warms it.
  const C = chart || null, pal = C && C.palette ? C.palette : null;
  const c = pal ? pal.sky : (SKIES[sky.time] || SKIES.night), gr = g.createLinearGradient(0, 0, 0, Hd);
  gr.addColorStop(0, c[0]); gr.addColorStop(0.55, c[1]); gr.addColorStop(1, c[2]);
  g.fillStyle = gr; g.fillRect(0, 0, Wd, Hd);
  if (pal && sky.time !== 'night') {
    const veil = g.createLinearGradient(0, 0, 0, Hd), warm = sky.time === 'day' ? 'rgba(120,160,220,' : 'rgba(255,170,130,';
    veil.addColorStop(0, warm + (sky.time === 'day' ? '.10)' : '0)')); veil.addColorStop(1, warm + (sky.time === 'day' ? '.14)' : '.16)'));
    g.fillStyle = veil; g.fillRect(0, 0, Wd, Hd);
  }
  if (C && C.shape) backdrop(g, k, C, pal);
  else {
    // A faint band of the galaxy, in the season's tint.
    const band = g.createLinearGradient(0, 0.2 * k, Wd, 1.6 * k);
    band.addColorStop(0, 'rgba(0,0,0,0)'); band.addColorStop(0.5, hexA(SEASON_TINT[sky.season], 0.07)); band.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = band; g.fillRect(0, 0, Wd, Hd);
  }
  // Far stars, too faint to light.
  const rnd = mulberry(91);
  for (let i = 0; i < 260; i++) {
    const x = rnd() * Wd, y = rnd() * Hd, r = (0.6 + rnd() * 0.9) * k / 400;
    g.fillStyle = i % 9 ? `rgba(220,230,255,${0.12 + rnd() * 0.25})` : hexA(SEASON_TINT[sky.season], 0.4);
    g.beginPath(); g.arc(x, y, Math.max(0.5, r), 0, 7); g.fill();
  }
  // Engraved orbits around the planets, and the sun's mark between them.
  const ox = 0.47 * k, oy = 0.66 * k;
  g.strokeStyle = 'rgba(201,163,90,.22)'; g.lineWidth = Math.max(1, k / 360);
  for (const r of [0.13, 0.24, 0.36, 0.5, 0.66]) { g.beginPath(); g.ellipse(ox, oy, r * k, r * 0.86 * k, -0.12, 0, 7); g.stroke(); }
  g.setLineDash([k / 120, k / 80]);
  for (const r of [0.3, 0.58]) { g.beginPath(); g.ellipse(ox, oy, r * k, r * 0.86 * k, -0.12, 0, 7); g.stroke(); }
  g.setLineDash([]);
  sun(g, ox, oy, 0.034 * k);
  // The plunger lane's ladder of strengths.
  g.fillStyle = 'rgba(201,163,90,.35)';
  for (let i = 0; i <= 10; i++) g.fillRect((LANE + 0.018) * k, (1.92 - i * 0.03) * k, (0.96 - LANE - 0.036) * k, Math.max(1, k / 500));
  // Shadows of the rails and fixed parts, then the parts.
  const sx = (0.006 + lean.x * 0.005) * k, sy = (0.009 + lean.y * 0.005) * k;
  g.save(); g.translate(sx, sy); railPaths(g, k, 'rgba(0,0,0,.45)', 0.011 * k); g.restore();
  railPaths(g, k, brass(g, 0, 0, Wd, Hd), 0.009 * k);
  railPaths(g, k, 'rgba(255,240,200,.35)', 0.0025 * k, -0.002 * k);
  SLINGS.forEach(t => {
    g.save(); g.translate(sx, sy); poly(g, t, k); g.fillStyle = 'rgba(0,0,0,.45)'; g.fill(); g.restore();
    poly(g, t, k); g.fillStyle = brass(g, t[0][0] * k, t[0][1] * k, t[2][0] * k, t[2][1] * k); g.fill();
    const m = inset(t, 0.012); poly(g, m, k); g.fillStyle = '#18264a'; g.fill();
  });
  g.restore();
}

function railPaths(g, k, style, width, dy = 0) {
  g.strokeStyle = style; g.lineWidth = width; g.lineCap = 'round';
  g.beginPath();
  for (const s of WALLS) { if (s.sling != null) continue; g.moveTo(s.x1 * k, s.y1 * k + dy); g.lineTo(s.x2 * k, s.y2 * k + dy); }
  g.stroke();
}
const poly = (g, p, k) => { g.beginPath(); p.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x * k, y * k)); g.closePath(); };
const inset = (p, d) => { const cx = p.reduce((a, q) => a + q[0], 0) / p.length, cy = p.reduce((a, q) => a + q[1], 0) / p.length; return p.map(([x, y]) => { const dx = cx - x, dy = cy - y, l = Math.hypot(dx, dy); return [x + dx / l * d * 1.6, y + dy / l * d * 1.6]; }); };
const hexA = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };

function sun(g, x, y, r) {
  const gl = g.createRadialGradient(x, y, 0, x, y, r * 3);
  gl.addColorStop(0, 'rgba(255,214,130,.35)'); gl.addColorStop(1, 'rgba(255,214,130,0)');
  g.fillStyle = gl; g.beginPath(); g.arc(x, y, r * 3, 0, 7); g.fill();
  g.strokeStyle = 'rgba(243,220,154,.55)'; g.lineWidth = Math.max(1, r / 10);
  for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; g.beginPath(); g.moveTo(x + Math.cos(a) * r * 1.15, y + Math.sin(a) * r * 1.15); g.lineTo(x + Math.cos(a) * r * 1.6, y + Math.sin(a) * r * 1.6); g.stroke(); }
  g.fillStyle = brass(g, x - r, y - r, x + r, y + r); g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
}

// The chart: every star (lit ones bright, with a glint), and the lines of each
// constellation drawn in, with its name engraved beside it.
export function drawChart(g, k, n, lit, done, opts = {}) {
  const C = chartOf(n, opts.v || 2);
  g.save();
  tablePath(g, k); g.clip();
  g.lineCap = 'round'; g.lineJoin = 'round';
  // Each figure's lines are faintly engraved from the start, so you can see the heron
  // waiting to be lit; a finished one is drawn in bright brass and named.
  C.sections.forEach((S, sec) => {
    const fin = done.includes(sec);
    if (fin) {
      g.strokeStyle = 'rgba(255,214,120,.18)'; g.lineWidth = Math.max(2, k / 90);
      g.beginPath(); for (const [a, b] of S.lines) { g.moveTo(C.panes[a].x * k, C.panes[a].y * k); g.lineTo(C.panes[b].x * k, C.panes[b].y * k); } g.stroke();
    }
    const asked = C.goal && C.goal.type === 'figures' && C.goal.secs.includes(sec);
    g.strokeStyle = fin ? 'rgba(243,220,154,.85)' : asked ? 'rgba(255,214,120,.7)' : C.v === 2 ? 'rgba(214,178,106,.3)' : 'rgba(0,0,0,0)';
    g.lineWidth = Math.max(1, k / (fin ? 260 : asked ? 200 : 420));
    if (!fin && !asked && C.v === 2) g.setLineDash([k / 160, k / 110]);
    g.beginPath(); for (const [a, b] of S.lines) { g.moveTo(C.panes[a].x * k, C.panes[a].y * k); g.lineTo(C.panes[b].x * k, C.panes[b].y * k); } g.stroke();
    g.setLineDash([]);
    if (fin && !opts.noNames) {
      const xs = S.panes.map(i => C.panes[i].x), ys = S.panes.map(i => C.panes[i].y);
      const x = xs.reduce((a, v) => a + v, 0) / xs.length, y = Math.max(...ys) + 0.04;
      g.font = `italic ${Math.round(k * 0.03)}px 'Libre Caslon Text', Georgia, serif`;
      g.textAlign = 'center';
      g.fillStyle = 'rgba(243,220,154,.85)';
      g.fillText(S.name, Math.max(0.12, Math.min(0.8, x)) * k, Math.min(1.6, y) * k);
    }
  });
  // An unlit star: a clear point with a faint ring as wide as a ball must pass to light it.
  // Near the end of a chart the ring grows (so does the reach) and the last few brighten.
  const G = C.goalStars || C.panes.map((_, i) => i), nLit = G.filter(i => lit[i] != null).length, ringR = Math.max(0.012, starReach(nLit / G.length, false)), last = G.length - nLit <= 5;
  const half = opts.half || {};
  const seqSec = C.sections.find(S2 => S2.seq), next = seqSec ? seqSec.seq.find(j => lit[j] == null) : null;
  C.panes.forEach((q, i) => {
    const x = q.x * k, y = q.y * k, on = lit[i] != null, gr = q.big ? 1.5 : 1;
    if (!on && (q.vary || q.nova) && !opts.still) return;      // drawn each frame (drawTwists)
    if (!on && q.ord != null) {
      // join the dots: tiny engraved numbers, the next one ringed in gold
      g.font = `700 ${Math.round(k * 0.03)}px 'Libre Caslon Text', Georgia, serif`; g.textAlign = 'left'; g.textBaseline = 'middle';
      g.fillStyle = i === next ? 'rgba(255,226,150,1)' : 'rgba(224,190,120,.8)';
      g.fillText(String(q.ord + 1), x + k * 0.014, y - k * 0.014);
      if (i === next) { g.strokeStyle = 'rgba(255,214,120,.9)'; g.lineWidth = Math.max(1.2, k / 260); g.beginPath(); g.arc(x, y, k * 0.02, 0, 7); g.stroke(); }
    }
    if (!on && q.dbl) {
      // a double star: two points; the first pass lights one of them
      const d = k * 0.007, col = half[i] != null ? STAR_COLORS[q.sec >= 0 ? C.sections[q.sec].col : C.col] : 'rgba(236,240,255,.85)';
      g.strokeStyle = 'rgba(214,224,255,.24)'; g.lineWidth = Math.max(0.8, k / 500); g.beginPath(); g.arc(x, y, k * ringR, 0, 7); g.stroke();
      g.fillStyle = 'rgba(236,240,255,.85)'; g.beginPath(); g.arc(x - d, y, Math.max(1.2, k * 0.004), 0, 7); g.fill();
      g.fillStyle = col; g.beginPath(); g.arc(x + d, y, Math.max(1.2, k * (half[i] != null ? 0.006 : 0.004)), 0, 7); g.fill();
      return;
    }
    if (!on && q.gold) { g.strokeStyle = 'rgba(255,210,110,.95)'; g.lineWidth = Math.max(1.2, k / 260); g.beginPath(); g.arc(x, y, k * 0.016 * gr, 0, 7); g.stroke(); }
    if (!on) {
      g.strokeStyle = last ? 'rgba(243,220,154,.6)' : 'rgba(214,224,255,.24)'; g.lineWidth = Math.max(0.8, k / (last ? 300 : 500));
      g.beginPath(); g.arc(x, y, k * ringR * gr, 0, 7); g.stroke();
      g.fillStyle = q.sec >= 0 || C.v !== 2 ? 'rgba(236,240,255,.85)' : 'rgba(220,228,255,.6)';
      g.beginPath(); g.arc(x, y, Math.max(1.2, k * 0.0045 * (0.7 + q.mag * 0.5) * (q.big ? 1.6 : 1)), 0, 7); g.fill();
      return;
    }
    star(g, x, y, k * 0.011 * (0.8 + q.mag * 0.4) * (q.big ? 1.4 : 1), STAR_COLORS[lit[i]] || STAR_COLORS[3]);
  });
  g.restore();
}

// What moves on a chart each frame: pulsing stars, and the nova waiting to burst.
export function drawTwists(g, k, S, t, still) {
  const C = chartOf(S.win);
  if (C.twist !== 'variable' && C.twist !== 'nova') return;
  C.panes.forEach((q, i) => {
    if (S.lit[i] != null) return;
    const x = q.x * k, y = q.y * k;
    if (q.vary) {
      const b = still ? 1 : 0.5 + 0.5 * Math.sin(t * 2 * Math.PI / q.vary[0] + q.vary[1]), on = still || varOn(q, t);
      const gl = g.createRadialGradient(x, y, 0, x, y, k * 0.03); gl.addColorStop(0, `rgba(200,220,255,${0.35 * b})`); gl.addColorStop(1, 'rgba(200,220,255,0)');
      g.fillStyle = gl; g.beginPath(); g.arc(x, y, k * 0.03, 0, 7); g.fill();
      g.fillStyle = `rgba(236,240,255,${0.25 + 0.7 * b})`; g.beginPath(); g.arc(x, y, Math.max(1, k * (0.003 + 0.004 * b)), 0, 7); g.fill();
      if (on) { g.strokeStyle = `rgba(214,224,255,${0.15 + 0.25 * b})`; g.lineWidth = Math.max(0.8, k / 500); g.beginPath(); g.arc(x, y, k * 0.026, 0, 7); g.stroke(); }
    } else if (q.nova) {
      const p = still ? 0.6 : 0.5 + 0.5 * Math.sin(t * 2.4), r = k * (0.022 + 0.005 * p);
      g.strokeStyle = `rgba(255,214,140,${0.25 + 0.15 * p})`; g.lineWidth = Math.max(1, k / 400); g.setLineDash([k / 120, k / 90]);
      g.beginPath(); g.arc(x, y, NOVA_R * k, 0, 7); g.stroke(); g.setLineDash([]);
      const gl = g.createRadialGradient(x, y, 0, x, y, r * 4); gl.addColorStop(0, `rgba(255,220,150,${0.45 + 0.2 * p})`); gl.addColorStop(1, 'rgba(255,220,150,0)');
      g.fillStyle = gl; g.beginPath(); g.arc(x, y, r * 4, 0, 7); g.fill();
      g.strokeStyle = 'rgba(255,240,200,.8)'; g.lineWidth = Math.max(1, k / 300);
      for (let a = 0; a < 8; a++) { const an = a * Math.PI / 4 + t * 0.2, l = r * (a % 2 ? 1.6 : 2.6); g.beginPath(); g.moveTo(x + Math.cos(an) * r * 0.6, y + Math.sin(an) * r * 0.6); g.lineTo(x + Math.cos(an) * l, y + Math.sin(an) * l); g.stroke(); }
      g.fillStyle = '#fff6dc'; g.beginPath(); g.arc(x, y, r * 0.6, 0, 7); g.fill();
    }
  });
}

// A chart's finish, in its own way: e runs 0 to 1 over the finish.
export function drawFinish(g, k, C, e) {
  const sh = C.shape || {}, glow = (C.palette && C.palette.glow) || '#ffe2a0', fade = Math.min(1, e * 4, (1 - e) * 3);
  g.save(); tablePath(g, k); g.clip();
  // every figure's lines flare gold, one after another
  C.sections.forEach((S2, i) => {
    const w = Math.max(0, 1 - Math.abs(e * (C.sections.length + 1) - i - 0.5));
    if (!w) return;
    g.strokeStyle = `rgba(255,226,150,${0.8 * w})`; g.lineWidth = Math.max(2, k / 80 * w); g.lineCap = 'round';
    g.beginPath(); for (const [a, b] of S2.lines) { g.moveTo(C.panes[a].x * k, C.panes[a].y * k); g.lineTo(C.panes[b].x * k, C.panes[b].y * k); } g.stroke();
  });
  const blob = (x, y, r, a, col = glow) => { const gl = g.createRadialGradient(x * k, y * k, 0, x * k, y * k, r * k); gl.addColorStop(0, hexA(col, a)); gl.addColorStop(1, hexA(col, 0)); g.fillStyle = gl; g.beginPath(); g.arc(x * k, y * k, r * k, 0, 7); g.fill(); };
  if (sh.kind === 'band') { const f = e * 1.3 - 0.15; blob(sh.a[0] + (sh.b[0] - sh.a[0]) * f, sh.a[1] + (sh.b[1] - sh.a[1]) * f, 0.3, 0.45 * fade); }
  else if (sh.kind === 'spiral') { for (let j = 0; j < 2; j++) for (let i = 0; i < 24; i++) { const f = i / 24, r = 0.12 + f * 0.56, a = sh.a0 + j * Math.PI + sh.turn * (f * 4.2 + e * 3); blob(SUN.x + Math.cos(a) * r * 0.85, SUN.y + Math.sin(a) * r * 1.35, 0.07, 0.25 * fade * (1 - f * 0.5)); } }
  else if (sh.kind === 'clusters') { sh.at.forEach(([x, y], i) => { const r = 0.05 + e * 0.35; g.strokeStyle = hexA(STAR_COLORS[(i + 2) % 6], 0.6 * (1 - e)); g.lineWidth = Math.max(1, k / 200); g.beginPath(); g.ellipse(x * k, y * k, r * k, r * 1.2 * k, 0, 0, 7); g.stroke(); blob(x, y, 0.15, 0.3 * fade); }); }
  else if (sh.kind === 'giants') { const [x, y] = sh.moon; blob(x, y, 0.5, 0.35 * fade, '#fff4d6'); g.fillStyle = `rgba(255,248,230,${0.35 * fade})`; g.beginPath(); g.arc(x * k, y * k, 0.16 * k, 0, 7); g.fill(); }
  else { for (let i = 0; i <= 40; i++) { const x = 0.06 + i / 40 * 0.82, w = Math.max(0, 1 - Math.abs(i / 40 - e * 1.2 + 0.1) * 4); blob(x, 0.32 + Math.sin(i * 0.4) * 0.05, 0.12, 0.3 * w * fade, i % 2 ? glow : STAR_COLORS[5]); } }
  g.restore();
}

// The kickback: a crescent moon at the foot of the left outlane, bright while it is lit.
function kickback(g, k, on, t) {
  const x = (0.04 + OUT_L) / 2 * k, y = 1.8 * k, r = (OUT_L - 0.04) * 0.36 * k;
  if (on) {
    const gl = g.createRadialGradient(x, y, 0, x, y, r * 3);
    gl.addColorStop(0, `rgba(255,214,120,${0.4 + 0.15 * Math.sin(t * 3)})`); gl.addColorStop(1, 'rgba(255,214,120,0)');
    g.fillStyle = gl; g.beginPath(); g.arc(x, y, r * 3, 0, 7); g.fill();
  }
  g.fillStyle = on ? '#f3dc9a' : 'rgba(201,163,90,.28)';
  g.beginPath(); g.arc(x, y, r, 0, 7); g.moveTo(x + r * 1.3, y - r * 0.2); g.arc(x + r * 0.45, y - r * 0.2, r * 0.85, 0, 7, true); g.fill('evenodd');
}

function star(g, x, y, r, col) {
  const gl = g.createRadialGradient(x, y, 0, x, y, r * 3.2);
  gl.addColorStop(0, hexA(col, 0.55)); gl.addColorStop(1, hexA(col, 0));
  g.fillStyle = gl; g.beginPath(); g.arc(x, y, r * 3.2, 0, 7); g.fill();
  // a four-point glint: a lit star reads by its shape as well as its color
  g.fillStyle = '#fffaf0';
  g.beginPath();
  g.moveTo(x, y - r * 1.9); g.quadraticCurveTo(x, y, x + r * 1.9, y); g.quadraticCurveTo(x, y, x, y + r * 1.9); g.quadraticCurveTo(x, y, x - r * 1.9, y); g.quadraticCurveTo(x, y, x, y - r * 1.9);
  g.fill();
  g.fillStyle = col; g.beginPath(); g.arc(x, y, r * 0.55, 0, 7); g.fill();
}

// The ball's path over the finished chart, as fine lines of light, drawn up to `upTo`
// (0 to 1) so it can be revealed as if traced.
export function drawPath(g, k, path, upTo = 1, alpha = 0.75) {
  const end = Math.floor(path.length * upTo);
  g.save(); tablePath(g, k); g.clip();
  g.lineCap = 'round'; g.lineJoin = 'round';
  let prev = null;
  for (let i = 0; i < end; i++) {
    const p = path[i];
    if (!p) { prev = null; continue; }
    if (prev) {
      const lit = p[2] >= 0;
      g.strokeStyle = lit ? hexA(STAR_COLORS[p[2]], alpha) : `rgba(200,210,235,${alpha * 0.28})`;
      g.lineWidth = Math.max(0.6, k * (lit ? 0.0032 : 0.0018));
      g.beginPath(); g.moveTo(prev[0] * k, prev[1] * k); g.lineTo(p[0] * k, p[1] * k); g.stroke();
    }
    prev = p;
  }
  g.restore();
}

// Planets: three of them, each its own: a ringed gold one, a banded blue one, a small rose
// one with a moon. A struck planet flashes (not under reduced motion).
// The planets, by look: Saturn, Neptune and Mars sail the first leg; others the later ones.
const LOOKS = {
  saturn: ['#f6dc9c', '#c48a3a', '#5e3b12'], neptune: ['#bfe0ff', '#4f7fc0', '#1b2b55'], mars: ['#ffd0d8', '#c46a84', '#4d1f33'],
  jupiter: ['#fbe6c8', '#c9925e', '#5a3418'], venus: ['#fff4d0', '#e8c27a', '#6e5022'], mercury: ['#e6e2dc', '#9a948c', '#3c3934'],
  uranus: ['#d8fbf6', '#6cc4c0', '#1d4a52'], earth: ['#d6f0ff', '#3d7fc4', '#123058'], pluto: ['#f6e6dc', '#b89a88', '#4a382e'],
  ceres: ['#ece6dc', '#8e8478', '#353029'], io: ['#fff6b0', '#e0b440', '#6a4a10'], titan: ['#ffe2b8', '#d08a40', '#5a3410'],
};
function planet(g, look, x, y, r, flash, t) {
  const c = LOOKS[look] || LOOKS.saturn;
  const gr = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  gr.addColorStop(0, c[0]); gr.addColorStop(0.55, c[1]); gr.addColorStop(1, c[2]);
  const ring = look === 'saturn' ? [-0.35, 'rgba(243,220,154,.85)'] : look === 'uranus' ? [1.25, 'rgba(200,250,245,.7)'] : null;
  if (ring) { g.strokeStyle = ring[1]; g.lineWidth = r * 0.12; g.beginPath(); g.ellipse(x, y, r * 1.65, r * 0.5, ring[0], Math.PI * 1.02, Math.PI * 1.98); g.stroke(); }
  g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  g.save(); g.beginPath(); g.arc(x, y, r, 0, 7); g.clip();
  if (look === 'neptune' || look === 'jupiter') {
    g.strokeStyle = look === 'jupiter' ? 'rgba(120,60,20,.28)' : 'rgba(255,255,255,.16)'; g.lineWidth = r * 0.14;
    for (const d of (look === 'jupiter' ? [-0.55, -0.2, 0.15, 0.5] : [-0.45, 0, 0.4])) { g.beginPath(); g.moveTo(x - r, y + d * r); g.quadraticCurveTo(x, y + d * r + r * 0.12, x + r, y + d * r); g.stroke(); }
    if (look === 'jupiter') { g.fillStyle = 'rgba(190,80,50,.55)'; g.beginPath(); g.ellipse(x + r * 0.3, y + r * 0.3, r * 0.22, r * 0.13, 0, 0, 7); g.fill(); }
  }
  if (look === 'earth') { g.fillStyle = 'rgba(90,160,90,.7)'; for (const [dx, dy, rr] of [[-0.3, -0.2, 0.35], [0.35, 0.3, 0.28], [0.1, -0.55, 0.2]]) { g.beginPath(); g.arc(x + dx * r, y + dy * r, rr * r, 0, 7); g.fill(); } g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x - r, y - r * 0.05, r * 2, r * 0.08); }
  if (look === 'mercury' || look === 'ceres' || look === 'pluto') { g.fillStyle = 'rgba(0,0,0,.18)'; for (const [dx, dy, rr] of [[-0.35, 0.1, 0.18], [0.3, -0.3, 0.14], [0.2, 0.45, 0.12], [-0.1, -0.5, 0.1]]) { g.beginPath(); g.arc(x + dx * r, y + dy * r, rr * r, 0, 7); g.fill(); } }
  if (look === 'pluto') { g.fillStyle = 'rgba(255,250,240,.45)'; g.beginPath(); g.ellipse(x + r * 0.15, y + r * 0.25, r * 0.4, r * 0.32, 0.3, 0, 7); g.fill(); }
  if (look === 'io') { g.fillStyle = 'rgba(200,80,20,.45)'; for (const [dx, dy] of [[-0.3, -0.1], [0.25, 0.3], [0.35, -0.4], [-0.1, 0.5]]) { g.beginPath(); g.arc(x + dx * r, y + dy * r, r * 0.1, 0, 7); g.fill(); } }
  if (look === 'venus' || look === 'titan') { g.strokeStyle = 'rgba(255,255,255,.14)'; g.lineWidth = r * 0.2; for (const d of [-0.4, 0.1]) { g.beginPath(); g.moveTo(x - r, y + d * r); g.bezierCurveTo(x - r * 0.3, y + (d - 0.3) * r, x + r * 0.3, y + (d + 0.3) * r, x + r, y + d * r); g.stroke(); } }
  g.restore();
  if (ring) { g.strokeStyle = ring[1]; g.lineWidth = r * 0.12; g.beginPath(); g.ellipse(x, y, r * 1.65, r * 0.5, ring[0], -0.02 * Math.PI, Math.PI * 1.02); g.stroke(); }
  if (look === 'mars' || look === 'earth') {
    const a = t * 0.9, mx = x + Math.cos(a) * r * 1.5, my = y + Math.sin(a) * r * 0.6;
    g.fillStyle = '#e8e4da'; g.beginPath(); g.arc(mx, my, r * 0.22, 0, 7); g.fill();
  }
  g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = Math.max(1, r * 0.05); g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke();
  if (flash > 0) { g.fillStyle = `rgba(255,248,220,${flash * 0.5})`; g.beginPath(); g.arc(x, y, r * (1 + flash * 0.15), 0, 7); g.fill(); }
}

// The working orrery: brass arms from the sun carry the planets round; a hub of gears at
// the sun. The planet offering a mission glows; one on a mission shows its time as a ring;
// a finished one wears a gold ring. In the Grand Alignment the moon covers the sun.
function orrery(g, k, S, fx, lean, t, still) {
  const sx = SUN.x * k, sy = SUN.y * k, Ps = [0, 1, 2].map(i => planetAt(S, i)), M = S.ms || { done: [], offer: -1 };
  const align = S.align === 'on';
  g.lineCap = 'round';
  for (const [dx, dy, style, w] of [[(0.006 + lean.x * 0.004) * k, (0.009 + lean.y * 0.004) * k, 'rgba(0,0,0,.4)', 0.011], [0, 0, align ? '#ffe08a' : brass(g, sx - 0.2 * k, sy - 0.2 * k, sx + 0.2 * k, sy + 0.2 * k), 0.008], [0, -0.0015 * k, 'rgba(255,240,200,.35)', 0.0022]]) {
    g.strokeStyle = style; g.lineWidth = w * k; g.beginPath();
    for (const P of Ps) { g.moveTo(sx + dx, sy + dy); g.lineTo(P.x * k + dx, P.y * k + dy); }
    g.stroke();
  }
  // the hub: a toothed brass wheel turning with the arms
  const teeth = 14, r0 = 0.026 * k, r1 = 0.032 * k, a0 = S.turn || 0;
  g.fillStyle = brass(g, sx - r1, sy - r1, sx + r1, sy + r1); g.beginPath();
  for (let i = 0; i < teeth * 2; i++) { const a = a0 + i * Math.PI / teeth, r = i % 2 ? r0 : r1; g[i ? 'lineTo' : 'moveTo'](sx + Math.cos(a) * r, sy + Math.sin(a) * r); }
  g.closePath(); g.fill();
  sunDisc(g, sx, sy, 0.022 * k, align, t);
  const looks = missionsOf(S).map(m => m.look);
  Ps.forEach((P, i) => {
    const x = P.x * k, y = P.y * k, r = P.r * k;
    g.fillStyle = 'rgba(0,0,0,.4)'; g.beginPath(); g.arc(x + (0.009 + lean.x * 0.005) * k, y + (0.013 + lean.y * 0.005) * k, r, 0, 7); g.fill();
    const on = M.on && M.on.i === i, offer = !M.on && !align && S.align !== 'lit' && M.offer === i && !M.done[i];
    if (offer || on || align) {
      const pulse = still ? 0.6 : 0.5 + 0.5 * Math.sin(t * 4);
      const gl = g.createRadialGradient(x, y, r, x, y, r * 1.9);
      gl.addColorStop(0, `rgba(255,214,120,${0.25 + 0.3 * pulse})`); gl.addColorStop(1, 'rgba(255,214,120,0)');
      g.fillStyle = gl; g.beginPath(); g.arc(x, y, r * 1.9, 0, 7); g.fill();
    }
    planet(g, looks[i], x, y, r, still ? 0 : fx.flash[i] || 0, t);
    if (M.done[i]) { g.strokeStyle = '#ffd27a'; g.lineWidth = Math.max(1.5, k * 0.005); g.beginPath(); g.arc(x, y, r * 1.18, 0, 7); g.stroke(); }
    if (on) {
      const left = Math.max(0, (M.on.until - S.t) / MISSION_SECS);
      g.strokeStyle = '#ffe9b0'; g.lineWidth = Math.max(2, k * 0.007);
      g.beginPath(); g.arc(x, y, r * 1.25, -Math.PI / 2, -Math.PI / 2 + left * 2 * Math.PI); g.stroke();
    }
  });
  // the ramp's mouth glows while the Grand Alignment waits for a shot
  if (S.align === 'lit') {
    const m = RAMP.mouth, pulse = still ? 0.7 : 0.5 + 0.5 * Math.sin(t * 5), cx = (m.x1 + m.x2) / 2 * k, cy = (m.y + 0.03) * k;
    g.fillStyle = `rgba(255,214,120,${0.35 + 0.4 * pulse})`;
    g.beginPath(); g.moveTo(cx, cy - 0.05 * k); g.lineTo(cx - 0.03 * k, cy); g.lineTo(cx + 0.03 * k, cy); g.closePath(); g.fill();
  }
}
function sunDisc(g, x, y, r, eclipse, t) {
  if (!eclipse) {
    const gr = g.createRadialGradient(x - r * 0.3, y - r * 0.3, 0, x, y, r);
    gr.addColorStop(0, '#fff1c4'); gr.addColorStop(0.6, '#e8b44e'); gr.addColorStop(1, '#9a6a1e');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    return;
  }
  const co = g.createRadialGradient(x, y, r * 0.9, x, y, r * 3.2);
  co.addColorStop(0, 'rgba(255,240,200,.9)'); co.addColorStop(0.3, 'rgba(255,214,120,.35)'); co.addColorStop(1, 'rgba(255,214,120,0)');
  g.fillStyle = co; g.beginPath(); g.arc(x, y, r * 3.2, 0, 7); g.fill();
  g.fillStyle = '#0b0f1c'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
}

// The engraved display on the cabinet: stars and balls in the top corners, the mission on
// the apron below the flippers. The score shows at each drain and at the end.
export function drawHud(g, k, S, lit, all, t, still) {
  const eng = (text, x, y, size, align = 'left', glow = 0) => {
    g.font = `${size > 0.03 ? 700 : 400} ${Math.round(size * k)}px Georgia, 'Times New Roman', serif`; g.textAlign = align; g.textBaseline = 'middle';
    g.fillStyle = 'rgba(0,0,0,.7)'; g.fillText(text, x * k + 1, y * k + 1);
    g.fillStyle = glow ? `rgba(255,226,150,${0.75 + 0.25 * glow})` : brass(g, 0, (y - size) * k, 0, (y + size) * k); g.fillText(text, x * k, y * k);
  };
  eng(`\u2726 ${lit}/${all}`, 0.03, 0.055, 0.036);
  eng(chartName(S.win), 0.03, 0.105, 0.026);
  // balls left: filled for each still to play
  const nb = ballsOf(S), left = S.over ? 0 : nb - S.ball + 1;
  for (let i = 0; i < Math.max(BALLS, left); i++) {
    const x = (0.94 - i * 0.045) * k, y = 0.058 * k, r = 0.014 * k;
    g.strokeStyle = '#c9a35a'; g.lineWidth = Math.max(1, k / 400); g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke();
    if (i < left) { g.fillStyle = brass(g, x - r, y - r, x + r, y + r); g.beginPath(); g.arc(x, y, r * 0.75, 0, 7); g.fill(); }
  }
  // the apron
  const M = S.ms, pulse = still ? 0.6 : 0.5 + 0.5 * Math.sin(t * 4), cx = 0.458;
  let line = '', sub = '', frac = -1;
  if (S.align === 'on') { line = 'Grand Alignment!'; sub = `${Math.max(0, Math.ceil(S.alignUntil - S.t))}`; frac = Math.max(0, (S.alignUntil - S.t) / ALIGN_SECS); }
  else if (S.align === 'lit') { line = 'Shoot the ramp'; sub = 'for the Grand Alignment'; }
  else if (M && M.on) { const m = missionsOf(S)[M.on.i]; line = `${m.task}`; sub = `${M.on.have} of ${M.on.need}`; frac = Math.max(0, (M.on.until - S.t) / MISSION_SECS); }
  else if (M) { line = `Strike ${missionsOf(S)[M.offer].name}`; sub = 'for a mission'; }
  if (line) {
    eng(line, cx, 1.905, 0.034, 'center', S.align !== 'off' || (M && M.on) ? pulse : 0);
    if (sub) eng(sub, cx, 1.955, 0.025, 'center');
    if (frac >= 0) {
      const w = 0.3 * k, x0 = cx * k - w / 2, y = 1.99 * k;
      g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(x0, y, w, Math.max(2, k / 200));
      g.fillStyle = '#ffd27a'; g.fillRect(x0, y, w * frac, Math.max(2, k / 200));
    }
  }
}

// Moon phases on the three drop targets.
function target(g, k, T, up, i) {
  const x = T.x * k, y1 = T.y1 * k, y2 = T.y2 * k, w = 0.018 * k;
  if (!up) { g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(x, y1, w * 0.6, y2 - y1); return; }
  g.fillStyle = brass(g, x - w, y1, x, y2); g.fillRect(x - w * 0.2, y1, w, y2 - y1);
  const cy = (y1 + y2) / 2, r = w * 0.32;
  g.fillStyle = '#18264a'; g.beginPath(); g.arc(x + w * 0.3, cy, r, 0, 7); g.fill();
  g.fillStyle = '#f4ecd2'; g.beginPath(); g.arc(x + w * 0.3, cy, r, -Math.PI / 2, Math.PI / 2, i !== 1); g.ellipse(x + w * 0.3, cy, r * [0.6, 0.01, 0.6][i], r, 0, Math.PI / 2, -Math.PI / 2, i === 0); g.fill();
}

// The ramp: a brass wireform track standing over the table.
function ramp(g, k, lift) {
  const pts = RAMP.pts;
  const line = (dx, dy, style, w) => { g.strokeStyle = style; g.lineWidth = w; g.beginPath(); pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x * k + dx, y * k + dy)); g.stroke(); };
  g.lineCap = 'round'; g.lineJoin = 'round';
  line(lift * 2.2, lift * 3, 'rgba(0,0,0,.2)', 0.045 * k);
  line(0, 0, 'rgba(20,30,60,.22)', 0.05 * k);
  line(-0.02 * k, 0, brass(g, 0, 0, k, k), 0.006 * k);
  line(0.02 * k, 0, brass(g, 0, 0, k, k), 0.006 * k);
  line(0, 0, 'rgba(243,220,154,.18)', 0.002 * k);
}

function flipper(g, k, F, a, lean) {
  const ex = Math.cos(a), ey = Math.sin(a), nx = -ey, ny = ex, r0 = FLIP_R * k, r1 = FLIP_R * 0.55 * k;
  const px = F.x * k, py = F.y * k, tx = px + ex * FLIP_LEN * k, ty = py + ey * FLIP_LEN * k;
  const shape = (ox, oy) => {
    g.beginPath();
    g.moveTo(px + nx * r0 + ox, py + ny * r0 + oy);
    g.lineTo(tx + nx * r1 + ox, ty + ny * r1 + oy);
    g.arc(tx + ox, ty + oy, r1, Math.atan2(ny, nx), Math.atan2(-ny, -nx));
    g.lineTo(px - nx * r0 + ox, py - ny * r0 + oy);
    g.arc(px + ox, py + oy, r0, Math.atan2(-ny, -nx), Math.atan2(ny, nx));
    g.closePath();
  };
  shape((0.006 + lean.x * 0.004) * k, (0.009 + lean.y * 0.004) * k); g.fillStyle = 'rgba(0,0,0,.45)'; g.fill();
  shape(0, 0); g.fillStyle = brass(g, px, py - r0, tx, ty + r0); g.fill();
  g.strokeStyle = '#5b4119'; g.lineWidth = Math.max(1, k / 400); g.stroke();
  g.fillStyle = '#18264a'; g.beginPath(); g.arc(px, py, r0 * 0.45, 0, 7); g.fill();
}

function ball(g, k, b, lean, lift, outline) {
  const s = lift ? 1.16 : 1, r = R * k * s, x = b.x * k, y = b.y * k;
  g.fillStyle = 'rgba(0,0,0,.45)';
  g.beginPath(); g.arc(x + (0.006 + lean.x * 0.004 + lift * 0.01) * k, y + (0.009 + lean.y * 0.004 + lift * 0.014) * k, r, 0, 7); g.fill();
  if (b.charge > 0.05) {
    const col = STAR_COLORS[b.col] || STAR_COLORS[3], gl = g.createRadialGradient(x, y, r, x, y, r * 3.4);
    gl.addColorStop(0, hexA(col, 0.55 * b.charge)); gl.addColorStop(1, hexA(col, 0));
    g.fillStyle = gl; g.beginPath(); g.arc(x, y, r * 3.4, 0, 7); g.fill();
    // its light falls on the brass and glass nearby
    const far = g.createRadialGradient(x, y, r, x, y, r * 9);
    far.addColorStop(0, hexA(col, 0.22 * b.charge)); far.addColorStop(1, hexA(col, 0));
    g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = far; g.beginPath(); g.arc(x, y, r * 9, 0, 7); g.fill(); g.restore();
  } else {
    // a little starlight caught by the steel ball
    const soft = g.createRadialGradient(x, y, r, x, y, r * 4);
    soft.addColorStop(0, 'rgba(220,230,255,.10)'); soft.addColorStop(1, 'rgba(220,230,255,0)');
    g.fillStyle = soft; g.beginPath(); g.arc(x, y, r * 4, 0, 7); g.fill();
  }
  const gr = g.createRadialGradient(x - r * 0.35 - lean.x * r * 0.2, y - r * 0.4 - lean.y * r * 0.2, r * 0.08, x, y, r);
  gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.35, '#dfe4ea'); gr.addColorStop(1, '#5c646e');
  g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  if (outline) { g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = Math.max(1.2, k / 260); g.stroke(); }
}

// The spinner across the left orbit lane: a brass plate on a wire, turning as a ball goes by.
function spinner(g, k, a, lean) {
  const x = SPINNER.x * k, y = SPINNER.y * k, w = SPINNER.w * k, c = Math.cos(a * 2 * Math.PI), d = 0.028 * k * c;
  g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x - w / 2 + (0.004 + lean.x * 0.003) * k, y - Math.abs(d) / 2 + (0.006 + lean.y * 0.003) * k, w, Math.max(1, Math.abs(d)));
  const gr = g.createLinearGradient(0, y - Math.abs(d) / 2, 0, y + Math.abs(d) / 2);
  if (c > 0) { gr.addColorStop(0, '#ffe7a8'); gr.addColorStop(1, '#a8782c'); } else { gr.addColorStop(0, '#6b4c1c'); gr.addColorStop(1, '#3a2a10'); }
  g.fillStyle = gr; g.fillRect(x - w / 2, y - Math.abs(d) / 2, w, Math.max(1, Math.abs(d)));
  if (c > 0.3) {   // a star engraved on the plate's face
    g.fillStyle = 'rgba(80,50,10,.7)'; g.beginPath();
    for (let i = 0; i < 10; i++) { const r = (i % 2 ? 0.004 : 0.01) * k, t = i * Math.PI / 5 - Math.PI / 2; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(t) * r * 1.4, y + Math.sin(t) * r * c); }
    g.fill();
  }
  g.strokeStyle = brass(g, x - w, y, x + w, y); g.lineWidth = Math.max(1, k / 300);
  g.beginPath(); g.moveTo(x - w / 2 - 0.006 * k, y); g.lineTo(x + w / 2 + 0.006 * k, y); g.stroke();
}

// The cradle at the foot of the ramp, holding the locked balls.
function cradle(g, k, n, lean) {
  for (let i = 0; i < 2; i++) {
    const p = onRamp(RAMP.total - 0.07 - i * 0.055), x = p.x * k, y = p.y * k, r = R * k;
    g.strokeStyle = 'rgba(214,178,106,.55)'; g.lineWidth = Math.max(1, k / 400);
    g.beginPath(); g.arc(x, y, r * 1.35, 0, 7); g.stroke();
    if (i < n) ball(g, k, { x: p.x, y: p.y, charge: 0.3, col: 0 }, lean, 1, true);
  }
}

// Everything that moves, over the table and chart layers.
export function drawParts(g, k, S, fx, opts = {}) {
  const lean = opts.lean || { x: 0, y: 0 }, t = opts.t || 0;
  g.save();
  tablePath(g, k); g.clip();
  TARGETS.forEach((T, i) => target(g, k, T, S.targets[i], i));
  orrery(g, k, S, fx, lean, t, opts.still);
  // balls under the ramp first, then the ramp, then balls riding it
  for (const b of S.balls) if (b.on !== 'ramp') ball(g, k, b, lean, 0, opts.outline !== false);
  ramp(g, k, 0.012 * k);
  cradle(g, k, S.locked || 0, lean);
  spinner(g, k, S.spin ? S.spin.a : 0, lean);
  for (const b of S.balls) if (b.on === 'ramp') ball(g, k, b, lean, 1, opts.outline !== false);
  FLIPPERS.forEach((F, i) => flipper(g, k, F, S.flip[i].a, lean));
  kickback(g, k, S.kick, t);
  // the plunger, drawn back as it is pulled, and the skill band on the ladder
  const pull = opts.pull || 0;
  if (S.wait) {
    const y = (1.92 - S.skill * 0.3) * k, h = 0.1 * 0.3 * k;
    g.fillStyle = 'rgba(255,210,122,.35)'; g.fillRect((LANE + 0.012) * k, y - h / 2, (0.96 - LANE - 0.024) * k, h);
    if (pull) { g.fillStyle = 'rgba(255,240,200,.85)'; g.fillRect((LANE + 0.02) * k, (1.92 - pull * 0.3) * k, (0.96 - LANE - 0.04) * k, Math.max(2, k / 200)); }
  }
  g.fillStyle = brass(g, LANE * k, 1.97 * k, 0.96 * k, 2.05 * k);
  g.fillRect((LANE + 0.012) * k, (1.968 + pull * 0.03) * k, (0.96 - LANE - 0.024) * k, 0.032 * k);
  // a soft sheen on the glass, moving as the phone tilts
  if (!opts.still) {
    const sx = (0.5 + lean.x * 0.25) * k, sy = (0.7 + lean.y * 0.35) * k, sh = g.createLinearGradient(sx - 0.3 * k, sy - 0.6 * k, sx + 0.3 * k, sy + 0.6 * k);
    sh.addColorStop(0, 'rgba(255,255,255,0)'); sh.addColorStop(0.5, 'rgba(255,255,255,.045)'); sh.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = sh; g.fillRect(0, 0, k, 2 * k);
  }
  g.restore();
}

// A finished picture, small or large: the sky, the chart and the path, with no moving parts.
export function drawPicture(g, k, pic, sky = { time: 'night', season: 'winter' }) {
  drawTable(g, k, sky, undefined, pic.v === 2 ? chartOf(pic.n) : null);
  drawChart(g, k, pic.n, pic.lit, pic.done, { noNames: k < 200, v: pic.v || 1, still: true });
  drawPath(g, k, pic.path, 1, 0.7);
}

// The emblem on the launcher: a ringed planet on its orbit, and a star.
export const EMBLEM = (INK) =>
  `<rect x="6" y="6" width="48" height="48" rx="6" fill="#111d3d" stroke="none"/>` +
  `<ellipse cx="30" cy="31" rx="21" ry="15" stroke="#c9a35a" stroke-width="1.2" fill="none" transform="rotate(-12 30 31)"/>` +
  `<circle cx="22" cy="27" r="7" fill="#e3b866" stroke="none"/><path d="M11 30Q22 21 33 24" stroke="#f3dc9a" stroke-width="1.6" fill="none"/>` +
  `<circle cx="44" cy="40" r="3.4" fill="#dfe4ea" stroke="${INK}" stroke-width="1"/>` +
  `<path d="M42 13l1.2 3.300 3.300 1.200-3.300 1.200L42 22l-1.2-3.300-3.300-1.200 3.300-1.200Z" fill="#fff4d6" stroke="none"/>`;

// The voyage map: a dotted route down the page through each leg's island, a star for each
// chart (lit once passed), the chart you're on glowing, and the legs ahead faint.
export function drawVoyage(g, w, h, n) {
  const cur = legInfo(n), legs = Math.max(LEGS.length, cur.index + 2), rnd = mulberry(7);
  g.fillStyle = '#0b1222'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(220,230,255,${0.1 + rnd() * 0.3})`; g.fillRect(rnd() * w, rnd() * h, 1.2, 1.2); }
  const pts = [], isle = L => [w * (L % 2 ? 0.66 : 0.34), h * (0.1 + 0.8 * L / Math.max(1, legs - 1))];
  for (let L = 0; L < legs; L++) for (let c = 0; c < LEG; c++) {
    const [cx, cy] = isle(L), a = Math.PI * (L % 2 ? 1.25 - c * 0.5 / (LEG - 1) * 1.5 : -0.25 + c * 0.5 / (LEG - 1) * 1.5);
    pts.push([cx + Math.cos(a) * w * 0.12, cy + Math.sin(a) * h * 0.05, L, L * LEG + c + 1]);
  }
  g.setLineDash([w / 80, w / 60]); g.strokeStyle = 'rgba(214,178,106,.5)'; g.lineWidth = Math.max(1, w / 220);
  g.beginPath(); pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.stroke(); g.setLineDash([]);
  for (let L = 0; L < legs; L++) {
    const [cx, cy] = isle(L);
    const info = legInfo(L * LEG + 1), here = L === cur.index, ahead = L > cur.index;
    g.fillStyle = here ? 'rgba(214,178,106,.14)' : 'rgba(214,178,106,.05)'; g.beginPath(); g.ellipse(cx, cy, w * 0.17, h * 0.075, 0, 0, 7); g.fill();
    g.font = `${here ? 700 : 400} ${Math.round(w * 0.05)}px 'Libre Caslon Text', Georgia, serif`; g.textBaseline = 'middle';
    g.textAlign = cx > w / 2 ? 'right' : 'left'; g.fillStyle = ahead ? 'rgba(214,178,106,.45)' : '#f3dc9a';
    g.fillText(info.name, cx > w / 2 ? cx - w * 0.22 : cx + w * 0.22, cy);
  }
  pts.forEach(([x, y, L, m]) => {
    const done = m < n, here = m === n, r = w * (here ? 0.03 : 0.018);
    if (here) { const gl = g.createRadialGradient(x, y, 0, x, y, r * 3); gl.addColorStop(0, 'rgba(255,214,120,.6)'); gl.addColorStop(1, 'rgba(255,214,120,0)'); g.fillStyle = gl; g.beginPath(); g.arc(x, y, r * 3, 0, 7); g.fill(); }
    g.fillStyle = done || here ? '#ffd27a' : 'rgba(214,224,255,.35)';
    g.beginPath(); g.moveTo(x, y - r); g.quadraticCurveTo(x, y, x + r, y); g.quadraticCurveTo(x, y, x, y + r); g.quadraticCurveTo(x, y, x - r, y); g.quadraticCurveTo(x, y, x, y - r); g.fill();
  });
}

// A constellation comes alive for a moment when it is drawn in: a bird flaps, a fox hops,
// a boat sways, a windmill turns, a lantern glows. `e` runs 0 to 1; it ends where it began.
export function drawAlive(g, k, C, si, e) {
  const sec = C.sections[si];
  if (!sec || e >= 1) return;
  const ps = sec.panes.map(i => C.panes[i]);
  const cx = ps.reduce((a, q) => a + q.x, 0) / ps.length, cy = ps.reduce((a, q) => a + q.y, 0) / ps.length;
  const bot = Math.max(...ps.map(q => q.y)), env = Math.sin(Math.PI * e), mv = sec.move || 'glow';
  const cos = Math.cos(sec.rot || 0), sin = Math.sin(sec.rot || 0);
  const turn = (x, y, ox, oy, a) => { const c = Math.cos(a), s = Math.sin(a), dx = x - ox, dy = y - oy; return [ox + dx * c - dy * s, oy + dx * s + dy * c]; };
  const at = ps.map(q => {
    const tp = q.tp || [0, 0];
    let x = q.x, y = q.y;
    if (mv === 'fly') {
      // wings beat (stars far from the middle of the figure), and the bird lifts a little
      const w = Math.min(1, Math.abs(tp[0])), beat = Math.sin(e * Math.PI * 6) * 0.035 * w * env;
      x += sin * beat; y += -cos * beat - 0.025 * env;
    } else if (mv === 'hop') {
      const h = Math.abs(Math.sin(e * Math.PI * 2)) * 0.05 * (1 - e * 0.4);
      y -= h; x += (e < 0.5 ? 1 : -1) * 0.012 * env;
    } else if (mv === 'sway') {
      [x, y] = turn(x, y, cx, bot, 0.16 * Math.sin(e * Math.PI * 3) * (1 - e));
      y += 0.008 * Math.sin(e * Math.PI * 4);
    } else if (mv === 'spin') {
      const s = e < 0.5 ? 2 * e * e : 1 - (-2 * e + 2) ** 2 / 2;
      [x, y] = turn(x, y, cx, cy, s * Math.PI * 2);
    } else {
      const f = 1 + 0.14 * env; x = cx + (x - cx) * f; y = cy + (y - cy) * f;
    }
    return [x * k, y * k];
  });
  const col = STAR_COLORS[sec.col] || '#fff0c8', a = Math.min(1, e * 8) * (1 - e ** 3);
  g.save();
  g.globalCompositeOperation = 'lighter';
  if (mv === 'glow') {
    const R0 = 0.22 * k * (0.6 + env), gl = g.createRadialGradient(cx * k, cy * k, 0, cx * k, cy * k, R0);
    gl.addColorStop(0, hexA(col, 0.35 * a)); gl.addColorStop(1, hexA(col, 0));
    g.fillStyle = gl; g.beginPath(); g.arc(cx * k, cy * k, R0, 0, 7); g.fill();
  }
  g.lineCap = 'round';
  for (const [w, al] of [[k / 70, 0.18], [k / 260, 0.8]]) {
    g.strokeStyle = hexA(col, al * a); g.lineWidth = Math.max(1, w);
    g.beginPath();
    for (const [i, j] of sec.lines) { const p = at[sec.panes.indexOf(i)], q = at[sec.panes.indexOf(j)]; if (p && q) { g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); } }
    g.stroke();
  }
  g.fillStyle = `rgba(255,250,235,${0.9 * a})`;
  for (const [x, y] of at) { g.beginPath(); g.arc(x, y, Math.max(1.5, k / 170), 0, 7); g.fill(); }
  g.restore();
}

// Stardust shed by a glowing ball: each mote is { x, y, vx, vy, life, col } (life 1 to 0).
export function drawDust(g, k, dust) {
  if (!dust.length) return;
  g.save(); g.globalCompositeOperation = 'lighter';
  for (const d of dust) {
    const col = STAR_COLORS[d.col] || STAR_COLORS[3];
    g.fillStyle = hexA(col, 0.7 * d.life);
    g.beginPath(); g.arc(d.x * k, d.y * k, Math.max(0.8, k / 320) * (0.5 + d.life), 0, 7); g.fill();
  }
  g.restore();
}

// The opening: the table is dark, and the sky spreads out from the sun, a ring of light at its edge.
export function drawOpening(g, k, e) {
  if (e >= 1) return;
  const s = e * e * (3 - 2 * e), R1 = 0.03 * k + s * 1.9 * k, x = SUN.x * k, y = SUN.y * k;
  g.save(); tablePath(g, k); g.clip();
  const gr = g.createRadialGradient(x, y, Math.max(0, R1 - 0.22 * k), x, y, R1);
  gr.addColorStop(0, 'rgba(4,6,14,0)'); gr.addColorStop(0.75, 'rgba(255,224,150,' + 0.22 * (1 - e) + ')'); gr.addColorStop(0.86, 'rgba(4,6,14,.6)'); gr.addColorStop(1, 'rgba(4,6,14,.97)');
  g.fillStyle = gr; g.fillRect(0, 0, k, 2.1 * k);
  g.restore();
}

// ---------- sky events ----------

// The comet: a bright head and a long tail streaming away from the sun, fading in and out
// at the edges of the table. Catch its head with the ball.
export function drawComet(g, k, S, still) {
  if (!S.comet) return;
  const h = cometAt(S.comet, S.t);
  if (h.f < 0 || h.f >= 1) return;
  const a = Math.min(1, h.f * 10, (1 - h.f) * 10), x = h.x * k, y = h.y * k;
  // the tail points away from the sun, swept back a little by the comet's own motion
  const mx = S.comet.x1 - S.comet.x0, my = S.comet.y1 - S.comet.y0, ml = Math.hypot(mx, my) || 1;
  let tx = h.x - SUN.x - mx / ml * 0.6, ty = h.y - SUN.y - my / ml * 0.6; const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
  const L = 0.34 * k, W = 0.045 * k, nx = -ty, ny = tx;
  g.save(); tablePath(g, k); g.clip(); g.globalCompositeOperation = 'lighter';
  for (const [len, wid, al, col] of [[1, 1, 0.32, '190,220,255'], [0.7, 0.45, 0.5, '255,246,220']]) {
    const ex = x + tx * L * len, ey = y + ty * L * len, gr = g.createLinearGradient(x, y, ex, ey);
    gr.addColorStop(0, `rgba(${col},${al * a})`); gr.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = gr; g.beginPath();
    g.moveTo(x + nx * W * 0.25 * wid, y + ny * W * 0.25 * wid);
    g.quadraticCurveTo(x + tx * L * len * 0.5 + nx * W * wid, y + ty * L * len * 0.5 + ny * W * wid, ex + nx * W * 0.6 * wid, ey + ny * W * 0.6 * wid);
    g.lineTo(ex - nx * W * 0.6 * wid, ey - ny * W * 0.6 * wid);
    g.quadraticCurveTo(x + tx * L * len * 0.5 - nx * W * wid, y + ty * L * len * 0.5 - ny * W * wid, x - nx * W * 0.25 * wid, y - ny * W * 0.25 * wid);
    g.fill();
  }
  if (!still) for (let i = 0; i < 7; i++) {          // sparks shed along the tail
    const f = ((S.t * 0.9 + i / 7) % 1), off = Math.sin(i * 12.9 + S.t * 3) * W * 0.5 * f;
    g.fillStyle = `rgba(230,240,255,${0.7 * a * (1 - f)})`;
    g.beginPath(); g.arc(x + tx * L * f * 0.8 + nx * off, y + ty * L * f * 0.8 + ny * off, Math.max(1, k / 300), 0, 7); g.fill();
  }
  const R0 = COMET.catchR * k, gl = g.createRadialGradient(x, y, 0, x, y, R0);
  gl.addColorStop(0, `rgba(255,255,255,${a})`); gl.addColorStop(0.18, `rgba(220,236,255,${0.85 * a})`); gl.addColorStop(1, 'rgba(160,200,255,0)');
  g.fillStyle = gl; g.beginPath(); g.arc(x, y, R0, 0, 7); g.fill();
  g.restore();
}

// A falling star in the shower, drawn among the stars (inside the chart's turn): a streak that
// lands on the star it lights. `e` runs 0 to 1 as it falls.
export function drawMeteor(g, k, q, e) {
  const sx = q.x + 0.22, sy = q.y - 0.5, f = e * e, x = (sx + (q.x - sx) * f) * k, y = (sy + (q.y - sy) * f) * k;
  const bx = (sx + (q.x - sx) * Math.max(0, f - 0.25)) * k, by = (sy + (q.y - sy) * Math.max(0, f - 0.25)) * k;
  g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
  const gr = g.createLinearGradient(bx, by, x, y);
  gr.addColorStop(0, 'rgba(255,240,210,0)'); gr.addColorStop(1, 'rgba(255,244,220,.95)');
  g.strokeStyle = gr; g.lineWidth = Math.max(1.5, k / 220); g.beginPath(); g.moveTo(bx, by); g.lineTo(x, y); g.stroke();
  g.fillStyle = 'rgba(255,255,240,.95)'; g.beginPath(); g.arc(x, y, Math.max(1.5, k / 200), 0, 7); g.fill();
  g.restore();
}
// where a falling star landed: a ring of light spreading out (`e` 0 to 1)
export function drawLanding(g, k, q, e) {
  g.save(); g.globalCompositeOperation = 'lighter';
  g.strokeStyle = `rgba(255,236,190,${0.75 * (1 - e)})`; g.lineWidth = Math.max(1, k / 260 * (1 - e) * 2);
  g.beginPath(); g.arc(q.x * k, q.y * k, (0.015 + 0.06 * e) * k, 0, 7); g.stroke();
  g.restore();
}
// The shower itself: faint streaks crossing the whole sky while it lasts.
export function drawShowerSky(g, k, t, a) {
  g.save(); tablePath(g, k); g.clip(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    const p = (t * 0.55 + i * 0.37) % 1.6, seed = Math.floor(t * 0.55 + i * 0.37 - p + 0.0001) * 7 + i * 13;
    if (p > 1) continue;
    const x0 = (((Math.sin(seed * 91.7) + 1) / 2) * 1.1 - 0.05) * k, y0 = (((Math.sin(seed * 37.3) + 1) / 2) * 0.8) * k;
    const x = x0 - p * 0.35 * k, y = y0 + p * 0.7 * k, al = 0.6 * a * Math.sin(Math.PI * p);
    const gr = g.createLinearGradient(x + 0.08 * k, y - 0.16 * k, x, y);
    gr.addColorStop(0, 'rgba(255,240,210,0)'); gr.addColorStop(1, `rgba(255,240,210,${al})`);
    g.strokeStyle = gr; g.lineWidth = Math.max(1, k / 380); g.beginPath(); g.moveTo(x + 0.08 * k, y - 0.16 * k); g.lineTo(x, y); g.stroke();
  }
  g.restore();
}
// The Grand Alignment as an eclipse: the sky dims, and the sun's corona streams out round the moon.
export function drawEclipse(g, k, t, a, still) {
  const x = SUN.x * k, y = SUN.y * k;
  g.save(); tablePath(g, k); g.clip();
  const v = g.createRadialGradient(x, y, 0.12 * k, x, y, 1.4 * k);
  v.addColorStop(0, 'rgba(3,5,12,0)'); v.addColorStop(1, `rgba(3,5,12,${0.38 * a})`);
  g.fillStyle = v; g.fillRect(0, 0, k, 2.1 * k);
  g.globalCompositeOperation = 'lighter';
  const turn = still ? 0 : t * 0.15;
  for (let i = 0; i < 12; i++) {
    const ang = turn + i * Math.PI / 6 + Math.sin(i * 7.3) * 0.2, len = (0.11 + 0.07 * ((Math.sin(i * 3.1) + 1) / 2) + (still ? 0 : 0.015 * Math.sin(t * 1.3 + i))) * k;
    const ex = x + Math.cos(ang) * len, ey = y + Math.sin(ang) * len, gr = g.createLinearGradient(x, y, ex, ey);
    gr.addColorStop(0, `rgba(255,236,190,${0.4 * a})`); gr.addColorStop(1, 'rgba(255,236,190,0)');
    g.fillStyle = gr; g.beginPath();
    const w = 0.012 * k, nx = -Math.sin(ang) * w, ny = Math.cos(ang) * w;
    g.moveTo(x + nx, y + ny); g.lineTo(ex, ey); g.lineTo(x - nx, y - ny); g.fill();
  }
  g.restore();
}
