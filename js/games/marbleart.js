// Marble run's picture: a maple track raised over a dark table, seen from above, drawn on
// a canvas because the whole course scrolls under the marble. Nothing here knows the
// rules; it draws what js/games/marblecourses.js built and where a run stands.
//
//   draw(g, course, run, view)
//     g      a 2D canvas context, already scaled so one unit is one CSS pixel
//     run    the run to show, or null for the bare course
//     view   { top, scale, ox, W, H, lead }: `top` is the course's y at the top of the
//            screen, `scale` screen pixels per course unit, `ox` the screen x of the
//            course's left edge, W and H the screen's size, `lead` seconds to draw the
//            ball ahead of its last step (for screens faster than the rules)

import { FALL_TIME, SET_TIME } from './marblecourses.js';

const TABLE = '#1a110c', SIDE = '#4a321a', RIM = '#8a6a3c', MAPLE = '#e0c48f', MARK = '#b8935a';
const BRASS = '#c9a55b', BRASS_LO = '#5c3d1c', RED = '#a52a21', INK = '#1c1917';
const TAU = Math.PI * 2;

function strokes(g, list, grow, color, dy = 0) {
  g.strokeStyle = color;
  for (const f of list) {
    g.lineWidth = f.w + grow;
    g.beginPath(); g.moveTo(f.x1, f.y1 + dy); g.lineTo(f.x2, f.y2 + dy); g.stroke();
  }
}
function discs(g, list, grow, color, dy = 0) {
  g.fillStyle = color;
  for (const p of list) { g.beginPath(); g.arc(p.x, p.y + dy, p.r + grow, 0, TAU); g.fill(); }
}

export function drawMarble(g, x, y, r, ball = null) {
  const sh = g.createRadialGradient(x + r * 0.35, y + r * 0.5, r * 0.2, x + r * 0.35, y + r * 0.5, r * 1.15);
  sh.addColorStop(0, '#0009'); sh.addColorStop(1, '#0000');
  g.fillStyle = sh; g.beginPath(); g.arc(x + r * 0.35, y + r * 0.5, r * 1.15, 0, TAU); g.fill();
  const body = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  body.addColorStop(0, '#ffffff'); body.addColorStop(0.45, '#b9c0c6'); body.addColorStop(1, '#59616a');
  g.fillStyle = body; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  // Two faint marks that travel across the ball as it rolls.
  if (ball) {
    g.save(); g.beginPath(); g.arc(x, y, r, 0, TAU); g.clip();
    for (const turn of [0, Math.PI]) {
      const a = ball.ry + turn, b = ball.rx + turn * 0.5;
      if (Math.cos(a) * Math.cos(b) <= 0) continue;
      g.fillStyle = '#3b434b40';
      g.beginPath(); g.arc(x + Math.sin(a) * r * 0.8, y + Math.sin(b) * r * 0.8, r * 0.28, 0, TAU); g.fill();
    }
    g.restore();
  }
  g.strokeStyle = INK; g.lineWidth = 1; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke();
}

export function draw(g, c, S, view) {
  const { top, scale, ox, W, H } = view;
  g.setTransform(view.dpr || 1, 0, 0, view.dpr || 1, 0, 0);
  g.fillStyle = TABLE; g.fillRect(0, 0, W, H);
  g.save();
  g.translate(ox, -top * scale); g.scale(scale, scale);
  const bottom = top + H / scale;
  // The table's grain: faint lines, so an empty stretch still shows the marble moving.
  g.strokeStyle = '#ffffff07'; g.lineWidth = 1.5;
  for (let y = Math.floor(top / 84) * 84; y < bottom; y += 84) {
    g.beginPath(); g.moveTo(-ox / scale, y + 20); g.lineTo((W - ox) / scale, y + 20); g.stroke();
  }
  const seen = o => (o.y1 ?? o.y) > top - 120 && (o.y1 ?? o.y) < bottom + 120;
  const floors = c.floors.filter(seen), pads = c.pads.filter(seen);
  g.lineCap = 'round';
  strokes(g, floors, 2, '#0008', 16); discs(g, pads, 1, '#0008', 16);          // shadow on the table
  strokes(g, floors, 0, SIDE, 8); discs(g, pads, 0, SIDE, 8);                  // the track's side
  strokes(g, floors, 0, RIM); discs(g, pads, 0, RIM);
  strokes(g, floors, -5, MAPLE); discs(g, pads, -2.5, MAPLE);
  // Slopes: arrowheads pointing the way the track pulls.
  g.strokeStyle = MARK; g.lineWidth = 2.6; g.lineJoin = 'round';
  for (const f of floors) {
    if (!f.slope || f.n % 3) continue;
    const mx = (f.x1 + f.x2) / 2, my = (f.y1 + f.y2) / 2, m = Math.hypot(f.sx, f.sy), ux = f.sx / m, uy = f.sy / m;
    const a = Math.min(15, f.w * 0.2), b = a * 0.6;
    g.beginPath();
    g.moveTo(mx - uy * a - ux * b, my + ux * a - uy * b); g.lineTo(mx, my); g.lineTo(mx + uy * a - ux * b, my - ux * a - uy * b);
    g.stroke();
  }
  // Holes, and the cup at the end.
  for (const h of c.holes) {
    if (!seen(h)) continue;
    if (h.goal) {
      g.strokeStyle = RED; g.lineWidth = 3; g.beginPath(); g.arc(h.x, h.y, h.r + 11, 0, TAU); g.stroke();
      g.fillStyle = BRASS_LO; g.beginPath(); g.arc(h.x, h.y, h.r + 4.5, 0, TAU); g.fill();
      g.fillStyle = BRASS; g.beginPath(); g.arc(h.x, h.y, h.r + 3, 0, TAU); g.fill();
    } else { g.fillStyle = RIM; g.beginPath(); g.arc(h.x, h.y, h.r + 1.5, 0, TAU); g.fill(); }
    const pit = g.createRadialGradient(h.x, h.y + h.r * 0.5, h.r * 0.2, h.x, h.y, h.r);
    pit.addColorStop(0, '#3a2a1c'); pit.addColorStop(1, '#0d0806');
    g.fillStyle = pit; g.beginPath(); g.arc(h.x, h.y, h.r, 0, TAU); g.fill();
  }
  // Rings: red until reached, brass after.
  c.rings.forEach((r, i) => {
    if (!i || !seen(r)) return;
    const got = S && S.ring >= i;
    g.strokeStyle = got ? BRASS : RED; g.lineWidth = 3;
    g.beginPath(); g.arc(r.x, r.y, 19, 0, TAU); g.stroke();
    if (got) { g.fillStyle = '#c9a55b30'; g.fill(); }
  });
  // Studs: brass until rolled over, then a mark in the wood.
  c.studs.forEach((s, i) => {
    if (!seen(s)) return;
    if (S && S.studs[i]) { g.fillStyle = '#8a6a3c66'; g.beginPath(); g.arc(s.x, s.y, 2.6, 0, TAU); g.fill(); return; }
    g.fillStyle = BRASS_LO; g.beginPath(); g.arc(s.x, s.y + 1, 5, 0, TAU); g.fill();
    g.fillStyle = BRASS; g.beginPath(); g.arc(s.x, s.y, 4.4, 0, TAU); g.fill();
    g.fillStyle = '#f3e2b4'; g.beginPath(); g.arc(s.x - 1.3, s.y - 1.4, 1.5, 0, TAU); g.fill();
  });
  // Rails and pegs.
  const rails = c.walls.filter(s => s.rail && seen(s));
  for (const [wd, col, dy] of [[7, '#0006', 4], [7, BRASS_LO, 0], [4, BRASS, -1]]) {
    g.strokeStyle = col; g.lineWidth = wd;
    for (const s of rails) { g.beginPath(); g.moveTo(s.x1, s.y1 + dy); g.lineTo(s.x2, s.y2 + dy); g.stroke(); }
  }
  for (const p of c.pegs) {
    if (!seen(p)) continue;
    g.fillStyle = '#0006'; g.beginPath(); g.arc(p.x + 3, p.y + 5, p.r, 0, TAU); g.fill();
    g.fillStyle = BRASS_LO; g.beginPath(); g.arc(p.x, p.y, p.r, 0, TAU); g.fill();
    g.fillStyle = BRASS; g.beginPath(); g.arc(p.x, p.y - 1, p.r - 1.6, 0, TAU); g.fill();
    g.fillStyle = '#f3e2b4'; g.beginPath(); g.arc(p.x - p.r * 0.3, p.y - p.r * 0.4, p.r * 0.28, 0, TAU); g.fill();
  }
  // The marble: rolling, dropping away after a fall, or being set down again.
  if (S && S.state !== 'done') {
    const b = S.ball, lead = S.state === 'roll' ? view.lead || 0 : 0;
    let x = b.x + b.vx * lead, y = b.y + b.vy * lead, k = 1, alpha = 1;
    if (S.state === 'fall') {
      const p = Math.min(1, Math.max(0, 1 - S.wait / FALL_TIME));
      k = 1 - 0.72 * p; alpha = 1 - p * p;
      if (S.how === 'edge') { x += b.vx * 0.22 * p; y += b.vy * 0.22 * p + 10 * p * p; }
    } else if (S.state === 'set') {
      const p = Math.min(1, Math.max(0, S.wait / SET_TIME));
      k = 1 + 0.5 * p; alpha = 1 - p * 0.6;
    }
    g.globalAlpha = alpha;
    drawMarble(g, x, y, b.r * k, b);
    g.globalAlpha = 1;
  }
  g.restore();
  // How far down the course: a thin line at the right edge, a mark for each ring.
  if (S && view.bar !== false) {
    const x = W - 6, y0 = 14, len = H - 28;
    g.strokeStyle = '#f8f3e422'; g.lineWidth = 2; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x, y0); g.lineTo(x, y0 + len); g.stroke();
    const at = r => y0 + len * Math.min(1, Math.max(0, (r.y - c.start.y) / (c.goal.y - c.start.y)));
    c.rings.forEach((r, i) => { if (!i) return; g.fillStyle = S.ring >= i ? BRASS : RED; g.beginPath(); g.arc(x, at(r), 2.6, 0, TAU); g.fill(); });
    g.fillStyle = '#e9eef2'; g.beginPath(); g.arc(x, at(S.ball), 3.6, 0, TAU); g.fill();
  }
}
