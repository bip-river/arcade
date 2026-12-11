// Slalom's finer looks for what stands on the snow, still Jack's pick (options, 2026-12-11):
// 'refined' (the same family, with light and shade, snow on everything, and no two alike),
// 'paper' (flat cut paper, each piece lifted off the snow by a hard shadow) and 'ink'
// (an indigo line over a pale wash, with hatching for the shade). 'today' draws as before,
// in slalomart.js. One drawing serves all three: each layer says what it is (base, shade,
// snow, accent) and the look decides how that is painted.
//
// Every sprite is drawn from where it stands on the snow, (0, 0), up the screen; u is the
// size of a unit, n a number that is the same each time for the same thing (so it keeps
// its shape), t the time in seconds (for the wind).

const INKL = '#22324f', WASH = '#eef2f6', SNOW = '#fbfaf5', SHADOW = 'rgba(126,150,172,.42)';
let look = 'today', dpr = 1;
export const LOOKS = ['today', 'refined', 'paper', 'ink'];
export const setLook = l => { look = LOOKS.includes(l) ? l : 'today'; };
export const getLook = () => look;
export const setDpr = d => { dpr = d || 1; };
// Small signs of life, each on or off: flags in the wind, snow shaken off trees you pass
// close to, spray off the skis in a hard turn, chairs going up the lift.
export const LIFE = { wind: false, shake: false, spray: false, chairs: false };
export const setLife = o => Object.assign(LIFE, o);

// color (#rrggbb) carried k of the way to white: the pale wash under the ink line
const tint = (c, k) => { if (!/^#[0-9a-f]{6}$/i.test(c)) return WASH; const v = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)); return `rgb(${v.map(x => Math.round(x + (255 - x) * k)).join(',')})`; };
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

// Paints the path that make() traces as one layer of a thing.
// kind: 'base' (its colour), 'shade' (its dark side), 'snow', 'accent' (a flag's colour).
function layer(g, u, make, kind, color) {
  g.beginPath(); make();
  if (look === 'paper') {
    if (kind === 'shade') return;                   // cut paper has no shading, only lift
    g.save();
    g.shadowColor = 'rgba(30,50,80,.22)'; g.shadowOffsetX = 0.7 * u * dpr; g.shadowOffsetY = 0.9 * u * dpr; g.shadowBlur = 0;
    g.fillStyle = color; g.fill(); g.restore();
    return;
  }
  if (look === 'ink') {
    if (kind === 'shade') {
      // hatching across the dark side
      g.save(); g.clip();
      g.strokeStyle = 'rgba(34,50,79,.55)'; g.lineWidth = 0.13 * u;
      g.beginPath();
      for (let k = -14; k < 14; k++) { g.moveTo(k * 0.75 * u, -14 * u); g.lineTo((k * 0.75 + 7) * u, 4 * u); }
      g.stroke(); g.restore();
      return;
    }
    g.fillStyle = kind === 'accent' ? color : kind === 'snow' ? SNOW : tint(color, 0.72); g.fill();
    g.strokeStyle = INKL; g.lineWidth = (kind === 'snow' ? 0.14 : 0.22) * u; g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke();
    return;
  }
  g.fillStyle = color; g.fill();
}
function shadow(g, u, x, y, rx, ry) {
  if (look === 'paper') return;                      // paper lifts with its own shadow
  g.fillStyle = look === 'ink' ? 'rgba(34,50,79,.12)' : SHADOW;
  g.beginPath(); g.ellipse(x * u, y * u, rx * u, ry * u, 0, 0, 7); g.fill();
}

// A pine: three or four tiers of boughs with ragged edges, lit from the upper left, snow
// along the boughs. Size, lean and how much snow differ from tree to tree.
export function pine(g, u, n = 0, shake = 0) {
  const s = 0.85 + hash(n) * 0.4, tiers = hash(n + 1) < 0.45 ? 4 : 3, lean = (hash(n + 2) - 0.5) * 0.08, snowy = 0.5 + hash(n + 3) * 0.5;
  u *= s;
  shadow(g, u, 1.6, 1.4, 4.0, 1.4);
  layer(g, u, () => g.rect(-0.45 * u, -0.6 * u, 0.9 * u, 1.6 * u), 'base', '#5c3d1c');
  g.save(); g.rotate(lean + shake * Math.sin(shake * 40) * 0.06);
  const step = tiers === 4 ? 1.85 : 2.3;
  for (let i = 0; i < tiers; i++) {
    const base = 0.7 - i * step, top = base - (tiers === 4 ? 3.4 : 3.9) - (i === tiers - 1 ? 0.7 : 0), half = 3.6 - i * (tiers === 4 ? 0.62 : 0.8);
    const jag = k => (hash(n * 3 + i * 7 + k) - 0.5) * 0.5;
    const edge = () => {
      g.moveTo(0, top * u);
      for (let k = 1; k <= 3; k++) { const f = k / 3; g.lineTo((half * f + 0.35 + jag(k)) * u, (top + (base - top) * f - 0.45) * u); g.lineTo((half * f) * u, (top + (base - top) * f) * u); }
      for (let k = 1; k <= 4; k++) { const x = half - (2 * half * k) / 4; g.quadraticCurveTo((x + half / 4) * u, (base + 0.55 + jag(k + 4) * 0.4) * u, x * u, base * u); }
      for (let k = 2; k >= 0; k--) { const f = k / 3; g.lineTo((-half * f - 0.35 + jag(k + 9)) * u, (top + (base - top) * f - 0.45) * u); g.lineTo((-half * f) * u, (top + (base - top) * f) * u); }
      g.closePath();
    };
    const tone = ['#1b5240', '#215c48', '#286a53', '#2f775e'][i];
    layer(g, u, edge, 'base', tone);
    // the dark side, right of a line from the top to just right of the middle
    g.save(); g.beginPath(); edge(); g.clip();
    layer(g, u, () => { g.moveTo(0, (top - 1) * u); g.lineTo((half + 1) * u, (top - 1) * u); g.lineTo((half + 1) * u, (base + 1) * u); g.lineTo(half * 0.25 * u, (base + 1) * u); g.closePath(); }, 'shade', 'rgba(8,34,26,.38)');
    g.restore();
    // snow lying along the upper left of the boughs and on their tips
    if (snowy > 0.55 || i === tiers - 1) {
      layer(g, u, () => {
        const a = { x: -0.15, y: top + 0.35 }, b = { x: -half * 0.7, y: top + (base - top) * 0.72 };
        g.moveTo(a.x * u, a.y * u);
        g.quadraticCurveTo((a.x + b.x) / 2 * u - 0.5 * u, (a.y + b.y) / 2 * u, b.x * u, b.y * u);
        g.quadraticCurveTo((b.x + 0.5) * u, (b.y + 0.2) * u, (a.x + b.x) / 2 * u + 0.4 * u, (a.y + b.y) / 2 * u + 0.5 * u);
        g.quadraticCurveTo(0.35 * u, (a.y + 1.1) * u, a.x * u, a.y * u);
      }, 'snow', SNOW);
    }
    layer(g, u, () => g.ellipse((-half + 0.4) * u, (base + 0.05) * u, 0.75 * u * snowy, 0.32 * u, 0, 0, 7), 'snow', SNOW);
  }
  g.restore();
}

// A birch in winter: bare, a white trunk with dark marks that forks into thin purple-brown
// twigs, a little snow in the forks.
export function birch(g, u, n = 0) {
  const s = 0.9 + hash(n) * 0.3, lean = (hash(n + 1) - 0.5) * 0.12;
  u *= s;
  shadow(g, u, 1.4, 1.2, 2.6, 0.9);
  g.save(); g.rotate(lean);
  // twigs: a fan of fine lines from three limbs
  g.lineCap = 'round';
  const limbs = [[-0.2, -4.0, -2.6, -8.2], [0.15, -4.8, 2.3, -8.6], [0, -5.6, 0.4, -9.4]];
  g.strokeStyle = look === 'ink' ? INKL : '#7d6670'; g.lineWidth = 0.32 * u;
  g.beginPath(); for (const [x0, y0, x1, y1] of limbs) { g.moveTo(x0 * u, y0 * u); g.lineTo(x1 * u, y1 * u); } g.stroke();
  g.strokeStyle = look === 'ink' ? 'rgba(34,50,79,.6)' : look === 'paper' ? '#8f7782' : 'rgba(125,102,112,.75)'; g.lineWidth = 0.13 * u;
  g.beginPath();
  for (const [x0, y0, x1, y1] of limbs) for (let k = 0; k < 4; k++) {
    const f = 0.35 + k * 0.17, x = x0 + (x1 - x0) * f, y = y0 + (y1 - y0) * f, side = k % 2 ? 1 : -1, len = 1.1 + hash(n + k + x0) * 1.0;
    g.moveTo(x * u, y * u); g.lineTo((x + side * len * 0.8) * u, (y - len) * u);
  }
  g.stroke();
  // the trunk
  layer(g, u, () => { g.moveTo(-0.45 * u, 0.6 * u); g.lineTo(-0.3 * u, -5.2 * u); g.lineTo(0.3 * u, -5.2 * u); g.lineTo(0.45 * u, 0.6 * u); g.closePath(); }, 'base', '#f4f1ea');
  layer(g, u, () => { g.moveTo(0.1 * u, 0.6 * u); g.lineTo(0.18 * u, -5.2 * u); g.lineTo(0.3 * u, -5.2 * u); g.lineTo(0.45 * u, 0.6 * u); g.closePath(); }, 'shade', 'rgba(120,130,150,.35)');
  if (look !== 'ink') { g.strokeStyle = 'rgba(28,25,23,.35)'; g.lineWidth = 0.12 * u; g.beginPath(); g.moveTo(-0.45 * u, 0.6 * u); g.lineTo(-0.3 * u, -5.2 * u); g.moveTo(0.45 * u, 0.6 * u); g.lineTo(0.3 * u, -5.2 * u); g.stroke(); }
  g.fillStyle = look === 'ink' ? INKL : '#24201c';
  for (let k = 0; k < 5; k++) { const y = -0.4 - k * 1.0 - hash(n + k) * 0.4, w = 0.25 + hash(n + k + 0.5) * 0.35, x = hash(n + k + 0.3) < 0.5 ? -0.4 : 0.4 - w; g.fillRect(x * u, y * u, w * u, 0.18 * u); }
  layer(g, u, () => g.ellipse(-0.1 * u, -4.15 * u, 0.45 * u, 0.2 * u, -0.3, 0, 7), 'snow', SNOW);
  g.restore();
}

// A rock: an outline that differs from rock to rock, a lit face and a dark face, and a cap
// of snow that follows its top.
export function rock(g, u, n = 0) {
  const s = 0.85 + hash(n) * 0.45, k = 5 + Math.floor(hash(n + 1) * 3);
  u *= s;
  shadow(g, u, 1.0, 0.9, 3.2, 1.5);
  const pts = [];
  for (let i = 0; i < k; i++) {
    const a = Math.PI + (Math.PI * i) / (k - 1), r = 2.1 + hash(n + i * 3) * 0.9;
    pts.push([Math.cos(a) * r * 1.2, Math.min(0.8, Math.sin(a) * r * 0.95)]);
  }
  const outline = () => { g.moveTo(pts[0][0] * u, 0.9 * u); for (const [x, y] of pts) g.lineTo(x * u, y * u); g.lineTo(pts[k - 1][0] * u, 0.9 * u); g.closePath(); };
  layer(g, u, outline, 'base', '#7d776d');
  g.save(); g.beginPath(); outline(); g.clip();
  layer(g, u, () => { g.moveTo(0.2 * u, -4 * u); g.lineTo(5 * u, -4 * u); g.lineTo(5 * u, 2 * u); g.lineTo(-0.6 * u, 2 * u); g.closePath(); }, 'shade', 'rgba(30,28,26,.32)');
  g.restore();
  // snow cap: along the top, a little inside the outline
  layer(g, u, () => {
    const top = pts.slice(1, k - 1);
    g.moveTo(pts[1][0] * u * 0.95, (pts[1][1] + 0.05) * u);
    for (const [x, y] of top) g.lineTo(x * 0.95 * u, (y - 0.12) * u);
    for (let i = top.length - 1; i >= 0; i--) { const [x, y] = top[i]; g.lineTo(x * 0.8 * u, (y + 0.55 + hash(n + i) * 0.4) * u); }
    g.closePath();
  }, 'snow', SNOW);
  if (look !== 'ink' && look !== 'paper') { g.strokeStyle = 'rgba(28,25,23,.45)'; g.lineWidth = 0.18 * u; g.lineJoin = 'round'; g.beginPath(); outline(); g.stroke(); }
}

// A fallen log across the line: bark with grooves, the cut end showing its rings, a stub
// of a branch, and a soft cushion of snow along the top.
export function log(g, u, half, n = 0) {
  const w = half * u, h = 1.5 * u;
  shadow(g, u, 0.6, 1.3, half + 0.6, 1.3);
  layer(g, u, () => g.roundRect(-w, -h, 2 * w, 2 * h, h), 'base', '#6b4526');
  layer(g, u, () => g.roundRect(-w, 0.15 * h, 2 * w, 0.85 * h, [0, 0, h, h]), 'shade', 'rgba(30,18,8,.35)');
  if (look !== 'paper') {
    g.strokeStyle = look === 'ink' ? INKL : 'rgba(40,24,10,.55)'; g.lineWidth = 0.14 * u; g.lineCap = 'round';
    g.beginPath();
    for (let k = 0; k < 7; k++) { const x = -w + (k + 0.5 + hash(n + k) * 0.6) * (2 * w / 8), y = (hash(n + k + 9) - 0.5) * h; g.moveTo(x, y - 0.35 * u); g.lineTo(x + 1.4 * u, y - 0.15 * u); }
    g.stroke();
  }
  layer(g, u, () => g.ellipse(w - 0.9 * u, 0, 0.85 * u, 1.3 * u, 0, 0, 7), 'base', '#cfae7c');
  if (look !== 'paper') { g.strokeStyle = look === 'ink' ? INKL : 'rgba(120,80,40,.6)'; g.lineWidth = 0.1 * u; for (const r of [0.55, 0.3]) { g.beginPath(); g.ellipse(w - 0.9 * u, 0, r * 0.85 * u, r * 1.3 * u, 0, 0, 7); g.stroke(); } }
  layer(g, u, () => { const x = -w * 0.35; g.moveTo(x, -h * 0.6); g.lineTo(x - 0.9 * u, -h - 1.3 * u); g.lineTo(x - 0.4 * u, -h - 1.4 * u); g.lineTo(x + 0.5 * u, -h * 0.6); g.closePath(); }, 'base', '#5b3a1f');
  layer(g, u, () => {
    g.moveTo(-w + 1.2 * u, -h + 0.25 * u);
    for (let k = 0; k <= 6; k++) { const x = -w + 1.2 * u + k * (2 * w - 3.2 * u) / 6; g.quadraticCurveTo(x - 0.6 * u, -h - (0.55 + hash(n + k) * 0.35) * u, x, -h + 0.1 * u); }
    g.lineTo(w - 2 * u, -h + 0.55 * u); g.lineTo(-w + 1.2 * u, -h + 0.6 * u); g.closePath();
  }, 'snow', SNOW);
}

// One pole of a gate, standing from where it is planted, with its flag. lean: radians,
// how far it is bent back (a hit). t: time, for the wind. tall: a single flag.
export function pole(g, u, color, dir, fade, t = 0, n = 0, lean = 0, tall = false) {
  g.globalAlpha = fade;
  const H = tall ? 7.4 : 5.6, F = tall ? 5.2 : 3.4;
  shadow(g, u, 0.9 + Math.sin(lean) * 2.5, 0.4, 1.5, 0.5);
  layer(g, u, () => g.ellipse(0, 0.15 * u, 0.9 * u, 0.4 * u, 0, 0, 7), 'snow', SNOW);   // packed snow at its foot
  g.save(); g.rotate(lean);
  g.lineCap = 'round';
  g.strokeStyle = look === 'ink' ? INKL : '#1c1917'; g.lineWidth = 0.5 * u;
  g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -H * u); g.stroke();
  if (look === 'refined') { g.strokeStyle = 'rgba(255,255,255,.45)'; g.lineWidth = 0.14 * u; g.beginPath(); g.moveTo(-0.1 * u, -0.4 * u); g.lineTo(-0.1 * u, -H * u + 0.3 * u); g.stroke(); }
  // the hinge near the foot, as on a real gate
  layer(g, u, () => g.roundRect(-0.38 * u, -1.0 * u, 0.76 * u, 0.5 * u, 0.15 * u), 'accent', '#c9a55b');
  // the flag: a panel of cloth, rippling when there's wind
  const wave = LIFE.wind ? Math.sin(t * 7 + n) * 0.45 : 0, wave2 = LIFE.wind ? Math.sin(t * 7 + n + 1.7) * 0.35 : 0;
  layer(g, u, () => {
    g.moveTo(0, -H * u);
    g.quadraticCurveTo(dir * F * 0.5 * u, (-H - 0.3 + wave) * u, dir * F * u, (-H + 0.9 + wave2) * u);
    g.lineTo(dir * F * 0.95 * u, (-H + 1.9 + wave2 * 0.8) * u);
    g.quadraticCurveTo(dir * F * 0.5 * u, (-H + 2.2 + wave) * u, 0, (-H + 2.3) * u);
    g.closePath();
  }, 'accent', color);
  if (look === 'refined') {
    g.fillStyle = 'rgba(0,0,0,.18)'; g.beginPath();
    g.moveTo(0, (-H + 1.4) * u); g.quadraticCurveTo(dir * F * 0.5 * u, (-H + 1.6 + wave) * u, dir * F * 0.95 * u, (-H + 1.9 + wave2 * 0.8) * u);
    g.quadraticCurveTo(dir * F * 0.5 * u, (-H + 2.2 + wave) * u, 0, (-H + 2.3) * u); g.closePath(); g.fill();
  }
  g.restore();
  g.globalAlpha = 1;
}

// A ramp of packed snow: a kicker with side walls, grooming lines up its face and the red
// marks of the way over.
export function ramp(g, u, half, used) {
  const w = half * u;
  g.fillStyle = look === 'ink' ? 'rgba(34,50,79,.14)' : 'rgba(126,150,172,.5)';
  g.beginPath(); g.moveTo(-w, 0); g.lineTo(w, 0); g.lineTo(w * 0.86, 1.8 * u); g.lineTo(-w * 0.86, 1.8 * u); g.closePath(); g.fill();
  const face = () => { g.moveTo(-w * 0.72, -6.5 * u); g.lineTo(w * 0.72, -6.5 * u); g.lineTo(w, 0); g.lineTo(-w, 0); g.closePath(); };
  layer(g, u, face, 'base', look === 'paper' ? '#f3f6f8' : '#f6f8fa');
  layer(g, u, () => { g.moveTo(w * 0.72, -6.5 * u); g.lineTo(w, 0); g.lineTo(w * 0.8, 0); g.lineTo(w * 0.58, -6.5 * u); g.closePath(); }, 'shade', 'rgba(110,135,160,.35)');
  if (look !== 'paper') {
    g.strokeStyle = look === 'ink' ? 'rgba(34,50,79,.35)' : 'rgba(150,170,190,.5)'; g.lineWidth = 0.1 * u;
    g.beginPath(); for (let k = -3; k <= 3; k++) { g.moveTo(k * w * 0.2, -6.3 * u); g.lineTo(k * w * 0.26, -0.2 * u); } g.stroke();
  }
  g.strokeStyle = used ? 'rgba(165,42,33,.35)' : '#a52a21'; g.lineWidth = 0.55 * u; g.lineCap = 'round';
  for (const y of [-4.6, -2.4]) { g.beginPath(); g.moveTo(-1.5 * u, y * u); g.lineTo(0, (y + 1.3) * u); g.lineTo(1.5 * u, y * u); g.stroke(); }
}

// A chairlift tower: a lattice post, a cross-arm with its wheels, the cables up the hill,
// and with chairs on, chairs going up them.
export function tower(g, u, t = 0) {
  shadow(g, u, 2.4, 1.0, 4.6, 0.9);
  const steel = look === 'ink' ? INKL : '#4a4f57';
  g.strokeStyle = steel; g.lineCap = 'round';
  g.lineWidth = 0.35 * u;
  g.beginPath(); g.moveTo(-0.7 * u, 0.6 * u); g.lineTo(-0.35 * u, -8 * u); g.moveTo(0.7 * u, 0.6 * u); g.lineTo(0.35 * u, -8 * u); g.stroke();
  g.lineWidth = 0.14 * u; g.beginPath();
  for (let k = 0; k < 7; k++) { const y0 = 0.6 - k * 1.2, y1 = y0 - 1.2, x0 = 0.7 - (k * 1.2) / 8.6 * 0.35, x1 = 0.7 - ((k + 1) * 1.2) / 8.6 * 0.35; g.moveTo(-x0 * u, y0 * u); g.lineTo(x1 * u, y1 * u); }
  g.stroke();
  layer(g, u, () => g.roundRect(-4.4 * u, -8.4 * u, 8.8 * u, 0.7 * u, 0.2 * u), 'base', '#5a6069');
  for (const x of [-3.6, 3.6]) layer(g, u, () => g.arc(x * u, -8 * u, 0.6 * u, 0, 7), 'accent', '#c9a55b');
  layer(g, u, () => g.ellipse(0, -8.6 * u, 3.6 * u, 0.3 * u, 0, 0, 7), 'snow', SNOW);
  g.strokeStyle = look === 'ink' ? 'rgba(34,50,79,.55)' : 'rgba(74,79,87,.55)'; g.lineWidth = 0.18 * u;
  g.beginPath(); g.moveTo(-3.6 * u, -8 * u); g.lineTo(-3.6 * u, -60 * u); g.moveTo(3.6 * u, -8 * u); g.lineTo(3.6 * u, -60 * u); g.stroke();
}

// Chairs going up the lift line (up on the left cable, down on the right), drawn over the
// whole screen where towers stand: xs are the two cables, in hill units.
export function chairs(g, u, sx, sy, top, bottom, t, xs) {
  if (!LIFE.chairs) return;
  for (const [x, d] of [[xs[0], -1], [xs[1], 1]]) {
    for (let y = Math.floor(top / 22) * 22 - 22; y < bottom + 22; y += 22) {
      const cy = y + ((d * t * 4) % 22 + 22) % 22;
      g.strokeStyle = look === 'ink' ? INKL : '#4a4f57'; g.lineWidth = 0.15 * u;
      g.lineWidth = 0.25 * u;
      g.beginPath(); g.moveTo(sx(x), sy(cy)); g.lineTo(sx(x), sy(cy) + 2.2 * u); g.stroke();
      g.fillStyle = 'rgba(126,150,172,.3)'; g.beginPath(); g.ellipse(sx(x) + 3 * u, sy(cy) + 6 * u, 1.9 * u, 0.7 * u, 0, 0, 7); g.fill();   // its shadow on the snow
      layer(g, u, () => g.roundRect(sx(x) - 1.9 * u, sy(cy) + 2.1 * u, 3.8 * u, 1.7 * u, 0.45 * u), 'accent', '#2c4a6e');
      layer(g, u, () => g.roundRect(sx(x) - 1.9 * u, sy(cy) + 2.1 * u, 3.8 * u, 0.5 * u, 0.2 * u), 'snow', SNOW);
    }
  }
}

// Bits of snow: shaken off trees you pass close to, and sprayed off the skis in a hard turn.
// Kept here, in hill units, and moved on by the run's own clock.
const bits = [];
let lastT = 0, lastRun = null;
export function lifeStep(S, near) {
  const dt = lastRun === S ? Math.max(0, Math.min(0.1, S.time - lastT)) : 0;
  if (lastRun !== S) bits.length = 0;
  lastRun = S; lastT = S.time;
  for (const b of bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.z = Math.max(0, b.z + b.vz * dt); b.vz -= 30 * dt; b.life -= dt; }
  for (let i = bits.length - 1; i >= 0; i--) if (bits[i].life <= 0) bits.splice(i, 1);
  if (!dt || S.down > 0 || S.air > 0 || S.ended) return;
  if (LIFE.spray && Math.abs(S.vx) > 14 && S.speed > 12) {
    const k = Math.min(3, Math.floor(Math.abs(S.vx) / 12));
    for (let i = 0; i < k; i++) bits.push({ x: S.x - Math.sign(S.vx) * 1.2 + (Math.random() - 0.5), y: S.y + 1.5, vx: -S.vx * (0.25 + Math.random() * 0.25), vy: S.speed * 0.55, z: 0.3, vz: 6 + Math.random() * 5, life: 0.45 + Math.random() * 0.25, r: 0.25 + Math.random() * 0.3 });
  }
  if (LIFE.shake) for (const o of near) {
    if (o.shook || (o.kind && o.kind !== 'tree')) continue;
    if (Math.abs(o.y - S.y) < 2 && Math.abs(o.x - S.x) < 7) {
      o.shook = S.time;
      for (let i = 0; i < 14; i++) bits.push({ x: o.x + (Math.random() - 0.5) * 4, y: o.y - 2 + (Math.random() - 0.5) * 2, vx: (Math.random() - 0.5) * 3, vy: (Math.random() - 0.5) * 2, z: 4 + Math.random() * 5, vz: -2 - Math.random() * 3, life: 0.9 + Math.random() * 0.5, r: 0.2 + Math.random() * 0.35 });
    }
  }
}
export function lifeDraw(g, u, sx, sy) {
  for (const b of bits) {
    g.fillStyle = `rgba(255,255,255,${Math.min(1, b.life * 2.2) * 0.95})`;
    g.beginPath(); g.arc(sx(b.x), sy(b.y) - b.z * u, b.r * u, 0, 7); g.fill();
    if (look !== 'paper') { g.strokeStyle = `rgba(126,150,172,${Math.min(1, b.life * 2) * 0.5})`; g.lineWidth = 0.08 * u; g.stroke(); }
  }
}
// How far a touched pole leans, in radians: a hinged pole whips back and settles; one
// knocked flat stays down.
export function poleLean(hit, now) {
  if (!hit) return 0;
  const d = Math.max(0, now - hit.at);
  if (hit.mode === 'down') return hit.dir * 1.45 * Math.min(1, d / 0.18);
  return hit.dir * 1.05 * Math.exp(-d * 4.2) * Math.cos(d * 17);
}
