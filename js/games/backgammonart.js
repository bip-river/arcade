// Backgammon's board, drawn as one SVG. Points are numbered 1 to 24 from the bottom
// player's side: 1 to 6 is that player's home, 24 the far end. Nothing here knows the rules.
//
// Two ways to lay the board on a tall screen:
//   wide  the usual way: twelve points along the top, twelve along the bottom
//   tall  the same board turned a quarter turn: points down both sides, bar across the middle

export const STYLES = {
  felt: {
    frame: '#3b2416', field: '#1e5a43', bar: '#2a1c15', a: '#cdb27a', b: '#2d1d14', line: 'none',
    light: ['#f4ecd6', '#b9a878'], dark: ['#8e241c', '#4d100d'], die: ['#f8f3e4', '#1c1917'], lit: '#f0c75e',
  },
  wood: {
    frame: '#4a2c17', field: '#d2a86e', bar: '#4a2c17', a: '#6b3a1e', b: '#f3e2bd', line: 'none',
    light: ['#f8eed6', '#a98f5f'], dark: ['#2a2420', '#000000'], die: ['#f8f3e4', '#1c1917'], lit: '#e0572f',
  },
  ink: {
    frame: '#1c1917', field: '#f8f3e4', bar: '#e9e1cc', a: 'url(#bg-hatch)', b: '#f8f3e4', line: '#1c1917',
    light: ['#fffdf6', '#1c1917'], dark: ['#1c1917', '#1c1917'], die: ['#fffdf6', '#a52a21'], lit: '#a52a21',
  },
};

// Where everything sits, for a board W by H. Returns functions giving centers.
export function geometry(layout, W, H) {
  const tall = layout === 'tall';
  const edge = 6, barT = tall ? 30 : 26;
  // `along` runs across the twelve points of a side, `deep` from the rail toward the middle.
  const alongLen = (tall ? H : W) - 2 * edge - barT, pitch = alongLen / 12;
  const deepLen = ((tall ? W : H) - 2 * edge) / 2;
  const d = Math.min(pitch - 1, tall ? 42 : 34);
  const reach = Math.min(deepLen - 22, d * 5.2);
  // Slot s (0..11) along a side, counted left to right (wide) or top to bottom (tall).
  const alongAt = s => edge + s * pitch + (s >= 6 ? barT : 0) + pitch / 2;
  // Which slot and which rail a point is on.
  function place(n) {
    if (tall) return n <= 12 ? { s: 12 - n, far: false } : { s: n - 13, far: true };   // left column is 12 (top) down to 1
    return n <= 12 ? { s: 12 - n, far: false } : { s: n - 13, far: true };              // bottom row is 12 (left) to 1 (right)
  }
  // Center of checker k (0 is nearest the rail) of `count` on point n.
  function checker(n, k, count) {
    const { s, far } = place(n);
    const gap = count > 5 ? (reach - d) / (count - 1) : Math.min(d, (reach - d) / 4);
    const deep = edge + d / 2 + 1 + k * gap;
    const a = alongAt(s);
    if (tall) return far ? { x: W - deep, y: a } : { x: deep, y: a };
    return far ? { x: a, y: deep } : { x: a, y: H - deep };
  }
  // The triangle of point n, as three corners.
  function tri(n) {
    const { s, far } = place(n), a = alongAt(s), h = pitch / 2 - 0.5;
    if (tall) {
      const x0 = far ? W - edge : edge, x1 = far ? W - edge - reach : edge + reach;
      return [[x0, a - h], [x0, a + h], [x1, a]];
    }
    const y0 = far ? edge : H - edge, y1 = far ? edge + reach : H - edge - reach;
    return [[a - h, y0], [a + h, y0], [a, y1]];
  }
  // Checkers on the bar: the bottom player's sit on the far half, as on a real board.
  function bar(mine, k) {
    const mid = edge + 6 * pitch + barT / 2, step = d * 0.55, off = d * 0.95 + k * step;
    if (tall) return { x: W / 2 + (mine ? 1 : -1) * off, y: mid };
    return { x: mid, y: H / 2 + (mine ? -1 : 1) * off };
  }
  // Dice sit in the open middle of the half nearer the player to move.
  function dice(mine, i, n = 2) {
    const gap = d * 1.15, at = (i - (n - 1) / 2) * gap;
    if (tall) { const y = alongAt(mine ? 8.5 : 2.5); return { x: W / 2 + at, y }; }
    const x = alongAt(mine ? 8.5 : 2.5);
    return { x: x + at, y: H / 2 };
  }
  // The part of the board a tap on point n lands in: { x, y, w, h }.
  function zone(n) {
    const { s, far } = place(n), a = alongAt(s) - pitch / 2;
    if (tall) return { x: far ? W / 2 : edge, y: a, w: W / 2 - edge, h: pitch };
    return { x: a, y: far ? edge : H / 2, w: pitch, h: H / 2 - edge };
  }
  function barZone() {
    const b0 = edge + 6 * pitch;
    return tall ? { x: edge, y: b0, w: W - 2 * edge, h: barT } : { x: b0, y: edge, w: barT, h: H - 2 * edge };
  }
  // Where the mark for "you can move here" sits: just past the tip of the point.
  function mark(n) {
    const t = tri(n), tip = t[2], base = [(t[0][0] + t[1][0]) / 2, (t[0][1] + t[1][1]) / 2];
    return { x: tip[0] - (base[0] - tip[0]) * 0.09, y: tip[1] - (base[1] - tip[1]) * 0.09 };
  }
  return { tall, edge, barT, pitch, d, reach, alongAt, place, checker, tri, bar, dice, zone, barZone, mark, W, H };
}

const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
export function dieSvg(x, y, size, value, st, used = false) {
  const r = size / 2, p = size * 0.27;
  const dots = PIPS[value].map(i => `<circle cx="${x + ((i % 3) - 1) * p}" cy="${y + (Math.floor(i / 3) - 1) * p}" r="${size * 0.095}" fill="${st.die[1]}"/>`).join('');
  return `<g opacity="${used ? 0.4 : 1}"><rect x="${x - r}" y="${y - r}" width="${size}" height="${size}" rx="${size * 0.2}" fill="${st.die[0]}" stroke="#0005" stroke-width="1"/>${dots}</g>`;
}

export function checkerSvg(x, y, d, mine, st, { picked = false, label = '' } = {}) {
  const [fill, rim] = mine ? st.light : st.dark, r = d / 2 - 0.5;
  const inner = st === STYLES.ink && !mine ? '#f8f3e4' : rim;
  return `<g><circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${rim}" stroke-width="1.4"/>` +
    `<circle cx="${x}" cy="${y}" r="${r * 0.62}" fill="none" stroke="${inner}" stroke-width="1" opacity=".55"/>` +
    (picked ? `<circle cx="${x}" cy="${y}" r="${r + 2}" fill="none" stroke="${st.lit}" stroke-width="3"/>` : '') +
    (label ? `<text x="${x}" y="${y + d * 0.15}" text-anchor="middle" font-size="${d * 0.44}" font-family="Georgia,serif" fill="${mine ? '#1c1917' : '#f8f3e4'}">${label}</text>` : '') + `</g>`;
}

// The empty board: frame, field, bar and the 24 points.
export function boardSvg(g, st) {
  const { W, H, edge, barT, pitch, tall } = g;
  let s = `<defs><pattern id="bg-hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="5" height="5" fill="#f8f3e4"/><path d="M0 0V5" stroke="#1c1917" stroke-width="1.6" opacity=".55"/></pattern></defs>`;
  s += `<rect width="${W}" height="${H}" rx="9" fill="${st.frame}"/>`;
  s += `<rect x="${edge}" y="${edge}" width="${W - 2 * edge}" height="${H - 2 * edge}" rx="4" fill="${st.field}"/>`;
  const b0 = edge + 6 * pitch;
  s += tall ? `<rect x="${edge}" y="${b0}" width="${W - 2 * edge}" height="${barT}" fill="${st.bar}"/>`
    : `<rect x="${b0}" y="${edge}" width="${barT}" height="${H - 2 * edge}" fill="${st.bar}"/>`;
  for (let n = 1; n <= 24; n++) {
    const t = g.tri(n);
    s += `<path d="M${t.map(p => p.map(v => +v.toFixed(1)).join(' ')).join('L')}Z" fill="${n % 2 ? st.a : st.b}"${st.line !== 'none' ? ` stroke="${st.line}" stroke-width="1" stroke-linejoin="round"` : ''}/>`;
  }
  return s;
}

// A whole position. pos[n] for n 1..24: more than 0 the bottom player's checkers, less
// than 0 the other's. bar = [mine, theirs]. o: { dice, used, mineToMove, picked, lit }.
export function positionSvg(g, st, pos, bar = [0, 0], o = {}) {
  let s = boardSvg(g, st);
  for (const n of o.lit || []) {
    const { x, y } = g.mark(n);
    s += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="5" fill="${st.lit}" stroke="#0006" stroke-width="1"/>`;
  }
  for (let n = 1; n <= 24; n++) {
    const c = Math.abs(pos[n] || 0), mine = pos[n] > 0;
    for (let k = 0; k < c; k++) {
      const p = g.checker(n, k, c), top = k === c - 1;
      s += checkerSvg(p.x, p.y, g.d, mine, st, { picked: top && o.picked === n });
    }
  }
  for (let side = 0; side < 2; side++) for (let k = 0; k < bar[side]; k++) { const p = g.bar(side === 0, k); s += checkerSvg(p.x, p.y, g.d, side === 0, st); }
  (o.dice || []).forEach((v, i) => { const p = g.dice(o.mineToMove !== false, i, o.dice.length); s += dieSvg(p.x, p.y, g.d * 0.95, v, st, (o.used || []).includes(i)); });
  return s;
}
