// How the maze escape is drawn: stone walls by lantern light, on a canvas. The room is
// dim everywhere and bright near the walker, so the whole puzzle can be read; keys, doors,
// gates, switches and the stairs show through the dark.

import { COLORS, T, R, sides, gateOpen, center } from './escaperooms.js';

export const HUES = { gold: '#e6bb4c', blue: '#62a4ea', green: '#62c283' };
const hue = c => HUES[COLORS[c]];
const STONE = '#90887c', STONE_LO = '#5d564e', FLOOR = '#3a332d', DARK = '#0b0908';

// A key of color c at (x, y), s pixels long. Each color has its own bow shape, so the
// colors can be told apart without seeing color: gold round, blue a diamond, green square.
export function keyPath(ctx, c, x, y, s) {
  const b = s * 0.22, bx = x - s * 0.26;
  ctx.beginPath();
  if (c === 0) ctx.arc(bx, y, b, 0, Math.PI * 2);
  else if (c === 1) { ctx.moveTo(bx - b * 1.25, y); ctx.lineTo(bx, y - b * 1.25); ctx.lineTo(bx + b * 1.25, y); ctx.lineTo(bx, y + b * 1.25); ctx.closePath(); }
  else ctx.rect(bx - b, y - b, b * 2, b * 2);
  ctx.moveTo(bx + b, y); ctx.lineTo(x + s * 0.48, y);
  ctx.moveTo(x + s * 0.3, y); ctx.lineTo(x + s * 0.3, y + s * 0.2);
  ctx.moveTo(x + s * 0.46, y); ctx.lineTo(x + s * 0.46, y + s * 0.16);
}
function drawKey(ctx, c, x, y, s) {
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  keyPath(ctx, c, x, y, s); ctx.strokeStyle = DARK; ctx.lineWidth = s * 0.26; ctx.stroke();
  keyPath(ctx, c, x, y, s); ctx.strokeStyle = hue(c); ctx.lineWidth = s * 0.14; ctx.stroke();
}
// The same key as a small picture for the row of keys in hand.
export function keySvg(c) {
  const col = hue(c), bow = c === 0 ? '<circle cx="9" cy="12" r="5"/>' : c === 1 ? '<path d="M3 12 9 6l6 6-6 6Z"/>' : '<rect x="4" y="7" width="10" height="10"/>';
  return `<svg viewBox="0 0 34 24" aria-hidden="true" fill="none" stroke="${col}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">${bow}<path d="M15 12H31M26 12v5M31 12v4"/></svg>`;
}

// The two ends of a side between squares, in squares.
function span(room, e) {
  const [a] = sides(room, e), x = a % room.cols, y = (a / room.cols) | 0;
  return e & 1 ? [x, y + 1, x + 1, y + 1] : [x + 1, y, x + 1, y + 1];
}

// The floor and walls, which never change: drawn once into a canvas of their own.
// `cell` is a square's size in canvas pixels; the picture has a margin of m all around.
export function baseLayer(room, cell, m, make) {
  const { cols, rows } = room, w = Math.ceil(cols * cell + m * 2), h = Math.ceil(rows * cell + m * 2);
  const cv = make(w, h), ctx = cv.getContext('2d');
  ctx.fillStyle = DARK; ctx.fillRect(0, 0, w, h);
  ctx.translate(m, m);
  for (let i = 0; i < cols * rows; i++) {
    const x = i % cols, y = (i / cols) | 0, v = ((i * 2654435761) >>> 0) % 5;
    ctx.fillStyle = ['#3a332d', '#3e3730', '#36302a', '#403932', '#38322c'][v];
    ctx.fillRect(x * cell + 0.5, y * cell + 0.5, cell - 1, cell - 1);
  }
  const lines = [];
  for (let e = 0; e < cols * rows * 2; e++) {
    const [a, b] = sides(room, e);
    if (b >= cols * rows || (!(e & 1) && a % cols === cols - 1)) continue;
    if (!room.open[e]) lines.push(span(room, e));
  }
  lines.push([0, 0, cols, 0], [0, rows, cols, rows], [0, 0, 0, rows], [cols, 0, cols, rows]);
  const stroke = (color, width, dx = 0, dy = 0, dash = null) => {
    ctx.beginPath();
    for (const [x1, y1, x2, y2] of lines) { ctx.moveTo(x1 * cell + dx, y1 * cell + dy); ctx.lineTo(x2 * cell + dx, y2 * cell + dy); }
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = dash ? 'butt' : 'square'; ctx.setLineDash(dash || []); ctx.stroke(); ctx.setLineDash([]);
  };
  const t = T * 2 * cell;
  stroke('#00000088', t, cell * 0.04, cell * 0.07);
  stroke(STONE_LO, t);
  stroke(STONE, t * 0.72);
  stroke(STONE_LO, t * 0.72, 0, 0, [1.5, cell * 0.31]);      // joints between the blocks
  return cv;
}

// One frame. V: { room, st, cell, m, base, p: {x, y}, time, hint, push: {d, f} }
export function paint(ctx, V) {
  const { room, st, cell, m, p } = V;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(V.base, 0, 0);
  ctx.translate(m, m);
  const px = p.x * cell, py = p.y * cell;

  const things = glow => {
    // The stairs: steps going up into light.
    const ex = center(room, room.exit);
    for (let k = 0; k < 4; k++) {
      const w = cell * (0.66 - k * 0.11), y = (ex.y + 0.26 - k * 0.17) * cell;
      ctx.fillStyle = ['#8a7f6f', '#a3977f', '#c2b28f', '#ead9a8'][k];
      ctx.fillRect(ex.x * cell - w / 2, y - cell * 0.07, w, cell * 0.13);
    }
    for (const i of room.switches) {
      const c = center(room, i), on = st.at === i, s = cell * (on ? 0.25 : 0.28);
      ctx.fillStyle = '#1a1614'; ctx.strokeStyle = '#b9b2a6'; ctx.lineWidth = cell * 0.035;
      ctx.beginPath(); ctx.rect(c.x * cell - s, c.y * cell - s, s * 2, s * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = on ? '#ff7a5c' : '#c8402f';
      ctx.beginPath(); ctx.arc(c.x * cell, c.y * cell, cell * 0.09, 0, Math.PI * 2); ctx.fill();
    }
    room.gates.forEach(g => {
      const [x1, y1, x2, y2] = span(room, g.e), open = gateOpen(g, st.bit), bars = 4;
      ctx.strokeStyle = '#c3cad1'; ctx.lineCap = 'round';
      if (open) {
        ctx.fillStyle = '#c3cad1';
        for (const f of [T + 0.03, 1 - T - 0.03]) { ctx.beginPath(); ctx.arc((x1 + (x2 - x1) * f) * cell, (y1 + (y2 - y1) * f) * cell, cell * 0.05, 0, Math.PI * 2); ctx.fill(); }
        return;
      }
      ctx.lineWidth = cell * 0.035;
      ctx.beginPath(); ctx.moveTo(x1 * cell, y1 * cell); ctx.lineTo(x2 * cell, y2 * cell); ctx.stroke();
      ctx.lineWidth = cell * 0.075;
      ctx.beginPath();
      for (let k = 0; k < bars; k++) {
        const f = T + 0.1 + (1 - 2 * T - 0.2) * k / (bars - 1), x = (x1 + (x2 - x1) * f) * cell, y = (y1 + (y2 - y1) * f) * cell;
        const nx = (y2 - y1) * cell * 0.1, ny = (x2 - x1) * cell * 0.1;
        ctx.moveTo(x - nx, y - ny); ctx.lineTo(x + nx, y + ny);
      }
      ctx.stroke();
    });
    room.doors.forEach((d, j) => {
      const [x1, y1, x2, y2] = span(room, d.e), open = st.opened >> j & 1, col = hue(d.c);
      const ax = (x1 + (x2 - x1) * T) * cell, ay = (y1 + (y2 - y1) * T) * cell, bx = (x1 + (x2 - x1) * (1 - T)) * cell, by = (y1 + (y2 - y1) * (1 - T)) * cell;
      ctx.lineCap = 'butt';
      if (open) {
        ctx.strokeStyle = col; ctx.lineWidth = cell * 0.16;
        ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ax + (bx - ax) * 0.1, ay + (by - ay) * 0.1); ctx.moveTo(bx, by); ctx.lineTo(bx - (bx - ax) * 0.1, by - (by - ay) * 0.1); ctx.stroke();
        return;
      }
      ctx.strokeStyle = DARK; ctx.lineWidth = cell * 0.27; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
      ctx.strokeStyle = col; ctx.lineWidth = cell * 0.19; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
      // The door's mark: the bow shape of its key.
      const mx = (ax + bx) / 2, my = (ay + by) / 2, s = cell * 0.055;
      ctx.fillStyle = DARK; ctx.beginPath();
      if (d.c === 0) ctx.arc(mx, my, s, 0, Math.PI * 2);
      else if (d.c === 1) { ctx.moveTo(mx - s * 1.3, my); ctx.lineTo(mx, my - s * 1.3); ctx.lineTo(mx + s * 1.3, my); ctx.lineTo(mx, my + s * 1.3); }
      else ctx.rect(mx - s, my - s, s * 2, s * 2);
      ctx.fill();
      if (!glow && V.push && V.push.d === j && V.push.f > 0) {
        ctx.strokeStyle = '#fff6d8'; ctx.lineWidth = cell * 0.05; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(mx, my, cell * 0.2, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, V.push.f)); ctx.stroke();
      }
    });
    room.keys.forEach((k, j) => {
      if (st.got >> j & 1) return;
      const c = center(room, k.i), bob = Math.sin(V.time * 2.4 + j * 1.7) * cell * 0.025;
      drawKey(ctx, k.c, c.x * cell, c.y * cell + bob, cell * 0.56);
    });
  };

  things(false);
  // The dark: none by the lantern, most of it a few squares away.
  const dark = ctx.createRadialGradient(px, py, cell * 0.9, px, py, cell * 3.6);
  dark.addColorStop(0, 'rgba(11,9,8,0)'); dark.addColorStop(0.55, 'rgba(11,9,8,0.42)'); dark.addColorStop(1, 'rgba(11,9,8,0.64)');
  ctx.fillStyle = dark; ctx.fillRect(-m, -m, room.cols * cell + m * 2, room.rows * cell + m * 2);
  const warm = ctx.createRadialGradient(px, py, 0, px, py, cell * 2.3);
  warm.addColorStop(0, 'rgba(255,196,110,0.34)'); warm.addColorStop(1, 'rgba(255,170,70,0)');
  ctx.fillStyle = warm; ctx.fillRect(px - cell * 2.3, py - cell * 2.3, cell * 4.6, cell * 4.6);
  ctx.globalAlpha = 0.5; things(true); ctx.globalAlpha = 1;

  // Hint: crumbs along the way, and a ring where it ends.
  const h = V.hint;
  if (h && h.path) {
    const beat = 0.5 + 0.5 * Math.sin(V.time * 5);
    ctx.fillStyle = '#ffe9b8';
    h.path.forEach((i, k) => { if (!k) return; const c = center(room, i); ctx.globalAlpha = 0.75; ctx.beginPath(); ctx.arc(c.x * cell, c.y * cell, cell * 0.055, 0, Math.PI * 2); ctx.fill(); });
    ctx.globalAlpha = 1;
    let tx = -1, ty = -1;
    if (h.kind === 'door') { const [x1, y1, x2, y2] = span(room, h.e); tx = (x1 + x2) / 2; ty = (y1 + y2) / 2; } else if (h.i >= 0) ({ x: tx, y: ty } = center(room, h.i));
    if (tx >= 0) { ctx.strokeStyle = '#ffe9b8'; ctx.lineWidth = cell * 0.05; ctx.beginPath(); ctx.arc(tx * cell, ty * cell, cell * (0.36 + 0.05 * beat), 0, Math.PI * 2); ctx.stroke(); }
  }

  // The walker: a lantern seen from above.
  const r = R * cell;
  ctx.fillStyle = '#00000066'; ctx.beginPath(); ctx.arc(px + r * 0.15, py + r * 0.25, r, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#5c3d1c'; ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd98f'; ctx.beginPath(); ctx.arc(px, py, r * 0.78, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff8e6'; ctx.beginPath(); ctx.arc(px, py, r * 0.4, 0, Math.PI * 2); ctx.fill();
}
