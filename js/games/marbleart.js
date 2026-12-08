// Marble run's picture: a maple track raised over a dark table, seen at an angle so its
// height shows: anything at height z is drawn rise(z) further up the screen, and the
// track's sides run down from its edge to the table. Drawn on a canvas because the whole
// course scrolls under the marble. Nothing here knows the
// rules; it draws what js/games/marblecourses.js built and where a run stands.
//
//   draw(g, course, run, view)
//     g      a 2D canvas context, already scaled so one unit is one CSS pixel
//     run    the run to show, or null for the bare course
//     view   { top, scale, ox, W, H, lead }: `top` is the course's y at the top of the
//            screen (as drawn: heights already taken off), `scale` screen pixels per course unit, `ox` the screen x of the
//            course's left edge, W and H the screen's size, `lead` seconds to draw the
//            ball ahead of its last step (for screens faster than the rules)

import { FALL_TIME, SET_TIME, rise, heightAt, sweepTip } from './marblecourses.js';

const TABLE = '#1a110c', SIDE = '#4a321a', RIM = '#8a6a3c', MAPLE = '#e0c48f', MARK = '#b8935a';
const BRASS = '#c9a55b', BRASS_LO = '#5c3d1c', RED = '#a52a21', INK = '#1c1917';
const TAU = Math.PI * 2;

// Pieces of track from the far end of the screen to the near end, so nearer sides cover.
const ORDER = new WeakMap();
function ordered(c) {
  if (!ORDER.has(c)) {
    const all = [...c.floors.map(f => ({ f, y: Math.max(f.y1, f.y2) })), ...c.pads.map(p => ({ p, y: p.y }))];
    ORDER.set(c, all.sort((a, b) => a.y - b.y));
  }
  return ORDER.get(c);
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
  // Seen if any of it, from its top edge down to the table, is on the screen.
  const seenAt = (y, z) => y - rise(z) < bottom + 110 && y > top - 110;
  const seen = o => seenAt(o.y, o.z || 0);
  const items = ordered(c).filter(o => (o.f ? seenAt(Math.max(o.f.y1, o.f.y2), Math.max(o.f.z1, o.f.z2)) || seenAt(Math.min(o.f.y1, o.f.y2), 0) : seen(o.p)));
  g.lineCap = 'round';
  // Sides: each piece's edge carried straight down to the table.
  const post = (x, y, z, w) => {
    const h = rise(z);
    g.lineWidth = w;
    g.strokeStyle = SIDE; g.beginPath(); g.moveTo(x, y - h); g.lineTo(x, y); g.stroke();
  };
  for (const o of items) {
    if (o.f) { post(o.f.x1, o.f.y1, o.f.z1, o.f.w); post(o.f.x2, o.f.y2, o.f.z2, o.f.w); }
    else post(o.p.x, o.p.y, o.p.z, o.p.r * 2);
  }
  // Tops: an edge, then the maple.
  for (const [grow, flat] of [[0, RIM], [-5, MAPLE]]) {
    for (const o of items) {
      const col = grow ? MAPLE : flat;
      if (o.f) {
        const f = o.f;
        g.strokeStyle = col; g.lineWidth = f.w + grow;
        g.beginPath(); g.moveTo(f.x1, f.y1 - rise(f.z1)); g.lineTo(f.x2, f.y2 - rise(f.z2)); g.stroke();
      } else { g.fillStyle = col; g.beginPath(); g.arc(o.p.x, o.p.y - rise(o.p.z), o.p.r + grow / 2, 0, TAU); g.fill(); }
    }
  }
  // Slopes: arrowheads pointing the way the track pulls.
  g.strokeStyle = MARK; g.lineWidth = 2.6; g.lineJoin = 'round';
  for (const { f } of items) {
    if (!f || Math.abs(f.slope) < 0.02 || f.n % 3) continue;
    const mx = (f.x1 + f.x2) / 2, my = (f.y1 + f.y2) / 2 - rise((f.z1 + f.z2) / 2), m = Math.hypot(f.sx, f.sy), ux = f.sx / m, uy = f.sy / m;
    const a = Math.min(15, f.w * 0.2), b = a * 0.6;
    g.beginPath();
    g.moveTo(mx - uy * a - ux * b, my + ux * a - uy * b); g.lineTo(mx, my); g.lineTo(mx + uy * a - ux * b, my - ux * a - uy * b);
    g.stroke();
  }
  // From here on everything sits on the track: draw it at the track's height.
  const Y = o => o.y - rise(o.z || 0);
  // Holes, and the cup at the end.
  for (const h of c.holes) {
    if (!seen(h)) continue;
    const y = Y(h);
    if (h.goal) {
      g.strokeStyle = RED; g.lineWidth = 3; g.beginPath(); g.arc(h.x, y, h.r + 11, 0, TAU); g.stroke();
      g.fillStyle = BRASS_LO; g.beginPath(); g.arc(h.x, y, h.r + 4.5, 0, TAU); g.fill();
      g.fillStyle = BRASS; g.beginPath(); g.arc(h.x, y, h.r + 3, 0, TAU); g.fill();
    } else { g.fillStyle = RIM; g.beginPath(); g.arc(h.x, y, h.r + 1.5, 0, TAU); g.fill(); }
    const pit = g.createRadialGradient(h.x, y + h.r * 0.5, h.r * 0.2, h.x, y, h.r);
    pit.addColorStop(0, '#3a2a1c'); pit.addColorStop(1, '#0d0806');
    g.fillStyle = pit; g.beginPath(); g.arc(h.x, y, h.r, 0, TAU); g.fill();
  }
  // Rings: red until reached, brass after.
  c.rings.forEach((r, i) => {
    if (!i || !seen(r)) return;
    const got = S && S.ring >= i;
    g.strokeStyle = got ? BRASS : RED; g.lineWidth = 3;
    g.beginPath(); g.arc(r.x, Y(r), 19, 0, TAU); g.stroke();
    if (got) { g.fillStyle = '#c9a55b30'; g.fill(); }
  });
  // Studs: brass until rolled over, then a mark in the wood.
  c.studs.forEach((s, i) => {
    if (!seen(s)) return;
    const y = Y(s);
    if (S && S.studs[i]) { g.fillStyle = '#8a6a3c66'; g.beginPath(); g.arc(s.x, y, 2.6, 0, TAU); g.fill(); return; }
    g.fillStyle = BRASS_LO; g.beginPath(); g.arc(s.x, y + 1, 5, 0, TAU); g.fill();
    g.fillStyle = BRASS; g.beginPath(); g.arc(s.x, y, 4.4, 0, TAU); g.fill();
    g.fillStyle = '#f3e2b4'; g.beginPath(); g.arc(s.x - 1.3, y - 1.4, 1.5, 0, TAU); g.fill();
  });
  // Rails, pegs and sweeping arms.
  const rails = c.walls.filter(s => s.rail && seenAt(s.y1, s.z1));
  for (const [wd, col, dy] of [[7, '#0006', 4], [7, BRASS_LO, 0], [4, BRASS, -1]]) {
    g.strokeStyle = col; g.lineWidth = wd;
    for (const s of rails) { g.beginPath(); g.moveTo(s.x1, s.y1 - rise(s.z1) + dy); g.lineTo(s.x2, s.y2 - rise(s.z2) + dy); g.stroke(); }
  }
  const knob = (x, y, r) => {
    g.fillStyle = '#0006'; g.beginPath(); g.arc(x + 3, y + 5, r, 0, TAU); g.fill();
    g.fillStyle = BRASS_LO; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    g.fillStyle = BRASS; g.beginPath(); g.arc(x, y - 1, r - 1.6, 0, TAU); g.fill();
    g.fillStyle = '#f3e2b4'; g.beginPath(); g.arc(x - r * 0.3, y - r * 0.4, r * 0.28, 0, TAU); g.fill();
  };
  for (const p of c.pegs) if (seen(p)) knob(p.x, Y(p), p.r);
  for (const w of c.sweeps) {
    if (!seen(w)) continue;
    const tip = sweepTip(w, S ? S.t : 0), y = Y(w), ty = tip.y - rise(w.z);
    for (const [wd, col, dy] of [[9, '#0006', 5], [9, BRASS_LO, 0], [5.5, BRASS, -1]]) {
      g.strokeStyle = col; g.lineWidth = wd; g.beginPath(); g.moveTo(w.x, y + dy); g.lineTo(tip.x, ty + dy); g.stroke();
    }
    knob(w.x, y, w.r + 1.5);
  }
  // The marble: rolling, dropping away after a fall, or being set down again.
  if (S && S.state !== 'done') {
    const b = S.ball, lead = S.state === 'roll' ? view.lead || 0 : 0;
    let x = b.x + b.vx * lead, y = b.y + b.vy * lead, k = 1, alpha = 1;
    const up = rise(heightAt(c, x, y));
    y -= up;
    if (S.state === 'fall') {
      const p = Math.min(1, Math.max(0, 1 - S.wait / FALL_TIME));
      if (S.how === 'edge') { x += b.vx * 0.2 * p; y += b.vy * 0.2 * p + (rise(S.fz || 0)) * p * p; k = 1 - 0.45 * p; alpha = 1 - p * p * p; }
      else { k = 1 - 0.72 * p; alpha = 1 - p * p; }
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
