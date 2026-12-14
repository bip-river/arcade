// Slalom's start and finish cards, the pieces that go inside them (element 22): the little moving
// picture of a course's new thing, the row of goal chips, the big time with its medal badge, and
// the gate-by-gate splits. Each returns a DOM node; the rules decide what goes in them.
import { follow, steer, step, thingY, MEDALS, WIDE, CEREMONY_AT } from './slalom.js';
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
// fresh: which goals were won this run (the medal moment's 'ring'): those light up one by one
// after the medal lands, gold flashing out of them, in time with the music's rising bells.
export function chips(list, long = true, fresh = null) {
  const box = el('div', 'sl-chips');
  const row = el('div', 'sl-chiprow');
  let k = 0;
  list.forEach((q, i) => {
    const ring = fresh && fresh[i];
    const ch = el('span', 'sl-chip' + (q.done ? ' done' : '') + (ring ? ' ring' : ''));
    if (ring) ch.style.animationDelay = (CEREMONY_AT.chips + CEREMONY_AT.gap * k++).toFixed(2) + 's';
    ch.append(el('i', null, q.done ? '✓' : '○'), document.createTextNode(q.text));
    row.append(ch);
  });
  box.append(row);
  const c = list.find(q => q.long);
  if (c && long) box.append(el('p', 'sl-chal', 'Challenge: ' + c.long.charAt(0).toLowerCase() + c.long.slice(1) + '.'));
  return box;
}

// A medal as it hangs: a ribbon (the slalom flags' red and blue, with a white stripe) to a struck
// disc with a raised rim and a snowflake standing out of its face. m: 1 bronze, 2 silver, 3 gold,
// 4 Diamond (an ice-blue disc cut in facets). size: the disc's width in px.
const METAL = {
  1: ['#ffe1c2', '#d08a52', '#8a4e24', '#5e3215'],
  2: ['#ffffff', '#d3d9de', '#8d969e', '#5c646b'],
  3: ['#fff6cf', '#ecc45a', '#a8781a', '#6e4c0a'],
  4: ['#ffffff', '#cdeffa', '#6fb9d6', '#2f7f9f'],
};
let medalN = 0;
export function medalSvg(m, size = 96) {
  const [hi, mid, lo, deep] = METAL[m] || METAL[1], id = 'slm' + (++medalN), r = 46;
  const flake = Array.from({ length: 6 }, (_, i) => {
    const a = i * Math.PI / 3, c = Math.cos(a), sn = Math.sin(a), p = (d, w) => `${(50 + c * d - sn * w).toFixed(1)},${(50 + sn * d + c * w).toFixed(1)}`;
    return `M50,50 L${p(24, 0)} M${p(13, 0)} L${p(19, 6)} M${p(13, 0)} L${p(19, -6)}`;
  }).join(' ');
  const facets = m === 4 ? `<g opacity=".55" stroke="#ffffff" stroke-width=".8" fill="none">${Array.from({ length: 8 }, (_, i) => { const a = i * Math.PI / 4, b = a + Math.PI / 4; return `<path d="M50,50 L${(50 + 38 * Math.cos(a)).toFixed(1)},${(50 + 38 * Math.sin(a)).toFixed(1)} L${(50 + 38 * Math.cos(b)).toFixed(1)},${(50 + 38 * Math.sin(b)).toFixed(1)} Z" fill="${i % 2 ? '#ffffff22' : '#2f7f9f18'}"/>`; }).join('')}</g>` : '';
  return `<svg class="sl-msvg" viewBox="0 -38 100 140" width="${size}" height="${(size * 1.4).toFixed(0)}" aria-hidden="true">
<defs>
<radialGradient id="${id}f" cx="38%" cy="32%" r="75%"><stop offset="0" stop-color="${hi}"/><stop offset=".45" stop-color="${mid}"/><stop offset="1" stop-color="${lo}"/></radialGradient>
<linearGradient id="${id}r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${hi}"/><stop offset=".5" stop-color="${lo}"/><stop offset="1" stop-color="${mid}"/></linearGradient>
<clipPath id="${id}c"><circle cx="50" cy="50" r="${r - 5}"/></clipPath>
</defs>
<g class="sl-ribbon">
<path d="M26,-38 L46,-38 L58,10 L40,14 Z" fill="#b8322a"/><path d="M32,-38 L39,-38 L50,12 L44,13 Z" fill="#fff" opacity=".9"/>
<path d="M74,-38 L54,-38 L42,10 L60,14 Z" fill="#1f3a64"/><path d="M68,-38 L61,-38 L50,12 L56,13 Z" fill="#fff" opacity=".9"/>
<rect x="38" y="0" width="24" height="9" rx="2" fill="url(#${id}r)"/>
</g>
<circle cx="50" cy="52" r="${r}" fill="#00000030"/>
<circle cx="50" cy="50" r="${r}" fill="url(#${id}r)"/>
<circle cx="50" cy="50" r="${r - 5}" fill="url(#${id}f)"/>
<circle cx="50" cy="50" r="${r - 5}" fill="none" stroke="${deep}" stroke-opacity=".35" stroke-width="1"/>
${facets}
<path d="${flake}" stroke="${hi}" stroke-width="4" stroke-linecap="round" fill="none" transform="translate(-.8,-.8)" opacity=".9"/>
<path d="${flake}" stroke="${deep}" stroke-width="4" stroke-linecap="round" fill="none" transform="translate(.9,.9)" opacity=".45"/>
<path d="${flake}" stroke="${mid}" stroke-width="3.2" stroke-linecap="round" fill="none"/>
<g clip-path="url(#${id}c)"><rect class="sl-shine" x="-40" y="-10" width="26" height="120" fill="#ffffff" opacity=".55" transform="rotate(20 50 50)"/></g>
</svg>`;
}

// The medal won this run as the card's centrepiece: it arrives (enter), sparkles and rays burst
// out behind it as it lands (burst), and its name stands under it. A medal you already had is
// smaller and still.
export function medalHero(m, fresh, cer) {
  const big = fresh || cer.held !== 'small' ? 104 : 60;
  const box = el('div', 'sl-hero m' + m + (fresh ? ' fresh enter-' + cer.enter : ' held'));
  const stage = el('div', 'sl-hstage');
  if (fresh && cer.burst) { stage.append(el('div', 'sl-rays')); stage.append(burst(m, big)); }
  const hang = el('div', 'sl-hang');
  hang.innerHTML = medalSvg(m, big);
  stage.append(hang);
  box.append(stage, el('div', 'sl-hname', MEDALS[m]));
  if (fresh) box.append(el('div', 'sl-hnew', m === 4 ? 'You matched the hint line!' : 'New medal!'));
  return box;
}

// Sparkles out of the medal as it lands: gold flecks and snowflakes thrown up and out, falling
// back and fading, drawn on a canvas behind it. Starts at CEREMONY_AT.medal; skipped when the
// phone asks for less motion.
function burst(m, size) {
  const W = size * 2.6, H = size * 2.4, c = el('canvas', 'sl-burst');
  const dpr = Math.min(2, (typeof devicePixelRatio === 'number' && devicePixelRatio) || 1);
  c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); c.style.width = W + 'px'; c.style.height = H + 'px';
  if (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) return c;
  const g = c.getContext('2d'); g.scale(dpr, dpr);
  const tint = { 1: ['#e9a46a', '#fff1e0'], 2: ['#dfe6ec', '#ffffff'], 3: ['#f2c84b', '#fff4c4'], 4: ['#9fe0f5', '#ffffff'] }[m] || ['#f2c84b', '#fff'];
  const n = 18 + 10 * m, P = [];
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (rnd() - 0.5) * Math.PI * 1.7, v = (0.5 + rnd()) * size * (1.2 + 0.15 * m);
    P.push({ vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 1.5 + rnd() * 2.8, flake: rnd() < 0.35, col: tint[rnd() < 0.6 ? 0 : 1], spin: rnd() * 6 });
  }
  const cx = W / 2, cy = H * 0.56;
  let t0 = null;
  const frame = ts => {
    if (!c.isConnected && t0 != null) return;
    if (t0 == null) t0 = ts;
    const t = (ts - t0) / 1000 - CEREMONY_AT.medal;
    g.clearRect(0, 0, W, H);
    if (t > 1.8) return;
    requestAnimationFrame(frame);
    if (t < 0) return;
    for (const p of P) {
      const x = cx + p.vx * t, y = cy + p.vy * t + 0.5 * size * 2.2 * t * t, a = Math.max(0, 1 - t / 1.6);
      g.globalAlpha = a; g.fillStyle = p.col; g.strokeStyle = p.col;
      if (p.flake) {
        g.lineWidth = 1.1; g.beginPath();
        for (let k = 0; k < 3; k++) { const q = p.spin + t * 3 + k * Math.PI / 3, d = p.r * 1.6; g.moveTo(x - Math.cos(q) * d, y - Math.sin(q) * d); g.lineTo(x + Math.cos(q) * d, y + Math.sin(q) * d); }
        g.stroke();
      } else { g.beginPath(); g.arc(x, y, p.r, 0, 7); g.fill(); }
    }
    g.globalAlpha = 1;
  };
  requestAnimationFrame(frame);
  return c;
}

// The finish card's top: the time big, how it compares with your best before this run, and the
// medal you hold here, as a badge ("New" if this run won it) or (CEREMONY) as the card's medal.
export function bigTime(time, prev, medal, fresh, fmt, cer = null) {
  const box = el('div', 'sl-big');
  const hero = cer && medal && (fresh ? cer.medal === 'hero' : cer.medal === 'hero' && cer.held === 'small');
  if (hero) box.append(medalHero(medal, fresh, cer));
  box.append(el('div', 'sl-time', fmt(time)));
  if (prev == null) box.append(el('div', 'sl-vs', 'Your first time here'));
  else {
    const d = Math.round((time - prev) * 100) / 100;
    box.append(el('div', 'sl-vs ' + (d < 0 ? 'up' : d > 0 ? 'down' : ''), d < 0 ? `${(-d).toFixed(2)} s faster than your best` : d > 0 ? `${d.toFixed(2)} s slower than your best` : 'Exactly your best'));
  }
  if (medal && !hero) {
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
