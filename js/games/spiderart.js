// Spider's look, "Dew web" (Jack's pick, 2026-12-11): pale linen by day, slate by night.
// Along the top hangs a web. Each finished run spins one more ring, beaded with dew, and an
// engraved spider of a real orb-weaving kind settles on it, named in italic beneath. A won
// game leaves the whole web, with its eight spiders: the picture the player made.

// Eight orb weavers. body: abdomen length and width (in body units), and its shape.
export const SPECIES = [
  { name: 'Araneus diadematus', common: 'garden spider', len: 1.25, wid: 1.05, mark: 'cross' },
  { name: 'Argiope aurantia', common: 'yellow garden spider', len: 1.45, wid: 0.9, mark: 'bands' },
  { name: 'Trichonephila clavipes', common: 'golden silk spider', len: 1.9, wid: 0.6, mark: 'spots', legs: 1.35 },
  { name: 'Zygiella x-notata', common: 'missing-sector spider', len: 1.1, wid: 0.85, mark: 'leaf' },
  { name: 'Larinioides cornutus', common: 'furrow spider', len: 1.2, wid: 1.0, mark: 'leaf' },
  { name: 'Gasteracantha cancriformis', common: 'spiny orb weaver', len: 0.85, wid: 1.45, mark: 'spines', legs: 0.7 },
  { name: 'Cyclosa conica', common: 'trashline spider', len: 1.6, wid: 0.75, mark: 'cone' },
  { name: 'Metellina segmentata', common: 'lesser garden spider', len: 1.15, wid: 0.8, mark: 'leaf' },
];

const DAY = { thread: '#5f6874', dew: '#ffffff', ink: '#2f3540', hatch: '#2f3540', name: '#4a515c' };
const NIGHT = { thread: '#c9d2dc', dew: '#eaf3ff', ink: '#dfe4ea', hatch: '#dfe4ea', name: '#b9c2cc' };

export const isNight = () => typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches;

// The order the spiders come in, for a deal: the same deal always brings the same spiders.
export function spidersFor(seed) {
  const order = SPECIES.map((_, i) => i);
  let a = (seed * 9301 + 49297) >>> 0;
  for (let i = order.length - 1; i > 0; i--) {
    a = (Math.imul(a, 1103515245) + 12345) >>> 0;
    const j = a % (i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

const SPOKES = 16;
// Where the k-th spider sits on its ring: spread round the web, never two together.
const SEATS = [0.2, 0.62, 0.95, 0.38, 0.78, 0.08, 0.5, 0.86];

// Draws the web into a 2D context over a band w x h (CSS pixels).
//   rings    runs finished (0-8)
//   order    spidersFor(seed)
//   glint    0-1: a sweep of light over the dew (the win)
export function drawWeb(g, w, h, { rings = 0, order = spidersFor(1), glint = 0, night = isNight(), strength = 0.6 } = {}) {
  const C = night ? NIGHT : DAY;
  g.clearRect(0, 0, w, h);
  // a line kept clear under the web for the spider's name
  const nameH = Math.round(Math.max(13, Math.min(16, h / 6))), top = 5, webH = h - nameH - top;
  const cx = w / 2, cy = top + webH / 2, rx = w * 0.44, ry = webH * 0.44;
  const at = (a, r) => [cx + Math.cos(a) * rx * r, cy + Math.sin(a) * ry * r];
  const ang = i => -Math.PI / 2 + (i / SPOKES) * Math.PI * 2 + (i % 2 ? 0.04 : -0.03);
  g.save();
  g.lineCap = 'round';
  // anchor threads to the corners, then the spokes
  g.strokeStyle = C.thread;
  g.globalAlpha = 0.28 + 0.4 * strength;
  g.lineWidth = 0.7;
  for (const [x, y] of [[2, 1], [w - 2, 1], [w * 0.08, top + webH], [w * 0.92, top + webH]]) {
    const a = Math.atan2((y - cy) / ry, (x - cx) / rx);
    const [ex, ey] = at(a, 1);
    g.beginPath(); g.moveTo(ex, ey); g.lineTo(x, y); g.stroke();
  }
  for (let i = 0; i < SPOKES; i++) { const [x, y] = at(ang(i), 1.02); g.beginPath(); g.moveTo(cx, cy); g.lineTo(x, y); g.stroke(); }
  // the rings spun so far: each a little sagging between spokes
  g.globalAlpha = 0.45 + 0.45 * strength;
  g.lineWidth = 0.8;
  for (let r = 1; r <= rings; r++) {
    const f = 0.18 + (r / 8) * 0.82;
    g.beginPath();
    for (let i = 0; i <= SPOKES; i++) {
      const [x, y] = at(ang(i % SPOKES), f);
      if (!i) { g.moveTo(x, y); continue; }
      const [px, py] = at(ang((i - 1) % SPOKES), f);
      const mx = (px + x) / 2, my = (py + y) / 2;
      g.quadraticCurveTo(mx + (cx - mx) * 0.06, my + (cy - my) * 0.06 + 0.8, x, y);
    }
    g.stroke();
  }
  // dew on the rings
  for (let r = 1; r <= rings; r++) {
    const f = 0.18 + (r / 8) * 0.82;
    for (let i = r % 3; i < SPOKES; i += 3) {
      const [x, y] = at(ang(i) + 0.09, f);
      const lit = glint ? Math.max(0, 1 - Math.abs((x / w) - glint * 1.3 + 0.15) * 6) : 0;
      g.globalAlpha = 0.55 + 0.35 * strength + lit * 0.4;
      g.fillStyle = C.dew;
      g.beginPath(); g.arc(x, y + 1.2, 1.4 + 0.5 * strength + lit * 1.6, 0, Math.PI * 2); g.fill();
      if (!night) { g.globalAlpha = 0.45; g.strokeStyle = C.thread; g.lineWidth = 0.5; g.stroke(); g.strokeStyle = C.thread; }
    }
  }
  g.globalAlpha = 1;
  // the hub
  g.fillStyle = C.thread;
  g.beginPath(); g.arc(cx, cy, 1.6, 0, Math.PI * 2); g.fill();
  // the spiders, each on its ring
  const unit = Math.max(2.4, Math.min(3.8, webH / 24));
  for (let r = 1; r <= rings; r++) {
    const S = SPECIES[order[(r - 1) % order.length]];
    const f = 0.18 + (r / 8) * 0.82, a = -Math.PI / 2 + SEATS[r - 1] * Math.PI * 2;
    const [x, y] = at(a, f);
    engrave(g, x, y, a + Math.PI / 2, unit, S, C, strength);
  }
  // the newest spider's name, in italic
  if (rings) {
    const S = SPECIES[order[(rings - 1) % order.length]];
    g.fillStyle = C.name;
    g.textBaseline = 'bottom';
    g.font = `italic ${nameH - 2}px "Libre Caslon Text", Georgia, serif`;
    g.textAlign = 'center';
    g.fillText(rings === 8 ? 'Eight spiders, one web' : S.name, cx, h - 1);
  }
  g.restore();
}

// One engraved spider: body in fine hatching, eight legs, at (x, y), facing `rot`.
function engrave(g, x, y, rot, u, S, C, strength) {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.strokeStyle = C.ink;
  g.fillStyle = C.ink;
  g.lineWidth = Math.max(0.6, u * 0.2);
  const L = (S.legs || 1) * u;
  // legs: four a side, jointed, front pairs reaching forward
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) {
    const base = -0.55 + k * 0.38, reach = (k === 0 || k === 3 ? 2.6 : 2.1) * L;
    const kx = s * (0.9 * u + Math.cos(base) * reach * 0.55), ky = -u * 0.2 + Math.sin(base) * reach * 0.9 - (k < 2 ? u * 0.6 : -u * 0.2);
    const fx = s * (0.9 * u + reach * 0.9), fy = ky + (k < 2 ? -u * 0.9 : u * 1.1);
    g.beginPath(); g.moveTo(s * 0.5 * u, -u * 0.1 + k * u * 0.18); g.quadraticCurveTo(kx, ky - u * 0.9, fx, fy); g.stroke();
  }
  // head and chest
  g.beginPath(); g.ellipse(0, -u * 0.25, u * 0.62, u * 0.72, 0, 0, Math.PI * 2); g.fill();
  // abdomen, hatched
  const ay = u * (0.55 + S.len * 0.9), aw = u * S.wid, ah = u * S.len;
  g.save();
  g.beginPath();
  if (S.mark === 'cone') { g.moveTo(-aw, ay - ah * 0.6); g.quadraticCurveTo(-aw * 0.9, ay + ah, 0, ay + ah * 1.25); g.quadraticCurveTo(aw * 0.9, ay + ah, aw, ay - ah * 0.6); g.closePath(); }
  else g.ellipse(0, ay, aw, ah, 0, 0, Math.PI * 2);
  g.globalAlpha = 0.95; g.stroke(); g.clip();
  g.globalAlpha = 0.5 + 0.35 * strength;
  g.lineWidth = Math.max(0.45, u * 0.12);
  for (let t = -aw * 2; t < aw * 2; t += Math.max(1.1, u * 0.32)) { g.beginPath(); g.moveTo(t, ay - ah * 1.3); g.lineTo(t + ah * 0.9, ay + ah * 1.3); g.stroke(); }
  g.globalAlpha = 0.9;
  g.fillStyle = C.ink;
  if (S.mark === 'cross') { g.fillRect(-u * 0.12, ay - ah * 0.6, u * 0.24, ah * 1.0); g.fillRect(-aw * 0.5, ay - ah * 0.2, aw, u * 0.22); }
  if (S.mark === 'bands') for (let b = -1; b <= 1; b++) g.fillRect(-aw, ay + b * ah * 0.45 - u * 0.1, aw * 2, u * 0.2);
  if (S.mark === 'spots') for (let b = -1; b <= 1; b++) { g.beginPath(); g.arc(0, ay + b * ah * 0.5, u * 0.22, 0, Math.PI * 2); g.fill(); }
  if (S.mark === 'leaf') { g.beginPath(); g.moveTo(0, ay - ah * 0.8); g.quadraticCurveTo(aw * 0.7, ay, 0, ay + ah * 0.9); g.quadraticCurveTo(-aw * 0.7, ay, 0, ay - ah * 0.8); g.globalAlpha = 0.35; g.fill(); }
  g.restore();
  if (S.mark === 'spines') {
    g.lineWidth = Math.max(0.7, u * 0.22);
    for (const [sx, sy] of [[-1, -0.4], [1, -0.4], [-1.25, 0.2], [1.25, 0.2], [-0.55, 0.9], [0.55, 0.9]]) {
      g.beginPath(); g.moveTo(sx * aw * 0.8, ay + sy * ah * 0.8); g.lineTo(sx * aw * 1.25, ay + sy * ah * 1.15); g.stroke();
    }
  }
  g.restore();
}
