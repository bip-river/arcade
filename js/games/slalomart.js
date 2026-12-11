// Slalom's drawing: the slope, seen from above, on a canvas. The skier stays a quarter of
// the way down the screen and the hill slides up past it. Nothing here knows the rules.

import * as L from './slalomlooks.js';
export { setLook, setLife, LOOKS, LIFE } from './slalomlooks.js';

const GHOST = '70,140,200', GO = '#1d6b46';     // the ghost's ice blue; ahead of it
const INK = '#1c1917', RED = '#a52a21', NAVY = '#213a5c', BRASS = '#c9a55b', SHADE = 'rgba(126,150,172,.42)';
export const SKIER_AT = 0.25;      // how far down the screen the skier is drawn
// Things are drawn a little larger than the rules count them, so a near miss is a miss.

// A number from 0 to 1 that is always the same for the same n: for the marks in the snow.
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

function tree(g, u) {
  g.fillStyle = SHADE;
  g.beginPath(); g.ellipse(1.4 * u, 1.6 * u, 3.6 * u, 1.3 * u, 0, 0, 7); g.fill();
  g.fillStyle = '#5c3d1c';
  g.fillRect(-0.5 * u, 0.2 * u, u, 1.5 * u);
  const tier = (top, half, base, color) => { g.fillStyle = color; g.beginPath(); g.moveTo(0, top * u); g.lineTo(half * u, base * u); g.lineTo(-half * u, base * u); g.closePath(); g.fill(); };
  tier(-4.4, 3.4, 0.8, '#17493a');
  tier(-6.4, 2.7, -1.6, '#1e5a43');
  tier(-8.0, 1.9, -3.9, '#27705a');
  // snow on the boughs
  g.strokeStyle = '#fbfaf5'; g.lineWidth = 0.55 * u; g.lineCap = 'round';
  g.beginPath(); g.moveTo(-0.9 * u, -5.9 * u); g.lineTo(0, -7.7 * u); g.lineTo(0.5 * u, -6.7 * u); g.stroke();
  g.beginPath(); g.moveTo(-1.7 * u, -3.0 * u); g.lineTo(-0.7 * u, -4.9 * u); g.stroke();
}

function rock(g, u) {
  g.fillStyle = SHADE;
  g.beginPath(); g.ellipse(0.9 * u, 0.9 * u, 3.0 * u, 1.5 * u, 0, 0, 7); g.fill();
  g.fillStyle = '#6f6a62'; g.strokeStyle = INK; g.lineWidth = 0.3 * u; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(-2.5 * u, 0.9 * u); g.lineTo(-1.9 * u, -1.3 * u); g.lineTo(-0.2 * u, -2.3 * u); g.lineTo(1.8 * u, -1.5 * u); g.lineTo(2.6 * u, 0.8 * u); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#fbfaf5';
  g.beginPath(); g.moveTo(-1.8 * u, -1.2 * u); g.lineTo(-0.2 * u, -2.2 * u); g.lineTo(1.7 * u, -1.4 * u); g.lineTo(0.6 * u, -0.9 * u); g.lineTo(-0.5 * u, -1.4 * u); g.closePath(); g.fill();
}

// One flag of a gate: a pole standing up the screen from where it is planted.
function flag(g, u, color, dir, fade) {
  g.globalAlpha = fade;
  g.fillStyle = SHADE;
  g.beginPath(); g.ellipse(0.9 * u, 0.4 * u, 1.5 * u, 0.5 * u, 0, 0, 7); g.fill();
  g.strokeStyle = INK; g.lineWidth = 0.45 * u; g.lineCap = 'round';
  g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -5.6 * u); g.stroke();
  g.fillStyle = color;
  g.beginPath(); g.moveTo(0, -5.6 * u); g.lineTo(dir * 3.3 * u, -4.5 * u); g.lineTo(0, -3.3 * u); g.closePath(); g.fill();
  g.globalAlpha = 1;
}

// The ghost of the best run: no skier, so it can't be taken for yours. A soft ice-blue
// light with a short fading tail of where it just was, as strong as p.show (0 to 1).
function wisp(g, u, p, sx, sy) {
  const k = 0.45 * p.show, pts = [...(p.tail || []), p];
  g.lineCap = 'butt';
  for (let i = 1; i < pts.length; i++) {
    const f = i / pts.length;
    g.strokeStyle = `rgba(${GHOST},${k * f * 0.9})`; g.lineWidth = u * (0.4 + 1.6 * f);
    g.beginPath(); g.moveTo(sx(pts[i - 1].x), sy(pts[i - 1].y)); g.lineTo(sx(pts[i].x), sy(pts[i].y)); g.stroke();
  }
  const x = sx(p.x), y = sy(p.y), r = 3.2 * u, gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, `rgba(${GHOST},${Math.min(1, k * 1.9)})`); gr.addColorStop(0.35, `rgba(${GHOST},${k * 0.9})`); gr.addColorStop(1, `rgba(${GHOST},0)`);
  g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
}

// lift: 0 on the snow, up to 1 at the top of a jump (the shadow falls away and the skier looms).
function skier(g, u, turn, down, lift = 0) {
  g.fillStyle = SHADE;
  g.beginPath(); g.ellipse((1.1 + lift * 2.4) * u, (1.0 + lift * 4.2) * u, 2.6 * u, 1.5 * u, 0, 0, 7); g.fill();
  if (lift) { g.translate(0, -lift * 1.6 * u); g.scale(1 + lift * 0.28, 1 + lift * 0.28); }
  g.save();
  g.lineCap = 'round';
  if (down) {
    // on the snow: skis crossed, poles flung
    g.strokeStyle = INK; g.lineWidth = 0.6 * u;
    g.beginPath(); g.moveTo(-3.2 * u, -2.2 * u); g.lineTo(2.6 * u, 2.6 * u); g.moveTo(3.0 * u, -2.4 * u); g.lineTo(-1.6 * u, 3.0 * u); g.stroke();
    g.strokeStyle = '#675d4f'; g.lineWidth = 0.3 * u;
    g.beginPath(); g.moveTo(-4.2 * u, 1.2 * u); g.lineTo(-1.4 * u, 3.6 * u); g.moveTo(3.6 * u, 0.6 * u); g.lineTo(4.6 * u, 3.4 * u); g.stroke();
    g.rotate(1.1);
  } else {
    g.rotate(turn);
    g.strokeStyle = INK; g.lineWidth = 0.6 * u;
    g.beginPath(); g.moveTo(-0.9 * u, -3.4 * u); g.lineTo(-0.9 * u, 4.0 * u); g.moveTo(0.9 * u, -3.4 * u); g.lineTo(0.9 * u, 4.0 * u); g.stroke();
    g.strokeStyle = '#675d4f'; g.lineWidth = 0.3 * u;
    g.beginPath(); g.moveTo(-2.3 * u, -0.4 * u); g.lineTo(-3.0 * u, -3.2 * u); g.moveTo(2.3 * u, -0.4 * u); g.lineTo(3.0 * u, -3.2 * u); g.stroke();
  }
  g.fillStyle = RED; g.strokeStyle = INK; g.lineWidth = 0.28 * u;
  g.beginPath(); g.ellipse(0, 0, 1.9 * u, 1.5 * u, 0, 0, 7); g.fill(); g.stroke();
  g.fillStyle = BRASS;
  g.beginPath(); g.arc(0, 0.6 * u, 1.0 * u, 0, 7); g.fill(); g.stroke();
  g.restore();
}

// A single flag: taller than a gate's, with a long pennant pointing to the side to pass on
// and three marks in the snow on that side.
function single(g, u, color, dir, fade) {
  g.globalAlpha = fade;
  g.fillStyle = SHADE;
  g.beginPath(); g.ellipse(0.9 * u, 0.4 * u, 1.7 * u, 0.55 * u, 0, 0, 7); g.fill();
  g.strokeStyle = color; g.lineWidth = 0.5 * u; g.lineCap = 'round'; g.lineJoin = 'round';
  for (const k of [0, 1, 2]) {
    const x = dir * (2.6 + k * 2.1) * u;
    g.globalAlpha = fade * (0.75 - k * 0.2);
    g.beginPath(); g.moveTo(x, -1.1 * u); g.lineTo(x + dir * 1.0 * u, 0); g.lineTo(x, 1.1 * u); g.stroke();
  }
  g.globalAlpha = fade;
  g.strokeStyle = INK; g.lineWidth = 0.5 * u;
  g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -7.4 * u); g.stroke();
  g.fillStyle = color;
  g.beginPath(); g.moveTo(0, -7.4 * u); g.lineTo(dir * 5.2 * u, -6.0 * u); g.lineTo(0, -4.6 * u); g.closePath(); g.fill();
  g.globalAlpha = 1;
}

// The three marks in the snow on the side to pass a single flag, for the finer looks.
function singleMarks(g, u, color, dir, fade) {
  g.strokeStyle = color; g.lineWidth = 0.5 * u; g.lineCap = 'round'; g.lineJoin = 'round';
  for (const k of [0, 1, 2]) {
    const x = dir * (2.6 + k * 2.1) * u;
    g.globalAlpha = fade * (0.75 - k * 0.2);
    g.beginPath(); g.moveTo(x, -1.1 * u); g.lineTo(x + dir * 1.0 * u, 0); g.lineTo(x, 1.1 * u); g.stroke();
  }
  g.globalAlpha = 1;
}

// A log lying across the line, snow along its top. `half` is half its length in units.
function log(g, u, half) {
  const w = half * u, h = 1.5 * u;
  g.fillStyle = SHADE;
  g.beginPath(); g.ellipse(0.6 * u, 1.2 * u, w + 0.6 * u, 1.3 * u, 0, 0, 7); g.fill();
  g.fillStyle = '#6b4526'; g.strokeStyle = INK; g.lineWidth = 0.3 * u;
  g.beginPath(); g.roundRect(-w, -h, 2 * w, 2 * h, h); g.fill(); g.stroke();
  g.fillStyle = '#c9a877';
  g.beginPath(); g.ellipse(w - 0.9 * u, 0, 0.8 * u, 1.2 * u, 0, 0, 7); g.fill(); g.stroke();
  g.strokeStyle = '#fbfaf5'; g.lineWidth = 0.9 * u; g.lineCap = 'round';
  g.beginPath(); g.moveTo(-w + 1.6 * u, -h + 0.2 * u); g.lineTo(w - 2.6 * u, -h + 0.2 * u); g.stroke();
}

// A ramp of packed snow: wide at the top, its lip (the lower edge) casting a shadow.
function ramp(g, u, half, used) {
  const w = half * u;
  g.fillStyle = 'rgba(126,150,172,.5)';
  g.beginPath(); g.moveTo(-w, 0); g.lineTo(w, 0); g.lineTo(w * 0.86, 1.6 * u); g.lineTo(-w * 0.86, 1.6 * u); g.closePath(); g.fill();
  const face = g.createLinearGradient(0, -6.5 * u, 0, 0);
  face.addColorStop(0, '#eef2f5'); face.addColorStop(1, '#ffffff');
  g.fillStyle = face; g.strokeStyle = 'rgba(28,25,23,.55)'; g.lineWidth = 0.3 * u; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(-w * 0.72, -6.5 * u); g.lineTo(w * 0.72, -6.5 * u); g.lineTo(w, 0); g.lineTo(-w, 0); g.closePath(); g.fill(); g.stroke();
  g.strokeStyle = used ? 'rgba(165,42,33,.35)' : RED; g.lineWidth = 0.55 * u; g.lineCap = 'round';
  for (const y of [-4.6, -2.4]) { g.beginPath(); g.moveTo(-1.5 * u, y * u); g.lineTo(0, (y + 1.3) * u); g.lineTo(1.5 * u, y * u); g.stroke(); }
}

// Deep snow (soft, heaped, dotted) or ice (pale blue, glinting): an oval on the slope.
function patch(g, u, p, n) {
  const rx = p.rx * u, ry = p.ry * u;
  if (p.kind === 'ice') {
    g.fillStyle = 'rgba(152,196,226,.62)'; g.strokeStyle = 'rgba(96,146,186,.7)'; g.lineWidth = 0.3 * u;
    g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, 7); g.fill(); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 0.4 * u; g.lineCap = 'round';
    for (let k = 0; k < 4; k++) {
      const x = (hash(n + k) - 0.5) * rx * 1.1, y = (hash(n + k + 0.3) - 0.5) * ry * 1.0, len = (2 + hash(n + k + 0.6) * 3) * u;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + len, y - len * 0.55); g.stroke();
    }
  } else {
    g.fillStyle = 'rgba(190,205,219,.75)';
    g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, 7); g.fill();
    g.fillStyle = '#fbfaf5';
    g.beginPath(); g.ellipse(-0.5 * u, -0.7 * u, rx * 0.9, ry * 0.86, 0, 0, 7); g.fill();
    g.fillStyle = 'rgba(126,150,172,.6)';
    for (let k = 0; k < 14; k++) {
      const a = hash(n + k) * 6.283, d = Math.sqrt(hash(n + k + 0.5)) * 0.78;
      g.beginPath(); g.arc(Math.cos(a) * rx * d, Math.sin(a) * ry * d, 0.42 * u, 0, 7); g.fill();
    }
  }
}

// A smooth line through points given in screen pixels.
function curve(g, p) {
  g.moveTo(p[0].x, p[0].y);
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i - 1] || p[i], b = p[i], c = p[i + 1], d = p[i + 2] || c;
    g.bezierCurveTo(b.x + (c.x - a.x) / 6, b.y + (c.y - a.y) / 6, c.x - (d.x - b.x) / 6, c.y - (d.y - b.y) / 6, c.x, c.y);
  }
}

// Moguls: an oval of bumps, in rows BUMP apart where the rules put their tops.
function moguls(g, u, p) {
  const rx = p.rx * u, ry = p.ry * u;
  g.save();
  g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, 7); g.clip();
  g.fillStyle = 'rgba(206,218,229,.55)'; g.fillRect(-rx, -ry, 2 * rx, 2 * ry);
  const first = Math.ceil((p.y - p.ry - 3) / 6), last = Math.floor((p.y + p.ry - 3) / 6);
  for (let k = first; k <= last; k++) {
    const y = (k * 6 + 3 - p.y) * u;
    for (let i = -3; i <= 3; i++) {
      const x = (i * 6 + (k % 2 ? 3 : 0)) * u;
      g.fillStyle = 'rgba(126,150,172,.45)';
      g.beginPath(); g.ellipse(x + 0.6 * u, y + 0.9 * u, 2.6 * u, 1.3 * u, 0, 0, 7); g.fill();
      g.fillStyle = '#fbfaf5';
      g.beginPath(); g.ellipse(x - 0.2 * u, y - 0.2 * u, 2.4 * u, 1.2 * u, 0, 0, 7); g.fill();
    }
  }
  g.restore();
}

// A banked turn: snow heaped round the outside of a gate, steepest at its outer edge.
function berm(g, u, p) {
  const rx = p.rx * u, ry = p.ry * u, side = p.side;
  g.save();
  g.beginPath(); g.rect(side > 0 ? -2 * u : -rx - u, -ry - u, rx + 3 * u, 2 * ry + 2 * u); g.clip();
  const bank = g.createLinearGradient(-side * 2 * u, 0, side * rx, 0);
  bank.addColorStop(0, 'rgba(230,236,241,0)'); bank.addColorStop(0.5, 'rgba(196,210,223,.85)'); bank.addColorStop(1, 'rgba(132,156,180,.95)');
  g.fillStyle = bank;
  g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, 7); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 0.4 * u;
  for (const f of [0.55, 0.75, 0.92]) { g.beginPath(); g.ellipse(0, 0, rx * f, ry * f, 0, side > 0 ? -1.2 : Math.PI - 1.2, side > 0 ? 1.2 : Math.PI + 1.2); g.stroke(); }
  g.restore();
}

// A birch: a thin white trunk with dark marks and a light yellow-green crown.
function birch(g, u, n) {
  g.fillStyle = SHADE;
  g.beginPath(); g.ellipse(1.0 * u, 1.2 * u, 2.4 * u, 0.9 * u, 0, 0, 7); g.fill();
  g.fillStyle = '#9fb36a';
  g.beginPath(); g.ellipse(0, -5.2 * u, 2.2 * u, 3.0 * u, 0, 0, 7); g.fill();
  g.fillStyle = '#c3cf8a';
  g.beginPath(); g.ellipse(-0.6 * u, -6.0 * u, 1.2 * u, 1.8 * u, 0, 0, 7); g.fill();
  g.fillStyle = '#f4f1ea'; g.strokeStyle = INK; g.lineWidth = 0.18 * u;
  g.beginPath(); g.rect(-0.35 * u, -4.2 * u, 0.7 * u, 5.2 * u); g.fill(); g.stroke();
  g.fillStyle = INK;
  for (let k = 0; k < 3; k++) g.fillRect(-0.35 * u, (-3.4 + k * 1.5 + hash(n + k) * 0.6) * u, (0.3 + hash(n + k + 0.5) * 0.3) * u, 0.22 * u);
}

// A chairlift tower: a steel post with a cross-arm, seen from above and a little behind.
function tower(g, u) {
  g.fillStyle = SHADE;
  g.beginPath(); g.ellipse(2.4 * u, 1.0 * u, 4.6 * u, 0.9 * u, 0, 0, 7); g.fill();
  g.strokeStyle = '#4a4f57'; g.lineWidth = 0.9 * u; g.lineCap = 'round';
  g.beginPath(); g.moveTo(0, 0.6 * u); g.lineTo(0, -8 * u); g.stroke();
  g.lineWidth = 0.6 * u;
  g.beginPath(); g.moveTo(-4.2 * u, -8 * u); g.lineTo(4.2 * u, -8 * u); g.stroke();
  g.fillStyle = BRASS;
  for (const x of [-3.6, 3.6]) { g.beginPath(); g.arc(x * u, -8 * u, 0.6 * u, 0, 7); g.fill(); }
  g.strokeStyle = 'rgba(74,79,87,.5)'; g.lineWidth = 0.18 * u;
  g.beginPath(); g.moveTo(-3.6 * u, -8 * u); g.lineTo(-3.6 * u, -40 * u); g.moveTo(3.6 * u, -8 * u); g.lineTo(3.6 * u, -40 * u); g.stroke();
}

// A cornice: an overhanging lip of snow right across the slope, and the shadow it throws.
function cornice(g, u, c, sx, sy, w) {
  const y = sy(c.y);
  const drop = g.createLinearGradient(0, y, 0, y + 9 * u);
  drop.addColorStop(0, 'rgba(110,134,158,.55)'); drop.addColorStop(1, 'rgba(110,134,158,0)');
  g.fillStyle = drop; g.fillRect(0, y, w, 9 * u);
  g.fillStyle = '#ffffff'; g.strokeStyle = 'rgba(28,25,23,.45)'; g.lineWidth = 0.3 * u;
  g.beginPath(); g.moveTo(0, y - 1.2 * u);
  for (let x = 0; x <= 100; x += 4) g.lineTo(sx(x), y + Math.sin(x * 0.37 + c.y) * 0.7 * u);
  g.lineTo(w, y - 2.4 * u); g.lineTo(0, y - 2.4 * u); g.closePath(); g.fill();
  g.beginPath();
  for (let x = 0; x <= 100; x += 4) { const yy = y + Math.sin(x * 0.37 + c.y) * 0.7 * u; x ? g.lineTo(sx(x), yy) : g.moveTo(sx(x), yy); }
  g.stroke();
}

// A ridge: a raised lane, bright on top, with the slope falling away on both sides.
function ridge(g, u, r, sx, sy, w) {
  const a = { x: sx(r.x0), y: sy(r.y0) }, b = { x: sx(r.x1), y: sy(r.y1) }, h = r.half * u;
  g.save();
  g.fillStyle = 'rgba(96,122,148,.42)';
  g.beginPath(); g.moveTo(0, a.y); g.lineTo(a.x - h, a.y); g.lineTo(b.x - h, b.y); g.lineTo(0, b.y); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(w, a.y); g.lineTo(a.x + h, a.y); g.lineTo(b.x + h, b.y); g.lineTo(w, b.y); g.closePath(); g.fill();
  g.fillStyle = '#fdfcf8';
  g.beginPath(); g.moveTo(a.x - h, a.y); g.lineTo(a.x + h, a.y); g.lineTo(b.x + h, b.y); g.lineTo(b.x - h, b.y); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(28,25,23,.5)'; g.lineWidth = 0.3 * u;
  g.beginPath(); g.moveTo(a.x - h, a.y); g.lineTo(b.x - h, b.y); g.moveTo(a.x + h, a.y); g.lineTo(b.x + h, b.y); g.stroke();
  g.restore();
}

// Where a long jump should land: a marked oval with a dashed edge.
function zone(g, u, z) {
  g.save();
  g.fillStyle = 'rgba(201,165,91,.16)'; g.strokeStyle = 'rgba(165,42,33,.6)'; g.lineWidth = 0.35 * u; g.setLineDash([1.2 * u, 1 * u]);
  g.beginPath(); g.ellipse(0, 0, z.rx * u, z.ry * u, 0, 0, 7); g.fill(); g.stroke();
  g.restore();
}

// A crest: until the skier is nearly on it, the hill beyond it can't be seen. A post on top
// points to the side the next gate is on.
function crest(g, u, c, sx, sy, w, hide) {
  const y = sy(c.y);
  const far = c.far ? 120 : 72;
  if (hide > 0) {
    // the far side of the crest: the slope drops away, so nothing on it shows yet
    const fall = g.createLinearGradient(0, y, 0, y + far * u);
    fall.addColorStop(0, `rgba(222,230,238,${hide})`); fall.addColorStop(0.12, `rgba(240,244,247,${hide})`);
    fall.addColorStop(0.8, `rgba(240,244,247,${hide})`); fall.addColorStop(1, 'rgba(240,244,247,0)');
    g.fillStyle = fall; g.fillRect(0, y, w, far * u);
  }
  // the lip of the crest: a soft shadow under a bright edge
  const lip = x => y + Math.sin(x * 0.21 + c.y) * 0.8 * u;
  g.fillStyle = 'rgba(126,150,172,.45)';
  g.beginPath(); g.moveTo(0, lip(0));
  for (let x = 0; x <= 100; x += 5) g.lineTo(sx(x), lip(x));
  g.lineTo(w, y + 2.4 * u); g.lineTo(0, y + 2.4 * u); g.fill();
  g.strokeStyle = '#ffffff'; g.lineWidth = 0.5 * u;
  g.beginPath(); g.moveTo(0, lip(0) - 0.3 * u);
  for (let x = 0; x <= 100; x += 5) g.lineTo(sx(x), lip(x) - 0.3 * u);
  g.stroke();
  g.save(); g.translate(sx(c.x), y);
  g.strokeStyle = INK; g.lineWidth = 0.45 * u; g.lineCap = 'round';
  g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -6 * u); g.stroke();
  g.fillStyle = BRASS; g.strokeStyle = INK; g.lineWidth = 0.25 * u;
  g.beginPath(); g.moveTo(-c.side * 1.2 * u, -7.4 * u); g.lineTo(c.side * 2.4 * u, -5.6 * u); g.lineTo(-c.side * 1.2 * u, -3.8 * u); g.closePath(); g.fill(); g.stroke();
  g.restore();
}

// Dusk and night: the slope goes dark but for lanterns at the gates and the skier's lamp.
let shade = null;
function lights(g, view, S, o, sx, sy, u, top, bottom) {
  const { w, h, dpr } = view;
  // k: how dark, 0 at dusk to 1 at night. Nightfall goes from one to the other on the way down.
  const k = S.light === 'nightfall' ? Math.max(0, Math.min(1, (o.y / (S.finish || 1) - 0.2) / 0.5)) : S.light === 'night' ? 1 : 0;
  const night = k > 0.5, mix = (a, b) => a + (b - a) * k;
  if (S.light === 'dawn') {
    // first light: a pink wash, brighter where the sun comes over the hill at the top
    const sky = g.createLinearGradient(0, 0, w * 0.4, h);
    sky.addColorStop(0, 'rgba(255,176,150,.32)'); sky.addColorStop(0.5, 'rgba(255,200,190,.16)'); sky.addColorStop(1, 'rgba(150,140,200,.14)');
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    const sun = g.createRadialGradient(w * 0.85, 0, 0, w * 0.85, 0, w * 0.7);
    sun.addColorStop(0, 'rgba(255,232,190,.55)'); sun.addColorStop(1, 'rgba(255,232,190,0)');
    g.fillStyle = sun; g.fillRect(0, 0, w, h);
    return;
  }
  const lampOnly = S.sig === 'lamp';
  if (!shade && typeof document !== 'undefined') shade = document.createElement('canvas');
  if (!shade) return;
  if (shade.width !== Math.round(w * dpr) || shade.height !== Math.round(h * dpr)) { shade.width = Math.round(w * dpr); shade.height = Math.round(h * dpr); }
  const d = shade.getContext('2d');
  d.setTransform(1, 0, 0, 1, 0, 0); d.clearRect(0, 0, shade.width, shade.height);
  d.setTransform(dpr, 0, 0, dpr, 0, 0);
  const sky = d.createLinearGradient(0, 0, 0, h);
  const c = (a, b) => a.map((v, i) => i < 3 ? Math.round(mix(v, b[i])) : mix(v, b[i]).toFixed(3)).join(',');
  sky.addColorStop(0, `rgba(${c([58, 44, 92, 0.42], [10, 18, 38, 0.86])})`); sky.addColorStop(1, `rgba(${c([120, 70, 80, 0.3], [14, 24, 48, 0.8])})`);
  d.fillStyle = sky; d.fillRect(0, 0, w, h);
  d.globalCompositeOperation = 'destination-out';
  const hole = (x, y, r, a) => { const gr = d.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(0,0,0,${a})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); d.fillStyle = gr; d.beginPath(); d.arc(x, y, r, 0, 7); d.fill(); };
  hole(sx(o.x), sy(o.y + mix(8, 12) + (lampOnly ? 8 : 0)), (lampOnly ? 38 : mix(40, 30)) * u, mix(0.8, 0.95));
  const lamps = [];
  for (const q of S.gates) {
    if (q.y < top - 10 || q.y > bottom + 10) continue;
    if (lampOnly) break;
    const xs = q.kind === 'single' ? [q.pole] : [q, q.alt, q.alt2].filter(Boolean).flatMap(a => [a.x - a.w / 2, a.x + a.w / 2]);
    for (const x of xs) { lamps.push([sx(x), sy(q.y) - 6 * u]); hole(sx(x), sy(q.y) - 3 * u, 11 * u, mix(0.6, 0.85)); }
  }
  d.globalCompositeOperation = 'source-over';
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(shade, 0, 0); g.restore();
  g.save(); g.globalCompositeOperation = 'lighter';
  for (const [x, y] of lamps) {
    const gr = g.createRadialGradient(x, y, 0, x, y, 3 * u);
    gr.addColorStop(0, 'rgba(255,214,140,.9)'); gr.addColorStop(1, 'rgba(255,190,110,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, 3 * u, 0, 7); g.fill();
  }
  g.restore();
}

// view: { w, h, dpr, unit }. S: the run. o: { x, y } where to draw the skier (between two
// steps of the rules), trail: where it has been, line: the hint line or null, ghost: where
// the kept best run is now ({ x, y, lean, tail, show }) or null, gap: the last gate's gap to
// the ghost ({ v: seconds, fade }) or null.
export function drawScene(g, view, S, o) {
  const { w, h, dpr, unit: u } = view;
  const top = o.y - (h * SKIER_AT) / u;             // the distance down the hill at the top of the screen
  const sy = y => (y - top) * u, sx = x => x * u;
  const bottom = top + h / u;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  L.setDpr(dpr);
  const look = L.getLook(), fine = look !== 'today';
  L.lifeStep(S, S.obs.filter(t => Math.abs(t.y - S.y) < 4));

  const snow = g.createLinearGradient(0, 0, w, h);
  snow.addColorStop(0, '#fbfaf5'); snow.addColorStop(1, '#e6ecf1');
  g.fillStyle = snow;
  g.fillRect(0, 0, w, h);

  // marks in the snow, so the hill can be seen to move even with nothing else in view
  g.strokeStyle = 'rgba(169,188,205,.38)'; g.lineWidth = 0.5 * u; g.lineCap = 'round';
  for (let k = Math.floor(top / 14) - 1; k <= Math.floor(bottom / 14) + 1; k++) {
    const x = hash(k) * 100, len = 4 + hash(k + 0.5) * 9, y = k * 14 + hash(k + 0.25) * 10;
    g.beginPath(); g.moveTo(sx(x), sy(y)); g.quadraticCurveTo(sx(x + len / 2), sy(y - 1.1), sx(x + len), sy(y)); g.stroke();
  }

  // what lies flat on the slope: deep snow, ice, ramps
  for (const p of S.patches || []) {
    if (p.y + p.ry < top || p.y - p.ry > bottom) continue;
    g.save(); g.translate(sx(p.x), sy(p.y));
    if (p.kind === 'moguls') moguls(g, u, p); else if (p.kind === 'berm') berm(g, u, p); else patch(g, u, p, p.x * 7 + p.y);
    g.restore();
  }
  for (const r of S.ridges || []) {
    if (r.y1 < top - 2 || r.y0 > bottom + 2) continue;
    ridge(g, u, r, sx, sy, view.w);
  }
  for (const r of S.ramps || []) {
    if (r.zone && r.zone.y + r.zone.ry > top && r.zone.y - r.zone.ry < bottom) { g.save(); g.translate(sx(r.zone.x), sy(r.zone.y)); zone(g, u, r.zone); g.restore(); }
    if (r.y < top - 2 || r.y > bottom + 9) continue;
    g.save(); g.translate(sx(r.x), sy(r.y)); (fine ? L.ramp : ramp)(g, u, r.half, r.used); g.restore();
  }

  // the tracks of the skis
  if (o.trail && o.trail.length) {
    g.strokeStyle = 'rgba(150,172,193,.8)'; g.lineWidth = 0.42 * u; g.lineJoin = 'round';
    for (const off of [-1.25, 1.25]) {
      g.beginPath();
      let pen = false;
      for (const p of o.trail) {
        if (p.gap) { pen = false; continue; }
        if (pen) g.lineTo(sx(p.x + off), sy(p.y)); else g.moveTo(sx(p.x + off), sy(p.y));
        pen = true;
      }
      if (pen && !S.down) g.lineTo(sx(o.x + off), sy(o.y));
      g.stroke();
    }
  }

  // the hint line
  if (o.line && o.line.length > 1) {
    g.save();
    g.strokeStyle = BRASS; g.lineWidth = 0.9 * u; g.setLineDash([1.6 * u, 2.2 * u]); g.lineCap = 'round';
    g.beginPath(); curve(g, o.line.map(p => ({ x: sx(p.x), y: sy(p.y) }))); g.stroke();
    g.restore();
  }

  // the finish
  if (S.finish != null && S.finish < bottom + 10) {
    const y = sy(S.finish);
    g.fillStyle = SHADE; g.fillRect(sx(8), y + 0.3 * u, sx(84), 1.1 * u);
    g.fillStyle = RED; g.fillRect(sx(8), y - 5.2 * u, sx(84), 3.6 * u);
    g.fillStyle = '#f8f3e4'; g.font = `700 ${2.6 * u}px "Libre Caslon Text", Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('FINISH', sx(50), y - 3.3 * u);
    g.strokeStyle = INK; g.lineWidth = 0.6 * u;
    for (const x of [8, 92]) { g.beginPath(); g.moveTo(sx(x), y); g.lineTo(sx(x), y - 5.6 * u); g.stroke(); }
  }

  // everything standing on the snow, far to near
  const things = [];
  for (const t of S.obs) if (t.y > top - 6 && t.y < bottom + 12) things.push({ y: t.y, t });
  for (const gate of S.gates) if (gate.y > top - 4 && gate.y < bottom + 8) things.push({ y: gate.y, gate });
  if (o.ghost && o.ghost.show > 0.01 && o.ghost.y > top - 6 && o.ghost.y < bottom + 6) things.push({ y: o.ghost.y - 0.01, ghost: true });
  things.push({ y: o.y, me: true });
  things.sort((a, b) => a.y - b.y);
  const nextGate = S.gates[S.next];
  for (const it of things) {
    g.save();
    if (it.t) {
      g.translate(sx(it.t.x), sy(it.t.y));
      const k = it.t.kind;
      const n = it.t.x * 3 + it.t.y;
      if (fine) {
        if (k === 'log') L.log(g, u, it.t.half, n); else if (k === 'rock') L.rock(g, u * 1.25, n); else if (k === 'birch') L.birch(g, u * 1.3, n);
        else if (k === 'tower') L.tower(g, u * 1.3, S.time);
        else L.pine(g, u * (it.t.big ? 1.75 : 1.3), n, it.t.shook != null && L.LIFE.shake ? Math.max(0, 0.5 - (S.time - it.t.shook)) : 0);
      } else if (k === 'log') log(g, u, it.t.half); else if (k === 'rock') rock(g, u * 1.25); else if (k === 'birch') birch(g, u * 1.3, n);
      else if (k === 'tower') tower(g, u * 1.3); else tree(g, u * (it.t.big ? 1.75 : 1.3));
    } else if (it.gate) {
      const q = it.gate, y = sy(q.y), color = q.n % 2 ? RED : NAVY, fade = q.state === 1 ? 0.45 : 1;
      if (q === nextGate && q.kind !== 'single') {
        g.strokeStyle = 'rgba(28,25,23,.28)'; g.lineWidth = 0.3 * u; g.setLineDash([0.9 * u, 1.3 * u]);
        g.beginPath(); g.moveTo(sx(q.x - q.w / 2), y); g.lineTo(sx(q.x + q.w / 2), y); g.stroke();
        g.setLineDash([]);
      }
      const lean = i => q.hit && q.hit.i === i ? L.poleLean(q.hit, S.time) : 0;
      if (q.kind === 'single') {
        g.save(); g.translate(sx(q.pole), y);
        if (fine) { singleMarks(g, u * 1.35, color, q.pass, fade); L.pole(g, u * 1.35, color, q.pass, fade, S.time, q.n, lean(0), true); }
        else { g.rotate(lean(0)); single(g, u * 1.35, color, q.pass, fade); }
        g.restore();
      } else {
        let i = 0;
        for (const o of [q, q.alt, q.alt2].filter(Boolean)) for (const side of [-1, 1]) {
          g.save(); g.translate(sx(o.x + side * o.w / 2), y);
          if (fine) L.pole(g, u * 1.35, color, -side, fade, S.time, q.n * 2 + i, lean(i)); else { g.rotate(lean(i)); flag(g, u * 1.35, color, -side, fade); }
          g.restore(); i++;
        }
      }
      if (q.state === 2) {
        if (q.kind === 'single') g.translate(sx(q.pole + q.pass * 4) - sx(q.x), 0);
        g.strokeStyle = RED; g.lineWidth = 0.6 * u; g.lineCap = 'round';
        const c = sx(q.x), r = 1.5 * u;
        g.beginPath(); g.moveTo(c - r, y - r); g.lineTo(c + r, y + r); g.moveTo(c + r, y - r); g.lineTo(c - r, y + r); g.stroke();
      }
    } else if (it.me) {
      g.translate(sx(o.x), sy(o.y));
      const air = S.air > 0 ? Math.sin(Math.PI * Math.min(1, S.air / (S.flight ? S.flight.air : 0.6))) : (S.bump || 0) * 0.12;
      skier(g, u * 1.4, -Math.atan2(S.vx, Math.max(20, S.speed)) * 0.9, S.down > 0, air);
    } else if (it.ghost) {
      wisp(g, u, o.ghost, sx, sy);
    }
    g.restore();
  }

  L.lifeDraw(g, u, sx, sy);
  if (fine && S.sig === 'lift') L.chairs(g, u, sx, sy, top, bottom, S.time, [50 - 3.6 * 1.3, 50 + 3.6 * 1.3]);
  for (const c of S.cornices || []) {
    if (c.y < top - 4 || c.y > bottom + 6) continue;
    cornice(g, u, c, sx, sy, w);
  }
  for (const c of S.crests || []) {
    if (c.y < top - 4 || c.y > bottom + 2) continue;
    crest(g, u, c, sx, sy, w, Math.max(0, Math.min(1, (c.y - 2 - o.y) / 10)));
  }
  if (S.light) lights(g, view, S, o, sx, sy, u, top, bottom);

  // how far ahead (green, "−0.4 s") or behind (red, "+0.4 s") of the ghost the last gate was
  if (o.gap) {
    const v = o.gap.v, even = Math.abs(v) < 0.05, text = (even ? '' : v < 0 ? '−' : '+') + Math.abs(v).toFixed(1) + ' s';
    g.save();
    g.globalAlpha = o.gap.fade;
    g.font = `700 ${Math.max(13, 3.4 * u)}px "Libre Caslon Text", Georgia, serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const tw = g.measureText(text).width, ph = Math.max(22, 6 * u), y = Math.max(14, 4 * u) + ph / 2;
    g.fillStyle = 'rgba(255,255,255,.9)';
    g.beginPath(); g.roundRect(w / 2 - tw / 2 - ph / 2, y - ph / 2, tw + ph, ph, ph / 2); g.fill();
    g.fillStyle = even ? INK : v < 0 ? GO : RED;
    g.fillText(text, w / 2, y + 0.5);
    g.restore();
  }
}

// Today's drawings, for setting them beside the finer looks (the options page).
export const TODAY = { tree, rock, birch, log, flag, single, ramp, tower };
export * as FINE from './slalomlooks.js';
