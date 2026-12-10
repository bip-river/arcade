// Orrery: the chart your play paints.
// Two hands work on each chart. The brush: whatever the ball strikes loads it with that
// thing's pigment, and it paints as it rolls, running dry as its glow fades (slow rolls pool
// wide, fast ones leave a thin dry line). The rose: every strike draws one line across a
// circle round the sun, in that pigment, in the order you struck; the planet you favored
// sets how many petals the rose has. Both grow faintly in the sky while you play and bloom
// when the chart is finished; then the chart is printed as a plate, named, with a legend of
// what laid each color.
//
// A chart's painting is kept as a small log (it carries on from game to game, as the chart
// does), so it can be painted again at any size: in the sky, in the finish, and as a kept plate.
import { SUN, LANE, chartOf } from './pinballrules.js';
import { LEGS } from './pinballsky.js';
import { drawChart, goldStar, paperSheet, FELL, INK } from './pinballart.js';

// ---------- pigments ----------

// Each planet paints in a watercolor near its own color; the rest of the table in quieter ones.
export const PIGMENTS = {
  saturn: ['#d39a16', 'Gamboge', 'Golden'], neptune: ['#2c58a6', 'Ultramarine', 'Blue'], mars: ['#c4452c', 'Vermilion', 'Scarlet'],
  jupiter: ['#b0602a', 'Burnt sienna', 'Amber'], venus: ['#d4a535', 'Naples yellow', 'Honeyed'], mercury: ['#77706a', 'Davy’s gray', 'Silver'],
  uranus: ['#2a8f8a', 'Cobalt teal', 'Teal'], earth: ['#2f6fb0', 'Cerulean', 'Azure'], pluto: ['#b06a6a', 'Rose doré', 'Rose'],
  ceres: ['#8a7356', 'Raw umber', 'Umber'], io: ['#c99a12', 'Indian yellow', 'Saffron'], titan: ['#c8632a', 'Quinacridone orange', 'Ember'],
  vesta: ['#6e7480', 'Payne’s gray', 'Pewter'],
  s: ['#6b4a2b', 'Sepia', 'Sepia'], t: ['#33416a', 'Indigo', 'Indigo'], r: ['#6a46a8', 'Violet', 'Violet'], o: ['#2a8a70', 'Viridian', 'Green'],
};
const SOURCE = { s: 'the slingshots', t: 'the moon targets', r: 'the ramp', o: 'the orbit and plunger' };
const legPlanets = C => LEGS[C.leg.index % LEGS.length].planets;
// A pigment code ('a'–'c' the planets, 's', 't', 'r', 'o') as [color, name, adjective, what laid it].
export function pigment(code, C) {
  const i = 'abc'.indexOf(code);
  if (i >= 0) { const pl = legPlanets(C)[i]; const p = PIGMENTS[pl.look] || PIGMENTS.mercury; return [...p, pl.name]; }
  const p = PIGMENTS[code] || PIGMENTS.s;
  return [...p, SOURCE[code] || ''];
}
const STRIKE = 'abcstro';
const isStrike = c => STRIKE.includes(c);
const isStar = c => c === 'x' || STRIKE.toUpperCase().includes(c);

// ---------- the log ----------

// Tuning: how far one load of pigment reaches, the gap between points, and the most kept.
export const PAINT = { reach: 0.6, gap: 0.012, maxPoints: 2600, maxDrops: 260, maxSeq: 900, live: 0.34, lines: 240, r: 0.34 };
export const emptyLog = () => ({ v: 1, s: [], d: '', q: '' });
export const validLog = L => !!(L && L.v === 1 && Array.isArray(L.s) && typeof L.d === 'string' && typeof L.q === 'string');
const b36 = (v, n = 2) => Math.max(0, Math.min(36 ** n - 1, Math.round(v))).toString(36).padStart(n, '0');
const enc = (x, y) => b36(x * 1000) + b36(y * 600);
const dec = s => [parseInt(s.slice(0, 2), 36) / 1000, parseInt(s.slice(2, 4), 36) / 600];
// A stroke: its pigment code, then 5 characters a point (x, y, and how wide the brush is there).
export function strokePoints(s) { const out = []; for (let i = 1; i + 5 <= s.length; i += 5) { const [x, y] = dec(s.slice(i, i + 4)); out.push([x, y, parseInt(s[i + 4], 36) / 35]); } return out; }
const points = L => L.s.reduce((a, s) => a + (s.length - 1) / 5, 0);

// Watches the balls and the events of play, and writes the chart's log.
export class Painter {
  constructor(log) { this.log = validLog(log) ? log : emptyLog(); this.cur = new Map(); this.fresh = 0; this.total = points(this.log); }
  // Each tick, for each ball on the table.
  ball(b) {
    let c = this.cur.get(b);
    const on = b.charge > 0.4 && b.pig && b.x < LANE - 0.01;   // not up the plunger lane, the same each ball
    if (c && (!on || c.pig !== b.pig || b.charge > c.ch + 0.3 || Math.hypot(b.x - c.x, b.y - c.y) > 0.08)) { this.end(b); c = null; }
    if (!on) return;
    if (!c) { c = { pig: b.pig, s: b.pig, len: 0, x: b.x, y: b.y, ch: b.charge, n: 0 }; this.cur.set(b, c); }
    c.ch = b.charge;
    const d = Math.hypot(b.x - c.x, b.y - c.y);
    if (c.n && d < PAINT.gap) return;
    if (c.len + d > PAINT.reach || this.total >= PAINT.maxPoints) return;   // the brush has run dry, or the page is full
    const v = Math.hypot(b.vx || 0, b.vy || 0), dry = Math.pow(Math.max(0, (b.charge - 0.4) / 0.6), 0.6), slow = Math.max(0.45, Math.min(1.5, 1.6 - v / 3.2));
    c.s += enc(b.x, b.y) + b36(dry * slow / 1.5 * 35, 1);
    c.len += c.n ? d : 0; c.n++; c.x = b.x; c.y = b.y; this.total++;
  }
  end(b) {
    const c = this.cur.get(b); this.cur.delete(b);
    if (c && c.n >= 3) { this.log.s.push(c.s); this.fresh++; }
  }
  endAll() { for (const b of [...this.cur.keys()]) this.end(b); }
  // A strike: a line of the rose, and a drop of pigment where it happened.
  strike(code, x, y) {
    const L = this.log;
    if (L.q.length < PAINT.maxSeq) L.q += code;
    if (x != null && L.d.length / 5 < PAINT.maxDrops && code !== 's') { L.d += enc(x, y) + code; this.fresh++; }
  }
  star(code) { if (this.log.q.length < PAINT.maxSeq) this.log.q += code ? code.toUpperCase() : 'x'; }
  figure() { if (this.log.q.length < PAINT.maxSeq) this.log.q += '*'; }
}

// ---------- what the painting says ----------

// The rose's petals: the planet struck most sets them (2, 3 or 4), and ramps and orbits add
// more, up to 9.
export function petalsOf(L) {
  const n = { a: 0, b: 0, c: 0, r: 0, o: 0 };
  for (const ch of L.q) if (ch in n) n[ch]++;
  const most = ['a', 'b', 'c'].reduce((m, k) => (n[k] > n[m] ? k : m), 'a');
  return Math.min(9, 2 + 'abc'.indexOf(most) + Math.min(4, Math.floor((n.r + n.o) / 2)));
}
// How often each pigment was laid, most first.
export function pigmentUse(L) {
  const n = {};
  for (const ch of L.q) if (isStrike(ch)) n[ch] = (n[ch] || 0) + 1;
  for (const s of L.s) n[s[0]] = (n[s[0]] || 0) + 0.5;
  return Object.entries(n).sort((a, b) => b[1] - a[1]);
}
const SHAPE = ['', '', 'Heart', 'Twin Moons', 'Trefoil', 'Quatrefoil', 'Cinquefoil', 'Rose of Six', 'Rose of Seven', 'Rose of Eight'];
// A name for the plate, from the painting, as a painter titles a picture: the rose's shape
// in its main color (“Trefoil in Gamboge”).
export function suggestName(L, C) {
  const use = pigmentUse(L).filter(([c]) => c !== 's'), main = use.length ? use[0][0] : 'a';
  return `${SHAPE[petalsOf(L)] || 'Rose'} in ${pigment(main, C)[1]}`;
}

// ---------- painting ----------

export function mulberry(a) { return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const gauss = R => { let s = 0; for (let i = 0; i < 4; i++) s += R(); return (s - 2) / 0.577; };
const rgba = (h, a) => { const n = parseInt(h.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
// Watercolor, as stacked, deformed polygons (no canvas filters, so Safari paints it too).
function deform(pts, depth, vari, R) {
  let p = pts;
  for (let d = 0; d < depth; d++) {
    const q = [];
    for (let i = 0; i < p.length; i++) {
      const a = p[i], b = p[(i + 1) % p.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), v = a[2] ?? vari;
      q.push(a, [(a[0] + b[0]) / 2 + gauss(R) * L * v, (a[1] + b[1]) / 2 + gauss(R) * L * v, v * 0.85]);
    }
    p = q;
  }
  return p;
}
function wash(g, base, col, R, layers, alpha, vari) {
  const b = deform(base, 2, vari, R);
  g.fillStyle = rgba(col, alpha);
  for (let i = 0; i < layers; i++) { const p = deform(b, 2 + (i % 2), vari * 0.9, R); g.beginPath(); p.forEach(([x, y], j) => (j ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); }
}
const circle = (x, y, r, n = 9) => Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * 6.283) * r, y + Math.sin(i / n * 6.283) * r]);
function chaikin(p) { for (let k = 0; k < 2; k++) { const q = [p[0]]; for (let i = 0; i < p.length - 1; i++) { const a = p[i], b = p[i + 1]; q.push(a.map((v, j) => v * 0.75 + b[j] * 0.25), a.map((v, j) => v * 0.25 + b[j] * 0.75)); } q.push(p[p.length - 1]); p = q; } return p; }

// The brush: strokes `from` onward, and drops `fromDrop` onward, painted onto g (table units × k).
// Each stroke has its own random seed, so it paints the same every time, at any size.
export function paintBrush(g, k, L, C, from = 0, fromDrop = 0, o = {}) {
  const layers = o.layers || (k < 300 ? 3 : 5), W = 0.026 * k;
  for (let j = fromDrop; j < L.d.length / 5; j++) {
    const s = L.d.slice(j * 5, j * 5 + 5), [x, y] = dec(s), R = mulberry(j * 131 + 7);
    wash(g, circle(x * k, y * k, (0.014 + R() * 0.014) * k), pigment(s[4], C)[0], R, layers + 1, 0.05, 0.5);
  }
  for (let j = from; j < L.s.length; j++) {
    const s = L.s[j], code = s[0], R = mulberry(j * 977 + 3), quiet = code === 's';
    // later strokes are glazed lighter, so a full page doesn't turn to mud
    const glaze = Math.max(0.45, 1 - j / 400);
    const p = chaikin(strokePoints(s).map(([x, y, w]) => [x * k, y * k, w]));
    const left = [], right = [];
    for (let i = 0; i < p.length; i++) {
      const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1;
      const taper = Math.min(1, i / 3, (p.length - 1 - i) / 4), nib = 0.25 + 0.75 * Math.abs(Math.sin(Math.atan2(dy, dx) - 0.7));
      const w = (quiet ? 0.5 : 1) * W * (0.12 + 0.88 * p[i][2]) * (0.3 + 0.7 * taper) * nib;
      left.push([p[i][0] - dy / d * w, p[i][1] + dx / d * w]); right.push([p[i][0] + dy / d * w, p[i][1] - dx / d * w]);
    }
    wash(g, left.concat(right.reverse()), pigment(code, C)[0], R, layers, 0.075 * glaze * (quiet ? 0.6 : 1), 0.12);
  }
}

// The rose round the sun, its dial, a tick for each star when it was lit and a gilt star for
// each figure drawn. The strikes always go once round the dial, each drawing a few lines
// (fewer as there are more), so the rose is whole from the first strikes and fills in as you play.
export function paintRose(g, k, L, C, o = {}) {
  const m = petalsOf(L), cx = SUN.x * k, cy = SUN.y * k, r = PAINT.r * k, hair = Math.max(0.7, k / 1100);
  const strikes = [...L.q].filter(isStrike).length, per = Math.max(2, Math.min(8, Math.ceil(PAINT.lines / Math.max(1, strikes)))), N = Math.max(1, strikes * per);
  const pt = th => [cx + Math.cos(th - Math.PI / 2) * r, cy + Math.sin(th - Math.PI / 2) * r];
  const angle = j => j * 2 * Math.PI / N;
  g.save(); g.lineCap = 'round';
  g.lineWidth = Math.max(0.8, k / 650);
  let j = 0;
  const marks = [];
  for (const ch of L.q) {
    if (isStrike(ch)) {
      g.strokeStyle = rgba(pigment(ch, C)[0], 0.6);
      for (let n = 0; n < per; n++, j++) { const th = angle(j), [x1, y1] = pt(th), [x2, y2] = pt(th * m); g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); }
    } else marks.push([ch, angle(j)]);
  }
  if (o.dial !== false && (j || marks.length)) {
    g.strokeStyle = INK; g.lineWidth = 1.2 * hair; g.beginPath(); g.arc(cx, cy, r * 1.04, 0, 7); g.stroke();
    g.lineWidth = 0.8 * hair; g.beginPath(); g.arc(cx, cy, r * 1.13, 0, 7); g.stroke();
    for (const [ch, th] of marks) {
      const a = th - Math.PI / 2;
      if (ch === '*') { goldStar(g, cx + Math.cos(a) * r * 1.2, cy + Math.sin(a) * r * 1.2, 0.016 * k, 8, hair); continue; }
      g.strokeStyle = ch === 'x' ? 'rgba(70,45,20,.6)' : rgba(pigment(ch.toLowerCase(), C)[0], 0.95); g.lineWidth = Math.max(1, k / 500);
      g.beginPath(); g.moveTo(cx + Math.cos(a) * r * 1.05, cy + Math.sin(a) * r * 1.05); g.lineTo(cx + Math.cos(a) * r * 1.12, cy + Math.sin(a) * r * 1.12); g.stroke();
    }
  }
  g.restore();
}

// ---------- the printed plate ----------

// The part of the table the sky covers, which the plate shows.
export const PLATE = { x0: 0.03, x1: 0.89, y0: 0.02, y1: 1.6 };
export const plateHeight = W => Math.round(W * 0.05 + (PLATE.y1 - PLATE.y0) * W * 0.9 / (PLATE.x1 - PLATE.x0) + W * 0.2);
// The finished plate: paper, the painting and the chart framed, then its name, where and when
// it was charted, and a legend of the pigments with what laid them.
// `pic` is { n, lit, done, log, name, at }.
export function drawPlate(cv, W, pic) {
  const C = chartOf(pic.n), L = validLog(pic.log) ? pic.log : emptyLog(), k = W * 0.9 / (PLATE.x1 - PLATE.x0), mx = W * 0.05, my = W * 0.05, sh = (PLATE.y1 - PLATE.y0) * k;
  cv.width = Math.round(W); cv.height = plateHeight(W);
  const g = cv.getContext('2d'), H = cv.height, sheet = paperSheet();
  if (sheet) { const s = Math.max(W / sheet.naturalWidth, H / sheet.naturalHeight); g.drawImage(sheet, 0, 0, sheet.naturalWidth * s, sheet.naturalHeight * s); }
  else { g.fillStyle = '#efe2c2'; g.fillRect(0, 0, W, H); }
  const vg = g.createRadialGradient(W / 2, H * 0.45, W * 0.3, W / 2, H * 0.5, W * 1.05);
  vg.addColorStop(0, 'rgba(120,80,30,0)'); vg.addColorStop(1, 'rgba(120,80,30,.22)'); g.fillStyle = vg; g.fillRect(0, 0, W, H);
  g.save();
  g.beginPath(); g.rect(mx, my, (PLATE.x1 - PLATE.x0) * k, sh); g.clip();
  g.translate(mx - PLATE.x0 * k, my - PLATE.y0 * k);
  const hair = Math.max(0.7, k / 1100);
  g.strokeStyle = 'rgba(60,40,20,.16)'; g.lineWidth = hair;
  for (const rr of [0.16, 0.3, 0.46, 0.64, 0.84, 1.06]) { g.beginPath(); g.arc(SUN.x * k, SUN.y * k, rr * k, 0, 7); g.stroke(); }
  // the brush is laid as one glaze over the paper
  const lay = document.createElement('canvas'); lay.width = cv.width; lay.height = cv.height;
  const lg = lay.getContext('2d'); lg.setTransform(g.getTransform());
  paintBrush(lg, k, L, C, 0, 0, { layers: W < 260 ? 2 : W < 500 ? 3 : 5 });
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'multiply'; g.drawImage(lay, 0, 0); g.restore();
  paintRose(g, k, L, C);
  drawChart(g, k, pic.n, pic.lit || {}, pic.done || [], { still: true, noNames: W < 260 });
  g.restore();
  g.strokeStyle = INK; g.lineWidth = Math.max(1, W / 380); g.strokeRect(mx, my, (PLATE.x1 - PLATE.x0) * k, sh);
  g.lineWidth = Math.max(0.6, W / 900); g.strokeRect(mx - W * 0.012, my - W * 0.012, (PLATE.x1 - PLATE.x0) * k + W * 0.024, sh + W * 0.024);
  // the caption
  const y0 = my + sh + W * 0.012, foot = W * 0.2, cx = W / 2;
  g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  g.font = `${Math.round(W * 0.05)}px ${FELL}`;
  g.fillText(pic.name || suggestName(L, C), cx, y0 + foot * 0.3);
  g.font = `italic ${Math.round(W * 0.03)}px ${FELL}`;
  g.fillText(`${C.title}, plate ${pic.n}${pic.at ? ' · ' + pic.at : ''}`, cx, y0 + foot * 0.48);
  if (W >= 200) legend(g, W, y0 + foot * 0.68, foot, L, C);
  return cv;
}
function legend(g, W, y, foot, L, C) {
  const items = pigmentUse(L).slice(0, 4), fs = Math.round(W * 0.024);
  g.font = `italic ${fs}px ${FELL}`;
  const parts = items.map(([c]) => { const p = pigment(c, C); return [p[0], `${p[1]}, ${p[3]}`]; });
  const wid = parts.map(([, s]) => g.measureText(s).width + fs * 1.6), rows = [];
  let row = [], w = 0;
  parts.forEach((_, j) => { if (w + wid[j] > W * 0.92 && row.length) { rows.push(row); row = []; w = 0; } row.push(j); w += wid[j]; });
  if (row.length) rows.push(row);
  rows.slice(0, 2).forEach((r, ri) => {
    let x = W / 2 - r.reduce((a, j) => a + wid[j], 0) / 2; const yy = y + ri * foot * 0.17;
    for (const j of r) {
      g.fillStyle = rgba(parts[j][0], 0.85); g.beginPath(); g.arc(x + fs * 0.45, yy - fs * 0.32, fs * 0.42, 0, 7); g.fill();
      g.fillStyle = INK; g.textAlign = 'left'; g.fillText(parts[j][1], x + fs * 1.05, yy); x += wid[j];
    }
  });
  g.textAlign = 'center';
}
