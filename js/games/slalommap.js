// Slalom's trail map (element 25; Jack, 2026-12-14, "a for all"): the courses as a tall paper
// mountain you scroll. The runs climb it from the lodge, Green at the bottom to Double black near
// the top, Backcountry on a ridge to the left and Spring in a meadow to the right, the Open hill
// in the bowl under the summit and Today's course at the lodge. Each course is a sign on its
// trail with its medal and how many of its goals are met; a run that isn't open yet is roped off.
// Tapping a sign asks the game what to do (a card with Go). The map knows nothing of the rules:
// the game hands it a list of signs.
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
const NS = 'http://www.w3.org/2000/svg';
const svg = (tag, attrs = {}) => { const n = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v)); return n; };

export const VW = 400, VH = 1960;
// Where each run lies: Green (0) to Double black (3) up the middle, Backcountry (4) on the left
// ridge, Spring (5) in the right meadow.
const BAND = [[1400, 1760], [1020, 1380], [640, 1000], [260, 620]];
export const RUN_LOOK = [
  { color: '#2f8a4a', mark: 'circle' },
  { color: '#2459a8', mark: 'square' },
  { color: '#1d2027', mark: 'diamond' },
  { color: '#1d2027', mark: 'double' },
  { color: '#a5542c', mark: 'triangle' },
  { color: '#3d9a9c', mark: 'wave' },
];
const MEDAL_COL = ['', '#c9874f', '#c4ccd3', '#e6b94a', '#bfe9f7'];

// Where sign k of run r sits on the mountain (viewBox units).
export function spot(r, k, n) {
  if (r < 4) {
    const [top, bot] = BAND[r], y = bot - 30 - k * ((bot - top - 60) / Math.max(1, n - 1));
    return { x: 200 + 62 * Math.sin(k * 1.25 + r * 0.9), y };
  }
  if (r === 4) return { x: 58 + 12 * Math.sin(k * 1.7), y: 1000 - k * ((1000 - 640) / Math.max(1, n - 1)) };
  return { x: 340 + 12 * Math.sin(k * 1.9), y: 1700 - k * ((1700 - 1460) / Math.max(1, n - 1)) };
}
export const LODGE = { x: 200, y: 1858 }, BOWL = { x: 200, y: 168 };

// a smooth line through points (Catmull-Rom as cubic Béziers)
function smooth(ps) {
  if (ps.length < 2) return '';
  let d = `M${ps[0].x.toFixed(1)},${ps[0].y.toFixed(1)}`;
  for (let i = 0; i < ps.length - 1; i++) {
    const p0 = ps[i - 1] || ps[i], p1 = ps[i], p2 = ps[i + 1], p3 = ps[i + 2] || p2;
    const c1 = { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 }, c2 = { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 };
    d += ` C${c1.x.toFixed(1)},${c1.y.toFixed(1)} ${c2.x.toFixed(1)},${c2.y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`;
  }
  return d;
}
// a seeded wobble, so the paper's edges are the same every time
const wob = (i, a = 1) => Math.sin(i * 12.9898 + 78.233) * 43758.5453 % 1 * a;

// The mountain itself: sky, far peaks, the snowfield, the ridge and meadow, trees, the lift.
function scenery(g, o) {
  const defs = svg('defs');
  defs.innerHTML = `<linearGradient id="smSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9fc0da"/><stop offset=".12" stop-color="#c3d8e8"/><stop offset=".2" stop-color="#e9eff3"/></linearGradient>
<filter id="smShade" x="-10%" y="-10%" width="120%" height="120%"><feDropShadow dx="0" dy="3" stdDeviation="2.5" flood-color="#0b1d33" flood-opacity=".22"/></filter>
<filter id="smSoft"><feDropShadow dx="0" dy="1.5" stdDeviation="1.2" flood-color="#0b1d33" flood-opacity=".3"/></filter>`;
  g.append(defs);
  g.append(svg('rect', { x: 0, y: 0, width: VW, height: VH, fill: 'url(#smSky)' }));
  // far peaks, three layers of torn paper
  const peaks = (y0, amp, col, seed, op) => {
    let d = `M0,${y0 + 60}`;
    for (let x = 0; x <= VW; x += 20) d += ` L${x},${(y0 - amp * Math.abs(Math.sin((x + seed) / 61)) - amp * 0.4 * Math.abs(Math.sin((x + seed * 3) / 23))).toFixed(1)}`;
    d += ` L${VW},${VH} L0,${VH} Z`;
    g.append(svg('path', { d, fill: col, opacity: op, filter: 'url(#smShade)' }));
  };
  peaks(150, 90, '#d7e3ec', 17, 1);
  peaks(205, 70, '#eef3f6', 71, 1);
  // the summit and the bowl under it
  g.append(svg('path', { d: 'M120,250 L200,46 L282,250 Z', fill: '#f8fafb', filter: 'url(#smShade)' }));
  g.append(svg('path', { d: 'M200,46 L224,108 L208,100 L196,124 L184,98 L172,112 Z', fill: '#dfe8ee' }));
  g.append(svg('path', { d: 'M110,240 Q200,120 290,240 Q200,212 110,240 Z', fill: '#e3ecf2', opacity: '.9' }));
  // the main snowfield
  g.append(svg('path', { d: `M18,${VH} L40,560 Q120,260 200,236 Q280,260 360,560 L384,${VH} Z`, fill: '#fbfcfd', filter: 'url(#smShade)' }));
  // the Backcountry ridge (left) and the Spring meadow (right)
  g.append(svg('path', { d: 'M6,1090 L16,610 Q52,570 98,620 L112,1090 Z', fill: '#f3f6f8', filter: 'url(#smShade)' }));
  g.append(svg('path', { d: 'M284,1780 Q300,1430 352,1410 Q392,1420 398,1500 L398,1780 Z', fill: '#eef4e7', filter: 'url(#smShade)' }));
  // Spring's meltwater pond
  g.append(svg('ellipse', { cx: 352, cy: 1590, rx: 30, ry: 10, fill: '#7fb6d3', opacity: '.75' }));
  // trees: dark paper triangles in clumps, kept off the trails
  const tree = (x, y, s = 1) => {
    g.append(svg('path', { d: `M${x},${y - 16 * s} L${x + 7 * s},${y} L${x - 7 * s},${y} Z`, fill: '#1f5a43', filter: 'url(#smSoft)' }));
    g.append(svg('path', { d: `M${x},${y - 16 * s} L${x + 3 * s},${y - 9 * s} L${x - 3 * s},${y - 9 * s} Z`, fill: '#f8fafb', opacity: '.85' }));
  };
  for (let i = 0; i < 70; i++) {
    const y = 300 + ((i * 97) % 1560), side = i % 2 ? 1 : -1, x = 200 + side * (112 + (i * 37) % 52);
    if (x < 124 && y > 590 && y < 1100) continue;   // the ridge's own trail
    if (x > 280 && y > 1420 && y < 1780) continue;  // the meadow
    tree(x, y, 0.8 + ((i * 13) % 5) / 10);
  }
  // the chairlift, lodge to summit
  const L0 = { x: 386, y: 1390 }, L1 = { x: 300, y: 262 };
  g.append(svg('path', { d: `M${L0.x},${L0.y} L${L1.x},${L1.y}`, stroke: '#4a5868', 'stroke-width': 1.2, fill: 'none', opacity: '.5' }));
  for (let t = 0.04; t < 1; t += 0.08) {
    const x = L0.x + (L1.x - L0.x) * t, y = L0.y + (L1.y - L0.y) * t;
    g.append(svg('path', { d: `M${x.toFixed(1)},${(y - 1).toFixed(1)} l0,9 M${(x - 3).toFixed(1)},${(y + 9).toFixed(1)} l6,0`, stroke: '#4a5868', 'stroke-width': 1, opacity: '.5' }));
  }
  // the lodge
  g.append(svg('path', { d: `M${LODGE.x - 46},${LODGE.y + 8} L${LODGE.x - 46},${LODGE.y - 18} L${LODGE.x},${LODGE.y - 44} L${LODGE.x + 46},${LODGE.y - 18} L${LODGE.x + 46},${LODGE.y + 8} Z`, fill: '#8a4b2a', filter: 'url(#smShade)' }));
  g.append(svg('path', { d: `M${LODGE.x - 54},${LODGE.y - 14} L${LODGE.x},${LODGE.y - 50} L${LODGE.x + 54},${LODGE.y - 14} L${LODGE.x + 48},${LODGE.y - 12} L${LODGE.x},${LODGE.y - 42} L${LODGE.x - 48},${LODGE.y - 12} Z`, fill: '#f8fafb' }));
  void o;
}

// A run's sign: its mark in its colour on a paper disc.
function markSvg(look, size = 26) {
  const c = look.color, s = size;
  const inner = {
    circle: `<circle cx="13" cy="13" r="6.5" fill="${c}"/>`,
    square: `<rect x="7" y="7" width="12" height="12" fill="${c}"/>`,
    diamond: `<path d="M13,5 L21,13 L13,21 L5,13 Z" fill="${c}"/>`,
    double: `<path d="M8.5,7 L13,13 L8.5,19 L4,13 Z M17.5,7 L22,13 L17.5,19 L13,13 Z" fill="${c}"/>`,
    triangle: `<path d="M13,5.5 L21,19.5 L5,19.5 Z" fill="${c}"/>`,
    wave: `<path d="M5,15 q4,-6 8,0 t8,0 M5,10 q4,-6 8,0 t8,0" stroke="${c}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`,
    flag: `<path d="M9,5 L9,21 M9,6 L20,9.5 L9,13" stroke="#a52a21" stroke-width="2.2" fill="#a52a21" stroke-linejoin="round"/>`,
    bowl: `<path d="M5,10 Q13,24 21,10" stroke="#2459a8" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M13,4 l1.6,3.4 3.6,.4 -2.7,2.4 .8,3.5 -3.3,-1.9 -3.3,1.9 .8,-3.5 -2.7,-2.4 3.6,-.4 Z" fill="#e6b94a"/>`,
  }[look.mark];
  return `<svg viewBox="0 0 26 26" width="${s}" height="${s}" aria-hidden="true"><circle cx="13" cy="13" r="12" fill="#fbfaf5" stroke="#16263a" stroke-opacity=".25"/>${inner}</svg>`;
}

// Each sign's label goes right of its marker, or left where that runs off the page or over a
// label already placed (signs from the top of the page down).
export function placeTags(page) {
  const W = page.clientWidth, H = page.clientHeight;
  if (!W) return;
  const signs = [...page.querySelectorAll('.sm-sign')].sort((a, b) => a.dataset.y - b.dataset.y);
  const at = b => ({ x: b.dataset.x / VW * W, y: b.dataset.y / VH * H });
  const placed = signs.map(b => { const { x, y } = at(b); return { x0: x - 13, x1: x + 13, y0: y - 13, y1: y + 13 }; });
  const hit = r => placed.some(q => r.x0 < q.x1 + 3 && r.x1 > q.x0 - 3 && r.y0 < q.y1 + 2 && r.y1 > q.y0 - 2);
  for (const b of signs) {
    const { x, y } = at(b), tag = b.querySelector('.sm-tag');
    const tw = tag.offsetWidth, th = tag.offsetHeight;
    const right = { x0: x + 18, x1: x + 18 + tw, y0: y - th / 2, y1: y + th / 2 }, left = { x0: x - 18 - tw, x1: x - 18, y0: y - th / 2, y1: y + th / 2 };
    const fits = r => r.x0 >= 4 && r.x1 <= W - 4;
    const pick = [right, left].find(r => fits(r) && !hit(r)) || [right, left].find(fits) || right;
    b.classList.toggle('left', pick === left);
    placed.push(pick);
  }
}

// signs: [{ id, run (0-5, 'daily', 'open'), k, n, name, open, why, medal, goals: [met, of], best, here }]
// opts: { look: { locked: 'rope'|'hide'|'fog', marks: 'full'|'medal'|'name', open: 'here'|'lodge'|'top', text: px }, onPick(sign), title, onList, onClose }
export function trailMap(signs, opts = {}) {
  const look = { locked: 'rope', marks: 'full', open: 'here', text: 13, ...(opts.look || {}) };
  const root = el('div', 'sm-map');
  root.style.setProperty('--sm-fs', look.text + 'px');
  root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', 'Trail map');
  const bar = el('div', 'sm-bar');
  const title = el('h2', 'sm-title', opts.title || 'Courses');
  const seg = el('div', 'sm-seg');
  const bMap = el('button', null, 'Map'), bList = el('button', null, 'List');
  bMap.setAttribute('aria-pressed', 'true'); bList.setAttribute('aria-pressed', 'false');
  bMap.type = bList.type = 'button';
  bList.addEventListener('click', () => opts.onList && opts.onList());
  seg.append(bMap, bList);
  const close = el('button', 'sm-close', '✕'); close.type = 'button'; close.setAttribute('aria-label', 'Close');
  close.addEventListener('click', () => opts.onClose && opts.onClose());
  bar.append(title, seg, close);
  const scroll = el('div', 'sm-scroll');
  const page = el('div', 'sm-page');
  const art = svg('svg', { viewBox: `0 0 ${VW} ${VH}`, class: 'sm-art', 'aria-hidden': 'true', preserveAspectRatio: 'xMidYMin meet' });
  const g = svg('g'); art.append(g);
  scenery(g);
  // the trails, one ribbon per run, from its lowest sign to its highest
  const runs = new Map();
  for (const s of signs) if (typeof s.run === 'number') { if (!runs.has(s.run)) runs.set(s.run, []); runs.get(s.run).push(s); }
  for (const [r, list] of runs) {
    const pts = list.map(s => spot(r, s.k, s.n));
    const open = list.some(s => s.open);
    if (!open && look.locked === 'hide') continue;
    // each run starts where the one before ends; Backcountry traverses left from the top of Blue
    const top = spot(1, 5, 6);
    const from = r < 4 ? [r === 0 ? { x: LODGE.x, y: LODGE.y - 40 } : spot(r - 1, 5, 6)] : r === 4 ? [top, { x: (top.x + pts[0].x) / 2, y: top.y + 26 }] : [{ x: LODGE.x + 30, y: LODGE.y - 30 }];
    const d = smooth([...from, ...pts]);
    const lk = RUN_LOOK[r];
    g.append(svg('path', { d, stroke: '#ffffff', 'stroke-width': 13, fill: 'none', 'stroke-linecap': 'round', opacity: open ? 1 : 0.6 }));
    g.append(svg('path', { d, stroke: lk.color, 'stroke-width': 6, fill: 'none', 'stroke-linecap': 'round', 'stroke-dasharray': r === 4 ? '2 7' : r === 3 ? '14 5' : 'none', opacity: open ? 0.85 : 0.25 }));
    if (!open && look.locked === 'rope') {
      const p = pts[0], q = { x: p.x, y: p.y + 32 };
      g.append(svg('path', { d: `M${q.x - 30},${q.y} Q${q.x},${q.y + 8} ${q.x + 30},${q.y}`, stroke: '#a52a21', 'stroke-width': 2.4, 'stroke-dasharray': '5 4', fill: 'none' }));
      g.append(svg('path', { d: `M${q.x - 30},${q.y - 10} l0,14 M${q.x + 30},${q.y - 10} l0,14`, stroke: '#4a5868', 'stroke-width': 2 }));
    }
    if (!open && look.locked === 'fog') {
      const ys = pts.map(p => p.y), x0 = Math.min(...pts.map(p => p.x)) - 70, x1 = Math.max(...pts.map(p => p.x)) + 70;
      g.append(svg('rect', { x: x0, y: Math.min(...ys) - 40, width: x1 - x0, height: Math.max(...ys) - Math.min(...ys) + 80, rx: 40, fill: '#f4f7f9', opacity: '.86', filter: 'url(#smShade)' }));
    }
  }
  page.append(art);
  // the signs: real buttons over the picture, so they read and tap like any button
  let hereEl = null;
  for (const s of signs) {
    if (!s.open && look.locked === 'hide') continue;
    const p = s.run === 'daily' ? LODGE : s.run === 'open' ? BOWL : spot(s.run, s.k, s.n);
    const lk = s.run === 'daily' ? { mark: 'flag' } : s.run === 'open' ? { mark: 'bowl' } : RUN_LOOK[s.run];
    const b = el('button', 'sm-sign' + (s.open ? '' : ' locked') + (s.here ? ' here' : '') + (s.medal === 4 ? ' diamond' : ''));
    b.dataset.x = p.x; b.dataset.y = p.y;
    b.type = 'button';
    b.style.left = (p.x / VW * 100).toFixed(2) + '%';
    b.style.top = (p.y / VH * 100).toFixed(3) + '%';
    const dot = el('span', 'sm-dot'); dot.innerHTML = markSvg(lk);
    if (s.medal && look.marks !== 'name') { const m = el('i', 'sm-medal'); m.style.background = MEDAL_COL[s.medal]; dot.append(m); }
    const tag = el('span', 'sm-tag');
    tag.append(el('b', null, s.name));
    const sub = !s.open ? s.why : look.marks === 'full' ? [s.best, s.goals && s.goals[1] ? `${s.goals[0]} of ${s.goals[1]}` : ''].filter(Boolean).join(' · ') : look.marks === 'medal' ? s.best || '' : '';
    if (sub) tag.append(el('small', null, sub));
    b.append(dot, tag);
    b.setAttribute('aria-label', [s.name, s.runName, s.open ? '' : s.why, s.medal ? ['', 'bronze', 'silver', 'gold', 'Diamond'][s.medal] + ' medal' : '', s.goals && s.goals[1] ? `${s.goals[0]} of ${s.goals[1]} goals` : ''].filter(Boolean).join(', '));
    b.addEventListener('click', () => opts.onPick && opts.onPick(s));
    page.append(b);
    if (s.here) hereEl = b;
  }
  scroll.append(page);
  root.append(bar, scroll);
  // open on where you last skied, or at the lodge
  requestAnimationFrame(() => {
    placeTags(page);
    const t = look.open === 'top' ? 0 : look.open === 'here' && hereEl ? hereEl.offsetTop - scroll.clientHeight * 0.45 : page.scrollHeight;
    scroll.scrollTop = Math.max(0, t);
  });
  return root;
}
