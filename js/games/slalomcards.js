// Slalom's start and finish cards, the pieces that go inside them (element 22): the little moving
// picture of a course's new thing, the row of goal chips, the big time with its medal badge, and
// the gate-by-gate splits. Each returns a DOM node; the rules decide what goes in them.
import { follow, steer, step, thingY, MEDALS, WIDE } from './slalom.js';
import { drawScene } from './slalomart.js';

const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };

// A moving picture of a course where its new thing first comes: a copy of the course skied on the
// hint line from a little before it to a little past, over and over. It stops itself once the card
// it sits in is gone or hidden.
export function vignette(make, w = 264, h = 124) {
  const c = el('canvas', 'sl-vig');
  const dpr = Math.min(2, (typeof devicePixelRatio === 'number' && devicePixelRatio) || 1);
  c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
  c.style.width = w + 'px'; c.style.height = h + 'px';
  c.setAttribute('aria-hidden', 'true');
  const g = c.getContext('2d');
  const S0 = make();
  const at = thingY(S0) ?? (S0.gates[1] ? S0.gates[1].y - 30 : 40);
  // ski there (quickly, unseen) and keep that moment to start each loop from
  for (let i = 0; i < 60 * 40 && !S0.ended && S0.y < at - 16; i++) { steer(S0, follow(S0)); step(S0, 1 / 60); }
  const start = structuredClone(S0);
  let S = structuredClone(start), trail = [], last = 0, acc = 0, held = 0;
  const view = { w, h, dpr, unit: w / WIDE };
  const frame = ts => {
    if (!c.isConnected && last) return;               // the card is gone
    requestAnimationFrame(frame);
    if (c.isConnected && c.offsetParent === null) return;   // hidden for now
    const dt = Math.min(0.1, last ? (ts - last) / 1000 : 0); last = ts;
    acc += dt;
    while (acc >= 1 / 60) {
      acc -= 1 / 60;
      if (held > 0) { held -= 1 / 60; if (held <= 0) { S = structuredClone(start); trail = []; } continue; }
      steer(S, follow(S)); step(S, 1 / 60);
      const l = trail[trail.length - 1];
      if (S.down === 0 && !(S.air > 0) && (!l || S.y - l.y > 1.4)) trail.push({ x: S.x, y: S.y });
      if (S.y > at + 60 || S.ended || S.time - start.time > 3.2) held = 0.6;   // a pause, then again
    }
    drawScene(g, view, S, { x: S.x, y: S.y, trail });
  };
  requestAnimationFrame(frame);
  return c;
}

// The goals as chips, ticked when done. long: a line under them for the challenge's own words.
export function chips(list, long = true) {
  const box = el('div', 'sl-chips');
  const row = el('div', 'sl-chiprow');
  for (const q of list) {
    const ch = el('span', 'sl-chip' + (q.done ? ' done' : ''));
    ch.append(el('i', null, q.done ? '✓' : '○'), document.createTextNode(q.text));
    row.append(ch);
  }
  box.append(row);
  const c = list.find(q => q.long);
  if (c && long) box.append(el('p', 'sl-chal', 'Challenge: ' + c.long.charAt(0).toLowerCase() + c.long.slice(1) + '.'));
  return box;
}

// The finish card's top: the time big, how it compares with your best before this run, and the
// medal you hold here as a badge ("New" if this run won it).
export function bigTime(time, prev, medal, fresh, fmt) {
  const box = el('div', 'sl-big');
  box.append(el('div', 'sl-time', fmt(time)));
  if (prev == null) box.append(el('div', 'sl-vs', 'Your first time here'));
  else {
    const d = Math.round((time - prev) * 100) / 100;
    box.append(el('div', 'sl-vs ' + (d < 0 ? 'up' : d > 0 ? 'down' : ''), d < 0 ? `${(-d).toFixed(2)} s faster than your best` : d > 0 ? `${d.toFixed(2)} s slower than your best` : 'Exactly your best'));
  }
  if (medal) {
    const b = el('div', 'sl-medal m' + medal);
    b.append(el('span', 'sl-disc'), document.createTextNode(MEDALS[medal] + (fresh ? ' · new!' : '')));
    box.append(b);
  }
  return box;
}

// Gate by gate against the pace you raced: red bars up where you lost time, green down where you
// gained, and a line naming the stretch where you lost the most.
export function splits(sp, against, w = 280, h = 60) {
  const box = el('div', 'sl-splits');
  const c = el('canvas');
  const dpr = Math.min(2, (typeof devicePixelRatio === 'number' && devicePixelRatio) || 1);
  c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); c.style.width = w + 'px'; c.style.height = h + 'px';
  const g = c.getContext('2d'); g.scale(dpr, dpr);
  const n = sp.d.length, bw = w / Math.max(1, n), mid = h / 2;
  const top = Math.max(0.25, ...sp.d.filter(v => v != null).map(Math.abs));   // the biggest gate fills half the height
  g.fillStyle = 'rgba(28,25,23,.07)'; g.fillRect(0, 0, w, h);
  if (sp.worst) { g.fillStyle = 'rgba(165,42,33,.1)'; g.fillRect((sp.worst.from - 1) * bw, 0, 3 * bw, h); }
  sp.d.forEach((v, i) => {
    if (v == null) return;
    const k = Math.max(-1, Math.min(1, v / top)), bh = Math.max(1, Math.abs(k) * (mid - 3));
    g.fillStyle = v > 0 ? '#a52a21' : '#2f7a4e';
    g.fillRect(i * bw + bw * 0.18, v > 0 ? mid - bh : mid, bw * 0.64, bh);
  });
  g.fillStyle = '#1c1917'; g.fillRect(0, mid - 0.5, w, 1);
  box.append(el('div', 'sl-split-h', 'Gate by gate against ' + against), c);
  const t = sp.total;
  box.append(el('p', 'sl-split-l', (sp.worst ? `Most lost: gates ${sp.worst.from} to ${sp.worst.to} (${sp.worst.lost.toFixed(1)} s). ` : '') + (Math.abs(t) < 0.05 ? 'Level with it at the finish.' : t < 0 ? `${(-t).toFixed(1)} s ahead at the last gate.` : `${t.toFixed(1)} s behind at the last gate.`)));
  return box;
}
