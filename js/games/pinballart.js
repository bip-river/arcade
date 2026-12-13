// Orrery's picture: a hand-colored star atlas, drawn on canvas. Jack chose the Orrery world
// (planets for bumpers, an orbit for the ramp, stars lit into constellations, a finished
// game is a star chart), and then its look (2026-12-09): an engraved atlas in iron-gall ink
// and gold leaf on parchment, with soft watercolor washes laid in for the night, the sun's
// warmth and each figure once it is drawn in.
//
// Three layers: the table (parchment, washes, graticule, inked rails; the page itself is
// cached, so a tilt only redraws the rails' shadows), the chart (stars and figures; redrawn
// when a star is lit), and the moving parts, drawn every frame. Everything is in table units
// (1 wide, 2 tall) times k, the pixels a unit takes.
//
// Washes are painted small and scaled up, which softens their edges the way wet paper does
// (no canvas blur filter, which older iPhones lack). Effects are ink and gold drawn over the
// paper, never added light: light added to a pale page only washes it out.

import {
  cometAt, COMET, SPINNER, onRamp, R, LANE, WALLS, starReach, OUT_L, SUN, planetAt, ALIGN_SECS, SPEED, STARLIGHT, MISSIONS_TO_ALIGN, sunOpen, BALLS, ballsOf, SLINGS, TARGETS, FLIPPERS, FLIP_LEN, FLIP_R, RAMP, ARCH, chartOf, varOn, NOVA_R, missionsOf, multOf, MULT, offering, hurryValue, HURRY, SHOWER, partOn, SKILL_BAND, LANE_FLOOR, skillAt, AIM, RAMP_BACK, RAMP_LOOK, CRADLE, DRAIN_LOOK, DRAIN, SAVE_SECS, PLANET_LOOK, ARMS, PLANET_FEEL, ORBIT_LOOK, ORBIT_X, SUN_LOOK, TARGET_LOOK,
  LANES, LANE_POSTS, windowShot, CHIMES, CHIME_POSTS, HOLE, HOLE_EXIT, holeOpen, MOON, moonAt, moonlit, holeAt,
} from './pinballrules.js';
import { LEGS, LEG, legInfo, chartName, isDaily } from './pinballsky.js';
import { PLANETS, planetPos, moonOf } from './pinballreal.js';

// The light of the sky by the hour, and a touch of the season.
export function skyNow(d = new Date()) {
  const h = d.getHours() + d.getMinutes() / 60, m = d.getMonth();
  const time = h >= 21 || h < 5 ? 'night' : h < 8 ? 'dawn' : h < 17 ? 'day' : 'dusk';
  const season = [11, 0, 1].includes(m) ? 'winter' : m < 5 ? 'spring' : m < 8 ? 'summer' : 'autumn';
  return { time, season };
}
// The light a ball carries, by what it last struck (sounds and stars are keyed to these).
export const STAR_COLORS = ['#ffd27a', '#9fd0ff', '#ff9fb2', '#f4f1ff', '#ffb35c', '#c7a6ff'];
// The same six as a colorist's washes on paper: ochre, ultramarine, madder, slate, sienna, violet.
export const INKS = ['#c08a24', '#3f6fa8', '#b04a62', '#6d6a80', '#c46a26', '#7a58ad'];

export const INK = '#2b1d10', PAPER = '#efe2c2', VERM = '#9c2f1c';
const sep = a => `rgba(70,45,20,${a})`;
export const FELL = `'IM Fell English', 'Libre Caslon Text', Georgia, serif`;
export const font = (style, px) => `${style} ${Math.max(6, Math.round(px))}px ${FELL}`;

// How the atlas is drawn: the polish dials. These are Jack's picks from "Orrery: polishing
// the atlas" (2026-12-09). BUILD11 is the look before them. setStyle() changes the dials
// and forgets every cached drawing.
export const BUILD11 = { wash: 0, grain: 0, edge: 0, swell: 0, hatch: 'rows', ramp: 0, lower: 0, spread: 0, names: 0, ornament: 0, paper: 0, ball: 'steel' };
export const STYLE = { wash: 1, grain: 0.45, edge: 0.5, swell: 0.7, hatch: 'contour', ramp: 0.8, lower: 0.55, spread: 0.7, names: 0.5, ornament: 0.7, paper: 0.7, ball: 'earth' };
export function setStyle(o) { Object.assign(STYLE, o); PAGES.clear(); SPRITES.clear(); BALL_SPRITES.clear(); }

const mulberry = a => () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
// The plunger's scale up the lane: strength 0 at the foot, a full pull at the top.
export const GAUGE = { top: 1.33, bot: 1.80 };
const gaugeY = p => GAUGE.bot - p * (GAUGE.bot - GAUGE.top);
export const hexA = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
export const rgbOf = hex => { const n = parseInt(hex.slice(1), 16); return `${n >> 16},${(n >> 8) & 255},${n & 255}`; };
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };

export function tablePath(g, k) {
  g.beginPath();
  g.moveTo(0.04 * k, 2.06 * k);
  g.lineTo(0.04 * k, ARCH.cy * k);
  g.ellipse(ARCH.cx * k, ARCH.cy * k, ARCH.rx * k, ARCH.ry * k, 0, Math.PI, 2 * Math.PI);
  g.lineTo(0.96 * k, 2.06 * k);
  g.closePath();
}

// Gold leaf: bright where it catches the light, deep in the fold.
export const gold = (g, x0, y0, x1, y1) => { const gr = g.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, '#f6dd8c'); gr.addColorStop(0.5, '#c8962a'); gr.addColorStop(1, '#8a5f16'); return gr; };
export const brass = gold;

// A sphere shaded by engraved hatching: short strokes across it, heavier where it turns from the light.
function hatchSphere(g, x, y, r, tint, opts = {}) {
  const L = [-0.6, -0.7], nl = Math.hypot(...L);
  g.save(); g.beginPath(); g.arc(x, y, r, 0, 7); g.clip();
  g.fillStyle = PAPER; g.fillRect(x - r, y - r, 2 * r, 2 * r);
  g.globalAlpha = opts.alpha == null ? 0.6 : opts.alpha; g.fillStyle = tint; g.fillRect(x - r, y - r, 2 * r, 2 * r); g.globalAlpha = 1;
  const step = Math.max(1.6, r / 16), ang = opts.ang || -0.35, ca = Math.cos(ang), sa = Math.sin(ang);
  g.strokeStyle = INK; g.lineCap = 'round';
  if ((opts.hatch || STYLE.hatch) === 'contour') contourHatch(g, x, y, r, step, ca, sa, L, nl);
  else for (let s = -r; s <= r; s += step) {
    for (let t = -r; t <= r; t += step * 0.6) {
      const px = ca * t - sa * s, py = sa * t + ca * s, d2 = (px * px + py * py) / (r * r);
      if (d2 > 1) continue;
      const nz = Math.sqrt(1 - d2), lum = (px / r * L[0] + py / r * L[1] + nz * 0.5) / (nl + 0.2), dark = Math.max(0, 0.55 - lum) * 1.6;
      if (dark < 0.05) continue;
      g.lineWidth = Math.min(step * 0.85, dark * step * 0.9);
      g.beginPath(); g.moveTo(x + px, y + py); g.lineTo(x + px + ca * step * 0.6, y + py + sa * step * 0.6); g.stroke();
    }
  }
  if (opts.bands) { g.strokeStyle = sep(0.45); g.lineWidth = Math.max(1, r / 30); for (const b of opts.bands) { g.beginPath(); g.ellipse(x, y + b * r, r * Math.sqrt(1 - b * b), r * 0.12, 0, 0, Math.PI); g.stroke(); } }
  if (opts.extra) opts.extra(g);
  g.restore();
  g.strokeStyle = INK; g.lineWidth = Math.max(1.2, r / 26); g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke();
}
// Engraver's hatching that follows the sphere: lines of latitude, evenly spaced on the
// page, swelling where the surface turns from the light; meridians cross them in deep shade.
function contourHatch(g, x, y, r, step, ct, st, L, nl) {
  const n = Math.max(6, Math.round(r / step / 1.15)), dk = (nx, ny, nz) => Math.max(0, 0.6 - (nx * L[0] + ny * L[1] + nz * 0.5) / (nl + 0.2)) * 1.6;
  const line = (pt, steps, cut, wmul) => {
    let prev = null;
    for (let i = 0; i <= steps; i++) {
      const [nx, ny, nz] = pt(i / steps), px = (nx * ct - ny * st) * r, py = (nx * st + ny * ct) * r, d = dk(px / r, py / r, nz) - cut;
      if (prev && (d + prev[2]) / 2 > 0.03) { g.lineWidth = Math.min(step * 0.8, (d + prev[2]) / 2 * step * wmul); g.beginPath(); g.moveTo(x + prev[0], y + prev[1]); g.lineTo(x + px, y + py); g.stroke(); }
      prev = [px, py, d];
    }
  };
  for (let j = 1; j < 2 * n; j++) {
    const sy = -1 + j / n, c = Math.sqrt(1 - sy * sy);
    line(f => { const th = -Math.PI / 2 + f * Math.PI; return [c * Math.sin(th), sy, c * Math.cos(th)]; }, Math.max(8, Math.round(c * r / 2)), 0, 0.9);
  }
  for (let j = 1; j < 2 * n; j++) {
    const sx = -1 + j / n, c = Math.sqrt(1 - sx * sx);
    line(f => { const ph = -Math.PI / 2 + f * Math.PI; return [sx, c * Math.sin(ph), c * Math.cos(ph)]; }, Math.max(8, Math.round(c * r / 2)), 0.45, 0.8);
  }
}
export function engravedStar(g, x, y, r, pts = 6) {
  g.beginPath();
  for (let i = 0; i < pts * 2; i++) { const a = -Math.PI / 2 + i * Math.PI / pts, rr = i % 2 ? r * 0.42 : r; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  g.closePath();
}
export function goldStar(g, x, y, r, pts = 6, lw = 1) {
  engravedStar(g, x, y, r, pts); g.fillStyle = gold(g, x - r, y - r, x + r, y + r); g.fill();
  g.strokeStyle = INK; g.lineWidth = lw; g.stroke();
}
// An inked rail: a heavy ink line, parchment inside it, a thread of gold down the middle.
function rail(g, draw, w, shade) {
  g.lineCap = 'round'; g.lineJoin = 'round';
  if (shade) { g.save(); g.translate(shade[0], shade[1]); draw(); g.strokeStyle = sep(0.2); g.lineWidth = w * 1.1; g.stroke(); g.restore(); }
  if (STYLE.swell > 0) {
    // an engraved double rule: a fine outer line, a sliver of paper, then the heavy rail
    draw(); g.strokeStyle = INK; g.lineWidth = w * (1 + 0.9 * STYLE.swell); g.stroke();
    draw(); g.strokeStyle = '#ece0bf'; g.lineWidth = w * (1 + 0.55 * STYLE.swell); g.stroke();
  }
  draw(); g.strokeStyle = INK; g.lineWidth = w; g.stroke();
  draw(); g.strokeStyle = '#e7d3a1'; g.lineWidth = w * 0.52; g.stroke();
  draw(); g.strokeStyle = 'rgba(200,150,42,.6)'; g.lineWidth = w * 0.2; g.stroke();
}
const poly = (g, p, k) => { g.beginPath(); p.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x * k, y * k)); g.closePath(); };
function rampPath(g, k, off = 0, T = RAMP, o = {}) {
  const pts = T.pts, from = o.from || 0, to = o.to == null ? T.total : o.to, lift = o.lift;
  g.beginPath(); let first = true;
  if (from > 0) {
    // start exactly at `from`, between the track's points
    const p = onRamp(from, T), h = lift ? rise(from) : 0;
    g.moveTo((p.x - p.ty * off) * k + (lift ? lift[0] * h : 0), (p.y + p.tx * off) * k + (lift ? lift[1] * h : 0)); first = false;
  }
  for (let i = 0; i < pts.length; i++) {
    if (T.len[i] < from - 1e-9 || T.len[i] > to + 1e-9) continue;
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1;
    const h = lift ? rise(T.len[i]) : 0;
    const x = (pts[i][0] - dy / d * off) * k + (lift ? lift[0] * h : 0), y = (pts[i][1] + dx / d * off) * k + (lift ? lift[1] * h : 0);
    first ? g.moveTo(x, y) : g.lineTo(x, y); first = false;
  }
}
// How high the ramp stands off the table at s along it (0 on the table, 1 at full height): it
// rises out of a funnel mouth and comes down to meet the inlane; as first built it floated.
const ease = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
export const RAMP_RISE = 0.16;
function rise(s) {
  return (RAMP_LOOK.mouth === 'funnel' ? ease(s / RAMP_RISE) : 1) * (RAMP_LOOK.exit === 'inlane' ? ease((RAMP.total - s) / RAMP_RISE) : 1);
}
// where along the ramp its rails begin: at the top of the funnel, or at the very start
const railFrom = () => RAMP_LOOK.mouth === 'funnel' ? Math.max(0, RAMP.pts[0][1] - RAMP.mouth.top) : 0;

// ---------- watercolor ----------

// Each chart's night wash, by its palette: a colorist's blue for midnight, violet, a sea
// green, madder rose, a warm sienna, a deep ultramarine.
const WASH = { Midnight: '110,135,200', Violet: '150,118,190', Teal: '80,150,150', Rose: '200,118,140', Amber: '205,145,80', 'Deep blue': '78,108,180' };
const washOf = C => (C && C.palette && WASH[C.palette.name]) || WASH.Midnight;

// A wet blot: a few overlapping irregular shapes, with pigment pooled a little at the edge.
function blot(g, x, y, r, col, a, R, n = 3, rim = 0.35) {
  for (let j = 0; j < n; j++) {
    const rr = r * (0.7 + R() * 0.35), ox = (R() - 0.5) * r * 0.4, oy = (R() - 0.5) * r * 0.4, ph = R() * 7;
    g.beginPath();
    for (let i = 0; i <= 28; i++) { const t = i / 28 * Math.PI * 2, w = rr * (0.86 + 0.14 * Math.sin(t * 3 + ph) + R() * 0.12); g[i ? 'lineTo' : 'moveTo'](x + ox + Math.cos(t) * w, y + oy + Math.sin(t) * w); }
    g.closePath(); g.fillStyle = `rgba(${col},${a})`; g.fill();
    const rr2 = rim + STYLE.edge * 1.6;
    if (rr2) { g.strokeStyle = `rgba(${col},${Math.min(1, a * rr2)})`; g.lineWidth = Math.max(1, r * 0.05 * (1 + STYLE.edge * 1.5)); g.stroke(); }
  }
}
// Paint washes small, then lay them on the page scaled up (in two steps, so the soft edges
// stay smooth). `mode` 'multiply' tints the paper; 'source-over' sits on a clear layer.
function lay(g, k, scale, paint, mode = 'multiply', alpha = 1) {
  const w = k / scale, h = 2.1 * k / scale, small = canvas(w, h), s = small.getContext('2d');
  s.scale(1 / scale, 1 / scale); paint(s);
  let src = small;
  if (scale > 4) { const mid = canvas(small.width * 3, small.height * 3), m = mid.getContext('2d'); m.imageSmoothingQuality = 'high'; m.drawImage(small, 0, 0, mid.width, mid.height); src = mid; }
  g.save(); g.globalCompositeOperation = mode; g.globalAlpha = alpha; g.imageSmoothingQuality = 'high';
  g.drawImage(src, 0, 0, small.width * scale, small.height * scale);
  g.restore();
  // granulation: pigment settling into the paper's tooth, as speckle inside the wash
  if (STYLE.grain > 0 && mode === 'multiply') {
    const W = Math.ceil(k), H = Math.ceil(2.1 * k), gc = canvas(W, H), gg = gc.getContext('2d');
    gg.drawImage(src, 0, 0, small.width * scale, small.height * scale);
    gg.globalCompositeOperation = 'destination-in'; gg.drawImage(noise(W, H), 0, 0);
    g.save(); g.globalCompositeOperation = 'multiply'; g.globalAlpha = Math.min(1, STYLE.grain * 0.9); g.drawImage(gc, 0, 0); g.restore();
  }
}
let NOISE = null;
function noise(W, H) {
  if (NOISE && NOISE.width === W && NOISE.height === H) return NOISE;
  const w = W, h = H, c = canvas(w, h), d = c.getContext('2d').createImageData(w, h), R = mulberry(77);
  for (let i = 0; i < w * h; i++) { const v = R(); d.data[i * 4 + 3] = v < 0.16 ? 255 * (0.3 + v * 3) : 0; }
  c.getContext('2d').putImageData(d, 0, 0);
  NOISE = canvas(W, H); NOISE.getContext('2d').drawImage(c, 0, 0, W, H);
  return NOISE;
}

// Each kind of chart is washed in its own way: a river of color for the band, two arms for
// the whirlpool, soft clouds round the clusters, a great engraved moon over the giants, and
// curtains of an aurora over the open sky. All pale enough that the ink reads over them.
function washes(g, k, C, sky, R) {
  const col = washOf(C), sh = (C && C.shape) || { kind: 'scatter' }, day = (sky.time === 'day' ? 0.65 : 1) * (1 - 0.5 * STYLE.wash), lum = 1 + 0.7 * STYLE.wash;
  const gauss = () => { let a = 0; for (let i = 0; i < 4; i++) a += R(); return (a - 2) / 0.577; };
  lay(g, k, 10, s => {
    // the night, deepest under the arch and fading down the table
    for (let i = 0; i < 46; i++) { const y = Math.pow(R(), 1.6) * 1.5 * k; blot(s, R() * k, y, (0.12 + R() * 0.2) * k, i % 3 ? col : '150,130,190', 0.075 * day * (1.25 - y / (1.5 * k)), R, 2, 0.6 * STYLE.edge); }
    // the sun's warmth
    blot(s, SUN.x * k, SUN.y * k, 0.17 * k, '240,190,110', 0.2, R, 4, 0);
    // the lower table: the grey-green of a sea chart's margin
    for (let i = 0; i < 14; i++) blot(s, R() * k, (1.6 + R() * 0.45) * k, (0.1 + R() * 0.15) * k, '150,170,160', 0.08, R, 2, 0);
    if (sky.time === 'dusk') for (let i = 0; i < 8; i++) blot(s, R() * k, (1.3 + R() * 0.7) * k, 0.2 * k, '220,140,120', 0.07, R, 2, 0);
    if (sky.time === 'dawn') for (let i = 0; i < 8; i++) blot(s, R() * k * 0.6, R() * 0.6 * k, 0.2 * k, '235,200,130', 0.07, R, 2, 0);
  });
  lay(g, k, 4, s => {
    if (sh.kind === 'band') {
      const [ax, ay] = sh.a, [bx, by] = sh.b;
      for (let i = 0; i < 26; i++) { const f = i / 25 * 1.3 - 0.15, o = gauss() * 0.03; blot(s, (ax + (bx - ax) * f + o) * k, (ay + (by - ay) * f - o) * k, (0.07 + R() * 0.05) * k, col, 0.09 * lum, R, 2); }
    } else if (sh.kind === 'spiral') {
      for (let j = 0; j < 2; j++) for (let i = 0; i < 26; i++) { const f = i / 26, r = 0.12 + f * 0.56, a = sh.a0 + j * Math.PI + sh.turn * f * 4.2; blot(s, (SUN.x + Math.cos(a) * r * 0.85) * k, (SUN.y + Math.sin(a) * r * 1.35) * k, (0.04 + f * 0.04) * k, col, 0.1 * lum * (1 - f * 0.5), R, 2); }
    } else if (sh.kind === 'clusters') {
      sh.at.forEach(([x, y], i) => { for (let p = 0; p < 4; p++) blot(s, (x + gauss() * 0.04) * k, (y + gauss() * 0.05) * k, (0.07 + R() * 0.06) * k, p % 2 ? col : rgbOf(INKS[(i + 2) % 6]), 0.1 * lum, R, 2); });
    } else if (sh.kind === 'giants') {
      const [mx, my] = sh.moon; blot(s, mx * k, my * k, 0.3 * k, col, 0.09 * lum, R, 3, 0);
    } else {
      // aurora curtains: soft upright strokes of green and violet
      if (STYLE.wash > 0.3) for (let c = 0; c < 3; c++) {
        // luminous: tall soft folds fading up into the night above a brighter hem
        const hue = c === 1 ? '150,118,190' : '96,170,130', yb = x => 0.27 + c * 0.13 + Math.sin(x * 7 + c * 2 + (C ? C.n : 0)) * 0.04 + Math.sin(x * 3 + c) * 0.03;
        for (let i = 0; i <= 40; i++) {
          const x = 0.06 + i / 40 * 0.82, h = 0.1 + 0.06 * Math.sin(i * 0.37 + c * 1.7), y = yb(x);
          s.fillStyle = `rgba(${hue},${0.05 * lum})`; s.beginPath(); s.ellipse(x * k, (y - h * 0.45) * k, 0.02 * k, h * 0.55 * k, 0, 0, 7); s.fill();
        }
        s.strokeStyle = `rgba(${hue},${0.14 * lum})`; s.lineWidth = 0.014 * k; s.beginPath();
        for (let i = 0; i <= 40; i++) { const x = 0.06 + i / 40 * 0.82; s[i ? 'lineTo' : 'moveTo'](x * k, yb(x) * k); } s.stroke();
      }
      else for (let c = 0; c < 3; c++) for (let i = 0; i <= 28; i++) {
        const x = 0.06 + i / 28 * 0.82, y = 0.22 + c * 0.13 + Math.sin(i * 0.45 + c * 2 + (C ? C.n : 0)) * 0.05, h = 0.1 + 0.07 * Math.sin(i * 0.7 + c);
        s.fillStyle = `rgba(${c === 1 ? '150,118,190' : '110,170,140'},0.065)`; s.beginPath(); s.ellipse(x * k, (y - h / 2) * k, 0.032 * k, h * k, 0, 0, 7); s.fill();
      }
    }
  });
  // lifts: where the colorist blotted the wet wash, bare paper shows through
  if (STYLE.wash > 0) for (let i = 0; i < 26 * STYLE.wash; i++) {
    const x = R() * k, y = R() * 1.7 * k, r = (0.03 + R() * 0.07) * k, f = g.createRadialGradient(x, y, 0, x, y, r);
    f.addColorStop(0, `rgba(246,238,214,${0.45 * STYLE.wash})`); f.addColorStop(1, 'rgba(246,238,214,0)'); g.fillStyle = f; g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  // engraved stipple along the chart's shape, as an engraver dots in a nebula
  g.fillStyle = sep(0.4);
  const dot = (x, y) => { g.beginPath(); g.arc(x * k, y * k, Math.max(0.5, k / 1100) * (0.6 + R()), 0, 7); g.fill(); };
  if (sh.kind === 'band') { const [ax, ay] = sh.a, [bx, by] = sh.b, L = Math.hypot(bx - ax, by - ay); for (let i = 0; i < 520; i++) { const f = R() * 1.4 - 0.2, o = gauss() * 0.05; dot(ax + (bx - ax) * f - (by - ay) / L * o, ay + (by - ay) * f + (bx - ax) / L * o); } }
  else if (sh.kind === 'spiral') { for (let j = 0; j < 2; j++) for (let i = 0; i < 90; i++) { const f = i / 90, r = 0.12 + f * 0.56, a = sh.a0 + j * Math.PI + sh.turn * f * 4.2; for (let d = 0; d < 4; d++) dot(SUN.x + Math.cos(a) * r * 0.85 + gauss() * 0.018, SUN.y + Math.sin(a) * r * 1.35 + gauss() * 0.022); } }
  else if (sh.kind === 'clusters') { sh.at.forEach(([x, y]) => { for (let d = 0; d < 70; d++) dot(x + gauss() * 0.05, y + gauss() * 0.065); }); }
  else if (sh.kind === 'giants') {
    const [mx, my] = sh.moon, r = 0.16 * k;
    g.save(); g.globalAlpha = 0.4;
    hatchSphere(g, mx * k, my * k, r, '#d8d2c0', { alpha: 0.4, ang: -0.6, extra: m => { m.fillStyle = sep(0.18); for (let i = 0; i < 7; i++) { m.beginPath(); m.arc(mx * k + (R() - 0.3) * r, my * k + (R() - 0.5) * 1.3 * r, (0.06 + R() * 0.1) * r, 0, 7); m.fill(); } } });
    g.restore();
  }
}

// The page itself, cached: binding, parchment, washes, graticule and everything inked that
// never moves or leans. Up to three pages are kept (the game, and a picture or two).
const PAGES = new Map();
function page(k, sky, C) {
  const key = `${k}|${C ? C.n + '.' + C.v : 0}|${sky.time}|${JSON.stringify(STYLE)}|${SUN_LOOK.rays}|${new Date().toDateString()}`;
  if (PAGES.has(key)) return PAGES.get(key);
  const cv = canvas(k, 2 * k), g = cv.getContext('2d'), R = mulberry(C ? C.n * 31 + 5 : 5), hair = Math.max(0.8, k / 1100);
  // the binding round the page: dark leather, faintly grained
  g.fillStyle = '#2a1a0e'; g.fillRect(0, 0, k, 2 * k);
  g.fillStyle = 'rgba(255,220,170,.035)';
  for (let i = 0; i < 400 * (k / 1000) ** 2; i++) g.fillRect(R() * k, R() * 0.45 * k, 1 + R() * 2, 1);
  g.save(); tablePath(g, k); g.clip();
  // parchment, a little darker toward its edges, with fibers and foxing
  // painted ahead (tools/orrery/paper.mjs) once loaded; drawn live until then
  if (SHEET.ok) { g.drawImage(SHEET.img, 0, 0, k, 2.1 * k); if (STYLE.paper > 0) tonedMargin(g, k, STYLE.paper); }
  else {
    const pg = g.createRadialGradient(0.5 * k, 0.9 * k, 0.1 * k, 0.5 * k, k, 1.25 * k);
    pg.addColorStop(0, '#f3e8cc'); pg.addColorStop(0.7, '#e7d5ac'); pg.addColorStop(1, '#c9ad78');
    g.fillStyle = pg; g.fillRect(0, 0, k, 2.1 * k);
    const fl = Math.max(1, k / 1000) * 6;
    for (let i = 0, n = Math.min(5000, 2600 * (k / 1000) ** 2); i < n; i++) { g.strokeStyle = `rgba(120,90,50,${0.03 + R() * 0.05})`; g.lineWidth = hair * 0.7; const x = R() * k, y = R() * 2.1 * k, a = R() * 3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * fl, y + Math.sin(a) * fl); g.stroke(); }
    for (let i = 0; i < 14; i++) { const x = R() * k, y = R() * 2.1 * k, r = (6 + R() * 26) * Math.max(0.3, k / 1000); const f = g.createRadialGradient(x, y, 0, x, y, r); f.addColorStop(0, 'rgba(150,100,40,.12)'); f.addColorStop(1, 'rgba(150,100,40,0)'); g.fillStyle = f; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
    if (STYLE.paper > 0) paperDetail(g, k, R, STYLE.paper);
  }
  washes(g, k, C, sky, mulberry(C ? C.n * 31 + 1006 : 1006));
  // the graticule: orbits round the sun, hour lines, a degree scale under the arch
  const sx = SUN.x * k, sy = SUN.y * k, sw = STYLE.swell;
  g.strokeStyle = sep(0.3); g.lineWidth = hair * (1 - 0.35 * sw);
  for (const rr of [0.16, 0.24, 0.34, 0.46, 0.6, 0.76, 0.94, 1.14]) { g.beginPath(); g.arc(sx, sy, rr * k, 0, 7); g.stroke(); }
  g.strokeStyle = sep(0.14);
  for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12; g.beginPath(); g.moveTo(sx + Math.cos(a) * 0.16 * k, sy + Math.sin(a) * 0.16 * k); g.lineTo(sx + Math.cos(a) * 1.5 * k, sy + Math.sin(a) * 1.5 * k); g.stroke(); }
  const A = ARCH;
  g.strokeStyle = INK;
  for (const [dr, w] of [[-0.012, 1.6 * (1 + 1.2 * sw)], [-0.024, 0.7]]) { g.lineWidth = w * hair; g.beginPath(); g.ellipse(A.cx * k, A.cy * k, (A.rx + dr) * k, (A.ry + dr) * k, 0, Math.PI, 2 * Math.PI); g.stroke(); }
  for (let i = 0; i <= 90; i++) {
    const t = Math.PI + Math.PI * i / 90, l = i % 10 ? 0.006 : 0.012, ax = A.rx - 0.012, ay = A.ry - 0.012;
    g.lineWidth = (i % 10 ? 0.6 : 1) * hair; g.beginPath();
    g.moveTo(A.cx * k + Math.cos(t) * ax * k, A.cy * k + Math.sin(t) * ay * k); g.lineTo(A.cx * k + Math.cos(t) * (ax - l) * k, A.cy * k + Math.sin(t) * (ay - l) * k); g.stroke();
  }
  // the sun's rays round the hub, straight and wavy by turns, as engravers drew it
  // (with SUN_LOOK.rays 'light' they are the sun's own, drawn each frame: sunRays)
  g.lineWidth = 1.2 * hair;
  if (SUN_LOOK.rays === 'page') for (let i = 0; i < 32; i++) {
    const a = i * Math.PI / 16, r0 = 0.034 * k, r1 = (i % 2 ? 0.062 : 0.078) * k;
    g.beginPath();
    if (i % 2) { g.moveTo(sx + Math.cos(a) * r0, sy + Math.sin(a) * r0); g.lineTo(sx + Math.cos(a) * r1, sy + Math.sin(a) * r1); }
    else for (let j = 0; j <= 12; j++) { const rr = r0 + (r1 - r0) * j / 12, w = Math.sin(j * 0.8) * 0.003 * k; g[j ? 'lineTo' : 'moveTo'](sx + Math.cos(a) * rr - Math.sin(a) * w, sy + Math.sin(a) * rr + Math.cos(a) * w); }
    g.stroke();
  }
  // the plunger lane: a ruled scale of strengths, a notch for each click of the ratchet
  const x0 = (LANE + 0.016) * k, x1 = (0.96 - 0.016) * k;
  g.strokeStyle = INK; g.lineWidth = hair;
  g.beginPath(); g.moveTo(x0, (GAUGE.top - 0.01) * k); g.lineTo(x0, (GAUGE.bot + 0.01) * k); g.moveTo(x1, (GAUGE.top - 0.01) * k); g.lineTo(x1, (GAUGE.bot + 0.01) * k); g.stroke();
  for (let i = 0; i <= 12; i++) { const y = gaugeY(i / 12) * k; g.lineWidth = (i % 3 ? 0.6 : 1.2) * hair; g.beginPath(); g.moveTo(x0, y); g.lineTo(i % 3 ? x0 + (x1 - x0) * 0.45 : x1, y); g.stroke(); }
  if (STYLE.lower > 0) lowerOrnament(g, k, STYLE.lower);
  if (STYLE.ornament > 0) arcOrnament(g, k, C, STYLE.ornament);
  g.restore();
  if (STYLE.ornament > 0) bindingOrnament(g, k, STYLE.ornament);
  // a gilt rule round the page
  tablePath(g, k); g.strokeStyle = '#b8862a'; g.lineWidth = k * 0.008; g.stroke(); g.strokeStyle = INK; g.lineWidth = 1.5 * hair; g.stroke();
  if (k >= 200) { if (PAGES.size >= 3) PAGES.delete(PAGES.keys().next().value); PAGES.set(key, cv); }
  return cv;
}
// Laid paper: the fine lines and wider chain lines of a paper mould, more fibers, foxing
// and a darker margin, as an old sheet has.
function paperDetail(g, k, R, p) {
  const hair = Math.max(0.6, k / 1400);
  g.strokeStyle = `rgba(120,90,50,${0.05 * p})`; g.lineWidth = hair;
  g.beginPath(); for (let y = 0; y < 2.1 * k; y += 0.0045 * k) { g.moveTo(0, y); g.lineTo(k, y + (R() - 0.5) * 2); } g.stroke();
  g.strokeStyle = `rgba(120,90,50,${0.07 * p})`; g.lineWidth = hair * 2;
  g.beginPath(); for (let x = 0.07; x < 1; x += 0.105) { g.moveTo(x * k, 0); g.lineTo(x * k + (R() - 0.5) * 3, 2.1 * k); } g.stroke();
  for (let i = 0; i < 30 * p; i++) { const x = R() * k, y = R() * 2.1 * k, r = (3 + R() * 14) * Math.max(0.3, k / 1000); const f = g.createRadialGradient(x, y, 0, x, y, r); f.addColorStop(0, `rgba(140,90,35,${0.18 * p})`); f.addColorStop(0.6, `rgba(140,90,35,${0.06 * p})`); f.addColorStop(1, 'rgba(140,90,35,0)'); g.fillStyle = f; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
  tonedMargin(g, k, p);
}
// a darker margin where hands and years have toned the sheet
function tonedMargin(g, k, p) {
  g.save(); tablePath(g, k); g.strokeStyle = `rgba(150,105,50,${0.14 * p})`; for (const w of [0.06, 0.035, 0.015]) { g.lineWidth = w * k; g.stroke(); } g.restore();
}
// The parchment painted ahead. The URL is the page's own folder, so it holds in the app and
// in a bundled preview alike. whenPaper(fn) runs fn once it has loaded (to repaint).
const SHEET = { ok: false, img: null, wait: [] };
if (typeof Image !== 'undefined') {
  SHEET.img = new Image();
  SHEET.img.onload = () => { SHEET.ok = true; PAGES.clear(); SHEET.wait.splice(0).forEach(f => f()); };
  SHEET.img.src = 'assets/img/orrery/paper.webp';
}
export function whenPaper(fn) { if (SHEET.ok) fn(); else SHEET.wait.push(fn); }
// The lower table: a compass rose engraved between the slingshots, the way a sea chart fills
// open water, and medallions on the slingshots, a crescent and a sun.
// Tonight's orrery, in the compass rose: the planets round the sun as they really stand
// today (pinballreal.js), seen from above with the vernal point at the top, Earth in blue.
// Engraved small, as an atlas plate's corner diagram; it moves a little each day.
const ORBIT_R = { Mercury: 0.47, Venus: 0.56, Earth: 0.65, Mars: 0.74, Jupiter: 0.83, Saturn: 0.92 };
const PLANET_INK = { Mercury: '#8a7a66', Venus: '#d9b45a', Earth: '#3f6fa8', Mars: '#b5482f', Jupiter: '#c98f4e', Saturn: '#d8c07a' };
export function tonightOrrery(g, k, cx, cy, r, ms) {
  const hair = Math.max(0.8, k / 1100);
  g.save();
  g.strokeStyle = sep(0.45); g.lineWidth = hair * 0.7; g.setLineDash([hair, 2.5 * hair]);
  for (const n of PLANETS) { g.beginPath(); g.arc(cx, cy, r * ORBIT_R[n], 0, 7); g.stroke(); }
  g.setLineDash([]);
  for (const n of PLANETS) {
    const P = planetPos(n, ms), a = -Math.PI / 2 - P.lon, x = cx + Math.cos(a) * r * ORBIT_R[n], y = cy + Math.sin(a) * r * ORBIT_R[n];
    const pr = r * (n === 'Jupiter' || n === 'Saturn' ? 0.06 : 0.045);
    g.fillStyle = PLANET_INK[n]; g.strokeStyle = INK; g.lineWidth = hair;
    g.beginPath(); g.arc(x, y, pr, 0, 7); g.fill(); g.stroke();
    if (n === 'Saturn') { g.beginPath(); g.ellipse(x, y, pr * 1.9, pr * 0.6, -0.4, 0, 7); g.stroke(); }
  }
  g.restore();
}
function lowerOrnament(g, k, a) {
  const cx = 0.458 * k, cy = 1.48 * k, r = 0.12 * k, hair = Math.max(0.8, k / 1100);
  g.save(); g.globalAlpha = 0.35 + 0.45 * a;
  g.strokeStyle = INK; g.lineWidth = hair;
  for (const rr of [1, 0.93, 0.42]) { g.beginPath(); g.arc(cx, cy, r * rr, 0, 7); g.stroke(); }
  for (let i = 0; i < 64; i++) { const t = i * Math.PI / 32, l = i % 4 ? 0.035 : 0.07; g.beginPath(); g.moveTo(cx + Math.cos(t) * r * 0.93, cy + Math.sin(t) * r * 0.93); g.lineTo(cx + Math.cos(t) * r * (0.93 - l), cy + Math.sin(t) * r * (0.93 - l)); g.stroke(); }
  // the rose's points, kept short inside its inner ring; tonight's orrery turns round them
  for (let i = 0; i < 16; i++) {
    const t = -Math.PI / 2 + i * Math.PI / 8, L = r * (i % 4 === 0 ? 0.4 : i % 2 ? 0.2 : 0.3), w = r * (i % 4 === 0 ? 0.06 : 0.04);
    for (const side of [-1, 1]) {
      g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(t + side * Math.PI / 2) * w, cy + Math.sin(t + side * Math.PI / 2) * w); g.lineTo(cx + Math.cos(t) * L, cy + Math.sin(t) * L); g.closePath();
      if (side < 0 && i % 2 === 0) { g.fillStyle = gold(g, cx - r, cy - r, cx + r, cy + r); g.fill(); } else if (side < 0) { g.fillStyle = sep(0.5); g.fill(); }
      g.stroke();
    }
  }
  g.font = font('', k * 0.026); g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('N', cx, cy - r * 1.12);
  tonightOrrery(g, k, cx, cy, r, Date.now());
  g.restore();
  // the slingshots' medallions
  SLINGS.forEach((t, i) => {
    const mx = (t[0][0] + t[1][0] + t[2][0]) / 3 * k + (i ? 0.004 : -0.004) * k, my = (t[0][1] + t[1][1] + t[2][1]) / 3 * k, mr = 0.016 * k;
    g.fillStyle = PAPER; g.strokeStyle = INK; g.lineWidth = hair * 1.2; g.beginPath(); g.arc(mx, my, mr, 0, 7); g.fill(); g.stroke();
    if (i === 0) { g.beginPath(); g.arc(mx, my, mr * 0.6, 0, 7); g.moveTo(mx + mr * 0.85, my - mr * 0.1); g.arc(mx + mr * 0.25, my - mr * 0.1, mr * 0.55, 0, 7, true); g.fillStyle = gold(g, mx - mr, my - mr, mx + mr, my + mr); g.fill('evenodd'); g.stroke(); }
    else { for (let j = 0; j < 12; j++) { const an = j * Math.PI / 6; g.beginPath(); g.moveTo(mx + Math.cos(an) * mr * 0.4, my + Math.sin(an) * mr * 0.4); g.lineTo(mx + Math.cos(an) * mr * 0.8, my + Math.sin(an) * mr * 0.8); g.stroke(); } g.beginPath(); g.arc(mx, my, mr * 0.36, 0, 7); g.fillStyle = gold(g, mx - mr, my - mr, mx + mr, my + mr); g.fill(); g.stroke(); }
  });
}
// Under the arch: degree numerals on the scale and the chart's title set along the curve.
function arcOrnament(g, k, C, a) {
  const A = ARCH, hair = Math.max(0.8, k / 1100);
  g.save(); g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = font('', k * 0.016);
  for (let d = 0; d <= 180; d += 30) { const t = Math.PI + d / 180 * Math.PI, rx = A.rx - 0.044, ry = A.ry - 0.044; g.save(); g.translate((A.cx + Math.cos(t) * rx) * k, (A.cy + Math.sin(t) * ry) * k); g.rotate(t + Math.PI / 2); g.fillText(String(d), 0, 0); g.restore(); }
  const title = ((C && C.title) || 'Orrery').toUpperCase().split('').join(' ');
  g.font = font('', k * 0.022 * (0.8 + 0.2 * a)); g.globalAlpha = Math.min(1, 0.4 + a);
  const rx = A.rx - 0.075, ry = A.ry - 0.075, span = Math.min(0.75, title.length * 0.022 / rx);
  [...title].forEach((ch, i) => { const t = Math.PI * 1.5 + (i / Math.max(1, title.length - 1) - 0.5) * span * 2 * 0.5; g.save(); g.translate((A.cx + Math.cos(t) * rx) * k, (A.cy + Math.sin(t) * ry) * k); g.rotate(t + Math.PI / 2); g.fillText(ch, 0, 0); g.restore(); });
  g.restore();
  // a gilt hairline doubling the gilt rule round the page
  g.save(); g.strokeStyle = `rgba(160,114,28,${0.6 * a})`; g.lineWidth = hair; g.beginPath(); g.ellipse(A.cx * k, A.cy * k, (A.rx - 0.03) * k, (A.ry - 0.03) * k, 0, Math.PI, 2 * Math.PI); g.stroke(); g.restore();
}
// On the binding: gold tooling, a fillet following the arch, fleurons in the corners and a
// scale of declination down each side.
function bindingOrnament(g, k, a) {
  const A = ARCH, hair = Math.max(0.8, k / 1100), gl = `rgba(200,150,60,${0.55 + 0.35 * a})`;
  g.save(); g.strokeStyle = gl; g.fillStyle = gl; g.lineWidth = hair * 1.2;
  g.beginPath(); g.ellipse(A.cx * k, A.cy * k, (A.rx + 0.018) * k, (A.ry + 0.018) * k, 0, Math.PI * 1.06, Math.PI * 1.94); g.stroke();
  for (const sx of [1, -1]) {
    const x = (0.5 + sx * 0.43) * k, y = 0.2 * k, r = 0.018 * k;
    goldStar(g, x, y, r * 0.7, 8, hair * 0.6);
    g.strokeStyle = gl; g.beginPath(); g.moveTo(x, y + r); g.bezierCurveTo(x - sx * r * 1.5, y + r * 2.5, x + sx * r * 0.5, y + r * 3.5, x - sx * r * 0.3, y + r * 4.5); g.stroke();
    g.beginPath(); g.moveTo(x - sx * r, y); g.bezierCurveTo(x - sx * r * 2.5, y - r * 0.6, x - sx * r * 2.2, y + r * 1.4, x - sx * r * 3.2, y + r * 0.9); g.stroke();
  }
  // a declination scale down each side
  g.font = font('', k * 0.013); g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const xs of [0.02, 0.98]) for (let i = 0; i <= 80; i++) {
    const y = (A.cy + 0.02 + i * 0.02) * k; if (y > 2.04 * k) break;
    const l = i % 5 ? 0.006 : 0.012; g.beginPath(); g.moveTo((xs + (xs < 0.5 ? 0.012 : -0.012)) * k, y); g.lineTo((xs + (xs < 0.5 ? 0.012 - l : -0.012 + l)) * k, y); g.stroke();
    if (i % 10 === 5 && xs < 0.5) g.fillText(String(i * 2), 0.012 * k, y);
  }
  g.restore();
}
function cartouche(g, k, cx, cy) {
  const x = cx * k, y = cy * k, w = 0.44 * k, h = 0.14 * k, hair = Math.max(0.8, k / 1100);
  g.save(); g.strokeStyle = INK; g.fillStyle = 'rgba(243,232,204,.92)'; g.lineWidth = 1.6 * hair;
  g.beginPath(); g.ellipse(x, y, w / 2, h / 2, 0, 0, 7); g.fill(); g.stroke();
  g.lineWidth = 0.8 * hair; g.beginPath(); g.ellipse(x, y, w / 2 - 0.007 * k, h / 2 - 0.007 * k, 0, 0, 7); g.stroke();
  // scrolls at either end
  for (const s of [-1, 1]) {
    g.lineWidth = 1.2 * hair; g.beginPath(); g.moveTo(x + s * w / 2, y);
    g.bezierCurveTo(x + s * (w / 2 + 0.03 * k), y - 0.03 * k, x + s * (w / 2 + 0.01 * k), y - 0.05 * k, x + s * (w / 2 - 0.01 * k), y - h / 2 - 0.006 * k); g.stroke();
    g.beginPath(); g.arc(x + s * (w / 2 + 0.012 * k), y - 0.022 * k, 0.006 * k, 0, 7); g.stroke();
  }
  g.restore();
}

// The table: the cached page, then the rails and slingshots, their soft shadows following
// the phone's tilt (`lean`), so the inked parts stand a little off the paper.
// rubber: false leaves the slingshots' rubber off, for a table whose rubber is drawn each frame
// (it bows when struck: slingRubber)
export function drawTable(g, k, sky, lean = { x: 0, y: 0 }, chart = null, rubber = true) {
  g.drawImage(page(k, sky, chart), 0, 0);
  g.save(); tablePath(g, k); g.clip();
  const sh = [(0.004 + lean.x * 0.004) * k, (0.006 + lean.y * 0.004) * k];
  if (ORBIT_LOOK.lane === 'channel') laneChannel(g, k);
  rail(g, () => { g.beginPath(); for (const s of WALLS) { if (s.sling != null) continue; g.moveTo(s.x1 * k, s.y1 * k); g.lineTo(s.x2 * k, s.y2 * k); } }, k * 0.011, sh);
  // slingshots: hatched blocks with a heavy red-brown rubber edge
  SLINGS.forEach((t, i) => {
    g.save(); g.translate(sh[0], sh[1]); poly(g, t, k); g.fillStyle = sep(0.2); g.fill(); g.restore();
    poly(g, t, k); g.fillStyle = '#eadbb4'; g.fill();
    g.save(); poly(g, t, k); g.clip();
    g.strokeStyle = sep(0.55); g.lineWidth = Math.max(0.8, k / 1100);
    for (let d = -1; d < 3; d += 0.008) { g.beginPath(); g.moveTo(0, d * k); g.lineTo(k, (d - 1) * k); g.stroke(); }
    g.restore();
    poly(g, t, k); g.strokeStyle = INK; g.lineWidth = Math.max(1.5, k / 500) * (1 + STYLE.swell * 0.8); g.lineJoin = 'round'; g.stroke();
    if (rubber) slingRubber(g, k, i);
  });
  // the apron's cartouche, where the mission is written (with an apron, it sits on the plate)
  if (DRAIN_LOOK.apron === 'lip') apron(g, k); else cartouche(g, k, 0.458, 1.93);
  g.restore();
}
// The apron: a plate of parchment across the foot of the table, from wall to plunger lane,
// its top a brass lip like a horizon. Above the lip, a shadowed gap: where a lost ball sinks
// out of sight. The mission's cartouche sits on the plate.
function apron(g, k) {
  const y = DRAIN.lip, x0 = 0.046, x1 = LANE - 0.006, hair = Math.max(0.8, k / 1100);
  // the gap under the lip's edge
  const gr = g.createLinearGradient(0, (y - 0.03) * k, 0, y * k);
  gr.addColorStop(0, 'rgba(42,29,18,0)'); gr.addColorStop(1, 'rgba(42,29,18,.42)');
  g.fillStyle = gr; g.fillRect(x0 * k, (y - 0.03) * k, (x1 - x0) * k, 0.03 * k);
  // the plate
  const pg = g.createLinearGradient(0, y * k, 0, 2.06 * k);
  pg.addColorStop(0, '#e9dab3'); pg.addColorStop(0.12, '#f1e5c6'); pg.addColorStop(1, '#eadcb8');
  g.fillStyle = pg; g.fillRect(x0 * k, y * k, (x1 - x0) * k, (2.06 - y) * k);
  // engraved lines below the lip: the horizon's sea, fading down the plate
  g.strokeStyle = INK; g.lineCap = 'round';
  for (let i = 1; i <= 4; i++) {
    g.globalAlpha = 0.32 - i * 0.06; g.lineWidth = hair * 0.8; g.beginPath();
    const yy = (y + 0.006 + i * 0.0045) * k;
    for (let x = x0 + 0.01; x <= x1 - 0.01; x += 0.004) { const w = Math.sin(x * 140 + i * 1.7) * 0.0012 * k; x === x0 + 0.01 ? g.moveTo(x * k, yy + w) : g.lineTo(x * k, yy + w); }
    g.stroke();
  }
  g.globalAlpha = 1;
  // the lip itself: a gilt rail
  rail(g, () => { g.beginPath(); g.moveTo(x0 * k, y * k); g.lineTo(x1 * k, y * k); }, k * 0.012);
  cartouche(g, k, 0.458, 1.93);
}

// A slingshot's rubber, bowed by bow (table units, + out toward the play) at the point at
// (0 to 1 along it) where the ball struck.
export function slingRubber(g, k, i, bow = 0, at = 0.5) {
  const [a, , c] = SLINGS[i];
  g.lineWidth = k * 0.008; g.strokeStyle = '#7d2a1a'; g.lineCap = 'round';
  g.beginPath(); g.moveTo(a[0] * k, a[1] * k);
  if (Math.abs(bow) < 1e-4) g.lineTo(c[0] * k, c[1] * k);
  else {
    const [nx, ny] = slingOut(i), px = a[0] + (c[0] - a[0]) * at, py = a[1] + (c[1] - a[1]) * at;
    // a quadratic's middle reaches half way to its control point
    g.quadraticCurveTo((px + nx * bow * 2) * k, (py + ny * bow * 2) * k, c[0] * k, c[1] * k);
  }
  g.stroke();
}
// the outward face of a slingshot's rubber, toward the middle of the table
export function slingOut(i) {
  const [a, , c] = SLINGS[i], dx = c[0] - a[0], dy = c[1] - a[1], L = Math.hypot(dx, dy);
  const s = i === 0 ? 1 : -1;
  return [s * dy / L, -s * dx / L];
}

// ---------- the chart ----------

// The chart: every star engraved (lit ones in gold leaf over a dab of their color), each
// figure's lines dotted while it waits and inked in once drawn, with its name and a wash.
export function drawChart(g, k, n, lit, done, opts = {}) {
  const C = chartOf(n, opts.v || 2), hair = Math.max(0.8, k / 1100), thick = Math.max(1, k / 900);
  g.save();
  tablePath(g, k); g.clip();
  g.lineCap = 'round'; g.lineJoin = 'round';
  const R = mulberry(n * 7 + 3), path = S => { g.beginPath(); for (const [a, b] of S.lines) { g.moveTo(C.panes[a].x * k, C.panes[a].y * k); g.lineTo(C.panes[b].x * k, C.panes[b].y * k); } };
  // washes first: a figure drawn in is tinted, as a colorist tinted the figures in an atlas;
  // a lit star sits on a dab of its own color
  const fins = C.sections.map((_, s) => s).filter(s => done.includes(s)), litKeys = Object.keys(lit);
  if (fins.length || litKeys.length) lay(g, k, 4, s => {
    for (const sec of fins) for (const i of C.sections[sec].panes) blot(s, C.panes[i].x * k, C.panes[i].y * k, 0.05 * k, rgbOf(INKS[(C.sections[sec].col || 0) % 6]), 0.16, R, 2);
    for (const i of litKeys) { const q = C.panes[i]; if (q) blot(s, q.x * k, q.y * k, 0.022 * k, rgbOf(INKS[lit[i]] || INKS[3]), 0.22, R, 1); }
  }, 'source-over');
  C.sections.forEach((S, sec) => {
    const fin = done.includes(sec), asked = C.goal && C.goal.type === 'figures' && C.goal.secs.includes(sec);
    if (!fin && !asked && C.v !== 2) return;
    if (!fin && S.hidden) return;   // a hidden figure shows no dotted lines until it is drawn
    g.strokeStyle = fin ? INK : asked ? hexA(VERM, 0.75) : sep(0.45);
    g.lineWidth = (fin ? 1.8 : asked ? 1.3 : 1) * hair * thick;
    if (!fin) g.setLineDash([hair, (asked ? 4 : 5) * hair * thick]);
    if (fin && STYLE.swell > 0) {
      // a burin line: fine at each star, swelling between
      g.fillStyle = INK;
      for (const [a, b] of S.lines) taper(g, C.panes[a].x * k, C.panes[a].y * k, C.panes[b].x * k, C.panes[b].y * k, hair * 0.6, hair * thick * (1.6 + 2.6 * STYLE.swell));
    } else { path(S); g.stroke(); }
    g.setLineDash([]);
    if (fin && !opts.noNames) {
      const xs = S.panes.map(i => C.panes[i].x), ys = S.panes.map(i => C.panes[i].y);
      const x = Math.max(0.14, Math.min(0.78, xs.reduce((a, v) => a + v, 0) / xs.length)) * k, y = Math.min(1.6, Math.max(...ys) + 0.045) * k;
      // a real constellation is lettered in capitals, as atlases letter them; Orrery's own figures in italic
      const word = S.real ? S.name.replace(/^The /, '').toUpperCase().split('').join(String.fromCharCode(8202)) : S.name;
      g.font = S.real ? font('', k * 0.03) : font('italic', k * 0.034); g.textAlign = 'center'; g.textBaseline = 'alphabetic';
      g.lineWidth = k * 0.008; g.strokeStyle = 'rgba(239,226,194,.85)'; g.strokeText(word, x, y);
      g.fillStyle = S.real ? VERM : INK; g.fillText(word, x, y);
    }
  });
  // How near a ball must pass to light a star; near the end of a chart the reach grows and
  // the last few are ringed more firmly.
  const G = C.goalStars || C.panes.map((_, i) => i), nLit = G.filter(i => lit[i] != null).length, ringR = Math.max(0.012, starReach(nLit / G.length, false)), last = G.length - nLit <= 5;
  const half = opts.half || {};
  const seqSec = C.sections.find(S2 => S2.seq), next = seqSec ? seqSec.seq.find(j => lit[j] == null) : null;
  C.panes.forEach((q, i) => {
    if (lit[i] == null && (q.vary || q.nova) && !opts.still) return;      // drawn each frame (drawTwists)
    starMark(g, k, C, q, i, lit, { half, ringR, last, next, ring: true });
  });
  // the brightest stars named, small, as an atlas does
  if (STYLE.names > 0 && !opts.noNames) {
    const bright = C.panes.map((q, i) => [q, i]).filter(([q]) => !q.real && (q.mag > 0.86 || q.big)).sort((a, b) => b[0].mag - a[0].mag).slice(0, Math.round(3 + 5 * STYLE.names));
    g.font = font('italic', k * 0.019); g.textAlign = 'left'; g.textBaseline = 'middle';
    for (const [q, i] of bright) {
      const nm = STAR_NAMES[(C.n * 7 + i * 13) % STAR_NAMES.length], x = q.x * k + starSize(q) * k * 2.1, y = q.y * k + k * 0.012;
      g.lineWidth = k * 0.005; g.strokeStyle = 'rgba(239,226,194,.85)'; g.strokeText(nm, x, y); g.fillStyle = sep(0.9); g.fillText(nm, x, y);
    }
  }
  g.restore();
}
// One star as the chart shows it. Lit: a gilt star with a burst of engraved rays, clearly
// done. Not yet lit: a hollow ink star on bare paper (its reach ring round it when `ring`).
function starMark(g, k, C, q, i, lit, o) {
  const hair = Math.max(0.8, k / 1100), x = q.x * k, y = q.y * k, on = lit[i] != null, r = starSize(q) * k;
  const bright = q.big || (STYLE.spread > 0.4 && q.mag > 0.88);
  if (STYLE.spread > 0.4 && bright) { g.strokeStyle = sep(0.6); g.lineWidth = hair * 0.8; g.beginPath(); g.arc(x, y, r * 1.9, 0, 7); g.stroke(); }
  if (on) {
    const R0 = r * 1.75;
    g.strokeStyle = INK; g.lineWidth = hair * 0.9; g.lineCap = 'round'; g.beginPath();
    for (let j = 0; j < 12; j++) { const a = j * Math.PI / 6 + Math.PI / 12, l = j % 2 ? 1.25 : 1.6; g.moveTo(x + Math.cos(a) * R0 * 0.95, y + Math.sin(a) * R0 * 0.95); g.lineTo(x + Math.cos(a) * R0 * l, y + Math.sin(a) * R0 * l); }
    g.stroke();
    goldStar(g, x, y, R0, bright ? 8 : 6, hair * 1.2);
    return;
  }
  if (q.ord != null) {
    // join the dots: small numbers, the next one ringed in red
    g.font = font('', k * 0.03); g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillStyle = i === o.next ? VERM : INK; g.fillText(String(q.ord + 1), x + k * 0.014, y - k * 0.014);
    if (i === o.next) { g.strokeStyle = VERM; g.lineWidth = 1.4 * hair; g.beginPath(); g.arc(x, y, k * 0.02, 0, 7); g.stroke(); }
  }
  if (o.ring) {
    g.strokeStyle = o.last ? sep(0.55) : sep(0.16); g.lineWidth = hair; g.setLineDash(o.last ? [] : [hair, 3 * hair]);
    g.beginPath(); g.arc(x, y, k * o.ringR * (q.big ? 1.5 : 1), 0, 7); g.stroke(); g.setLineDash([]);
  }
  if (q.dbl) {
    // a double star: two points; the first pass lights one of them
    const d = k * 0.008;
    engravedStar(g, x - d, y, r * 0.8); g.strokeStyle = sep(0.85); g.lineWidth = hair; g.stroke();
    if (o.half && o.half[i] != null) goldStar(g, x + d, y, r, 6, hair); else { engravedStar(g, x + d, y, r * 0.8); g.stroke(); }
    return;
  }
  if (q.gold) { g.strokeStyle = '#a0721c'; g.lineWidth = 1.6 * hair; g.beginPath(); g.arc(x, y, k * 0.017 * (q.big ? 1.5 : 1), 0, 7); g.stroke(); }
  engravedStar(g, x, y, r, q.big ? 8 : 6);
  g.fillStyle = 'rgba(246,238,216,.95)'; g.fill();
  g.strokeStyle = sep(0.85); g.lineWidth = hair * 1.1; g.stroke();
}

// A star's engraved size: brighter stars much larger when the spread is wide, as atlases show magnitude.
const starSize = q => { const m = Math.max(0, Math.min(1, (q.mag - 0.55) / 0.4)); return q.big ? 0.016 + 0.006 * STYLE.spread : (0.0085 + q.mag * 0.004) * (1 - STYLE.spread) + (0.0045 + m * m * 0.013) * STYLE.spread; };
// Invented star names (none borrowed from a real catalog), for the brightest on each chart.
const STAR_NAMES = ['Alder', 'Brennan', 'Caldra', 'Dovemere', 'Elsin', 'Farrow', 'Galen', 'Hollis', 'Isolde', 'Jessamy', 'Kestrel', 'Lanthe', 'Merrow', 'Nell', 'Orrin', 'Pell', 'Quill', 'Rowan', 'Sabra', 'Tamsin', 'Ulla', 'Vesper', 'Wren', 'Yarrow'];
// A tapered stroke from (ax,ay) to (bx,by): w0 at the ends, w1 at the middle.
function taper(g, ax, ay, bx, by, w0, w1) {
  const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, mx = (ax + bx) / 2, my = (ay + by) / 2;
  g.beginPath(); g.moveTo(ax + nx * w0 / 2, ay + ny * w0 / 2);
  g.quadraticCurveTo(mx + nx * w1, my + ny * w1, bx + nx * w0 / 2, by + ny * w0 / 2);
  g.lineTo(bx - nx * w0 / 2, by - ny * w0 / 2);
  g.quadraticCurveTo(mx - nx * w1, my - ny * w1, ax - nx * w0 / 2, ay - ny * w0 / 2); g.closePath(); g.fill();
}

// What moves on a chart each frame: variable stars breathing, and the nova waiting to burst.
export function drawTwists(g, k, S, t, still) {
  const C = chartOf(S.win);
  if (C.twist !== 'variable' && C.twist !== 'nova') return;
  const hair = Math.max(0.8, k / 1100);
  C.panes.forEach((q, i) => {
    if (S.lit[i] != null) return;
    const x = q.x * k, y = q.y * k;
    if (q.vary) {
      const b = still ? 1 : 0.5 + 0.5 * Math.sin(t * 2 * Math.PI / q.vary[0] + q.vary[1]), on = still || varOn(q, t);
      const r = k * (0.006 + 0.008 * b);
      g.strokeStyle = sep(0.3 + 0.5 * b); g.lineWidth = hair;
      for (let a = 0; a < 8; a++) { const an = a * Math.PI / 4, l = r * (a % 2 ? 1.7 : 2.4); g.beginPath(); g.moveTo(x + Math.cos(an) * r * 1.1, y + Math.sin(an) * r * 1.1); g.lineTo(x + Math.cos(an) * l, y + Math.sin(an) * l); g.stroke(); }
      engravedStar(g, x, y, r); g.fillStyle = on ? gold(g, x - r, y - r, x + r, y + r) : 'rgba(243,232,204,.8)'; g.fill(); g.strokeStyle = INK; g.stroke();
      if (on) { g.strokeStyle = sep(0.3 + 0.3 * b); g.beginPath(); g.arc(x, y, k * 0.026, 0, 7); g.stroke(); }
    } else if (q.nova) {
      const p = still ? 0.6 : 0.5 + 0.5 * Math.sin(t * 2.4), r = k * (0.02 + 0.005 * p);
      g.strokeStyle = hexA(VERM, 0.35 + 0.25 * p); g.lineWidth = 1.2 * hair; g.setLineDash([k / 120, k / 90]);
      g.beginPath(); g.arc(x, y, NOVA_R * k, 0, 7); g.stroke(); g.setLineDash([]);
      g.strokeStyle = INK; g.lineWidth = hair;
      for (let a = 0; a < 16; a++) {
        const an = a * Math.PI / 8 + (still ? 0 : t * 0.2), l = r * (a % 2 ? 1.7 : 2.6);
        g.beginPath();
        if (a % 2) { g.moveTo(x + Math.cos(an) * r * 0.7, y + Math.sin(an) * r * 0.7); g.lineTo(x + Math.cos(an) * l, y + Math.sin(an) * l); }
        else for (let j = 0; j <= 8; j++) { const rr = r * 0.7 + (l - r * 0.7) * j / 8, w = Math.sin(j * 1.1) * r * 0.08; g[j ? 'lineTo' : 'moveTo'](x + Math.cos(an) * rr - Math.sin(an) * w, y + Math.sin(an) * rr + Math.cos(an) * w); }
        g.stroke();
      }
      goldStar(g, x, y, r * 0.8, 8, hair);
    }
  });
}

// A chart's finish, in its own way: e runs 0 to 1 over the finish. The chart's own shape
// blooms in a wash, and each figure is laid in gold leaf in turn.
export function drawFinish(g, k, C, e) {
  const sh = C.shape || {}, col = washOf(C), fade = Math.min(1, e * 4, (1 - e) * 3);
  g.save(); tablePath(g, k); g.clip();
  const blob = (x, y, r, a, c = col) => { const gl = g.createRadialGradient(x * k, y * k, 0, x * k, y * k, r * k); gl.addColorStop(0, `rgba(${c},${a})`); gl.addColorStop(1, `rgba(${c},0)`); g.fillStyle = gl; g.beginPath(); g.arc(x * k, y * k, r * k, 0, 7); g.fill(); };
  if (sh.kind === 'band') { const f = e * 1.3 - 0.15; blob(sh.a[0] + (sh.b[0] - sh.a[0]) * f, sh.a[1] + (sh.b[1] - sh.a[1]) * f, 0.3, 0.3 * fade); }
  else if (sh.kind === 'spiral') { for (let j = 0; j < 2; j++) for (let i = 0; i < 24; i++) { const f = i / 24, r = 0.12 + f * 0.56, a = sh.a0 + j * Math.PI + sh.turn * (f * 4.2 + e * 3); blob(SUN.x + Math.cos(a) * r * 0.85, SUN.y + Math.sin(a) * r * 1.35, 0.07, 0.18 * fade * (1 - f * 0.5)); } }
  else if (sh.kind === 'clusters') { sh.at.forEach(([x, y], i) => { const r = 0.05 + e * 0.35; g.strokeStyle = hexA(INK, 0.6 * (1 - e)); g.lineWidth = Math.max(1, k / 500); g.beginPath(); g.ellipse(x * k, y * k, r * k, r * 1.2 * k, 0, 0, 7); g.stroke(); blob(x, y, 0.15, 0.22 * fade, rgbOf(INKS[(i + 2) % 6])); }); }
  else if (sh.kind === 'giants') { const [x, y] = sh.moon; blob(x, y, 0.45, 0.25 * fade, '230,190,110'); }
  else { for (let i = 0; i <= 40; i++) { const x = 0.06 + i / 40 * 0.82, w = Math.max(0, 1 - Math.abs(i / 40 - e * 1.2 + 0.1) * 4); blob(x, 0.32 + Math.sin(i * 0.4) * 0.05, 0.12, 0.2 * w * fade, i % 2 ? col : '110,170,140'); } }
  g.lineCap = 'round'; g.lineJoin = 'round';
  C.sections.forEach((S2, i) => {
    const w = Math.max(0, 1 - Math.abs(e * (C.sections.length + 1) - i - 0.5));
    if (!w || S2.hidden) return;
    const path = () => { g.beginPath(); for (const [a, b] of S2.lines) { g.moveTo(C.panes[a].x * k, C.panes[a].y * k); g.lineTo(C.panes[b].x * k, C.panes[b].y * k); } };
    g.globalAlpha = Math.min(1, w * 1.5);
    path(); g.strokeStyle = INK; g.lineWidth = k * 0.011 * w + 1; g.stroke();
    path(); g.strokeStyle = gold(g, 0, 0, k, 2 * k); g.lineWidth = k * 0.007 * w; g.stroke();
    g.globalAlpha = 1;
  });
  g.restore();
}

// The kickback: a crescent moon at the foot of the left outlane, in gold leaf while it is lit,
// over a brass kicker bar that snaps up when it fires (kicked: seconds since). Unlit, a small
// note under it says what lights it again.
function kickback(g, k, on, t, still, kicked = 9, moons = true) {
  const x = (0.04 + OUT_L) / 2 * k, y = 1.8 * k, r = (OUT_L - 0.04) * 0.36 * k, hair = Math.max(0.8, k / 1100);
  const up = still || kicked > 0.25 ? 0 : kicked < 0.04 ? kicked / 0.04 : 1 - (kicked - 0.04) / 0.21;
  const bw = (OUT_L - 0.04 - 0.012) * k, by = ((DRAIN_LOOK.apron === 'lip' ? DRAIN.lip - 0.021 : 1.845) - 0.03 * up) * k, bh = 0.012 * k;
  g.fillStyle = gold(g, x - bw / 2, by, x + bw / 2, by + bh); g.fillRect(x - bw / 2, by, bw, bh);
  g.strokeStyle = INK; g.lineWidth = hair; g.strokeRect(x - bw / 2, by, bw, bh);
  if (kicked < 0.5 && !still) { const f = 1 - kicked / 0.5; g.fillStyle = `rgba(255,214,120,${0.55 * f})`; g.beginPath(); g.arc(x, y, r * (1.6 + f), 0, 7); g.fill(); }
  if (!on) {
    // under the left inlane, where nothing rolls
    g.save(); g.fillStyle = sep(0.65); g.textAlign = 'left'; g.textBaseline = 'middle'; g.font = font('italic', k * 0.018);
    g.fillText('Kickback:', (OUT_L + 0.012) * k, 1.79 * k); g.fillText(moons ? 'clear the moons' : 'draw a figure', (OUT_L + 0.012) * k, 1.815 * k); g.restore();
  }
  const shape = () => { g.beginPath(); g.arc(x, y, r, 0, 7); g.moveTo(x + r * 1.3, y - r * 0.2); g.arc(x + r * 0.45, y - r * 0.2, r * 0.85, 0, 7, true); };
  if (on) {
    const p = still ? 0.6 : 0.5 + 0.5 * Math.sin(t * 3);
    g.strokeStyle = hexA(VERM, 0.3 + 0.4 * p); g.lineWidth = 1.4 * hair; g.beginPath(); g.arc(x, y, r * (1.5 + 0.2 * p), 0, 7); g.stroke();
    shape(); g.fillStyle = gold(g, x - r, y - r, x + r, y + r); g.fill('evenodd');
  }
  shape(); g.strokeStyle = on ? INK : sep(0.45); g.lineWidth = 1.2 * hair; g.stroke();
}

// The ball's path over a finished chart: fine ink where it rolled, its color where it shone.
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
      g.strokeStyle = lit ? hexA(INKS[p[2]] || INKS[0], alpha * 0.8) : sep(alpha * 0.3);
      g.lineWidth = Math.max(0.6, k * (lit ? 0.0028 : 0.0014));
      g.beginPath(); g.moveTo(prev[0] * k, prev[1] * k); g.lineTo(p[0] * k, p[1] * k); g.stroke();
    }
    prev = p;
  }
  g.restore();
}

// ---------- the orrery ----------

// The planets, by look, hatched and hand-tinted. Saturn, Neptune and Mars sail the first leg.
const LOOKS = {
  saturn: '#d9a050', neptune: '#6f98cc', mars: '#cc7a72', jupiter: '#cf9a66', venus: '#e6c27a', mercury: '#a8a296',
  uranus: '#7cc4bc', earth: '#5f92c8', pluto: '#c4a490', ceres: '#a09484', io: '#dcb448', titan: '#d4924a', vesta: '#b4aa9a',
};
const BANDS = { saturn: [-0.4, -0.1, 0.25], neptune: [-0.5, 0, 0.45], jupiter: [-0.55, -0.25, 0.1, 0.45], uranus: [-0.3, 0.3] };
// Each planet is engraved once at its size and kept, so a frame only stamps it.
const SPRITES = new Map();
function planetSprite(look, r) {
  const key = look + '|' + Math.round(r) + '|' + PLANET_LOOK.rings;
  if (SPRITES.has(key)) return SPRITES.get(key);
  const W = r * 4, H = r * 3, cv = canvas(W, H), g = cv.getContext('2d'), x = cv.width / 2, y = cv.height / 2;
  const ring = look === 'saturn' ? -0.35 : look === 'uranus' ? 1.25 : null, lw = Math.max(1.2, r / 30);
  // tucked, the ring reaches only a little past the globe, about where a ball meets it
  const RX = PLANET_LOOK.rings === 'tucked' ? 1.22 : 1.75, RY = PLANET_LOOK.rings === 'tucked' ? 0.34 : 0.42;
  if (ring != null) { g.strokeStyle = INK; g.lineWidth = lw; g.beginPath(); g.ellipse(x, y, r * RX, r * RY, ring, Math.PI, 2 * Math.PI); g.stroke(); }
  hatchSphere(g, x, y, r, LOOKS[look] || LOOKS.saturn, {
    bands: BANDS[look], alpha: 0.55,
    extra: m => {
      if (look === 'jupiter') { m.fillStyle = 'rgba(176,74,50,.5)'; m.beginPath(); m.ellipse(x + r * 0.3, y + r * 0.3, r * 0.22, r * 0.13, 0, 0, 7); m.fill(); m.strokeStyle = INK; m.lineWidth = lw * 0.6; m.stroke(); }
      if (look === 'earth') { m.fillStyle = 'rgba(100,150,90,.55)'; for (const [dx, dy, rr] of [[-0.3, -0.2, 0.35], [0.35, 0.3, 0.28], [0.1, -0.55, 0.2]]) { m.beginPath(); m.arc(x + dx * r, y + dy * r, rr * r, 0, 7); m.fill(); m.strokeStyle = sep(0.6); m.lineWidth = lw * 0.5; m.stroke(); } }
      if (look === 'mercury' || look === 'ceres' || look === 'pluto') { m.strokeStyle = INK; m.lineWidth = lw * 0.6; for (const [dx, dy, rr] of [[-0.35, 0.1, 0.18], [0.3, -0.3, 0.14], [0.2, 0.45, 0.12], [-0.1, -0.5, 0.1]]) { m.beginPath(); m.arc(x + dx * r, y + dy * r, rr * r, 0, 7); m.stroke(); } }
      if (look === 'vesta') {
        // Vesta: a grey world with one great crater near its south pole, ringed by a scarp
        m.fillStyle = sep(0.25); m.beginPath(); m.ellipse(x + r * 0.1, y + r * 0.45, r * 0.5, r * 0.3, 0.2, 0, 7); m.fill();
        m.strokeStyle = INK; m.lineWidth = lw * 0.8; m.stroke(); m.beginPath(); m.arc(x + r * 0.1, y + r * 0.45, r * 0.1, 0, 7); m.stroke();
        for (const [dx, dy, rr] of [[-0.4, -0.2, 0.12], [0.35, -0.35, 0.1], [-0.1, -0.55, 0.08]]) { m.beginPath(); m.arc(x + dx * r, y + dy * r, rr * r, 0, 7); m.stroke(); }
      }
      if (look === 'pluto') { m.fillStyle = 'rgba(250,244,230,.7)'; m.beginPath(); m.ellipse(x + r * 0.15, y + r * 0.25, r * 0.4, r * 0.32, 0.3, 0, 7); m.fill(); }
      if (look === 'io') { m.fillStyle = 'rgba(170,70,20,.55)'; for (const [dx, dy] of [[-0.3, -0.1], [0.25, 0.3], [0.35, -0.4], [-0.1, 0.5]]) { m.beginPath(); m.arc(x + dx * r, y + dy * r, r * 0.1, 0, 7); m.fill(); } }
      if (look === 'venus' || look === 'titan') { m.strokeStyle = sep(0.5); m.lineWidth = lw * 0.7; for (const d of [-0.4, 0.1, 0.5]) { m.beginPath(); m.moveTo(x - r, y + d * r); m.bezierCurveTo(x - r * 0.3, y + (d - 0.3) * r, x + r * 0.3, y + (d + 0.3) * r, x + r, y + d * r); m.stroke(); } }
    },
  });
  if (ring != null) { g.strokeStyle = INK; g.lineWidth = lw * 1.2; g.beginPath(); g.ellipse(x, y, r * RX, r * RY, ring, 0, Math.PI); g.stroke(); g.lineWidth = lw * 0.6; g.beginPath(); g.ellipse(x, y, r * RX * 0.86, r * RY * 0.79, ring, 0, Math.PI); g.stroke(); }
  SPRITES.set(key, cv);
  return cv;
}
function planet(g, look, x, y, r, flash, t) {
  const L = PLANET_LOOK, ringOut = L.hit === 'ring' && flash > 0;
  // struck (refined): the globe swells a touch and a warm light comes up behind it
  if (ringOut) {
    const gl = g.createRadialGradient(x, y, r * 0.8, x, y, r * 1.9);
    gl.addColorStop(0, `rgba(246,221,140,${0.5 * flash})`); gl.addColorStop(1, 'rgba(246,221,140,0)');
    g.fillStyle = gl; g.beginPath(); g.arc(x, y, r * 1.9, 0, 7); g.fill();
  }
  const sw = ringOut ? 1 + 0.07 * flash : 1, sp = planetSprite(look, r);
  g.drawImage(sp, x - sp.width * sw / 2, y - sp.height * sw / 2, sp.width * sw, sp.height * sw);
  if (look === 'mars' || look === 'earth') {
    const a = t * 0.9, mr = r * 0.22;
    // tucked, the moon crosses the planet's face and is hidden while it goes round behind
    const tucked = L.rings === 'tucked', mx = x + Math.cos(a) * r * (tucked ? 0.62 : 1.5), my = y + Math.sin(a) * r * (tucked ? 0.3 : 0.6);
    if (!tucked || Math.sin(a) > -0.15) {
      g.fillStyle = PAPER; g.beginPath(); g.arc(mx, my, mr, 0, 7); g.fill();
      g.fillStyle = sep(0.5); g.beginPath(); g.arc(mx, my, mr, Math.PI * 0.3, Math.PI * 1.3); g.fill();
      g.strokeStyle = INK; g.lineWidth = Math.max(1, r / 40); g.beginPath(); g.arc(mx, my, mr, 0, 7); g.stroke();
    }
  }
  if (flash > 0 && L.hit === 'ring') {
    // a gilt rim round the globe, and an inked ring going out from it as the strike fades
    g.strokeStyle = gold(g, x - r, y - r, x + r, y + r); g.lineWidth = Math.max(1.5, r * 0.11 * flash); g.beginPath(); g.arc(x, y, r * sw, 0, 7); g.stroke();
    g.strokeStyle = hexA(INK, 0.7 * flash); g.lineWidth = Math.max(1, r / 28); g.beginPath(); g.arc(x, y, r * (1.12 + 0.55 * (1 - flash)), 0, 7); g.stroke();
  } else if (flash > 0) {
    // struck: the paper shows through bright, and short ink rays stand out round it
    g.fillStyle = `rgba(250,244,226,${flash * 0.55})`; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    g.strokeStyle = hexA(INK, Math.min(1, flash)); g.lineWidth = Math.max(1, r / 30);
    for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, r0 = r * 1.12, r1 = r * (1.2 + flash * (i % 2 ? 0.2 : 0.38)); g.beginPath(); g.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0); g.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1); g.stroke(); }
  }
}
// The orbiting moon: a small moon on a fine brass arm round its planet (or round the whole
// orrery), its path dotted faintly. Its gilt face waxes a phase with each moonshot; full, it
// glows and its light falls on the planets (moonlight).
function orbitingMoon(g, k, S, t, still) {
  const M = moonAt(S), H = MOON.host === 'sun' ? SUN : planetAt(S, MOON.host), hair = Math.max(0.8, k / 1100);
  const x = M.x * k, y = M.y * k, r = M.r * k, hx = H.x * k, hy = H.y * k, lit = moonlit(S), hit = S.moonAt != null ? S.t - S.moonAt : 9;
  const left = lit ? S.moonUntil - S.t : 0, blink = lit && left < 3 && !still ? (Math.sin(S.t * 12) > 0 ? 1 : 0.4) : 1;
  g.save();
  // its path
  g.setLineDash([hair * 1.2, hair * 3.5]); g.strokeStyle = hexA(INK, 0.3); g.lineWidth = hair;
  g.beginPath(); g.arc(hx, hy, MOON.orbit * k, 0, 7); g.stroke(); g.setLineDash([]);
  // moonlight: a pale glow on each planet
  if (lit) for (let i = 0; i < 3; i++) { const P = planetAt(S, i), px = P.x * k, py = P.y * k, pr = P.r * k, gl = g.createRadialGradient(px, py, pr * 0.95, px, py, pr * 1.9);
    gl.addColorStop(0, `rgba(150,175,215,${0.6 * blink})`); gl.addColorStop(1, 'rgba(150,175,215,0)'); g.fillStyle = gl; g.beginPath(); g.arc(px, py, pr * 1.9, 0, 7); g.fill();
    g.strokeStyle = `rgba(95,120,165,${0.8 * blink})`; g.lineWidth = hair * 1.6; g.setLineDash([hair * 3, hair * 3]); g.lineDashOffset = still ? 0 : -S.t * 20 * hair; g.beginPath(); g.arc(px, py, pr * 1.25, 0, 7); g.stroke(); g.setLineDash([]); g.lineDashOffset = 0; }
  // the arm
  const d = Math.hypot(x - hx, y - hy) || 1, h0 = MOON.host === 'sun' ? 0.03 * k : planetAt(S, MOON.host).r * k * 0.9;
  g.lineCap = 'round'; g.strokeStyle = INK; g.lineWidth = 0.004 * k; g.beginPath(); g.moveTo(hx + (x - hx) / d * h0, hy + (y - hy) / d * h0); g.lineTo(x - (x - hx) / d * r, y - (y - hy) / d * r); g.stroke();
  g.strokeStyle = '#e7d3a1'; g.lineWidth = 0.0018 * k; g.stroke();
  // its glow when full
  if (lit) { const gl = g.createRadialGradient(x, y, r, x, y, r * 3.4); gl.addColorStop(0, `rgba(170,190,225,${0.7 * blink})`); gl.addColorStop(1, 'rgba(170,190,225,0)'); g.fillStyle = gl; g.beginPath(); g.arc(x, y, r * 3.4, 0, 7); g.fill();
    g.strokeStyle = `rgba(200,150,42,${0.9 * blink})`; g.lineWidth = hair * 2.4; const sp = still ? 0 : S.t * 0.6;
    for (let i = 0; i < 12; i++) { const a = sp + i * Math.PI / 6, r0 = r * 1.3, r1 = r * (i % 2 ? 1.8 : 2.3); g.beginPath(); g.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0); g.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1); g.stroke(); } }
  // the face: dark, with its lit part in gold leaf
  g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = '#3b2c1c'; g.fill();
  const ph = lit ? 0.5 : 0.5 * Math.min(1, (S.moonPh || 0) / MOON.phases);
  if (ph > 0.01) { moonLit(g, x, y, r * 0.98, ph); g.fillStyle = gold(g, x - r, y - r, x + r, y + r); g.fill(); }
  g.beginPath(); g.arc(x, y, r, 0, 7); g.strokeStyle = INK; g.lineWidth = hair * 1.3; g.stroke();
  // a moonshot: a gilt ring rings out
  if (hit < 0.6 && !still) { const e = hit / 0.6; g.globalAlpha = 0.8 * (1 - e); g.strokeStyle = '#c8962a'; g.lineWidth = hair * 2.5; g.beginPath(); g.arc(x, y, r * (1.3 + 2.5 * e), 0, 7); g.stroke(); g.globalAlpha = 1; }
  g.restore();
}
// The planets' brass arms, from the hub out to each globe, with their shadow. Refined, they're
// drawn after the balls: raised arms the ball runs under.
function planetArms(g, k, S, lean, align) {
  const sx = SUN.x * k, sy = SUN.y * k, Ps = [0, 1, 2].map(i => planetAt(S, i)), r1 = 0.03 * k;
  const sh = [(0.005 + lean.x * 0.004) * k, (0.008 + lean.y * 0.004) * k];
  const arms = () => { g.beginPath(); for (const P of Ps) { const dx = P.x * k - sx, dy = P.y * k - sy, d = Math.hypot(dx, dy), e = (d - P.r * k * 0.9) / d, s0 = r1 / d; g.moveTo(sx + dx * s0, sy + dy * s0); g.lineTo(sx + dx * e, sy + dy * e); } };
  g.save(); g.lineCap = 'round';
  g.save(); g.translate(sh[0] * 1.6, sh[1] * 1.6); arms(); g.strokeStyle = sep(0.22); g.lineWidth = 0.009 * k; g.stroke(); g.restore();
  arms(); g.strokeStyle = INK; g.lineWidth = 0.0065 * k; g.stroke();
  arms(); g.strokeStyle = align ? '#e0b44c' : '#e7d3a1'; g.lineWidth = 0.003 * k; g.stroke();
  g.restore();
}

// The working orrery: inked arms from the sun carry the planets round; a gilt wheel at the
// hub. When the sun takes a shot (to start a mission, a mission's step, the Grand Alignment)
// rays turn round it; studs by the hub count the missions toward the Alignment. A step
// that asks for the planets rings them in gilt. In the Grand Alignment the arms are gilded
// and the moon covers the sun.
function orrery(g, k, S, fx, lean, t, still) {
  const sx = SUN.x * k, sy = SUN.y * k, Ps = [0, 1, 2].map(i => planetAt(S, i)), M = S.ms || {}, hair = Math.max(0.8, k / 1100);
  const align = S.align === 'on', sh = [(0.005 + lean.x * 0.004) * k, (0.008 + lean.y * 0.004) * k];
  const arms = () => { g.beginPath(); for (const P of Ps) { g.moveTo(sx, sy); g.lineTo(P.x * k, P.y * k); } };
  g.lineCap = 'round';
  if (PLANET_LOOK.paths) {
    // each planet's orbit, engraved faintly round the sun, so you can see where it is going
    g.save(); g.strokeStyle = hexA(INK, 0.28); g.lineWidth = hair; g.setLineDash([hair * 1.5, hair * 4]);
    for (const A of ARMS) { g.beginPath(); g.arc(sx, sy, A.r * PLANET_FEEL.arm * k, 0, 7); g.stroke(); }
    g.restore();
  }
  if (PLANET_LOOK.arms !== 'over') {
    g.save(); g.translate(sh[0], sh[1]); arms(); g.strokeStyle = sep(0.2); g.lineWidth = 0.009 * k; g.stroke(); g.restore();
    arms(); g.strokeStyle = INK; g.lineWidth = 0.0065 * k; g.stroke();
    arms(); g.strokeStyle = align ? '#e0b44c' : '#e7d3a1'; g.lineWidth = 0.003 * k; g.stroke();
  }
  if (SUN_LOOK.rays === 'light') sunRays(g, k, S, t, still);
  if (!SUN_LOOK.over) sunHub(g, k, S, t, still);
  // the sun calling for a shot: rays turning round it (red for the Alignment)
  if (SUN_LOOK.rays === 'page' && !align && sunOpen(S)) {
    const pulse = still ? 0.7 : 0.5 + 0.5 * Math.sin(t * 4), turn = still ? 0 : t * 0.6, red = S.align === 'lit';
    g.save(); g.translate(sx, sy); g.rotate(turn);
    for (let j = 0; j < 12; j++) {
      const a = j * Math.PI / 6, r0 = 0.052 * k, r1 = (0.07 + (j % 2 ? 0 : 0.012) + 0.006 * pulse) * k;
      g.beginPath(); g.moveTo(Math.cos(a - 0.09) * r0, Math.sin(a - 0.09) * r0); g.lineTo(Math.cos(a) * r1, Math.sin(a) * r1); g.lineTo(Math.cos(a + 0.09) * r0, Math.sin(a + 0.09) * r0); g.closePath();
      g.fillStyle = red ? hexA(VERM, 0.5 + 0.4 * pulse) : gold(g, -r1, -r1, r1, r1); g.fill(); g.strokeStyle = INK; g.lineWidth = hair; g.stroke();
    }
    g.restore();
  }
  const looks = missionsOf(S).map(m => m.look);
  Ps.forEach((P, i) => {
    const x = P.x * k, y = P.y * k, r = P.r * k;
    g.fillStyle = sep(0.18); g.beginPath(); g.arc(x + (0.007 + lean.x * 0.005) * k, y + (0.011 + lean.y * 0.005) * k, r, 0, 7); g.fill();
    const step = M.on && M.on.steps[M.on.k], ask = !!step && step.ev === 'bumper';
    planet(g, looks[i], x, y, r, still ? 0 : fx.flash[i] || 0, t);
    if (ask || align) {
      const turn = still ? 0 : t * 0.8, pulse = still ? 0.6 : 0.5 + 0.5 * Math.sin(t * 4);
      g.save(); g.translate(x, y); g.rotate(turn);
      g.setLineDash([0.012 * k, 0.008 * k]); g.lineCap = 'butt';
      g.strokeStyle = INK; g.lineWidth = 0.008 * k; g.beginPath(); g.arc(0, 0, r * 1.32, 0, 7); g.stroke();
      g.strokeStyle = gold(g, -r, -r, r, r); g.lineWidth = 0.005 * k; g.stroke();
      g.restore(); g.setLineDash([]); g.lineCap = 'round';
      g.strokeStyle = hexA(INK, 0.25 + 0.35 * pulse); g.lineWidth = hair; g.beginPath(); g.arc(x, y, r * (1.48 + 0.06 * pulse), 0, 7); g.stroke();
    }
  });
}
// The hub, the sun on it and the studs that count the missions toward the Alignment. With
// SUN_LOOK.over it is drawn over the balls (the hub stands up with the arms), and a ball the
// sun has taken in is under it: the sun flares while it holds one.
function sunHub(g, k, S, t, still) {
  const sx = SUN.x * k, sy = SUN.y * k, M = S.ms || {}, hair = Math.max(0.8, k / 1100), align = S.align === 'on';
  const held = S.balls.find(b => b.on === 'sun'), since = held ? S.t - (held.caught == null ? S.t : held.caught) : 9;
  const L = SUN_LOOK, open = L.rays === 'light' && !align && sunOpen(S);
  g.save();
  if (L.over) { g.fillStyle = sep(0.2); g.beginPath(); g.arc(sx + 0.006 * k, sy + 0.009 * k, 0.033 * k, 0, 7); g.fill(); }
  // the hub: a gilt toothed wheel turning with the arms
  const teeth = 14, r0 = 0.026 * k, r1 = 0.032 * k, a0 = S.turn || 0;
  g.beginPath();
  for (let i = 0; i < teeth * 2; i++) { const a = a0 + i * Math.PI / teeth, r = i % 2 ? r0 : r1; g[i ? 'lineTo' : 'moveTo'](sx + Math.cos(a) * r, sy + Math.sin(a) * r); }
  g.closePath(); g.fillStyle = gold(g, sx - r1, sy - r1, sx + r1, sy + r1); g.fill(); g.strokeStyle = INK; g.lineWidth = 1.2 * hair; g.lineJoin = 'round'; g.stroke();
  const eclipse = align || (isDaily(S.win) && (chartOf(S.win).night || {}).kind === 'eclipse');   // a total eclipse of the sun on its real day
  const dark = L.rays === 'light' && !eclipse && !open && !held && S.align !== 'lit';
  sunDisc(g, sx, sy, 0.02 * k * (held && !still ? 1 + 0.15 * Math.max(0, 1 - since / 0.9) : 1), eclipse, hair, dark);
  // a ball taken in: a ring of light goes out from the sun
  if (held && !still) {
    const f = Math.min(1, since / 0.7), rr = (0.03 + 0.07 * f) * k;
    g.strokeStyle = `rgba(214,160,40,${0.85 * (1 - f)})`; g.lineWidth = 0.006 * k * (1 - f) + hair; g.beginPath(); g.arc(sx, sy, rr, 0, 7); g.stroke();
  }
  // the missions done toward the Alignment
  for (let j = 0; j < MISSIONS_TO_ALIGN; j++) {
    const a = -Math.PI / 2 + (j - 1) * 0.5, x = sx + Math.cos(a) * 0.043 * k, y = sy + Math.sin(a) * 0.043 * k, done = (M.count || 0) > j || align || S.align === 'lit';
    if (L.studs === 'sockets') {
      const r = 0.0078 * k;
      g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = done ? '#f1e2b6' : '#5a4020'; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.1 * hair; g.stroke();
      if (done) { engravedStar(g, x, y, r * 0.85, 5); g.fillStyle = S.align === 'lit' ? VERM : gold(g, x - r, y - r, x + r, y + r); g.fill(); g.lineWidth = 0.7 * hair; g.stroke(); }
      else { g.beginPath(); g.arc(x, y, r * 0.45, 0, 7); g.strokeStyle = 'rgba(241,226,182,.45)'; g.lineWidth = 0.7 * hair; g.stroke(); }
    } else {
      const r = 0.0065 * k;
      g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = done ? gold(g, x - r, y - r, x + r, y + r) : PAPER; g.fill();
      g.strokeStyle = INK; g.lineWidth = hair; g.stroke();
    }
  }
  g.restore();
}
// The sun's own rays (SUN_LOOK.rays 'light'): faint ink while the sun is dark; gilt, glowing
// and slowly turning while it takes a shot; vermilion when it calls for the Alignment.
function sunRays(g, k, S, t, still) {
  const sx = SUN.x * k, sy = SUN.y * k, hair = Math.max(0.8, k / 1100), align = S.align === 'on';
  const held = S.balls.some(b => b.on === 'sun'), open = !align && (sunOpen(S) || held), red = S.align === 'lit';
  const pulse = still ? 0.7 : 0.5 + 0.5 * Math.sin(t * 3.2), turn = open && !still ? t * 0.25 : 0, flare = held && !still ? 1 : 0;
  g.save();
  if (open) {
    const R0 = (0.1 + 0.01 * pulse + 0.02 * flare) * k, gl = g.createRadialGradient(sx, sy, 0.02 * k, sx, sy, R0);
    gl.addColorStop(0, red ? 'rgba(200,70,40,.35)' : 'rgba(236,190,80,.55)'); gl.addColorStop(1, 'rgba(236,190,80,0)');
    g.fillStyle = gl; g.beginPath(); g.arc(sx, sy, R0, 0, 7); g.fill();
  }
  g.lineCap = 'round';
  const path = (i, grow) => { const a = turn + i * Math.PI / 16, r0 = 0.034 * k, r1 = ((i % 2 ? 0.062 : 0.078) + grow) * k;
    g.beginPath();
    if (i % 2) { g.moveTo(sx + Math.cos(a) * r0, sy + Math.sin(a) * r0); g.lineTo(sx + Math.cos(a) * r1, sy + Math.sin(a) * r1); }
    else for (let j = 0; j <= 12; j++) { const rr = r0 + (r1 - r0) * j / 12, w = Math.sin(j * 0.8 + (open && !still ? t * 2 : 0)) * 0.0022 * k; g[j ? 'lineTo' : 'moveTo'](sx + Math.cos(a) * rr - Math.sin(a) * w, sy + Math.sin(a) * rr + Math.cos(a) * w); } };
  for (let i = 0; i < 32; i++) {
    if (!open) { path(i, 0); g.strokeStyle = hexA(INK, 0.55); g.lineWidth = 1.1 * hair; g.stroke(); continue; }
    const grow = 0.008 * pulse + 0.012 * flare;
    path(i, grow); g.strokeStyle = INK; g.lineWidth = 2.7 * hair; g.stroke();
    path(i, grow); g.strokeStyle = red ? VERM : '#e8bb52'; g.lineWidth = 1.4 * hair; g.stroke();
  }
  if (SUN_LOOK.beacon && open) {
    const rr = (0.094 + 0.006 * pulse) * k;
    g.setLineDash([0.01 * k, 0.007 * k]); g.lineDashOffset = still ? 0 : -t * 0.02 * k;
    g.strokeStyle = red ? hexA(VERM, 0.5 + 0.4 * pulse) : `rgba(200,150,42,${0.45 + 0.45 * pulse})`; g.lineWidth = 0.004 * k; g.beginPath(); g.arc(sx, sy, rr, 0, 7); g.stroke();
    g.setLineDash([]);
  }
  g.restore();
}
function sunDisc(g, x, y, r, eclipse, hair, dark = false) {
  if (dark) {
    g.fillStyle = '#7a5a2c'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    g.strokeStyle = INK; g.lineWidth = 1.4 * hair; g.stroke();
    g.save(); g.beginPath(); g.arc(x, y, r, 0, 7); g.clip(); g.strokeStyle = 'rgba(30,20,8,.5)'; g.lineWidth = 0.7 * hair;
    for (let d = -r; d < r; d += r / 4) { g.beginPath(); g.moveTo(x + d, y - r); g.lineTo(x + d + r, y + r); g.stroke(); }
    g.restore(); g.strokeStyle = INK; g.lineWidth = 0.7 * hair; g.beginPath(); g.arc(x, y, r * 0.62, 0, 7); g.stroke();
    return;
  }
  if (!eclipse) {
    g.fillStyle = gold(g, x - r, y - r, x + r, y + r); g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    g.strokeStyle = INK; g.lineWidth = 1.4 * hair; g.stroke();
    g.lineWidth = 0.7 * hair; g.beginPath(); g.arc(x, y, r * 0.62, 0, 7); g.stroke();
    return;
  }
  g.fillStyle = '#e8c260'; g.beginPath(); g.arc(x, y, r * 1.35, 0, 7); g.fill();
  g.fillStyle = INK; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
}

// ---------- the score, the corners and the apron ----------

// The banner at the top of the page, where the score is written; red while it rolls up.
export function scoreBanner(g, k, text, rolling) {
  const w = 0.38 * k, h = 0.058 * k, x = 0.5 * k, y = 0.058 * k, hair = Math.max(0.8, k / 1100);
  g.save(); g.lineJoin = 'round';
  g.fillStyle = '#e4d3a8'; g.strokeStyle = INK; g.lineWidth = 1.5 * hair;
  for (const s of [-1, 1]) { g.beginPath(); g.moveTo(x + s * w * 0.42, y - h * 0.22); g.lineTo(x + s * w * 0.62, y - h * 0.22); g.lineTo(x + s * w * 0.55, y + h * 0.17); g.lineTo(x + s * w * 0.62, y + h * 0.58); g.lineTo(x + s * w * 0.42, y + h * 0.58); g.closePath(); g.fill(); g.stroke(); }
  g.fillStyle = '#f0e4c4';
  g.beginPath(); g.moveTo(x - w / 2, y - h / 2); g.quadraticCurveTo(x, y - h * 0.78, x + w / 2, y - h / 2); g.lineTo(x + w / 2, y + h / 2); g.quadraticCurveTo(x, y + h * 0.22, x - w / 2, y + h / 2); g.closePath(); g.fill(); g.stroke();
  g.font = font('', k * 0.046); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = rolling ? VERM : INK;
  g.fillText(text, x, y - h * 0.1);
  g.restore();
}

// The corners of the binding carry the stars and the balls left; the cartouche on the apron
// carries the mission. The score is in its banner (pinballfx).
export function drawHud(g, k, S, lit, all, t, still, note = null, gutter = 0) {
  const hair = Math.max(0.8, k / 1100);
  g.textBaseline = 'middle';
  g.fillStyle = '#e9d6a6'; g.textAlign = 'left';
  // (the pause button sits in the corner and is a fixed size, so on a small table the count starts past it)
  const x0 = Math.max(0.125 * k, gutter);
  // ...and stops short of the score banner's ribbon, shrinking to fit if it must
  const room = 0.268 * k - x0;
  g.font = font('', k * 0.032);
  let count = `✦ ${lit} of ${all}`;
  if (g.measureText(count).width > room) count = `✦ ${lit}/${all}`;
  const cw = g.measureText(count).width;
  if (cw > room) g.font = font('', k * 0.032 * Math.max(0.75, room / cw));
  g.fillText(count, x0, 0.05 * k);
  g.font = font('italic', k * 0.026); g.fillStyle = 'rgba(233,214,166,.8)'; g.fillText(chartName(S.win), x0, 0.1 * k);
  // balls left: a gilt ball for each still to play
  const nb = ballsOf(S), left = S.over ? 0 : nb - S.ball + 1;
  for (let i = 0; i < Math.max(BALLS, left); i++) {
    const x = (0.945 - i * 0.042) * k, y = 0.05 * k, r = 0.013 * k;
    g.strokeStyle = 'rgba(233,214,166,.6)'; g.lineWidth = hair; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke();
    if (i < left) { g.fillStyle = gold(g, x - r, y - r, x + r, y + r); g.beginPath(); g.arc(x, y, r * 0.78, 0, 7); g.fill(); }
  }
  // the multiplier, under the balls: gilt numerals and a rule that shortens as it runs out
  const mx = multOf(S);
  if (mx > 1) {
    const x = 0.958 * k, y = 0.1 * k, f = Math.max(0, Math.min(1, (S.mult.until - S.t) / MULT.secs)), w = 0.07 * k;
    g.textAlign = 'right'; g.font = font('italic', k * 0.036);
    g.fillStyle = gold(g, x - w, y - 0.02 * k, x, y + 0.02 * k); g.fillText(`×${mx}`, x, y);
    g.strokeStyle = 'rgba(233,214,166,.35)'; g.lineWidth = hair; g.beginPath(); g.moveTo(x - w, y + 0.026 * k); g.lineTo(x, y + 0.026 * k); g.stroke();
    g.strokeStyle = f < 0.25 && !still && Math.sin(t * 10) > 0 ? '#c0503a' : '#d6a944'; g.lineWidth = hair * 2;
    g.beginPath(); g.moveTo(x - w * f, y + 0.026 * k); g.lineTo(x, y + 0.026 * k); g.stroke();
  }
  // the apron
  const M = S.ms, pulse = still ? 0.6 : 0.5 + 0.5 * Math.sin(t * 4), cx = 0.458 * k;
  let line = '', sub = '', frac = -1, urgent = false;
  if (S.align === 'on') { line = 'Grand Alignment!'; sub = `${Math.max(0, Math.ceil(S.alignUntil - S.t))}`; frac = Math.max(0, (S.alignUntil - S.t) / ALIGN_SECS); urgent = true; }
  else if (S.align === 'lit') { line = 'Shoot the sun'; sub = 'for the Grand Alignment'; urgent = true; }
  else if (M && M.on) {
    // the step, the story and where it stands; the rule is the speed bonus running down (no clock)
    const st = M.on.steps[M.on.k];
    line = st.text; sub = `${M.on.title} · step ${M.on.k + 1} of ${M.on.steps.length}${st.need > 1 ? ` · ${M.on.have} of ${st.need}` : ''}`;
    frac = Math.max(0, 1 - (S.t - M.on.t0) / SPEED.secs); if (!frac) frac = -1;
  }
  else if (S.hurry) { line = `Hurry-up on the ${S.hurry.at}`; sub = hurryValue(S.hurry, S.t).toLocaleString('en-US'); frac = Math.max(0, 1 - (S.t - S.hurry.t0) / HURRY.secs); urgent = true; }
  else if (S.comet) { line = 'Catch the comet'; sub = 'with the ball'; frac = Math.max(0, 1 - cometAt(S.comet, S.t).f); urgent = true; }
  else if (S.shower) { line = 'Meteor shower'; sub = 'stars count double'; frac = Math.max(0, (S.shower.until - S.t) / SHOWER.secs); }
  else if (S.multi === 'on') { line = 'Multiball'; sub = S.jack ? 'jackpot on the ramp' : ''; }
  else if (M && offering(S) >= 0) { line = 'Shoot the sun'; sub = 'to start a mission'; }
  else if (S.t < (S.starlight || 0)) { line = 'Starlight'; sub = 'stars light from twice as far'; frac = Math.max(0, (S.starlight - S.t) / STARLIGHT.secs); }
  // a notice takes the cartouche for a moment, fading in and out; then the mission is back
  let alpha = 1;
  if (note) { line = note.line; sub = note.sub || ''; frac = -1; urgent = false; alpha = still ? 1 : Math.min(1, note.f * 8, (1 - note.f) * 6); }
  if (!line) return;
  g.save(); g.globalAlpha = alpha;
  g.textAlign = 'center';
  const fit = (txt, px, max) => { g.font = font(px[0], k * px[1]); const w = g.measureText(txt).width; if (w > max) g.font = font(px[0], k * px[1] * max / w); };
  fit(line, ['', 0.032], 0.33 * k); g.fillStyle = urgent ? hexA(VERM, 0.75 + 0.25 * pulse) : note ? VERM : INK; g.fillText(line, cx, 1.902 * k);
  if (sub) { fit(sub, ['italic', 0.025], 0.36 * k); g.fillStyle = INK; g.fillText(sub, cx, 1.947 * k); }
  g.restore();
  if (frac >= 0) {
    const w = 0.26 * k, x0 = cx - w / 2, y = 1.973 * k, h = Math.max(2, k / 260);
    g.strokeStyle = INK; g.lineWidth = hair; g.strokeRect(x0, y, w, h);
    g.fillStyle = VERM; g.fillRect(x0, y, w * frac, h);
  }
}

// ---------- the parts ----------

// The three moon targets: small cartouches with the moon's phases; a target down leaves only its outline.
// The moon targets as refined: slim cards in brass edging with their faces where the ball
// meets them; a crescent, a half and a full moon; a dropped one sinks into a dark slot and
// rises again with a glint.
const TARGET_PH = [0.13, 0.25, 0.5];
function targetBrass(g, k, T, up, i, moon, S, still) {
  const hair = Math.max(0.8, k / 1100), L = TARGET_LOOK, x0 = (T.x - 0.004) * k, w = 0.026 * k, y = T.y1 * k + 1.5, h = (T.y2 - T.y1) * k - 3;
  const now = S ? S.t : 0, dropT = S && S.dropAt ? now - S.dropAt[i] : 9, upT = S && S.upAt != null ? now - S.upAt : 9;
  const sinking = !up && !still && dropT < 0.14 ? 1 - dropT / 0.14 : 0;
  // the brass edging the card stands in
  g.fillStyle = sep(0.2); g.fillRect(x0 + 0.004 * k, y + 0.005 * k, w + 0.004 * k, h);
  g.fillStyle = gold(g, x0, y, x0 + w, y + h); g.fillRect(x0 - 0.003 * k, y - 0.002 * k, w + 0.006 * k, h + 0.004 * k);
  g.strokeStyle = INK; g.lineWidth = 1.2 * hair; g.strokeRect(x0 - 0.003 * k, y - 0.002 * k, w + 0.006 * k, h + 0.004 * k);
  if (!up && !sinking) {
    if (L.down === 'slot') { g.fillStyle = '#2a1d12'; g.fillRect(x0 + 0.002 * k, y + 0.003 * k, w - 0.004 * k, h - 0.006 * k); g.strokeStyle = 'rgba(240,220,160,.35)'; g.lineWidth = hair; g.beginPath(); g.moveTo(x0 + 0.003 * k, y + h - 0.004 * k); g.lineTo(x0 + w - 0.003 * k, y + h - 0.004 * k); g.stroke(); }
    else { g.setLineDash([hair * 2, hair * 3]); g.strokeStyle = sep(0.6); g.lineWidth = hair; g.strokeRect(x0 + 0.002 * k, y + 0.003 * k, w - 0.004 * k, h - 0.006 * k); g.setLineDash([]); }
    return;
  }
  // the card: its edge toward the ball a shade darker, so it stands up off the brass
  const sc = sinking ? 0.55 + 0.45 * sinking : 1, cw = w - 0.004 * k, ch = (h - 0.006 * k) * sc, cy = y + 0.003 * k + ((h - 0.006 * k) - ch) / 2, cx0 = x0 + 0.002 * k;
  g.fillStyle = PAPER; g.fillRect(cx0, cy, cw, ch);
  g.fillStyle = sep(0.25); g.fillRect(cx0, cy, 0.003 * k, ch);
  g.strokeStyle = INK; g.lineWidth = 1.1 * hair; g.strokeRect(cx0, cy, cw, ch);
  if (sinking) { g.fillStyle = `rgba(42,29,18,${0.6 * (1 - sinking)})`; g.fillRect(cx0, cy, cw, ch); }
  const mx = cx0 + cw / 2 + 0.0015 * k, my = cy + ch / 2, r = Math.min(cw * 0.4, ch * 0.3), night = moon || {};
  const ph = L.face === 'phases' ? TARGET_PH[i] : moonOf(Date.now() + (i - 1) * 864e5).ph;
  if (night.kind === 'full') { const gl = g.createRadialGradient(mx, my, r, mx, my, r * 2.6); gl.addColorStop(0, 'rgba(240,200,90,.75)'); gl.addColorStop(1, 'rgba(240,200,90,0)'); g.fillStyle = gl; g.fillRect(mx - r * 3, my - r * 3, r * 6, r * 6); }
  g.fillStyle = L.face === 'phases' ? '#4a3a26' : INK; g.beginPath(); g.arc(mx, my, r, 0, 7); g.fill();
  g.fillStyle = night.kind === 'blood' ? '#a2482a' : gold(g, mx - r, my - r, mx + r, my + r);
  moonLit(g, mx, my, r * 0.96, ph); g.fill();
  g.strokeStyle = INK; g.lineWidth = 0.8 * hair; g.beginPath(); g.arc(mx, my, r, 0, 7); g.stroke();
  // standing up again: a glint runs down the card
  if (!still && upT < 0.35) { const f = upT / 0.35; g.fillStyle = `rgba(255,246,210,${0.8 * (1 - f)})`; g.fillRect(cx0, cy + ch * f - 0.004 * k, cw, 0.008 * k); }
}
function target(g, k, T, up, i, moon, S, still) {
  if (TARGET_LOOK.frame === 'brass') return targetBrass(g, k, T, up, i, moon, S, still);
  const x = (T.x - 0.016) * k, y = T.y1 * k + 2, w = 0.03 * k, h = (T.y2 - T.y1) * k - 4, hair = Math.max(0.8, k / 1100);
  if (!up && TARGET_LOOK.down === 'slot') { g.fillStyle = '#2a1d12'; g.fillRect(x, y, w, h); return; }
  if (!up) { g.setLineDash([hair * 2, hair * 3]); g.strokeStyle = sep(0.45); g.lineWidth = hair; g.strokeRect(x, y, w, h); g.setLineDash([]); return; }
  g.fillStyle = sep(0.18); g.fillRect(x + 0.004 * k, y + 0.005 * k, w, h);
  g.fillStyle = PAPER; g.fillRect(x, y, w, h); g.strokeStyle = INK; g.lineWidth = 1.5 * hair; g.strokeRect(x, y, w, h);
  g.lineWidth = 0.6 * hair; g.strokeRect(x + 0.004 * k, y + 0.004 * k, w - 0.008 * k, h - 0.008 * k);
  const cx = x + w / 2, cy = y + h / 2, r = w * 0.3;
  // the real moon: last night, tonight and tomorrow night, top to bottom; on a full moon's
  // night (Tonight's sky) they glow, and in a total eclipse of the moon they turn copper
  const ph = TARGET_LOOK.face === 'phases' ? TARGET_PH[i] : moonOf(Date.now() + (i - 1) * 864e5).ph, night = moon || {};
  if (night.kind === 'full') { const gl = g.createRadialGradient(cx, cy, r, cx, cy, r * 2.6); gl.addColorStop(0, 'rgba(240,200,90,.75)'); gl.addColorStop(1, 'rgba(240,200,90,0)'); g.fillStyle = gl; g.fillRect(cx - r * 3, cy - r * 3, r * 6, r * 6); }
  g.fillStyle = INK; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill();
  g.fillStyle = night.kind === 'blood' ? '#a2482a' : gold(g, cx - r, cy - r, cx + r, cy + r);
  moonLit(g, cx, cy, r * 0.96, ph); g.fill();
}
// The lit part of a moon of phase ph (0 new, 0.5 full): a limb half-circle and the terminator,
// an ellipse; waxing lit on the right, as seen from the north.
export function moonLit(g, cx, cy, r, ph) {
  const wax = ph < 0.5, c = Math.cos(2 * Math.PI * ph);
  g.beginPath();
  g.arc(cx, cy, r, -Math.PI / 2, Math.PI / 2, !wax);
  g.ellipse(cx, cy, Math.max(0.001, Math.abs(c) * r), r, 0, Math.PI / 2, -Math.PI / 2, wax ? c > 0 : c <= 0);
  g.closePath();
}

// The ramp: a band of clear glass with ties across it and two inked rails, standing off the
// page; refined, it rises out of a brass-lipped funnel and comes down onto the right inlane.
function ramp(g, k, lift) {
  const hair = Math.max(0.8, k / 1100);
  g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
  const up = STYLE.ramp, L = RAMP_LOOK, from = railFrom();
  const sh = [lift * (0.5 + 1.4 * up), lift * (0.8 + 1.6 * up)];
  // A ramp of clear glass: its shadow faint, its body a pale tint, so the stars under it show.
  // The shadow follows its height: none where it meets the table.
  rampPath(g, k, 0, RAMP, { lift: sh }); g.strokeStyle = sep(0.06 + 0.04 * up); g.lineWidth = k * 0.05; g.stroke();
  if (up > 0) {
    // the ramp's side wall, hatched where it turns from the light (only where it stands up)
    const o = L.mouth === 'funnel' || L.exit === 'inlane' ? { from: L.mouth === 'funnel' ? RAMP_RISE * 0.6 : 0, to: L.exit === 'inlane' ? RAMP.total - RAMP_RISE * 0.6 : RAMP.total } : {};
    rampPath(g, k, 0.03, RAMP, o); g.strokeStyle = sep(0.5); g.lineWidth = k * 0.009 * up; g.setLineDash([hair, hair * 1.6]); g.stroke(); g.setLineDash([]);
  }
  if (L.mouth === 'funnel') funnel(g, k, hair);
  rampPath(g, k, 0, RAMP, { from }); g.strokeStyle = 'rgba(214,226,222,.22)'; g.lineWidth = k * 0.048; g.stroke();
  // light caught along the glass: a bright streak near one rail, a fainter one by the other
  rampPath(g, k, -0.012, RAMP, { from }); g.strokeStyle = 'rgba(255,252,240,.55)'; g.lineWidth = k * 0.004; g.stroke();
  rampPath(g, k, 0.013, RAMP, { from }); g.strokeStyle = 'rgba(255,252,240,.3)'; g.lineWidth = k * 0.002; g.stroke();
  g.strokeStyle = sep(0.22); g.lineWidth = hair * 0.8; g.beginPath();
  for (let s = from + 0.02; s < RAMP.total; s += 0.018) { const p = onRamp(s); for (const [a, b] of [[0.022, 0.015], [-0.015, -0.022]]) { g.moveTo((p.x - p.ty * a) * k, (p.y + p.tx * a) * k); g.lineTo((p.x - p.ty * b) * k, (p.y + p.tx * b) * k); } }
  g.stroke();
  for (const o of [-0.023, 0.023]) rail(g, () => rampPath(g, k, o, RAMP, { from }), k * 0.008 * (1 + 0.4 * up));
  if (L.exit === 'inlane') exitLip(g, k, hair);
  g.restore();
}
// The mouth as a funnel: a glass floor between its two sides (the walls themselves are drawn
// with the table), and across its foot a brass lip that the ball rolls up and over.
function funnel(g, k, hair) {
  const m = RAMP.mouth, y0 = 1.0, y1 = m.top;
  poly(g, [[m.x1, y0], [m.x2, y0], [m.in2, y1], [m.in1, y1]], k);
  const gr = g.createLinearGradient(0, y0 * k, 0, y1 * k); gr.addColorStop(0, 'rgba(214,226,222,.1)'); gr.addColorStop(1, 'rgba(214,226,222,.24)');
  g.fillStyle = gr; g.fill();
  // fine lines on the floor running up into the track, so the eye reads the way in
  g.strokeStyle = sep(0.18); g.lineWidth = hair * 0.8; g.beginPath();
  for (const f of [0.25, 0.5, 0.75]) { g.moveTo((m.x1 + (m.x2 - m.x1) * f) * k, (y0 - 0.012) * k); g.lineTo((m.in1 + (m.in2 - m.in1) * f) * k, y1 * k); }
  g.stroke();
  // the lip: a brass plate with an inked front edge, standing proud of the table
  const lx1 = m.x1 + 0.004, lx2 = m.x2 - 0.004, ly = y0 - 0.006, th = 0.011;
  g.fillStyle = sep(0.18); g.fillRect(lx1 * k + hair * 2, (ly + th * 0.5) * k, (lx2 - lx1) * k, th * 0.6 * k);
  g.beginPath(); g.rect(lx1 * k, (ly - th / 2) * k, (lx2 - lx1) * k, th * k);
  g.fillStyle = gold(g, lx1 * k, (ly - th) * k, lx1 * k, (ly + th) * k); g.fill();
  g.strokeStyle = INK; g.lineWidth = hair * 1.2; g.stroke();
  g.beginPath(); g.moveTo(lx1 * k, (ly + th * 0.15) * k); g.lineTo(lx2 * k, (ly + th * 0.15) * k); g.strokeStyle = 'rgba(255,248,220,.6)'; g.lineWidth = hair * 0.8; g.stroke();
}
// The ramp's end, down on the inlane: a short brass tongue across the track where the ball
// rolls off onto the table.
function exitLip(g, k, hair) {
  const p = onRamp(RAMP.total - 0.012), nx = -p.ty, ny = p.tx, w = 0.027, th = 0.006;
  g.save(); g.translate(p.x * k, p.y * k); g.rotate(Math.atan2(ny, nx));
  g.beginPath(); g.rect(-w * k, -th * k, 2 * w * k, 2 * th * k);
  g.fillStyle = gold(g, 0, -th * k, 0, th * k); g.fill(); g.strokeStyle = INK; g.lineWidth = hair * 1.1; g.stroke();
  g.restore();
}

// A flipper: gold leaf, inked round, pinned with an ink dot.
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
  shape((0.005 + lean.x * 0.004) * k, (0.008 + lean.y * 0.004) * k); g.fillStyle = sep(0.2); g.fill();
  shape(0, 0); g.fillStyle = gold(g, px, py - r0, tx, ty + r0); g.fill();
  g.strokeStyle = INK; g.lineWidth = Math.max(1.5, k / 500); g.lineJoin = 'round'; g.stroke();
  // lit as it swings up: a flash of pale gold that fades as it comes back down
  const up = Math.max(0, Math.min(1, (a - F.rest) / (F.up - F.rest)));
  if (up > 0.02) { g.save(); g.globalAlpha = 0.6 * up; shape(0, 0); g.fillStyle = '#fff4cf'; g.fill(); g.globalAlpha = 0.5 * up; g.strokeStyle = '#ffe9a8'; g.lineWidth = Math.max(2, k / 260); g.stroke(); g.restore(); }
  g.fillStyle = INK; g.beginPath(); g.arc(px, py, r0 * 0.35, 0, 7); g.fill();
}

// The ball: polished steel, engraved once at its size and kept.
const BALL_SPRITES = new Map();
function ballSprite(r, turn = 0) {
  const kind = STYLE.ball, fr = kind === 'earth' ? ((Math.round(turn * 32 / (2 * Math.PI)) % 32) + 32) % 32 : 0, key = kind + '|' + Math.round(r * 4) / 4 + '|' + fr;
  if (BALL_SPRITES.has(key)) return BALL_SPRITES.get(key);
  const W = Math.ceil(r * 2 + 6), cv = canvas(W, W), g = cv.getContext('2d'), c = W / 2;
  if (kind === 'earth') earthMarble(g, c, c, r, fr / 32 * 2 * Math.PI);
  else if (kind === 'globe') {
    hatchSphere(g, c, c, r, '#8fb0b4', { alpha: 0.55, hatch: 'contour', extra: m => {
      // the globe's graticule: parallels and meridians, as an engraved terrestrial globe
      m.strokeStyle = INK; m.lineWidth = Math.max(0.6, r / 22); const ct = Math.cos(0.41), st = Math.sin(0.41);
      for (const la of [-0.5, 0, 0.5]) { m.save(); m.translate(c, c); m.rotate(0.41); m.beginPath(); m.ellipse(0, Math.sin(la) * r, Math.cos(la) * r, Math.cos(la) * r * 0.28, 0, 0, Math.PI); m.stroke(); m.restore(); }
      for (const lo of [-1, -0.35, 0.35, 1]) { m.save(); m.translate(c, c); m.rotate(0.41); m.beginPath(); m.ellipse(0, 0, Math.abs(Math.sin(lo)) * r, r, 0, lo < 0 ? Math.PI / 2 : -Math.PI / 2, lo < 0 ? Math.PI * 1.5 : Math.PI / 2); m.stroke(); m.restore(); }
      void ct; void st;
    } });
    g.fillStyle = '#fffdf6'; g.beginPath(); g.arc(c - r * 0.3, c - r * 0.34, r * 0.2, 0, 7); g.fill();
  } else {
    hatchSphere(g, c, c, r, '#bdb8ae', { alpha: 0.7 });
    g.fillStyle = '#fffdf6'; g.beginPath(); g.arc(c - r * 0.3, c - r * 0.34, r * 0.26, 0, 7); g.fill();
  }
  BALL_SPRITES.set(key, cv);
  return cv;
}
// The Earth as a glass marble: oceans, land and cloud seen through clear glass, turned to
// `turn`, with the glass's own bright rim and window highlight.
let EARTH = null;
function earthMap() {
  if (EARTH) return EARTH;
  const W = 256, H = 128, cv = canvas(W, H), g = cv.getContext('2d'), R = mulberry(2026);
  const sea = g.createLinearGradient(0, 0, 0, H); sea.addColorStop(0, '#2c5f8a'); sea.addColorStop(0.5, '#1f6fa0'); sea.addColorStop(1, '#2c5f8a');
  g.fillStyle = sea; g.fillRect(0, 0, W, H);
  // land: clusters of blobs, greener near the middle, sandier toward the tropics, white at the poles
  const lands = [[40, 45, 26], [70, 80, 18], [120, 40, 22], [140, 70, 20], [190, 50, 30], [215, 88, 14], [95, 100, 10]];
  for (const [lx, ly, ls] of lands) for (let i = 0; i < 26; i++) {
    const x = lx + (R() - 0.5) * ls * 1.6, y = ly + (R() - 0.5) * ls, rr = ls * (0.2 + R() * 0.35);
    g.fillStyle = R() < 0.5 ? '#5d8a4a' : R() < 0.5 ? '#8b9a5a' : '#b59a62';
    for (const dx of [-W, 0, W]) { g.beginPath(); g.ellipse(x + dx, y, rr, rr * 0.7, R(), 0, 7); g.fill(); }
  }
  g.fillStyle = '#eef2f2'; g.fillRect(0, 0, W, 7); g.fillRect(0, H - 8, W, 8);
  const clouds = canvas(W, H), cg = clouds.getContext('2d');
  cg.strokeStyle = 'rgba(255,255,255,.75)'; cg.lineCap = 'round';
  for (let i = 0; i < 40; i++) { const x = R() * W, y = 10 + R() * (H - 20), l = 10 + R() * 30; cg.lineWidth = 1.5 + R() * 3; for (const dx of [-W, 0, W]) { cg.beginPath(); cg.moveTo(x + dx, y); cg.quadraticCurveTo(x + dx + l / 2, y + (R() - 0.5) * 8, x + dx + l, y + (R() - 0.5) * 6); cg.stroke(); } }
  EARTH = { map: g.getImageData(0, 0, W, H).data, clouds: cg.getImageData(0, 0, W, H).data, W, H };
  return EARTH;
}
function earthMarble(g, cx, cy, r, turn) {
  const E = earthMap(), x0 = Math.floor(cx - r), y0 = Math.floor(cy - r), S = Math.ceil(2 * r) + 1, img = g.createImageData(S, S), tilt = 0.41, ct = Math.cos(tilt), st = Math.sin(tilt);
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const px = (x0 + i + 0.5 - cx) / r, py = (y0 + j + 0.5 - cy) / r, d2 = px * px + py * py;
    if (d2 > 1) continue;
    const pz = Math.sqrt(1 - d2), ny = py * ct - px * st, nx = px * ct + py * st;
    // seen a little magnified through the glass
    const m = 0.86, lat = Math.asin(Math.max(-1, Math.min(1, ny * m))), lon = Math.atan2(nx * m, pz) + turn;
    const u = (((lon / (2 * Math.PI)) % 1) + 1) % 1, v = lat / Math.PI + 0.5, ix = Math.floor(u * E.W) % E.W, iy = Math.min(E.H - 1, Math.floor(v * E.H)), o = (iy * E.W + ix) * 4;
    const ul = ((((lon + 0.5) / (2 * Math.PI)) % 1) + 1) % 1, oc = (iy * E.W + Math.floor(ul * E.W) % E.W) * 4, cl = E.clouds[oc + 3] / 255 * 0.8;
    const lam = Math.max(0.25, -px * 0.55 - py * 0.6 + pz * 0.6) * 1.1, rim = Math.pow(d2, 3);
    const q = (j * S + i) * 4;
    for (let c = 0; c < 3; c++) { const base = E.map[o + c] * (1 - cl) + 255 * cl; img.data[q + c] = Math.min(255, base * lam * (1 - 0.35 * rim) + 60 * rim); }
    img.data[q + 3] = d2 > 0.97 ? 255 * (1 - (d2 - 0.97) / 0.03) : 255;
  }
  const tmp = canvas(S, S); tmp.getContext('2d').putImageData(img, 0, 0); g.drawImage(tmp, x0, y0);
  // the glass: a bright window highlight, a soft crescent of light on the far edge, an ink rim
  g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.ellipse(cx - r * 0.35, cy - r * 0.42, r * 0.24, r * 0.15, -0.6, 0, 7); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = r * 0.12; g.beginPath(); g.arc(cx, cy, r * 0.86, 0.2, 1.4); g.stroke();
}
function ball(g, k, b, lean, lift, outline) {
  const s = lift ? 1.16 : 1, r = R * k * s, x = b.x * k, y = b.y * k;
  g.fillStyle = sep(0.25);
  g.beginPath(); g.arc(x + (0.005 + lean.x * 0.004 + lift * 0.01) * k, y + (0.008 + lean.y * 0.004 + lift * 0.014) * k, r, 0, 7); g.fill();
  if (b.charge > 0.05) {
    // a ball lit by a star carries a wash of its color, ringed in gold
    const col = rgbOf(INKS[b.col] || INKS[3]), gl = g.createRadialGradient(x, y, r, x, y, r * 3);
    gl.addColorStop(0, `rgba(${col},${0.4 * b.charge})`); gl.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = gl; g.beginPath(); g.arc(x, y, r * 3, 0, 7); g.fill();
  }
  const sp = ballSprite(r, (b.x * 1.3 + b.y * 0.4) / R);
  g.drawImage(sp, x - sp.width / 2, y - sp.height / 2);
  if (b.charge > 0.05) { g.strokeStyle = gold(g, x - r, y - r, x + r, y + r); g.lineWidth = Math.max(1.5, r * 0.18); g.beginPath(); g.arc(x, y, r * 1.18, 0, 7); g.stroke(); }
  if (outline) { g.strokeStyle = INK; g.lineWidth = Math.max(1.4, r * 0.1); g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); }
}

// One ball drawn alone at (x, y) with radius r in pixels (the options page's marbles).
export function drawBall(g, x, y, r, turn = 0) {
  const sp = ballSprite(r, turn); g.drawImage(sp, x - sp.width / 2, y - sp.height / 2);
  g.strokeStyle = INK; g.lineWidth = Math.max(1.4, r * 0.08); g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke();
}

// The spinner across the left orbit lane: a gilt plate on a wire, turning as a ball goes by.
function spinner(g, k, a, lean) {
  const x = SPINNER.x * k, y = SPINNER.y * k, w = SPINNER.w * k, c = Math.cos(a * 2 * Math.PI), d = Math.max(1, Math.abs(0.028 * k * c)), hair = Math.max(0.8, k / 1100);
  g.fillStyle = sep(0.18); g.fillRect(x - w / 2 + (0.004 + lean.x * 0.003) * k, y - d / 2 + (0.006 + lean.y * 0.003) * k, w, d);
  g.fillStyle = c > 0 ? gold(g, 0, y - d / 2, 0, y + d / 2) : '#5a4020'; g.fillRect(x - w / 2, y - d / 2, w, d);
  g.strokeStyle = INK; g.lineWidth = 1.2 * hair; g.strokeRect(x - w / 2, y - d / 2, w, d);
  if (c > 0.3) { engravedStar(g, x, y, 0.009 * k * c); g.lineWidth = hair; g.stroke(); }
  g.lineWidth = 1.4 * hair; g.beginPath(); g.moveTo(x - w / 2 - 0.006 * k, y); g.lineTo(x + w / 2 + 0.006 * k, y); g.stroke();
}

// The spinner as refined: a blade on a wire across the lane, its ends in two brass brackets.
// Seen from above it shows its gilt face, thins to an edge, then shows its dark back; turning
// fast it blurs into a faint gilt band.
function spinBlade(g, k, sp, lean, still) {
  const hair = Math.max(0.8, k / 1100), cx = SPINNER.x * k, y = SPINNER.y * k, bw = SPINNER.w * k;
  const c = Math.cos((sp ? sp.a : 0) * 2 * Math.PI), w = sp ? sp.w : 0, d = Math.max(1.4 * hair, 0.026 * k * Math.abs(c));
  const x0 = (SPINNER.x - SPINNER.w / 2) * k, x1 = (SPINNER.x + SPINNER.w / 2) * k;
  g.save();
  g.fillStyle = sep(0.16); g.fillRect(x0 + (0.004 + lean.x * 0.003) * k, y - d / 2 + (0.007 + lean.y * 0.003) * k, bw, d);
  if (!still && w > 2.5) { g.fillStyle = `rgba(200,150,42,${Math.min(0.3, (w - 2.5) * 0.035)})`; g.fillRect(x0, y - 0.013 * k, bw, 0.026 * k); }
  g.fillStyle = c > 0 ? gold(g, 0, y - d / 2, 0, y + d / 2) : '#6b4a22'; g.fillRect(x0, y - d / 2, bw, d);
  g.strokeStyle = INK; g.lineWidth = 1.1 * hair; g.strokeRect(x0, y - d / 2, bw, d);
  if (c > 0.35) { engravedStar(g, cx, y, 0.0085 * k * c); g.lineWidth = hair; g.stroke(); }
  else if (c < -0.35) { g.strokeStyle = 'rgba(30,20,8,.55)'; g.lineWidth = hair * 0.8; for (let i = 1; i < 9; i++) { const x = x0 + bw * i / 9; g.beginPath(); g.moveTo(x, y - d / 2); g.lineTo(x, y + d / 2); g.stroke(); } }
  g.strokeStyle = INK; g.lineWidth = 1.4 * hair; g.beginPath(); g.moveTo(0.04 * k, y); g.lineTo(ORBIT_X * k, y); g.stroke();
  for (const bx of [x0, x1]) {
    g.beginPath(); g.arc(bx, y, 0.0068 * k, 0, 7); g.fillStyle = gold(g, bx - 0.007 * k, y - 0.007 * k, bx + 0.007 * k, y + 0.007 * k); g.fill();
    g.lineWidth = 1.1 * hair; g.stroke(); g.beginPath(); g.arc(bx, y, 0.0022 * k, 0, 7); g.fillStyle = INK; g.fill();
  }
  g.restore();
}

// The orbit lane as refined: its floor sunk a little and engraved with the two lines a ball
// runs between, fading out where the lane opens under the arch; at its foot, the one-way
// gate drawn as a brass flap hung from the wall.
function laneChannel(g, k) {
  const hair = Math.max(0.8, k / 1100), x0 = 0.04 * k, x1 = ORBIT_X * k, y0 = 0.47 * k, y1 = 1.03 * k;
  g.save();
  const gr = g.createLinearGradient(0, y0, 0, 0.6 * k); gr.addColorStop(0, sep(0)); gr.addColorStop(1, sep(0.15));
  g.fillStyle = gr; g.fillRect(x0, y0, x1 - x0, 0.6 * k - y0); g.fillStyle = sep(0.15); g.fillRect(x0, 0.6 * k, x1 - x0, y1 - 0.6 * k);
  const side = g.createLinearGradient(x0, 0, x1, 0); side.addColorStop(0, sep(0.12)); side.addColorStop(0.25, sep(0)); side.addColorStop(0.75, sep(0)); side.addColorStop(1, sep(0.12));
  g.fillStyle = side; g.fillRect(x0, 0.56 * k, x1 - x0, y1 - 0.56 * k);
  g.strokeStyle = sep(0.6); g.lineWidth = hair; g.setLineDash([0.012 * k, 0.006 * k]);
  for (const x of [0.058, 0.097]) { g.beginPath(); g.moveTo(x * k, 0.58 * k); g.lineTo(x * k, 1.02 * k); g.stroke(); }
  g.setLineDash([]); g.restore();
}
function laneFlap(g, k) {
  const hair = Math.max(0.8, k / 1100), ax = 0.04 * k, ay = 1.07 * k, bx = 0.108 * k, by = 1.131 * k;
  g.save(); g.lineCap = 'round';
  g.strokeStyle = INK; g.lineWidth = 0.009 * k; g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke();
  g.strokeStyle = gold(g, ax, ay - 0.006 * k, ax, ay + 0.006 * k); g.lineWidth = 0.0055 * k; g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke();
  g.beginPath(); g.arc(ax + 0.005 * k, ay + 0.004 * k, 0.0055 * k, 0, 7); g.fillStyle = gold(g, ax, ay - 0.006 * k, ax + 0.01 * k, ay + 0.01 * k); g.fill(); g.strokeStyle = INK; g.lineWidth = hair; g.stroke();
  g.restore();
}

// Where an orbit goes and where it counts: small engraved arrows along the inside of the arch,
// a star where the orbit is made (gilt for a moment when it is), and with 'lamps', a row of
// lamps along the arch that run round after a made orbit.
const archAt = (th, ins) => [ARCH.cx + (ARCH.rx - ins) * Math.cos(th), ARCH.cy + (ARCH.ry - ins) * Math.sin(th)];
export const ORBIT_STAR = [0.655, 0.088];
function orbitMarks(g, k, S, still) {
  const hair = Math.max(0.8, k / 1100), L = ORBIT_LOOK, since = S.t - (S.loopAt == null ? -99 : S.loopAt);
  g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
  for (const f of [0.1, 0.24, 0.78, 0.9]) {
    const th = Math.PI * (1 + f), [x, y] = archAt(th, 0.036), tx = -ARCH.rx * Math.sin(th), ty = ARCH.ry * Math.cos(th), n = Math.hypot(tx, ty), ux = tx / n, uy = ty / n, s = 0.011 * k;
    g.beginPath(); g.moveTo(x * k + ux * s, y * k + uy * s); g.lineTo(x * k - ux * s + uy * s * 0.7, y * k - uy * s - ux * s * 0.7); g.lineTo(x * k - ux * s * 0.45, y * k - uy * s * 0.45); g.lineTo(x * k - ux * s - uy * s * 0.7, y * k - uy * s + ux * s * 0.7); g.closePath();
    g.fillStyle = sep(0.55); g.fill(); g.strokeStyle = INK; g.lineWidth = 0.8 * hair; g.stroke();
  }
  if (L.path === 'lamps') {
    const N = 11;
    for (let i = 0; i < N; i++) {
      const f = 0.06 + 0.88 * i / (N - 1), [x, y] = archAt(Math.PI * (1 + f), 0.036), lit = !still && since < 1.1 && Math.abs(since / 0.9 - f) < 0.14;
      if (f > 0.2 && f < 0.3 || f > 0.74 && f < 0.84) continue;   // the arrows sit there
      g.beginPath(); g.arc(x * k, y * k, 0.0055 * k, 0, 7);
      g.fillStyle = lit ? gold(g, x * k, (y - 0.006) * k, x * k, (y + 0.006) * k) : 'rgba(236,224,191,.8)'; g.fill();
      g.strokeStyle = INK; g.lineWidth = hair; g.stroke();
    }
  }
  const [sx, sy] = ORBIT_STAR, glow = still ? 0 : Math.max(0, 1 - since / 0.7);
  g.beginPath(); g.arc(sx * k, sy * k, 0.014 * k, 0, 7); g.fillStyle = 'rgba(236,224,191,.85)'; g.fill(); g.strokeStyle = INK; g.lineWidth = hair; g.stroke();
  engravedStar(g, sx * k, sy * k, 0.0095 * k);
  if (glow > 0) { g.fillStyle = gold(g, (sx - 0.01) * k, (sy - 0.01) * k, (sx + 0.01) * k, (sy + 0.01) * k); g.fill(); g.lineWidth = hair; g.stroke();
    g.strokeStyle = `rgba(200,150,42,${glow})`; g.lineWidth = 1.4 * hair; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; g.beginPath(); g.moveTo((sx + Math.cos(a) * 0.018) * k, (sy + Math.sin(a) * 0.018) * k); g.lineTo((sx + Math.cos(a) * (0.022 + 0.012 * glow)) * k, (sy + Math.sin(a) * (0.022 + 0.012 * glow)) * k); g.stroke(); } }
  else { g.lineWidth = hair; g.stroke(); }
  g.restore();
}

// The cradle at the foot of the ramp, holding the locked balls (as first built).
function cradle(g, k, n, lean) {
  for (let i = 0; i < 2; i++) {
    const p = onRamp(RAMP.total - 0.07 - i * 0.055), x = p.x * k, y = p.y * k, r = R * k;
    g.strokeStyle = sep(0.6); g.lineWidth = Math.max(0.8, k / 1100); g.setLineDash([k / 400, k / 300]);
    g.beginPath(); g.arc(x, y, r * 1.35, 0, 7); g.stroke(); g.setLineDash([]);
    if (i < n) ball(g, k, { x: p.x, y: p.y, charge: 0, col: 0 }, lean, 1, true);
  }
}

// The cradle over the crest: a glass trough with two cups, joined to the ramp by a short spur.
// A brass gate at the crest shows what the next ride does: swung across the track (and gilt)
// it turns the ball up into a cup; lying along the rail, the ball rides on by.
function crestCradle(g, k, S, t, still, lean) {
  const hair = Math.max(0.8, k / 1100), c0 = CRADLE[0], c1 = CRADLE[1], T = onRamp(RAMP.top);
  const cx = (c0.x + c1.x) / 2, cy = c0.y, hw = (c1.x - c0.x) / 2 + 0.034, hh = 0.03;
  const open = S.multi === 'off' && S.balls.length === 1 && (S.locked || 0) < 2;
  g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
  // the spur: two short rails from the trough down to the ramp's upper rail
  const top = T.y - 0.023;
  for (const dx of [-0.026, 0.026]) rail(g, () => { g.beginPath(); g.moveTo((cx + dx) * k, (cy + hh * 0.7) * k); g.lineTo((cx + dx * 0.9) * k, top * k); }, k * 0.006);
  // the trough: shadow, glass, then a brass rim
  g.fillStyle = sep(0.12); round(g, (cx - hw) * k + k * 0.008, (cy - hh) * k + k * 0.011, 2 * hw * k, 2 * hh * k, hh * k); g.fill();
  round(g, (cx - hw) * k, (cy - hh) * k, 2 * hw * k, 2 * hh * k, hh * k);
  g.fillStyle = 'rgba(214,226,222,.32)'; g.fill();
  rail(g, () => round(g, (cx - hw) * k, (cy - hh) * k, 2 * hw * k, 2 * hh * k, hh * k), k * 0.006);
  // the two cups, numbered, each with a ball once one is held
  [c0, c1].forEach((c, i) => {
    const x = c.x * k, y = c.y * k, r = R * k * 1.2;
    const gr = g.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r); gr.addColorStop(0, 'rgba(70,45,20,.05)'); gr.addColorStop(1, 'rgba(70,45,20,.28)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    g.strokeStyle = INK; g.lineWidth = hair; g.stroke();
    if (i < (S.locked || 0)) ball(g, k, { x: c.x, y: c.y, charge: 0, col: 0 }, lean, 1, true);
    else { g.fillStyle = sep(0.5); g.font = font('italic', k * 0.022); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(i ? 'II' : 'I', x, y + k * 0.001); }
  });
  // the gate, pinned on the ramp's lower rail just before the crest
  // (open it reaches across from the lower rail to the spur's mouth; shut it lies along the rail)
  const px = cx - 0.064, py = T.y + 0.021, len = 0.062;
  const a = open ? -Math.atan2(0.042, 0.046) : 0, glow = open ? (still ? 1 : 0.6 + 0.4 * Math.sin(t * 5)) : 0;
  g.save(); g.translate(px * k, py * k); g.rotate(a);
  if (glow) { g.globalAlpha = 0.35 * glow; g.strokeStyle = '#f6dd8c'; g.lineWidth = k * 0.02; g.beginPath(); g.moveTo(0, 0); g.lineTo(len * k, 0); g.stroke(); g.globalAlpha = 1; }
  g.beginPath(); g.moveTo(0, 0); g.lineTo(len * k, 0); g.strokeStyle = INK; g.lineWidth = k * 0.009; g.stroke();
  g.strokeStyle = open ? gold(g, 0, -4, len * k, 4) : '#d9c79a'; g.lineWidth = k * 0.005; g.stroke();
  g.fillStyle = INK; g.beginPath(); g.arc(0, 0, k * 0.006, 0, 7); g.fill();
  g.restore();
  g.restore();
}
const round = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
// The wire return's brass clips, where it is held up off the table, and its end on the inlane.
function returnClips(g, k) {
  const hair = Math.max(0.8, k / 1100);
  for (const f of [0.08, 0.45, 0.8, 0.995]) {
    const p = onRamp(RAMP_BACK.total * f, RAMP_BACK), nx = -p.ty, ny = p.tx, w = 0.022;
    g.beginPath(); g.moveTo((p.x - nx * w) * k, (p.y - ny * w) * k); g.lineTo((p.x + nx * w) * k, (p.y + ny * w) * k);
    g.strokeStyle = INK; g.lineWidth = k * 0.006; g.stroke(); g.strokeStyle = '#d6b45c'; g.lineWidth = k * 0.003; g.stroke();
  }
}

// Everything that moves, over the table and chart layers.
export function drawParts(g, k, S, fx, opts = {}) {
  const lean = opts.lean || { x: 0, y: 0 }, t = opts.t || 0;
  g.save();
  tablePath(g, k); g.clip();
  if (partOn(S, 'moons')) { const night = isDaily(S.win) ? chartOf(S.win).night : null; TARGETS.forEach((T, i) => target(g, k, T, S.targets[i], i, night, S, opts.still)); }
  if (partOn(S, 'lanes')) laneWindows(g, k, S, t, opts.still);
  if (partOn(S, 'chimes')) chimePosts(g, k, S, t, opts.still);
  if (partOn(S, 'hole')) blackHole(g, k, S, t, opts.still);
  orrery(g, k, S, fx, lean, t, opts.still);
  if (ORBIT_LOOK.path !== 'none') orbitMarks(g, k, S, opts.still);
  // balls under the ramp first, then the ramp, then balls riding it
  const up = b => b.on === 'ramp' || b.on === 'lockin' || b.on === 'lockout';
  for (const b of S.balls) if (!up(b) && b.on !== 'back' && b.on !== 'sink' && b.on !== 'hole') ball(g, k, b, lean, 0, opts.outline !== false);
  // a swallowed ball, spiralling down the well and darkening as it goes
  for (const b of S.balls) if (b.on === 'hole') {
    const f = Math.min(1, (S.t - b.held) / HOLE.spiral);
    ball(g, k, b, lean, 0, false);
    g.fillStyle = `rgba(14,9,5,${0.2 + 0.55 * f})`; g.beginPath(); g.arc(b.x * k, b.y * k, R * k * 1.02, 0, 7); g.fill();
  }
  if (DRAIN_LOOK.lamp && DRAIN_LOOK.apron === 'lip') saveLamp(g, k, S, t, opts.still);
  // a lost ball going down under the apron's lip, darkening as it goes
  for (const b of S.balls) if (b.on === 'sink') {
    g.save(); g.beginPath(); g.rect(0, 0, k, DRAIN.lip * k); g.clip();
    ball(g, k, b, lean, 0, false);
    g.fillStyle = 'rgba(42,29,18,.45)'; g.beginPath(); g.arc(b.x * k, b.y * k, R * k, 0, 7); g.fill();
    g.restore();
  }
  if (PLANET_LOOK.arms === 'over') planetArms(g, k, S, lean, S.align === 'on');
  if (partOn(S, 'moon')) orbitingMoon(g, k, S, t, opts.still);
  if (SUN_LOOK.over) sunHub(g, k, S, t, opts.still);
  // the wire return from the ramp's mouth to the left inlane: two thin rails
  for (const o of [-0.016, 0.016]) rail(g, () => rampPath(g, k, o, RAMP_BACK), k * 0.004);
  if (RAMP_LOOK.ret === 'lip') returnClips(g, k);
  for (const b of S.balls) if (b.on === 'back') ball(g, k, b, lean, 0, opts.outline !== false);
  ramp(g, k, 0.012 * k);
  rampLamps(g, k, S, t, opts.still);
  if (partOn(S, 'lock')) { if (RAMP_LOOK.hold === 'crest') crestCradle(g, k, S, t, opts.still, lean); else cradle(g, k, S.locked || 0, lean); }
  if (ORBIT_LOOK.lane === 'channel') laneFlap(g, k);
  if (partOn(S, 'spinner')) { if (ORBIT_LOOK.spinner === 'blade') spinBlade(g, k, S.spin, lean, opts.still); else spinner(g, k, S.spin ? S.spin.a : 0, lean); }
  for (const b of S.balls) if (up(b)) ball(g, k, b, lean, 1, opts.outline !== false);
  FLIPPERS.forEach((F, i) => flipper(g, k, F, S.flip[i].a, lean));
  kickback(g, k, S.kick, t, opts.still, opts.kicked == null ? 9 : opts.kicked, partOn(S, 'moons'));
  plunger(g, k, S, opts.pull || 0);
  g.restore();
}

// The three windows (top lanes): slim brass posts, and between them an arched window in a
// gilt frame. Dark, a hollow engraved star; lit, gold. A full set flashes all three a moment;
// the plunger's lit window breathes with a gilt ring until the launch has had its try; a shift
// of the lit windows leaves a short streak the way they moved.
function laneWindows(g, k, S, t, still) {
  const hair = Math.max(0.8, k / 1100), L = S.lanes || [], P = LANE_POSTS, w = LANES.w * k, y1 = LANES.y1 * k, y2 = LANES.y2 * k, h = y2 - y1;
  const set = S.lanesAt != null && S.t - S.lanesAt < 1.2 ? 1 - (S.t - S.lanesAt) / 1.2 : 0;
  const A = S.aim, skill = windowShot(S) && A && (A.state === 'lit' || A.state === 'flying') ? A.lane % LANES.n : -1;
  g.save();
  for (let i = 0; i < LANES.n; i++) {
    const x = (P[i].x + LANES.post) * k, x2 = (P[i + 1].x - LANES.post) * k, cx = (x + x2) / 2, ww = x2 - x, r = ww / 2;
    const lit = !!L[i], flash = set > 0 && !still ? (Math.sin(set * 18) > 0 ? 1 : 0.4) : 0, br = 0.5 + 0.5 * Math.sin(S.t * 4);
    // the window's opening: a round-topped arch
    const arch = () => { g.beginPath(); g.moveTo(x, y2); g.lineTo(x, y1 + r); g.arc(cx, y1 + r, r, Math.PI, 0); g.lineTo(x2, y2); g.closePath(); };
    if (LANES.look === 'windows') {
      arch(); g.fillStyle = lit || flash ? `rgba(246,221,140,${flash ? 0.75 : 0.5})` : 'rgba(42,29,18,.08)'; g.fill();
      if (!lit && !flash) { g.save(); arch(); g.clip(); g.strokeStyle = 'rgba(43,29,16,.22)'; g.lineWidth = hair * 0.7; for (let yy = y1; yy < y2 + ww; yy += hair * 4) { g.beginPath(); g.moveTo(x, yy); g.lineTo(x2, yy - ww); g.stroke(); } g.restore(); }
      arch(); g.strokeStyle = gold(g, x, y1, x2, y2); g.lineWidth = hair * 2.6; g.stroke();
      arch(); g.strokeStyle = INK; g.lineWidth = hair * 1.1; g.stroke();
      // a sill under each window
      g.fillStyle = INK; g.fillRect(x - hair, y2 - hair * 0.5, ww + 2 * hair, hair * 1.6);
    }
    const sy = LANES.look === 'windows' ? y1 + r + (h - r) * 0.45 : (y1 + y2) / 2, sr = Math.min(r * 0.62, h * 0.3);
    if (lit || flash) { g.globalAlpha = flash ? 1 : 0.95; goldStar(g, cx, sy, sr, 8, hair); g.globalAlpha = 1; }
    else { g.globalAlpha = 0.55; engravedStar(g, cx, sy, sr * 0.85, 8); g.strokeStyle = INK; g.lineWidth = hair; g.stroke(); g.globalAlpha = 1; }
    if (i === skill) {
      g.globalAlpha = 0.25 + 0.3 * (still ? 1 : br); g.strokeStyle = '#c8962a'; g.lineWidth = hair * 3;
      g.beginPath(); g.arc(cx, y1 + h / 2, Math.max(r, h / 2) * (1.25 + 0.08 * br), 0, 7); g.stroke(); g.globalAlpha = 1;
    }
  }
  // the shift of the lit windows: a short streak across the tops, fading
  const sh = S.laneShift;
  if (sh && !still && S.t - sh.t < 0.35) { const e = (S.t - sh.t) / 0.35, xa = LANES.x0 * k, xb = LANES.x1 * k, yy = y1 - hair * 4;
    g.globalAlpha = 0.5 * (1 - e); g.strokeStyle = '#c8962a'; g.lineWidth = hair * 2; g.beginPath();
    const m = sh.dir > 0 ? xa + (xb - xa) * e : xb - (xb - xa) * e; g.moveTo(m - sh.dir * w * 0.8, yy); g.lineTo(m, yy); g.stroke(); g.globalAlpha = 1; }
  // the posts: slim brass pins, round at each end
  for (const Q of P) {
    const x = Q.x * k, a = Q.y1 * k, b = Q.y2 * k, pw = LANES.post * 2 * k;
    g.lineCap = 'round'; g.strokeStyle = INK; g.lineWidth = pw + hair * 1.6; g.beginPath(); g.moveTo(x, a); g.lineTo(x, b); g.stroke();
    g.strokeStyle = gold(g, x - pw, a, x + pw, b); g.lineWidth = pw; g.beginPath(); g.moveTo(x, a); g.lineTo(x, b); g.stroke();
    g.strokeStyle = 'rgba(255,246,214,.6)'; g.lineWidth = pw * 0.3; g.beginPath(); g.moveTo(x - pw * 0.15, a + pw * 0.2); g.lineTo(x - pw * 0.15, b - pw * 0.2); g.stroke();
  }
  g.restore();
}

// The chime posts: three brass plates on posts, each with a lamp set in the table in front of
// it (toward the flipper it is shot from). Dark, a hollow engraved star; lit, gold. A struck
// post rings: rings of ink spread from its face a moment. A full set flashes all three.
function chimePosts(g, k, S, t, still) {
  const hair = Math.max(0.8, k / 1100), L = S.chimes || [], At = S.chimeAt || [];
  const set = S.chimesAt != null && S.t - S.chimesAt < 1.2 ? 1 - (S.t - S.chimesAt) / 1.2 : 0;
  g.save();
  CHIME_POSTS.forEach((Q, i) => {
    const flash = set > 0 && !still ? (Math.sin(set * 18) > 0 ? 1 : 0.4) : 0, lit = !!L[i] || flash > 0;
    const lx = (Q.x + Q.nx * 0.045) * k, ly = (Q.y + Q.ny * 0.045) * k, lr = 0.013 * k;
    // the lamp in front
    if (lit) { const gl = g.createRadialGradient(lx, ly, lr * 0.4, lx, ly, lr * 2.4); gl.addColorStop(0, `rgba(246,221,140,${flash ? 0.7 : 0.45})`); gl.addColorStop(1, 'rgba(246,221,140,0)'); g.fillStyle = gl; g.beginPath(); g.arc(lx, ly, lr * 2.4, 0, 7); g.fill(); }
    g.beginPath(); g.arc(lx, ly, lr, 0, 7); g.fillStyle = '#efe3c4'; g.fill(); g.strokeStyle = INK; g.lineWidth = hair * 1.1; g.stroke();
    if (lit) goldStar(g, lx, ly, lr * 0.72, 8, hair);
    else { g.globalAlpha = 0.55; engravedStar(g, lx, ly, lr * 0.6, 8); g.strokeStyle = INK; g.lineWidth = hair; g.stroke(); g.globalAlpha = 1; }
    // the post behind the plate, and the plate: a brass bar across the face, round at the ends
    const bx = (Q.x - Q.nx * 0.012) * k, by = (Q.y - Q.ny * 0.012) * k;
    if (!(CHIMES.lit === 'sink' && L[i] && !flash)) { g.beginPath(); g.arc(bx, by, 0.008 * k, 0, 7); g.fillStyle = INK; g.fill(); }
    const pw = (CHIMES.post * 2 + 0.006) * k, x1 = Q.x1 * k, y1 = Q.y1 * k, x2 = Q.x2 * k, y2 = Q.y2 * k;
    g.lineCap = 'round';
    // a lit post that has sunk: flush with the table, a gold slot the ball rolls over
    if (CHIMES.lit === 'sink' && L[i] && !flash) {
      g.strokeStyle = 'rgba(42,29,18,.35)'; g.lineWidth = pw * 0.7 + hair * 1.4; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
      g.strokeStyle = '#e8c766'; g.lineWidth = pw * 0.55; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
    } else {
    g.strokeStyle = INK; g.lineWidth = pw + hair * 1.8; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
    g.strokeStyle = lit ? '#f1d27a' : gold(g, x1, y1, x2, y2); g.lineWidth = pw; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
    g.strokeStyle = 'rgba(255,246,214,.65)'; g.lineWidth = pw * 0.28; g.beginPath(); g.moveTo(x1 + Q.nx * pw * 0.2, y1 + Q.ny * pw * 0.2); g.lineTo(x2 + Q.nx * pw * 0.2, y2 + Q.ny * pw * 0.2); g.stroke();
    }
    // the ring of a struck post: arcs of ink spreading out from its face
    const e = At[i] != null && !still ? (S.t - At[i]) / 0.7 : 1;
    if (e < 1) {
      const a0 = Math.atan2(Q.ny, Q.nx), cx = Q.x * k, cy = Q.y * k;
      for (let j = 0; j < 3; j++) { const ee = e - j * 0.15; if (ee <= 0 || ee >= 1) continue;
        g.globalAlpha = 0.6 * (1 - ee); g.strokeStyle = j ? INK : '#c8962a'; g.lineWidth = hair * (2 - j * 0.5);
        g.beginPath(); g.arc(cx, cy, (0.03 + ee * 0.05) * k, a0 - 0.9, a0 + 0.9); g.stroke(); }
      g.globalAlpha = 1;
    }
  });
  g.restore();
}

// The black hole: a dark well with a gilt rim, ink arms of its swirl turning slowly (faster
// while it holds a ball), and a dotted ring where its pull begins. Shut (lit-only, not lit) it
// is a capped brass plate. While a ball is held, two gilt chevrons show the ways out; the one
// a flipper has chosen burns bright.
function blackHole(g, k, S, t, still) {
  const hair = Math.max(0.8, k / 1100), x = HOLE.x * k, y = HOLE.y * k, r = (HOLE.r + 0.012) * k, open = holeOpen(S);
  const held = S.balls.find(b => b.on === 'hole'), at = S.holeAt != null ? S.t - S.holeAt : 9;
  g.save();
  if (open) {
    // the reach of the pull: a faint dotted ring
    g.setLineDash([hair * 2, hair * 4]); g.strokeStyle = 'rgba(42,29,18,.28)'; g.lineWidth = hair;
    g.beginPath(); g.arc(x, y, HOLE.reach * k, 0, 7); g.stroke(); g.setLineDash([]);
    // the swirl: ink arms winding in
    const spin = (still ? 0 : S.t) * (held ? 4 : 0.8);
    g.strokeStyle = 'rgba(42,29,18,.5)'; g.lineWidth = hair * 1.1;
    for (let a = 0; a < 5; a++) { g.beginPath();
      for (let u = 0; u <= 1.001; u += 0.05) { const rr = r * (1 + 1.6 * u), th = spin + a * 2 * Math.PI / 5 + u * 2.4; const px = x + Math.cos(th) * rr, py = y + Math.sin(th) * rr; if (u === 0) g.moveTo(px, py); else g.lineTo(px, py); }
      g.stroke(); }
  }
  // the well
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, open ? '#050302' : '#5b4630'); gr.addColorStop(0.7, open ? '#1d130b' : '#7a5f3c'); gr.addColorStop(1, open ? '#3a2816' : '#a5844e');
  g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  g.strokeStyle = gold(g, x - r, y - r, x + r, y + r); g.lineWidth = hair * 2.4; g.stroke();
  g.strokeStyle = INK; g.lineWidth = hair; g.beginPath(); g.arc(x, y, r + hair * 1.4, 0, 7); g.stroke();
  // a swallow: a gold flash ringing outward
  if (at < 0.9 && !still) { const e = at / 0.9; g.globalAlpha = 0.7 * (1 - e); g.strokeStyle = '#c8962a'; g.lineWidth = hair * 2.5; g.beginPath(); g.arc(x, y, r + e * HOLE.horizon * k, 0, 7); g.stroke(); g.globalAlpha = 1; }
  // the ways out
  if (held && HOLE.ways === 'flip') {
    for (const way of ['left', 'right']) {
      const [ex, ey] = HOLE_EXIT[way], L = Math.hypot(ex, ey), ux = ex / L, uy = ey / L, on = held.way === way;
      const d0 = r + 0.012 * k, d1 = d0 + 0.03 * k, px = -uy, py = ux, w = 0.012 * k;
      g.globalAlpha = on ? 1 : 0.65 + (still ? 0 : 0.25 * Math.sin(S.t * 8));
      g.strokeStyle = on ? '#f1d27a' : '#a8761c'; g.lineWidth = hair * (on ? 3.6 : 2.6); g.lineCap = 'round';
      for (const dd of [d0, d0 + 0.014 * k]) { g.beginPath(); g.moveTo(x + ux * dd + px * w, y + uy * dd + py * w); g.lineTo(x + ux * (dd + 0.012 * k), y + uy * (dd + 0.012 * k)); g.lineTo(x + ux * dd - px * w, y + uy * dd - py * w); g.stroke(); }
      void d1;
    }
    g.globalAlpha = 1;
  }
  g.restore();
}

// The ball-save lamp, set in the middle of the apron's lip: a gilt star lit while a lost ball
// would be given back, blinking in its last two seconds; dark otherwise.
function saveLamp(g, k, S, t, still) {
  const x = 0.458 * k, y = DRAIN.lip * k, r = 0.017 * k, hair = Math.max(0.8, k / 1100);
  const left = (S.saveUntil || 0) - S.t, on = !S.wait && !S.tilt && left > 0;
  const lit = on ? (left < 2 && !still ? (Math.sin(t * 14) > 0 ? 1 : 0.25) : 1) : 0;
  g.save();
  if (lit) { const gl = g.createRadialGradient(x, y, r * 0.5, x, y, r * 2.6); gl.addColorStop(0, `rgba(246,221,140,${0.55 * lit})`); gl.addColorStop(1, 'rgba(246,221,140,0)'); g.fillStyle = gl; g.beginPath(); g.arc(x, y, r * 2.6, 0, 7); g.fill(); }
  g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = '#efe3c4'; g.fill(); g.strokeStyle = INK; g.lineWidth = hair * 1.3; g.stroke();
  if (lit) { g.globalAlpha = 0.4 + 0.6 * lit; goldStar(g, x, y, r * 0.72, 8, hair); }
  else { g.globalAlpha = 0.55; engravedStar(g, x, y, r * 0.6, 8); g.strokeStyle = INK; g.lineWidth = hair; g.stroke(); }
  g.restore();
}

// Three lamps along the ramp: what the next ride gives. Lit gold for each ball held in the
// cradle; all three pulse when the next ride lets multiball loose, and race during multiball
// (a jackpot). Before ball lock is reached they stay dark.
function rampLamps(g, k, S, t, still) {
  if (!partOn(S, 'lock')) return;
  const hair = Math.max(0.8, k / 1100), r = 0.011 * k;
  [0.3, 0.5, 0.7].forEach((f, i) => {
    const p = onRamp(RAMP.total * f), x = p.x * k, y = p.y * k;
    let on = 0;
    if (S.multi === 'on') on = still ? 1 : 0.35 + 0.65 * Math.max(0, Math.sin(t * 9 - i * 1.4));
    else if (S.multi === 'lit') on = still ? 1 : 0.5 + 0.5 * Math.sin(t * 5);
    else on = i < (S.locked || 0) ? 1 : 0;
    g.beginPath(); g.arc(x, y, r, 0, 7);
    g.fillStyle = on > 0 ? gold(g, x - r, y - r, x + r, y + r) : 'rgba(236,224,191,.85)'; g.globalAlpha = on > 0 ? 0.35 + 0.65 * on : 1; g.fill(); g.globalAlpha = 1;
    g.strokeStyle = INK; g.lineWidth = hair; g.stroke();
  });
}

// The plunger: the skill band laid in gold leaf on the lane's scale, a pointer that climbs it
// as the rod is drawn back, and the rod itself on a coiled spring that tightens as it goes.
// pull runs 0 to 1; just after a launch it swings a little below 0 as the rod springs back.
function plunger(g, k, S, pull) {
  const x0 = (LANE + 0.016) * k, w = (0.96 - LANE - 0.032) * k, hair = Math.max(1, k / 700);
  // the lit landing near the top: a gilt star in a ring, breathing, until the ball has had its try
  const A = S.aim;
  if (A && (A.state === 'lit' || A.state === 'flying') && !windowShot(S)) {
    const x = A.x * k, y = AIM.y * k, r = AIM.r * k, br = 0.5 + 0.5 * Math.sin(S.t * 4);
    g.globalAlpha = 0.18 + 0.14 * br; g.fillStyle = '#f6dd8c'; g.beginPath(); g.arc(x, y, r * 1.25, 0, 7); g.fill(); g.globalAlpha = 1;
    g.strokeStyle = INK; g.lineWidth = hair; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke();
    g.setLineDash([hair * 2, hair * 3]); g.beginPath(); g.arc(x, y, r * 0.78, 0, 7); g.stroke(); g.setLineDash([]);
    goldStar(g, x, y, r * (0.42 + 0.06 * br), 8, hair);
  }
  if (S.wait) {
    const sk = skillAt(S);
    const lo = gaugeY(Math.min(1, sk + SKILL_BAND / 2)) * k, hi = gaugeY(Math.max(0, sk - SKILL_BAND / 2)) * k;
    const inb = pull > 0 && Math.abs(pull - sk) <= SKILL_BAND / 2;
    g.fillStyle = gold(g, x0, lo, x0 + w, hi); g.globalAlpha = inb ? 0.95 : 0.6; g.fillRect(x0, lo, w, hi - lo); g.globalAlpha = 1;
    g.strokeStyle = INK; g.lineWidth = hair; g.strokeRect(x0, lo, w, hi - lo);
    if (pull > 0) {
      // the pointer: an inked wedge on the scale's left rule, in red until it's in the band
      const y = gaugeY(pull) * k, s = 0.014 * k;
      g.fillStyle = inb ? '#8a5f16' : VERM;
      g.fillRect(x0, y - Math.max(1, k / 500), w, Math.max(2, k / 250));
      g.beginPath(); g.moveTo(x0 - s, y - s * 0.7); g.lineTo(x0, y); g.lineTo(x0 - s, y + s * 0.7); g.closePath(); g.fill();
    }
  }
  // the rod: its head under the ball, drawn down toward the foot of the page
  const top = LANE_FLOOR, travel = 0.075, base = 1.985;
  const py = (top + Math.max(-0.2, pull) * travel) * k, ph = 0.018 * k;
  const cx = x0 + w / 2, sw = w * 0.62;
  // the spring between the head and the base: as many coils always, so drawn tighter as it shortens
  const y0 = py + ph, y1 = base * k, coils = 7;
  g.strokeStyle = INK; g.lineWidth = Math.max(1, k / 520);
  g.beginPath(); g.moveTo(cx, y0);
  for (let i = 0; i <= coils * 2; i++) g.lineTo(cx + (i % 2 ? sw / 2 : -sw / 2) * (i && i < coils * 2 ? 1 : 0), y0 + (y1 - y0) * i / (coils * 2));
  g.stroke();
  g.fillStyle = INK; g.fillRect(x0 + 0.006 * k, y1, w - 0.012 * k, Math.max(2, k / 300));
  g.fillStyle = gold(g, x0, py, x0 + w, py + ph); g.fillRect(x0 + 0.004 * k, py, w - 0.008 * k, ph);
  g.strokeStyle = INK; g.lineWidth = hair; g.strokeRect(x0 + 0.004 * k, py, w - 0.008 * k, ph);
}

// A finished picture, small or large: the page, the chart and the path, with no moving parts.
export function drawPicture(g, k, pic, sky = { time: 'night', season: 'winter' }) {
  drawTable(g, k, sky, undefined, pic.v === 2 ? chartOf(pic.n) : null);
  drawChart(g, k, pic.n, pic.lit, pic.done, { noNames: k < 200, v: pic.v || 1, still: true });
  drawPath(g, k, pic.path, 1, 0.7);
}

// The emblem on the launcher: a gilt ringed planet on an inked orbit, on parchment.
export const EMBLEM = () =>
  `<rect x="6" y="6" width="48" height="48" rx="6" fill="#efe2c2" stroke="#2b1d10" stroke-width="1.4"/>` +
  `<ellipse cx="30" cy="31" rx="21" ry="15" stroke="#2b1d10" stroke-width="0.8" stroke-dasharray="1 2.4" fill="none" transform="rotate(-12 30 31)"/>` +
  `<circle cx="22" cy="27" r="7" fill="#d9a050" stroke="#2b1d10" stroke-width="1.2"/><path d="M11 30Q22 21 33 24" stroke="#2b1d10" stroke-width="1.4" fill="none"/>` +
  `<circle cx="44" cy="40" r="3.4" fill="#d8d2c0" stroke="#2b1d10" stroke-width="1"/>` +
  `<path d="M42 12l1.4 4.1 4.3.1-3.4 2.6 1.2 4.2-3.5-2.5-3.5 2.5 1.2-4.2-3.4-2.6 4.3-.1Z" fill="#c8962a" stroke="#2b1d10" stroke-width=".8"/>`;

// The voyage map: a sea chart on parchment. A dotted route runs down the page past each
// leg's island, a star for each chart (gilt once passed), the chart you're on ringed in red.
export function drawVoyage(g, w, h, n, at = n) {
  const cur = legInfo(Math.max(n, at)), legs = Math.max(LEGS.length, cur.index + 2), rnd = mulberry(7), hair = Math.max(0.8, w / 400);
  const pg = g.createRadialGradient(w / 2, h * 0.45, w * 0.1, w / 2, h / 2, Math.max(w, h) * 0.75);
  pg.addColorStop(0, '#f3e8cc'); pg.addColorStop(0.7, '#e7d5ac'); pg.addColorStop(1, '#c9ad78');
  g.fillStyle = pg; g.fillRect(0, 0, w, h);
  // the sea, washed in
  g.fillStyle = 'rgba(110,150,170,.08)';
  for (let i = 0; i < 40; i++) { g.beginPath(); g.ellipse(rnd() * w, rnd() * h, w * (0.1 + rnd() * 0.2), h * (0.03 + rnd() * 0.05), 0, 0, 7); g.fill(); }
  // rhumb lines from a compass point, as on a sea chart
  const rx = w * 0.5, ry = h * 0.5;
  g.strokeStyle = 'rgba(70,45,20,.12)'; g.lineWidth = hair * 0.7;
  for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; g.beginPath(); g.moveTo(rx, ry); g.lineTo(rx + Math.cos(a) * h, ry + Math.sin(a) * h); g.stroke(); }
  const pts = [], isle = L => [w * (L % 2 ? 0.66 : 0.34), h * (0.1 + 0.8 * L / Math.max(1, legs - 1))];
  for (let L = 0; L < legs; L++) for (let c = 0; c < LEG; c++) {
    const [cx, cy] = isle(L), a = Math.PI * (L % 2 ? 1.25 - c * 0.5 / (LEG - 1) * 1.5 : -0.25 + c * 0.5 / (LEG - 1) * 1.5);
    pts.push([cx + Math.cos(a) * w * 0.12, cy + Math.sin(a) * h * 0.05, L, L * LEG + c + 1]);
  }
  for (let L = 0; L < legs; L++) {
    const [cx, cy] = isle(L), info = legInfo(L * LEG + 1), here = L === cur.index, ahead = L > cur.index;
    // an island: an inked coast with lines of water round it
    const coast = s => { g.beginPath(); for (let i = 0; i <= 30; i++) { const t = i / 30 * Math.PI * 2, f = 1 + 0.18 * Math.sin(t * 3 + L) + 0.08 * Math.sin(t * 7 + L * 2); g[i ? 'lineTo' : 'moveTo'](cx + Math.cos(t) * w * 0.07 * f * s, cy + Math.sin(t) * h * 0.028 * f * s); } g.closePath(); };
    coast(1); g.fillStyle = ahead ? 'rgba(200,180,130,.25)' : 'rgba(170,190,120,.35)'; g.fill(); g.strokeStyle = ahead ? 'rgba(43,29,16,.4)' : INK; g.lineWidth = hair * 1.2; g.stroke();
    for (const s of [1.25, 1.5]) { coast(s); g.strokeStyle = `rgba(70,45,20,${ahead ? 0.12 : 0.25})`; g.lineWidth = hair * 0.6; g.stroke(); }
    g.font = font(here ? '' : 'italic', w * 0.05); g.textBaseline = 'middle';
    g.textAlign = cx > w / 2 ? 'right' : 'left'; g.fillStyle = ahead ? 'rgba(43,29,16,.45)' : INK;
    g.fillText(info.name, cx > w / 2 ? cx - w * 0.22 : cx + w * 0.22, cy);
  }
  g.setLineDash([hair, w / 60]); g.strokeStyle = INK; g.lineWidth = hair * 1.4; g.lineCap = 'round';
  g.beginPath(); pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.stroke(); g.setLineDash([]);
  pts.forEach(([x, y, , m]) => {
    const done = m < n, here = m === at, r = w * (here ? 0.028 : 0.018);
    if (done || here) goldStar(g, x, y, r, 6, hair);
    else { engravedStar(g, x, y, r * 0.8); g.fillStyle = 'rgba(243,232,204,.8)'; g.fill(); g.strokeStyle = 'rgba(70,45,20,.6)'; g.lineWidth = hair; g.stroke(); }
    if (here) { g.strokeStyle = VERM; g.lineWidth = hair * 1.6; g.beginPath(); g.arc(x, y, r * 1.6, 0, 7); g.stroke(); }
  });
}

// A constellation comes alive for a moment when it is drawn in: a bird flaps, a fox hops,
// a boat sways, a windmill turns, a lantern glows. `e` runs 0 to 1; it ends where it began.
// It moves as gold leaf over its inked lines.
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
  const col = rgbOf(INKS[(sec.col || 0) % 6]), a = Math.min(1, e * 8) * (1 - e ** 3);
  g.save();
  if (mv === 'glow') {
    const R0 = 0.22 * k * (0.6 + env), gl = g.createRadialGradient(cx * k, cy * k, 0, cx * k, cy * k, R0);
    gl.addColorStop(0, `rgba(${col},${0.25 * a})`); gl.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = gl; g.beginPath(); g.arc(cx * k, cy * k, R0, 0, 7); g.fill();
  }
  g.lineCap = 'round'; g.globalAlpha = a;
  const lines = () => { g.beginPath(); for (const [i, j] of sec.lines) { const p = at[sec.panes.indexOf(i)], q = at[sec.panes.indexOf(j)]; if (p && q) { g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); } } };
  lines(); g.strokeStyle = INK; g.lineWidth = Math.max(2, k / 150); g.stroke();
  lines(); g.strokeStyle = gold(g, 0, 0, k, 2 * k); g.lineWidth = Math.max(1, k / 300); g.stroke();
  for (const [x, y] of at) goldStar(g, x, y, Math.max(3, k / 90), 6, Math.max(0.8, k / 1100));
  g.restore();
}

// Gold dust shed by a lit ball: each mote is { x, y, vx, vy, life, col } (life 1 to 0).
export function drawDust(g, k, dust) {
  if (!dust.length) return;
  g.save();
  for (const d of dust) {
    g.fillStyle = d.col % 2 ? `rgba(168,120,36,${0.85 * d.life})` : hexA(INKS[d.col] || INKS[0], 0.7 * d.life);
    const r = Math.max(0.8, k / 400) * (0.5 + d.life), x = d.x * k, y = d.y * k;
    g.beginPath(); g.moveTo(x, y - r * 1.4); g.lineTo(x + r, y); g.lineTo(x, y + r * 1.4); g.lineTo(x - r, y); g.closePath(); g.fill();
  }
  g.restore();
}

// The opening: the page is blank, and the engraving spreads out from the sun, an inked ring at its edge.
export function drawOpening(g, k, e) {
  if (e >= 1) return;
  const s = e * e * (3 - 2 * e), R1 = 0.03 * k + s * 1.9 * k, x = SUN.x * k, y = SUN.y * k;
  g.save(); tablePath(g, k); g.clip();
  g.beginPath(); g.rect(0, 0, k, 2.1 * k); g.arc(x, y, R1, 0, 7, true);
  g.fillStyle = `rgba(239,226,194,${0.97 * Math.min(1, (1 - e) * 4)})`; g.fill();
  g.strokeStyle = hexA(INK, 0.7 * (1 - e)); g.lineWidth = Math.max(1.5, k / 400);
  g.beginPath(); g.arc(x, y, R1, 0, 7); g.stroke();
  g.lineWidth = Math.max(0.8, k / 1100); g.beginPath(); g.arc(x, y, R1 * 0.96, 0, 7); g.stroke();
  g.restore();
}

// ---------- sky events ----------

// The comet, as old woodcuts drew one: a gilt head with rays, and a tail of fine ink
// strokes streaming away from the sun over a pale wash. Catch its head with the ball.
export function drawComet(g, k, S, still) {
  if (!S.comet) return;
  const h = cometAt(S.comet, S.t);
  if (h.f < 0 || h.f >= 1) return;
  const a = Math.min(1, h.f * 10, (1 - h.f) * 10), x = h.x * k, y = h.y * k, hair = Math.max(0.8, k / 1100);
  const mx = S.comet.x1 - S.comet.x0, my = S.comet.y1 - S.comet.y0, ml = Math.hypot(mx, my) || 1;
  let tx = h.x - SUN.x - mx / ml * 0.6, ty = h.y - SUN.y - my / ml * 0.6; const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
  const L = 0.34 * k, W = 0.05 * k, nx = -ty, ny = tx;
  g.save(); tablePath(g, k); g.clip(); g.globalAlpha = a;
  // the wash under the tail
  const gr = g.createLinearGradient(x, y, x + tx * L, y + ty * L);
  gr.addColorStop(0, 'rgba(90,120,180,.22)'); gr.addColorStop(1, 'rgba(90,120,180,0)');
  g.fillStyle = gr; g.beginPath(); g.moveTo(x + nx * W * 0.2, y + ny * W * 0.2);
  g.quadraticCurveTo(x + tx * L * 0.5 + nx * W, y + ty * L * 0.5 + ny * W, x + tx * L + nx * W * 0.7, y + ty * L + ny * W * 0.7);
  g.lineTo(x + tx * L - nx * W * 0.7, y + ty * L - ny * W * 0.7);
  g.quadraticCurveTo(x + tx * L * 0.5 - nx * W, y + ty * L * 0.5 - ny * W, x - nx * W * 0.2, y - ny * W * 0.2); g.fill();
  // the tail's ink strokes, fanning and thinning, waving a little as it goes
  g.lineCap = 'round';
  for (let i = -6; i <= 6; i++) {
    const f = i / 6, len = L * (1 - Math.abs(f) * 0.35), wob = still ? 0 : Math.sin(S.t * 3 + i) * 0.006 * k;
    g.strokeStyle = hexA(INK, 0.55 * (1 - Math.abs(f) * 0.5)); g.lineWidth = hair * (1.2 - Math.abs(f) * 0.5);
    g.beginPath(); g.moveTo(x + nx * f * W * 0.15, y + ny * f * W * 0.15);
    g.quadraticCurveTo(x + tx * len * 0.5 + nx * (f * W * 0.6 + wob), y + ty * len * 0.5 + ny * (f * W * 0.6 + wob), x + tx * len + nx * f * W * 0.8, y + ty * len + ny * f * W * 0.8); g.stroke();
  }
  // where it can be caught
  g.strokeStyle = sep(0.35); g.lineWidth = hair; g.setLineDash([hair * 2, hair * 4]);
  g.beginPath(); g.arc(x, y, COMET.catchR * k, 0, 7); g.stroke(); g.setLineDash([]);
  // the head: rays, then a gilt star
  const r = 0.022 * k;
  g.strokeStyle = INK; g.lineWidth = hair;
  for (let i = 0; i < 12; i++) { const an = i * Math.PI / 6 + (still ? 0 : S.t), l = r * (i % 2 ? 1.5 : 2.1); g.beginPath(); g.moveTo(x + Math.cos(an) * r * 0.7, y + Math.sin(an) * r * 0.7); g.lineTo(x + Math.cos(an) * l, y + Math.sin(an) * l); g.stroke(); }
  goldStar(g, x, y, r, 8, hair * 1.2);
  g.restore();
}

// A falling star in the shower, drawn among the stars (inside the chart's turn): an inked
// streak with a gilt head, landing on the star it lights. `e` runs 0 to 1 as it falls.
export function drawMeteor(g, k, q, e) {
  const sx = q.x + 0.22, sy = q.y - 0.5, f = e * e, x = (sx + (q.x - sx) * f) * k, y = (sy + (q.y - sy) * f) * k;
  const bx = (sx + (q.x - sx) * Math.max(0, f - 0.25)) * k, by = (sy + (q.y - sy) * Math.max(0, f - 0.25)) * k;
  g.save(); g.lineCap = 'round';
  const gr = g.createLinearGradient(bx, by, x, y);
  gr.addColorStop(0, hexA(INK, 0)); gr.addColorStop(1, hexA(INK, 0.85));
  g.strokeStyle = gr; g.lineWidth = Math.max(1.5, k / 300); g.beginPath(); g.moveTo(bx, by); g.lineTo(x, y); g.stroke();
  goldStar(g, x, y, Math.max(3, k / 110), 6, Math.max(0.8, k / 1100));
  g.restore();
}
// where a falling star landed: an inked ring spreading out (`e` 0 to 1)
export function drawLanding(g, k, q, e) {
  g.save();
  g.strokeStyle = hexA(INK, 0.6 * (1 - e)); g.lineWidth = Math.max(0.8, k / 500 * (1 - e) * 2);
  g.beginPath(); g.arc(q.x * k, q.y * k, (0.015 + 0.06 * e) * k, 0, 7); g.stroke();
  g.restore();
}
// The shower itself: fine inked streaks crossing the whole page while it lasts.
export function drawShowerSky(g, k, t, a) {
  g.save(); tablePath(g, k); g.clip(); g.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    const p = (t * 0.55 + i * 0.37) % 1.6, seed = Math.floor(t * 0.55 + i * 0.37 - p + 0.0001) * 7 + i * 13;
    if (p > 1) continue;
    const x0 = (((Math.sin(seed * 91.7) + 1) / 2) * 1.1 - 0.05) * k, y0 = (((Math.sin(seed * 37.3) + 1) / 2) * 0.8) * k;
    const x = x0 - p * 0.35 * k, y = y0 + p * 0.7 * k, al = 0.5 * a * Math.sin(Math.PI * p);
    const gr = g.createLinearGradient(x + 0.08 * k, y - 0.16 * k, x, y);
    gr.addColorStop(0, hexA(INK, 0)); gr.addColorStop(1, hexA(INK, al));
    g.strokeStyle = gr; g.lineWidth = Math.max(1, k / 600); g.beginPath(); g.moveTo(x + 0.08 * k, y - 0.16 * k); g.lineTo(x, y); g.stroke();
  }
  g.restore();
}
// The Grand Alignment as an eclipse: an indigo dusk washes over the page, and the sun's
// corona streams out round the moon in engraved rays, straight and wavy.
export function drawEclipse(g, k, t, a, still) {
  const x = SUN.x * k, y = SUN.y * k, hair = Math.max(0.8, k / 1100);
  g.save(); tablePath(g, k); g.clip();
  const v = g.createRadialGradient(x, y, 0.12 * k, x, y, 1.4 * k);
  v.addColorStop(0, 'rgba(40,44,90,0)'); v.addColorStop(1, `rgba(40,44,90,${0.3 * a})`);
  g.fillStyle = v; g.fillRect(0, 0, k, 2.1 * k);
  const turn = still ? 0 : t * 0.15;
  g.lineCap = 'round';
  for (let i = 0; i < 24; i++) {
    const ang = turn + i * Math.PI / 12 + Math.sin(i * 7.3) * 0.08, len = (0.09 + 0.06 * ((Math.sin(i * 3.1) + 1) / 2) + (still ? 0 : 0.012 * Math.sin(t * 1.3 + i))) * k, r0 = 0.04 * k;
    g.strokeStyle = i % 2 ? hexA(INK, 0.6 * a) : `rgba(176,126,36,${0.8 * a})`; g.lineWidth = (i % 2 ? 1 : 1.6) * hair;
    g.beginPath();
    for (let j = 0; j <= 10; j++) { const rr = r0 + (len - r0) * j / 10, w = i % 2 ? 0 : Math.sin(j * 0.9) * 0.004 * k; g[j ? 'lineTo' : 'moveTo'](x + Math.cos(ang) * rr - Math.sin(ang) * w, y + Math.sin(ang) * rr + Math.cos(ang) * w); }
    g.stroke();
  }
  g.restore();
}

// A new table part's show-me (PARTS in pinballsky.js): the page dimmed but for the part, a
// gilt ring round it, and a ghost ball riding the shot that plays it, for DEMO_SECS, then the
// ring stays. `e` is seconds since it began.
export const DEMO_SECS = 5;
const demoPath = D => {
  if (D.path === 'ramp') { const up = [[0.6, 1.62], [0.36, 1.25], [0.22, 1.02]]; for (let s = 0; s <= 1; s += 0.05) { const p = onRamp(s * RAMP.total); up.push([p.x, p.y]); } return up; }
  return Array.isArray(D.path) ? D.path : null;
};
function along(pts, f) {
  const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const d = f * L[L.length - 1]; let i = 1; while (i < L.length - 1 && L[i] < d) i++;
  const u = (d - L[i - 1]) / ((L[i] - L[i - 1]) || 1);
  return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * u, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * u];
}
export function drawDemo(g, k, D, e, still) {
  const fade = Math.min(1, e / 0.4), live = !still && e < DEMO_SECS;
  g.save(); tablePath(g, k); g.clip();
  // the dimmed page, with a clear circle where the part is
  if (D.spot) {
    const [x, y, r] = D.spot, gr = g.createRadialGradient(x * k, y * k, r * k, x * k, y * k, (r + 0.05) * k);
    gr.addColorStop(0, hexA(INK, 0)); gr.addColorStop(1, hexA(INK, 0.55 * fade)); g.fillStyle = gr;
  } else g.fillStyle = hexA(INK, 0.4 * fade);
  g.fillRect(0, 0, 1.2 * k, 2.1 * k);
  if (D.spot) {
    const pulse = live ? 0.5 + 0.5 * Math.sin(e * 5) : 1, [x, y, r] = D.spot;
    g.strokeStyle = gold(g, (x - r) * k, (y - r) * k, (x + r) * k, (y + r) * k); g.lineWidth = Math.max(2, k / 260) * (1 + 0.3 * pulse);
    g.globalAlpha = fade; g.beginPath(); g.arc(x * k, y * k, r * k * (1 + 0.06 * pulse), 0, 7); g.stroke(); g.globalAlpha = 1;
  }
  if (live && D.path === 'comet') { const f = (e % 2.5) / 2.5; drawComet(g, k, { comet: { t0: 0, x0: -0.05, x1: 0.86, y0: 0.22, y1: 0.55 }, t: f * COMET.secs }, false); }
  if (live && D.path === 'shower') drawShowerSky(g, k, e * 1.6, fade);
  const pts = demoPath(D);
  if (live && pts) {
    const f = (e % 1.8) / 1.5;
    if (f <= 1) {
      g.fillStyle = INK;
      for (let j = 1; j <= 8; j++) { const q = along(pts, Math.max(0, f - j * 0.025)); g.globalAlpha = 0.35 * (1 - j / 9); g.beginPath(); g.arc(q[0] * k, q[1] * k, R * k * 0.4, 0, 7); g.fill(); }
      g.globalAlpha = 0.85; const [x, y] = along(pts, f); drawBall(g, x * k, y * k, R * k); g.globalAlpha = 1;
    }
  }
  g.restore();
}

// The bonus count as a ball ends: a label on the page, its lines written one after another,
// then the total; it fades after TALLY_MS (a tap clears it sooner).
export const TALLY_MS = 3600;
export function drawTally(g, k, e, ms, still) {
  const rows = [];
  if (e.tilt) rows.push(['Tilted', 'no bonus']);
  else {
    if (e.stars) rows.push([`${e.stars} star${e.stars === 1 ? '' : 's'}`, (e.stars * 10).toLocaleString('en-US')]);
    if (e.figs) rows.push([`${e.figs} figure${e.figs === 1 ? '' : 's'}`, (e.figs * 250).toLocaleString('en-US')]);
    if (e.missions) rows.push([`${e.missions} mission${e.missions === 1 ? '' : 's'}`, (e.missions * 1000).toLocaleString('en-US')]);
    if (e.x > 1) rows.push(['Bonus ×', String(e.x)]);
  }
  const step = still ? 0 : 420, shown = Math.min(rows.length, Math.floor(ms / Math.max(1, step)) + 1), total = still || ms > rows.length * step;
  const a = Math.min(1, ms / 200, (TALLY_MS - ms) / 400);
  if (a <= 0) return;
  const w = 0.5 * k, lh = 0.045 * k, h = (rows.length + 2.2) * lh, x = 0.47 * k - w / 2, y = 1.0 * k - h / 2, hair = Math.max(0.8, k / 1100);
  g.save(); g.globalAlpha = a;
  g.fillStyle = 'rgba(241,229,198,.95)'; g.fillRect(x, y, w, h);
  g.strokeStyle = INK; g.lineWidth = 1.5 * hair; g.strokeRect(x, y, w, h); g.lineWidth = hair; g.strokeRect(x + 4, y + 4, w - 8, h - 8);
  g.textBaseline = 'middle'; g.fillStyle = INK;
  g.font = font('', k * 0.034); g.textAlign = 'center'; g.fillText('Bonus', 0.47 * k, y + lh * 0.75);
  g.font = font('italic', k * 0.028);
  rows.slice(0, shown).forEach(([l, r], i) => { const yy = y + lh * (1.75 + i); g.textAlign = 'left'; g.fillText(l, x + 0.04 * k, yy); g.textAlign = 'right'; g.fillText(r, x + w - 0.04 * k, yy); });
  if (total && !e.tilt) { g.font = font('', k * 0.036); g.fillStyle = VERM; g.textAlign = 'center'; g.fillText(e.pts.toLocaleString('en-US'), 0.47 * k, y + lh * (1.75 + rows.length)); }
  g.restore();
}

// ---------- the star atlas (pinball.js) ----------

// A figure or constellation as an atlas page draws it: the shape on parchment, its stars
// sized by brightness (mag, when given), its lines inked; unseen, only a faint frame.
export function drawAtlasShape(g, w, h, F, opts = {}) {
  const hair = Math.max(0.8, w / 300);
  g.fillStyle = PAPER; g.fillRect(0, 0, w, h);
  g.strokeStyle = INK; g.lineWidth = hair * 1.4; g.strokeRect(hair, hair, w - 2 * hair, h - 2 * hair);
  g.lineWidth = hair * 0.6; g.strokeRect(hair * 4, hair * 4, w - 8 * hair, h - 8 * hair);
  if (!opts.seen) {
    g.font = font('italic', h * 0.42); g.fillStyle = sep(0.25); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', w / 2, h / 2);
    return;
  }
  const m = Math.min(w, h) * 0.36, cx = w / 2, cy = h / 2, at = j => [cx + F.p[j][0] * m, cy + F.p[j][1] * m];
  g.strokeStyle = opts.real ? VERM : INK; g.lineWidth = hair * 1.2; g.lineCap = 'round'; g.beginPath();
  for (const [a, b] of F.l) { const [x1, y1] = at(a), [x2, y2] = at(b); g.moveTo(x1, y1); g.lineTo(x2, y2); }
  g.stroke();
  F.p.forEach((_, j) => {
    const [x, y] = at(j), mag = F.mag ? F.mag[j] : 2, r = Math.max(1.6, (4.2 - Math.min(4.5, mag)) * 1.25) * hair;
    goldStar(g, x, y, r * 1.4, mag < 1 ? 8 : 6, hair * 0.8);
  });
}
// A planet's portrait for its atlas page.
export function drawPlanetIcon(g, look, x, y, r) { planet(g, look, x, y, r, 0, 0); }
// The sky tonight, as the atlas's first plate: tonight's orrery in a ring, with the moon.
export function drawTonightPlate(g, w, h, ms) {
  g.fillStyle = PAPER; g.fillRect(0, 0, w, h);
  const r = Math.min(w, h) * 0.44, cx = w / 2, cy = h / 2, hair = Math.max(0.8, w / 300);
  g.strokeStyle = INK; g.lineWidth = hair; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke();
  g.beginPath(); g.arc(cx, cy, r * 0.42, 0, 7); g.stroke();
  for (let i = 0; i < 72; i++) { const t = i * Math.PI / 36, l = i % 6 ? 0.03 : 0.06; g.beginPath(); g.moveTo(cx + Math.cos(t) * r, cy + Math.sin(t) * r); g.lineTo(cx + Math.cos(t) * r * (1 - l), cy + Math.sin(t) * r * (1 - l)); g.stroke(); }
  g.fillStyle = '#c98a1e'; g.beginPath(); g.arc(cx, cy, r * 0.12, 0, 7); g.fill(); g.stroke();
  tonightOrrery(g, w, cx, cy, r, ms);
}
// Tonight's moon, for the "Look up tonight" card.
export function drawMoon(g, cx, cy, r, ph) {
  g.fillStyle = '#5e4d33'; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill();
  g.fillStyle = '#f3e6bf'; moonLit(g, cx, cy, r, ph); g.fill();
  g.strokeStyle = INK; g.lineWidth = Math.max(1, r / 20); g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke();
}

// ---------- moments of wonder (WONDERS in pinballsky.js) ----------
// A fireball on a meteor shower's peak night: a bright head that crosses the whole sky in a
// second or so, sparks shed behind it, and a trail that hangs on as smoke. `e` 0 to 1 over 3 s.
export const FIREBALL_SECS = 3;
export function drawFireball(g, k, e) {
  const sx = 0.92, sy = 0.1, ex = 0.06, ey = 1.3, f = Math.min(1, e / 0.4), hx = sx + (ex - sx) * f, hy = sy + (ey - sy) * f;
  const smoke = Math.max(0, 1 - Math.max(0, e - 0.35) / 0.65);
  g.save(); tablePath(g, k); g.clip(); g.lineCap = 'round';
  // the smoke trail, widest where the head has been longest
  const tail = Math.max(0, f - 0.7);
  const gr = g.createLinearGradient((sx + (ex - sx) * tail) * k, (sy + (ey - sy) * tail) * k, hx * k, hy * k);
  gr.addColorStop(0, hexA(INK, 0)); gr.addColorStop(0.6, hexA(INK, 0.3 * smoke)); gr.addColorStop(1, hexA(INK, 0.7 * smoke));
  g.strokeStyle = gr; g.lineWidth = k * 0.02; g.beginPath(); g.moveTo((sx + (ex - sx) * tail) * k, (sy + (ey - sy) * tail) * k); g.lineTo(hx * k, hy * k); g.stroke();
  const core = g.createLinearGradient((sx + (ex - sx) * Math.max(0, f - 0.2)) * k, (sy + (ey - sy) * Math.max(0, f - 0.2)) * k, hx * k, hy * k);
  core.addColorStop(0, 'rgba(246,221,140,0)'); core.addColorStop(1, `rgba(246,221,140,${0.95 * smoke})`);
  g.strokeStyle = core; g.lineWidth = k * 0.009; g.beginPath(); g.moveTo((sx + (ex - sx) * Math.max(0, f - 0.2)) * k, (sy + (ey - sy) * Math.max(0, f - 0.2)) * k); g.lineTo(hx * k, hy * k); g.stroke();
  // sparks shed along the way, drifting and going out
  const R = mulberry(19);
  for (let i = 0; i < 26; i++) {
    const at = R() * 0.95, born = at * 0.4, age = e - born, side = (R() - 0.5) * 0.06, fall = R() * 0.05;
    if (age < 0 || age > 0.5 || at > f) continue;
    const px = sx + (ex - sx) * at + side * 0.6, py = sy + (ey - sy) * at + side * 0.3 + fall * age * 2;
    g.fillStyle = `rgba(214,150,40,${0.9 * (1 - age / 0.5)})`; g.beginPath(); g.arc(px * k, py * k, k * 0.005 * (1 - age), 0, 7); g.fill();
  }
  // the head, and its last flare as it burns out
  const flare = f >= 1 ? Math.max(0, 1 - (e - 0.4) / 0.25) : 1, r = k * (f >= 1 ? 0.045 + 0.06 * (1 - flare) : 0.045);
  if (flare > 0) {
    const gl = g.createRadialGradient(hx * k, hy * k, 0, hx * k, hy * k, r * 2.2);
    gl.addColorStop(0, `rgba(255,246,214,${flare})`); gl.addColorStop(0.35, `rgba(240,190,80,${0.75 * flare})`); gl.addColorStop(1, 'rgba(200,120,40,0)');
    g.fillStyle = gl; g.beginPath(); g.arc(hx * k, hy * k, r * 2.2, 0, 7); g.fill();
    if (f < 1) goldStar(g, hx * k, hy * k, k * 0.022, 8, Math.max(0.8, k / 900));
  }
  g.restore();
}
// The sun at rest on a solstice: a gilt sun with a sleeping face sits on the apron, its rays
// turning slowly, then fades as the game begins (`a` 0 to 1, `t` seconds).
export function drawRestingSun(g, k, a, t, face = true) {
  if (a <= 0) return;
  const cx = 0.458 * k, cy = 1.845 * k, r = 0.042 * k, hair = Math.max(0.8, k / 1100);
  g.save(); g.globalAlpha = a;
  // it sits on the apron's cartouche as on a horizon, its lower edge tucked behind
  if (face) { g.beginPath(); g.rect(0, 0, k * 2, k * 3); g.ellipse(0.458 * k, 1.93 * k, 0.22 * k, 0.07 * k, 0, 0, 7); g.clip('evenodd'); }
  const gl = g.createRadialGradient(cx, cy, r * 0.5, cx, cy, r * 3); gl.addColorStop(0, 'rgba(240,200,110,.55)'); gl.addColorStop(1, 'rgba(240,200,110,0)');
  g.fillStyle = gl; g.beginPath(); g.arc(cx, cy, r * 3, 0, 7); g.fill();
  // rays: straight and flame-like by turns, as engravers drew the sun
  for (let i = 0; i < 16; i++) {
    const an = i / 16 * Math.PI * 2 + t * 0.12, long = i % 2 ? 1.6 : 1.95, c = Math.cos(an), s = Math.sin(an), px = -s, py = c, w = r * (i % 2 ? 0.16 : 0.2);
    g.beginPath(); g.moveTo(cx + c * r * 0.95 + px * w, cy + s * r * 0.95 + py * w);
    if (i % 2) g.lineTo(cx + c * r * long, cy + s * r * long);
    else g.quadraticCurveTo(cx + c * r * 1.5 + px * w * 2.2, cy + s * r * 1.5 + py * w * 2.2, cx + c * r * long, cy + s * r * long);
    g.lineTo(cx + c * r * 0.95 - px * w, cy + s * r * 0.95 - py * w); g.closePath();
    g.fillStyle = gold(g, cx - r * 2, cy - r * 2, cx + r * 2, cy + r * 2); g.fill(); g.strokeStyle = INK; g.lineWidth = hair; g.stroke();
  }
  g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fillStyle = gold(g, cx - r, cy - r, cx + r, cy + r); g.fill(); g.strokeStyle = INK; g.lineWidth = hair * 1.4; g.stroke();
  // asleep: closed eyes, a small smile
  if (face) {
  g.lineWidth = hair * 1.2; g.lineCap = 'round';
  for (const sx of [-1, 1]) { g.beginPath(); g.arc(cx + sx * r * 0.36, cy - r * 0.3, r * 0.17, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke(); }
  g.beginPath(); g.arc(cx, cy - r * 0.02, r * 0.28, 0.25 * Math.PI, 0.75 * Math.PI); g.stroke();
  }
  g.restore();
}
// The beast of the margin: a sea serpent rising from engraved waves at the chart's left edge,
// where old maps kept their monsters, then sinking again. `e` 0 to 1 over its 4 s.
export const MONSTER_SECS = 4;
export function drawMonster(g, k, e) {
  const rise = Math.max(0, Math.min(1, e / 0.15, (1 - e) / 0.2)), sm = rise * rise * (3 - 2 * rise);
  if (sm <= 0) return;
  const wx = 0.21, wy = 1.36, hair = Math.max(0.8, k / 1100), X = x => x * k, Y = y => y * k;
  const GREEN = '#5d7d5a';
  g.save(); tablePath(g, k); g.clip(); g.lineCap = 'round'; g.lineJoin = 'round';
  g.translate(wx * k, wy * k); g.scale(1.2, 1.2); g.translate(-wx * k, -wy * k);
  // waves first, fading in
  g.strokeStyle = hexA(INK, 0.75 * Math.min(1, rise * 2)); g.lineWidth = hair * 1.2;
  for (let j = 0; j < 3; j++) {
    g.beginPath();
    for (let x = wx - 0.12 + j * 0.01; x <= wx + 0.13 - j * 0.01; x += 0.004) { const y = wy + j * 0.011 + Math.sin(x * 140 + e * 6 + j) * 0.003; x === wx - 0.12 + j * 0.01 ? g.moveTo(X(x), Y(y)) : g.lineTo(X(x), Y(y)); }
    g.stroke();
  }
  // above the water only
  g.save(); g.beginPath(); g.rect(0, 0, k, Y(wy + 0.002)); g.clip();
  g.translate(0, Y(wy) * (1 - sm)); g.scale(1, sm); g.translate(0, 0);
  const body = (draw, w) => { draw(); g.strokeStyle = INK; g.lineWidth = k * w + hair * 2.4; g.stroke(); draw(); g.strokeStyle = GREEN; g.lineWidth = k * w; g.stroke(); draw(); g.strokeStyle = 'rgba(239,226,194,.55)'; g.lineWidth = k * w * 0.25; g.stroke(); };
  // the humps, each with a vermilion fin
  for (const [hx, hr] of [[-0.075, 0.016], [-0.03, 0.02], [0.015, 0.018]]) {
    body(() => { g.beginPath(); g.arc(X(wx + hx), Y(wy + 0.004), hr * k, Math.PI, 2 * Math.PI); }, 0.011);
    g.beginPath(); g.moveTo(X(wx + hx - 0.008), Y(wy - hr - 0.003)); g.lineTo(X(wx + hx + 0.002), Y(wy - hr - 0.02)); g.lineTo(X(wx + hx + 0.008), Y(wy - hr - 0.002)); g.closePath();
    g.fillStyle = VERM; g.fill(); g.strokeStyle = INK; g.lineWidth = hair; g.stroke();
  }
  // the tail, curling up
  body(() => { g.beginPath(); g.moveTo(X(wx - 0.1), Y(wy + 0.004)); g.bezierCurveTo(X(wx - 0.11), Y(wy - 0.03), X(wx - 0.135), Y(wy - 0.04), X(wx - 0.13), Y(wy - 0.022)); }, 0.006);
  // the neck and head, looking back across the chart
  body(() => { g.beginPath(); g.moveTo(X(wx + 0.045), Y(wy + 0.004)); g.bezierCurveTo(X(wx + 0.05), Y(wy - 0.05), X(wx + 0.08), Y(wy - 0.07), X(wx + 0.095), Y(wy - 0.06)); }, 0.011);
  const hx = X(wx + 0.1), hy = Y(wy - 0.06);
  g.beginPath(); g.ellipse(hx, hy, k * 0.02, k * 0.011, 0.25, 0, 7); g.fillStyle = GREEN; g.fill(); g.strokeStyle = INK; g.lineWidth = hair * 1.4; g.stroke();
  // jaw open, a forked tongue, an eye, a crest
  g.beginPath(); g.moveTo(hx + k * 0.012, hy + k * 0.006); g.lineTo(hx + k * 0.03, hy + k * 0.016); g.lineTo(hx + k * 0.008, hy + k * 0.011); g.closePath(); g.fillStyle = GREEN; g.fill(); g.stroke();
  g.strokeStyle = VERM; g.lineWidth = hair * 1.3; g.beginPath(); g.moveTo(hx + k * 0.018, hy + k * 0.01); g.lineTo(hx + k * 0.04, hy + k * 0.012); g.moveTo(hx + k * 0.04, hy + k * 0.012); g.lineTo(hx + k * 0.046, hy + k * 0.007); g.moveTo(hx + k * 0.04, hy + k * 0.012); g.lineTo(hx + k * 0.046, hy + k * 0.017); g.stroke();
  g.fillStyle = PAPER; g.beginPath(); g.arc(hx + k * 0.004, hy - k * 0.003, k * 0.0045, 0, 7); g.fill(); g.strokeStyle = INK; g.lineWidth = hair; g.stroke();
  g.fillStyle = INK; g.beginPath(); g.arc(hx + k * 0.005, hy - k * 0.003, k * 0.002, 0, 7); g.fill();
  g.fillStyle = VERM; for (let i = 0; i < 3; i++) { const bx = hx - k * (0.012 - i * 0.008), by = hy - k * (0.008 + i * 0.001); g.beginPath(); g.moveTo(bx - k * 0.004, by + k * 0.002); g.lineTo(bx, by - k * 0.012); g.lineTo(bx + k * 0.004, by + k * 0.002); g.closePath(); g.fill(); g.strokeStyle = INK; g.lineWidth = hair * 0.8; g.stroke(); }
  g.restore();
  g.restore();
}
// A moment of wonder's page in the star atlas: a small engraving of what was seen, or a
// blank framed page (a faint question mark on the pages that carry a riddle).
export function drawWonderPage(g, w, h, W, seen, hidden = null) {
  const hair = Math.max(0.8, w / 300);
  g.fillStyle = PAPER; g.fillRect(0, 0, w, h);
  const frame = () => { g.strokeStyle = INK; g.lineWidth = hair * 1.4; g.strokeRect(hair, hair, w - 2 * hair, h - 2 * hair); g.lineWidth = hair * 0.6; g.strokeRect(hair * 4, hair * 4, w - 8 * hair, h - 8 * hair); };
  if (!seen) {
    frame();
    if (W.riddle) { g.font = font('italic', h * 0.42); g.fillStyle = sep(0.22); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', w / 2, h / 2); }
    return;
  }
  g.save(); g.beginPath(); g.rect(hair * 4, hair * 4, w - 8 * hair, h - 8 * hair); g.clip();
  const view = (x, y, span, draw) => { const k = w / span; g.save(); g.translate(w / 2 - x * k, h / 2 - y * k); draw(k); g.restore(); };
  if (W.id === 'fireball') view(0.5, 0.62, 1.25, k => drawFireball(g, k, 0.3));
  else if (W.id === 'restsun' || W.id === 'plunger') view(0.458, W.id === 'restsun' ? 1.83 : 1.845, 0.26, k => drawRestingSun(g, k, 1, W.id === 'plunger' ? 0.6 : 0, W.id === 'restsun'));
  else if (W.id === 'monster') view(0.22, 1.32, 0.36, k => drawMonster(g, k, 0.5));
  else if (W.id === 'idle') drawTonightPlate(g, w, h, Date.now());
  else if (hidden) { const m = Math.min(w, h) * 0.34; g.strokeStyle = INK; g.lineWidth = hair * 1.2; g.lineCap = 'round'; g.beginPath(); for (const [a, b] of hidden.l) { g.moveTo(w / 2 + hidden.p[a][0] * m, h / 2 + hidden.p[a][1] * m); g.lineTo(w / 2 + hidden.p[b][0] * m, h / 2 + hidden.p[b][1] * m); } g.stroke(); for (const [x, y] of hidden.p) goldStar(g, w / 2 + x * m, h / 2 + y * m, hair * 3, 6, hair * 0.8); }
  else if (W.id === 'orbits') {
    // a comet: a gold head and its long inked tail
    const hx = w * 0.68, hy = h * 0.34, gr = g.createLinearGradient(hx, hy, w * 0.18, h * 0.8);
    gr.addColorStop(0, hexA(INK, 0.8)); gr.addColorStop(1, hexA(INK, 0));
    g.strokeStyle = gr; g.lineCap = 'round';
    for (let i = -2; i <= 2; i++) { g.lineWidth = hair * (2.2 - Math.abs(i) * 0.5); g.beginPath(); g.moveTo(hx, hy); g.quadraticCurveTo(w * 0.45 + i * w * 0.03, h * 0.5, w * 0.18 + i * w * 0.05, h * 0.82); g.stroke(); }
    goldStar(g, hx, hy, w * 0.07, 8, hair);
  }
  g.restore();
  frame();
}
