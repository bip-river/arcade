// Sudoku figures for How to play and the guide: the porcelain grid, digits that appear
// as they are placed, and marks laid over it (a shaded group, lines through a box, notes,
// rings, crossed-out notes). A digit placed where it clashes throws as the figure is
// built, so every picture follows the rules.
//
//   g       the grid: 81 digits (0 empty), or a string as js/solve/sudoku.js writes one
//   script  steps, each { say, ... } with any of:
//             put: [square, digit]     the digit is placed there (a finger taps it)
//             shade: [squares]         those squares are shaded
//             lines: [[a, b], ...]     a line from square a to square b
//             ring: [squares]          those squares are ringed in red
//             notes: { square: [digits] }   small digits in empty squares
//             strike: [[square, digit]]     that note is crossed out
//             red: [squares]           the digits there turn red (a clash, shown on purpose)
//   crop    [row0, col0, rows, cols]: the part of the grid to show (all of it if left out)

import { parse, PEERS } from '../solve/sudoku.js';

const C = 20, COBALT = '#1d3c87', MINE = '#3f6fc0', RED = '#b3261e', GLAZE = '#fdfdf9', THIN = '#c3cfe6';
const xy = i => [(i % 9 + 0.5) * C, (((i / 9) | 0) + 0.5) * C];
const digit = (d, color, bold) => `<text y="6.6" text-anchor="middle" font-family="Libre Caslon Text, Georgia, serif" font-size="17" font-weight="${bold ? 700 : 400}" fill="${color}">${d}</text>`;
const NOTE_AT = d => [((d - 1) % 3 - 1) * 5.6, (((d - 1) / 3 | 0) - 1) * 5.6];

function grid(g, red) {
  let s = `<rect x="-1.5" y="-1.5" width="${9 * C + 3}" height="${9 * C + 3}" rx="4" fill="${GLAZE}" stroke="${COBALT}" stroke-width="2"/>`;
  for (let k = 1; k < 9; k++) {
    const w = k % 3 ? 0.6 : 1.5, col = k % 3 ? THIN : COBALT;
    s += `<path d="M${k * C} 0V${9 * C}M0 ${k * C}H${9 * C}" stroke="${col}" stroke-width="${w}"/>`;
  }
  for (let i = 0; i < 81; i++) if (g[i]) { const [x, y] = xy(i); s += `<g transform="translate(${x} ${y})">${digit(g[i], red.has(i) ? RED : COBALT, true)}</g>`; }
  return s;
}

export function sdFig({ g, script, mode = 'play', alt, start, still, stepMs, crop }) {
  const G = typeof g === 'string' ? parse(g) : g.slice();
  const first = new Set((script[0] && script[0].red) || []);
  const items = {}, steps = [];
  for (const s of script) {
    const st = { say: s.say, set: {} };
    let m = '';
    for (const i of s.shade || []) { const [x, y] = xy(i); m += `<rect x="${x - C / 2}" y="${y - C / 2}" width="${C}" height="${C}" fill="${MINE}" fill-opacity=".16"/>`; }
    for (const [a, b] of s.lines || []) { const [x1, y1] = xy(a), [x2, y2] = xy(b); m += `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="${MINE}" stroke-width="2.4" stroke-opacity=".55" stroke-linecap="round"/>`; }
    for (const [i, ds] of Object.entries(s.notes || {})) {
      if (G[i]) throw new Error(`Notes on a filled square ${i}`);
      const [x, y] = xy(+i);
      for (const d of ds) { const [dx, dy] = NOTE_AT(d); m += `<text x="${x + dx}" y="${y + dy + 2}" text-anchor="middle" font-family="system-ui, sans-serif" font-size="5.4" font-weight="600" fill="#6f83ad">${d}</text>`; }
    }
    for (const [i, d] of s.strike || []) { const [x, y] = xy(i), [dx, dy] = NOTE_AT(d); m += `<path d="M${x + dx - 2.6} ${y + dy + 2.6}l5.2 -5.2" stroke="${RED}" stroke-width="1.1"/>`; }
    for (const i of s.ring || []) { const [x, y] = xy(i); m += `<rect x="${x - C / 2 + 1.2}" y="${y - C / 2 + 1.2}" width="${C - 2.4}" height="${C - 2.4}" rx="2.5" fill="none" stroke="${RED}" stroke-width="1.8"/>`; }
    if (s.put) {
      const [i, d] = s.put;
      if (G[i]) throw new Error(`Square ${i} is already filled`);
      if (PEERS[i].some(j => G[j] === d)) throw new Error(`${d} clashes at square ${i}`);
      G[i] = d;
      const k = 'p' + i;
      items[k] = { svg: digit(d, MINE, false), at: xy(i), hide: true, r: 9 };
      st.set[k] = { hide: false };
      st.tap = xy(i); st.tapQuiet = true;
    }
    if (s.red) for (const i of s.red) if (!first.has(i)) throw new Error('Red digits are set in the first step');
    st.marks = m;
    steps.push(st);
  }
  const [r0, c0, rows, cols] = crop || [0, 0, 9, 9];
  return {
    kind: 'scene', mode, alt, start, still, stepMs,
    view: [c0 * C - 4, r0 * C - 4, cols * C + 8, rows * C + 8], maxW: crop ? 200 : 260, tapR: 8,
    bg: 'linear-gradient(#e8eef6, #d5dfec)',
    ground: grid(typeof g === 'string' ? parse(g) : g, first), items, steps, end: { g: G },
  };
}
