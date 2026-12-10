// Machines' own looks (Jack's pick 2026-12-10: each machine its own art style). A look draws
// a machine's table, its chart and its parts in place of Orrery's atlas page; pinballart.js
// hands over to it when MACHINE.look names one. The Astrolabe is engraved brass.
import * as P from './pinballrules.js';

const TAU = Math.PI * 2;
const star = (g, x, y, r, n = 5, inner = 0.45, rot = -Math.PI / 2) => {
  g.beginPath();
  for (let i = 0; i < n * 2; i++) { const a = rot + i * Math.PI / n, rr = i % 2 ? r * inner : r; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  g.closePath();
};
const tablePath = (g, k) => {
  const A = P.ARCH; g.beginPath();
  g.moveTo(0.04 * k, 2 * k); g.lineTo(0.04 * k, A.cy * k);
  g.ellipse(A.cx * k, A.cy * k, A.rx * k, A.ry * k, 0, Math.PI, TAU);
  g.lineTo(0.96 * k, 2 * k); g.closePath();
};
const walls = (g, k) => { g.beginPath(); for (const s of P.WALLS) { g.moveTo(s.x1 * k, s.y1 * k); g.lineTo(s.x2 * k, s.y2 * k); } };
// the ring's solid arcs between its gates, at the ring's turn now
function ringArcs(S, fn) {
  const R = P.RING; if (!R) return;
  const step = TAU / R.gaps, a0 = S.ring || 0;
  for (let i = 0; i < R.gaps; i++) fn(a0 + i * step + R.gap / 2, a0 + (i + 1) * step - R.gap / 2);
}
function flipperPoly(g, k, F, a) {
  const L = (F.len || 0.14) * k, r0 = 0.018 * k, r1 = 0.008 * k, ex = F.x * k + Math.cos(a) * L, ey = F.y * k + Math.sin(a) * L, n = a + Math.PI / 2;
  g.beginPath();
  g.moveTo(F.x * k + Math.cos(n) * r0, F.y * k + Math.sin(n) * r0);
  g.lineTo(ex + Math.cos(n) * r1, ey + Math.sin(n) * r1);
  g.arc(ex, ey, r1, n, n + Math.PI);
  g.lineTo(F.x * k - Math.cos(n) * r0, F.y * k - Math.sin(n) * r0);
  g.arc(F.x * k, F.y * k, r0, n + Math.PI, n + TAU);
  g.closePath();
}
const slingPath = (g, k) => { g.beginPath(); for (const t of P.SLINGS) { g.moveTo(t[0][0] * k, t[0][1] * k); g.lineTo(t[1][0] * k, t[1][1] * k); g.lineTo(t[2][0] * k, t[2][1] * k); g.closePath(); } };
// a rete pointer: a flame, its tip pointing away from the hub
function pointer(g, k, p, len) {
  const a = Math.atan2(p.y - P.SUN.y, p.x - P.SUN.x), x = p.x * k, y = p.y * k, r = p.r * k;
  g.beginPath();
  g.moveTo(x + Math.cos(a) * (r + len * k), y + Math.sin(a) * (r + len * k));
  g.arc(x, y, r, a + 0.55, a - 0.55 + TAU);
  g.closePath();
}

const brass = {
  name: 'Engraved brass',
  base(g, k) {
    g.fillStyle = '#1b130a'; g.fillRect(0, 0, k, 2 * k);
    g.save(); tablePath(g, k); g.clip();
    const gr = g.createRadialGradient(0.47 * k, 0.62 * k, 0.05 * k, 0.47 * k, 0.9 * k, 1.3 * k);
    gr.addColorStop(0, '#a77d36'); gr.addColorStop(0.45, '#7d5a24'); gr.addColorStop(1, '#3d2a12');
    g.fillStyle = gr; g.fillRect(0, 0, k, 2 * k);
    // brushed grain
    let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 900; i++) { const y = rnd() * 2 * k; g.strokeStyle = `rgba(${rnd() < 0.5 ? '255,230,170' : '40,25,8'},0.05)`; g.lineWidth = Math.max(0.6, k / 700); g.beginPath(); g.moveTo(0, y); g.lineTo(k, y + (rnd() - 0.5) * 3); g.stroke(); }
    const R = P.RING, cx = (R ? R.x : 0.47) * k, cy = (R ? R.y : 0.62) * k;
    // the plate: almucantars (circles of altitude) and the limb's degree scale
    g.strokeStyle = 'rgba(30,18,6,0.45)'; g.lineWidth = 0.7;
    for (let i = 1; i <= 6; i++) { g.beginPath(); g.ellipse(cx, cy - i * 0.012 * k, i * 0.03 * k, i * 0.026 * k, 0, 0, TAU); g.stroke(); }
    for (let i = 0; i < 12; i++) { const a = i * TAU / 12; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * 0.38 * k, cy + Math.sin(a) * 0.38 * k); g.stroke(); }
    const lr = 0.38 * k;
    g.lineWidth = 1.1; g.beginPath(); g.arc(cx, cy, lr, 0, TAU); g.stroke(); g.beginPath(); g.arc(cx, cy, lr - 0.03 * k, 0, TAU); g.stroke();
    for (let i = 0; i < 120; i++) { const a = i * TAU / 120, l = i % 10 ? (i % 5 ? 0.01 : 0.018) : 0.03; g.beginPath(); g.moveTo(cx + Math.cos(a) * lr, cy + Math.sin(a) * lr); g.lineTo(cx + Math.cos(a) * (lr - l * k), cy + Math.sin(a) * (lr - l * k)); g.stroke(); }
    g.fillStyle = 'rgba(30,18,6,0.55)'; g.font = `${0.024 * k}px Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 0; i < 12; i++) { const a = -Math.PI / 2 + i * TAU / 12; g.save(); g.translate(cx + Math.cos(a) * (lr + 0.022 * k), cy + Math.sin(a) * (lr + 0.022 * k)); g.rotate(a + Math.PI / 2); g.fillText(String(i * 30), 0, 0); g.restore(); }
    // the lower plate: an engraved rule (the alidade) and a shadow square
    g.strokeStyle = 'rgba(30,18,6,0.4)'; g.lineWidth = 0.8;
    g.strokeRect(0.33 * k, 1.12 * k, 0.27 * k, 0.27 * k);
    for (let i = 1; i < 12; i++) { g.beginPath(); g.moveTo(0.33 * k + i * 0.0225 * k, 1.12 * k); g.lineTo(0.33 * k + i * 0.0225 * k, 1.14 * k); g.stroke(); g.beginPath(); g.moveTo(0.33 * k, 1.12 * k + i * 0.0225 * k); g.lineTo(0.35 * k, 1.12 * k + i * 0.0225 * k); g.stroke(); }
    g.beginPath(); g.moveTo(0.33 * k, 1.39 * k); g.lineTo(0.6 * k, 1.12 * k); g.stroke();
    const PL = P.MACHINE.plate;
    if (PL) {
      const nums = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
      g.fillStyle = 'rgba(30,18,6,0.7)'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = `${0.026 * k}px 'IM Fell English', Georgia, serif`;
      g.fillText(`PLATE ${nums[(+String(P.MACHINE.v).slice(1) || 1) - 1]}  ·  ${PL.title.toUpperCase()}`, 0.465 * k, 0.135 * k);
    }
    g.restore();
    // the walls, gilt and engraved
    g.lineCap = 'round';
    walls(g, k); g.strokeStyle = 'rgba(20,12,4,0.7)'; g.lineWidth = 0.012 * k; g.stroke();
    walls(g, k); g.strokeStyle = '#e8c977'; g.lineWidth = 0.006 * k; g.stroke();
    walls(g, k); g.strokeStyle = 'rgba(255,245,210,0.7)'; g.lineWidth = 0.0018 * k; g.stroke();
    slingPath(g, k); g.fillStyle = '#5a3d17'; g.fill(); g.strokeStyle = '#e8c977'; g.lineWidth = 0.004 * k; g.stroke();

    // the apron's plaque, where the mission is written: ivory set in a gilt frame
    const px = 0.458 * k, py = 1.93 * k, pw = 0.44 * k, ph = 0.14 * k;
    g.beginPath(); g.ellipse(px, py, pw / 2 + 0.006 * k, ph / 2 + 0.006 * k, 0, 0, TAU); g.fillStyle = '#e8c977'; g.fill(); g.strokeStyle = '#2e1d06'; g.lineWidth = Math.max(1, k / 600); g.stroke();
    g.beginPath(); g.ellipse(px, py, pw / 2, ph / 2, 0, 0, TAU); g.fillStyle = '#f3e8cc'; g.fill(); g.stroke();
  },
  stars(g, k, C, lit, done) {
    // a figure still to draw: its lines engraved faintly, so its shape is there to aim for
    C.sections.forEach((sec, si) => { if (done.includes(si)) return; g.beginPath(); for (const [a, b] of sec.lines) { const A = C.panes[a], B = C.panes[b]; if (A.rete || B.rete || A.ptr != null || B.ptr != null) continue; g.moveTo(A.x * k, A.y * k); g.lineTo(B.x * k, B.y * k); } g.strokeStyle = 'rgba(30,18,6,0.6)'; g.lineWidth = Math.max(1, k / 450); g.setLineDash([0.006 * k, 0.007 * k]); g.stroke(); g.setLineDash([]); });
    C.sections.forEach((sec, si) => { if (!done.includes(si)) return; g.beginPath(); for (const [a, b] of sec.lines) { g.moveTo(C.panes[a].x * k, C.panes[a].y * k); g.lineTo(C.panes[b].x * k, C.panes[b].y * k); } g.strokeStyle = 'rgba(255,236,170,0.85)'; g.lineWidth = 0.004 * k; g.stroke(); });
    C.panes.forEach((q, i) => { if (!(q.rete || q.ptr != null || q.hide)) brassStar(g, k, q, lit[i] != null); });
    // stars to light in order: the next one ringed
    C.sections.forEach(sec => { if (!sec.seq) return; const j = sec.seq.find(i => lit[i] == null); if (j == null) return; const q = C.panes[j]; g.beginPath(); g.arc(q.x * k, q.y * k, 0.026 * k, 0, TAU); g.strokeStyle = '#7d2a1a'; g.lineWidth = Math.max(1.2, k / 400); g.setLineDash([3, 3]); g.stroke(); g.setLineDash([]); });
  },
  // stars on moving parts, and hidden ones once shown, drawn every frame
  moving(g, k, S, C) {
    C.panes.forEach((q, i) => { if (q.rete || q.ptr != null || (q.hide && S.shown)) brassStar(g, k, q, S.lit[i] != null); });
  },
  parts(g, k, S, fl) {
    const C = P.chartOf(S.win);
    this.parts0(g, k, S, fl);
    this.moving(g, k, S, C);
  },
  _: 0,
};
function brassStar(g, k, q, on) {
  {
      const x = q.x * k, y = q.y * k, r = (0.009 + 0.006 * q.mag) * k;
      if (on) {
        g.save(); g.shadowColor = 'rgba(255,220,120,0.9)'; g.shadowBlur = 0.03 * k; star(g, x, y, r * 1.3); g.fillStyle = '#ffe08a'; g.fill(); g.restore();
        g.strokeStyle = '#5a3a10'; g.lineWidth = 0.7; g.stroke();
      } else { star(g, x, y, r); g.fillStyle = 'rgba(255,240,200,0.35)'; g.fill(); g.strokeStyle = 'rgba(25,15,5,0.95)'; g.lineWidth = 1.2; g.stroke(); }
  }
}
Object.assign(brass, {
  parts0(g, k, S, fl) {
    const R = P.RING;
    if (R) {
      ringArcs(S, (a, b) => {
        g.beginPath(); g.arc(R.x * k, R.y * k, (R.r + 0.012) * k, a, b); g.arc(R.x * k, R.y * k, (R.r - 0.012) * k, b, a, true); g.closePath();
        const gr = g.createLinearGradient(0, (R.y - R.r) * k, 0, (R.y + R.r) * k); gr.addColorStop(0, '#f3d98d'); gr.addColorStop(1, '#a87b2c');
        g.fillStyle = gr; g.fill(); g.strokeStyle = '#3a2508'; g.lineWidth = 1; g.stroke();
        for (let t = a; t < b; t += 0.09) { g.beginPath(); g.moveTo(R.x * k + Math.cos(t) * (R.r + 0.012) * k, R.y * k + Math.sin(t) * (R.r + 0.012) * k); g.lineTo(R.x * k + Math.cos(t) * (R.r + 0.004) * k, R.y * k + Math.sin(t) * (R.r + 0.004) * k); g.stroke(); }
      });
      // one gate open: the shut ones barred with a grille, the open one lit
      if (R.shut) for (let i = 0; i < R.gaps; i++) {
        const c = (S.ring || 0) + i * TAU / R.gaps, a0 = c - R.gap / 2, a1 = c + R.gap / 2, open = i === (S.gate || 0);
        g.beginPath(); g.arc(R.x * k, R.y * k, R.r * k, a0, a1);
        g.strokeStyle = open ? 'rgba(255,226,140,0.9)' : '#3a2508'; g.lineWidth = (open ? 0.004 : 0.008) * k; g.setLineDash(open ? [2, 4] : [5, 3]); g.stroke(); g.setLineDash([]);
      }
    }
    const hx = P.SUN.x * k, hy = P.SUN.y * k;
    P.BUMPERS.forEach((B, i) => {
      const p = P.planetAt(S, i), f = fl[i] || 0;
      if (!B.fixed) { g.beginPath(); g.moveTo(hx, hy); g.lineTo(p.x * k, p.y * k); g.strokeStyle = '#d9b45e'; g.lineWidth = 0.006 * k; g.stroke(); pointer(g, k, p, 0.03); }
      else { g.beginPath(); g.arc(p.x * k, p.y * k, p.r * k, 0, TAU); }
      const gr = g.createRadialGradient((p.x - p.r * 0.3) * k, (p.y - p.r * 0.3) * k, 0, p.x * k, p.y * k, p.r * k * 1.4);
      gr.addColorStop(0, f ? '#fff6d0' : '#f6dc90'); gr.addColorStop(1, '#8c6322');
      g.fillStyle = gr; g.fill(); g.strokeStyle = '#2e1d06'; g.lineWidth = 1.1; g.stroke();
      if (B.fixed) { for (let j = 0; j < 3; j++) { const a = -Math.PI / 2 + j * TAU / 3; g.beginPath(); g.arc(p.x * k + Math.cos(a) * p.r * 0.45 * k, p.y * k + Math.sin(a) * p.r * 0.45 * k, p.r * 0.3 * k, 0, TAU); g.stroke(); } }
    });
    // the hub: a pin with a horse-head wedge
    g.beginPath(); g.arc(hx, hy, 0.03 * k, 0, TAU); g.fillStyle = '#e8c977'; g.fill(); g.strokeStyle = '#2e1d06'; g.stroke();
    star(g, hx, hy, 0.022 * k, 8, 0.5, (S.turn || 0)); g.fillStyle = '#8c6322'; g.fill();
  },
  ball: ['#ffffff', '#9aa0a6', '#3b3f44'],
});


export const LOOKS = { brass };

// The moving bits drawn in the look's metal: flippers and the ball.
export function lookFlipper(g, k, F, a) { flipperPoly(g, k, F, a); g.fillStyle = '#e8c977'; g.fill(); g.strokeStyle = '#2e1d06'; g.lineWidth = Math.max(1, 0.003 * k); g.stroke(); }
export function lookBall(g, k, b, L) {
  const [c0, c1, c2] = L.ball, x = b.x * k, y = b.y * k, r = P.R * k, gr = g.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
  gr.addColorStop(0, c0); gr.addColorStop(0.5, c1); gr.addColorStop(1, c2);
  g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = gr; g.fill(); g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 0.8; g.stroke();
}
// The look's table, painted once per size and layout.
const PAGES = new Map();
export function lookPage(L, k) {
  const key = P.MACHINE.id + ':' + (P.MACHINE.v || 0) + ':' + k;
  if (!PAGES.has(key)) { const c = document.createElement('canvas'); c.width = k; c.height = 2 * k; L.base(c.getContext('2d'), k); if (PAGES.size > 3) PAGES.delete(PAGES.keys().next().value); PAGES.set(key, c); }
  return PAGES.get(key);
}
