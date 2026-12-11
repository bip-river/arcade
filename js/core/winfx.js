// Win celebration: cards leave the foundations one at a time and bounce
// across the table, leaving a trail. Drawn on a canvas over the stage.

import { RANKS, SUIT_PATHS, COURT } from './cards.js';
import { reducedMotion } from './util.js';

function sprite(id, cw, ch, dpr) {
  const rank = ((id % 52) >> 2) + 1, suit = id & 3;
  const cv = document.createElement('canvas');
  cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr);
  const g = cv.getContext('2d');
  g.scale(dpr, dpr);
  const r = Math.max(3, cw * 0.085);
  g.beginPath();
  if (g.roundRect) g.roundRect(0.5, 0.5, cw - 1, ch - 1, r); else g.rect(0.5, 0.5, cw - 1, ch - 1);
  const paper = g.createLinearGradient(0, 0, 0, ch);
  paper.addColorStop(0, '#fbf8ec'); paper.addColorStop(0.45, '#f8f3e4'); paper.addColorStop(1, '#f3ecd9');
  g.fillStyle = paper; g.fill();
  g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 1; g.stroke();
  const ink = suit === 1 || suit === 2 ? '#a52a21' : '#1c1917';
  g.fillStyle = ink;
  g.font = `700 ${cw * 0.4}px "Libre Caslon Text", Georgia, serif`;
  g.textBaseline = 'top';
  g.fillText(RANKS[rank], cw * 0.07, ch * 0.04);
  const path = new Path2D(SUIT_PATHS[suit]);
  const draw = (x, y, size) => { g.save(); g.translate(x, y); g.scale(size / 100, size / 100); g.fill(path); g.restore(); };
  draw(cw * 0.64, ch * 0.05, cw * 0.29);
  const art = COURT[rank];
  if (!art) {
    draw(cw * 0.21, ch * 0.91 - cw * 0.58, cw * 0.58);
    return cv;
  }
  // court card: the emblem, then a small pip under it
  const k = (cw * 0.62) / 100;
  g.save();
  g.translate(cw * 0.19, ch * 0.33);
  g.scale(k, k);
  g.lineJoin = 'round'; g.lineCap = 'round'; g.strokeStyle = ink;
  for (const d of art.gold) { const p = new Path2D(d); g.fillStyle = '#d3b062'; g.fill(p); g.lineWidth = 3.4; g.stroke(p); }
  for (const d of art.line) { g.lineWidth = 3.2; g.stroke(new Path2D(d)); }
  g.fillStyle = ink;
  for (const [x, y, r] of art.dots) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
  g.restore();
  g.fillStyle = ink;
  draw(cw * 0.39, ch * 0.935 - cw * 0.22, cw * 0.22);
  return cv;
}

// order: card ids in launch order. Returns { stop() }.
export function cascade(stage, table, order) {
  if (reducedMotion() || !order.length) return { stop() {} };
  const W = stage.clientWidth, H = stage.clientHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const { cw, ch } = table.L;
  const cv = document.createElement('canvas');
  cv.className = 'winfx';
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  const g = cv.getContext('2d');
  g.scale(dpr, dpr);
  stage.append(cv);

  let live = [], next = 0, raf = 0, last = performance.now(), due = last + 250, stopped = false;
  const hidden = [];

  function launch() {
    const id = order[next++];
    const c = table.cards.get(id);
    if (!c) return;
    c.el.style.visibility = 'hidden';
    hidden.push(c.el);
    const dir = c.x > W / 2 ? -1 : 1;
    live.push({
      img: sprite(id, cw, ch, dpr), x: c.x, y: c.y,
      vx: (Math.random() < 0.8 ? dir : -dir) * (1.4 + Math.random() * 3.6),
      vy: -Math.random() * 5,
    });
  }

  function frame(now) {
    if (stopped) return;
    const dt = Math.min(34, now - last) / 16.67;
    last = now;
    if (next < order.length && now >= due) { launch(); due = now + 120; }
    for (const p of live) {
      p.vy += 0.5 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.y + ch > H) { p.y = H - ch; p.vy *= -0.8; if (Math.abs(p.vy) < 1.5) p.vy = -1.5 - Math.random() * 2; }
      g.drawImage(p.img, p.x, p.y, cw, ch);
    }
    live = live.filter(p => p.x > -cw && p.x < W);
    if (live.length || next < order.length) raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);

  return {
    stop() {
      if (stopped) return;
      stopped = true;
      cancelAnimationFrame(raf);
      cv.remove();
      for (const n of hidden) n.style.visibility = '';
    },
  };
}
