// Chess pieces, drawn for this project. Each is an outline in a 100 x 100 box, built from
// a list of points down its right-hand side and mirrored (the knight, which faces left, is
// drawn whole). No shapes are taken from any existing chess set or font.
//
// pieceSvg(type, color, style) returns the inside of an <svg viewBox="0 0 100 100">.
// Styles: 'wood' (turned boxwood and walnut), 'ink' (a printed diagram), 'flat' (ivory and navy with brass).

const n = v => +v.toFixed(2);
// A closed outline from its right half: `start` is the top point, each step a line (2
// numbers), a quadratic curve (4) or a cubic curve (6).
function sym(start, steps) {
  let d = `M${start[0]} ${start[1]}`;
  const ends = [start];
  for (const s of steps) {
    d += (s.length === 2 ? 'L' : s.length === 4 ? 'Q' : 'C') + s.join(' ');
    ends.push(s.slice(-2));
  }
  const m = x => n(100 - x);
  const last = ends[ends.length - 1];
  d += `L${m(last[0])} ${last[1]}`;
  for (let i = steps.length - 1; i >= 0; i--) {
    const s = steps[i], p = ends[i];
    if (s.length === 2) d += `L${m(p[0])} ${p[1]}`;
    else if (s.length === 4) d += `Q${m(s[0])} ${s[1]} ${m(p[0])} ${p[1]}`;
    else d += `C${m(s[2])} ${s[3]} ${m(s[0])} ${s[1]} ${m(p[0])} ${p[1]}`;
  }
  return d + 'Z';
}

const BASE = sym([50, 81], [[71, 81], [77, 82, 78, 87], [78, 92]]);
const SKIRT = [[58, 64, 64, 72, 69, 77], [72, 79], [72, 81]];     // the flare every piece stands on

// [outline, [detail lines]]
const SHAPES = {
  1: [sym([50, 19], [[57, 19, 62, 24, 62, 31], [62, 36, 59, 40, 56, 42], [63, 44], [63, 48], [56, 50], [57, 62, 63, 71, 68, 77], [71, 79], [71, 81]]),
    ['M38 46H62']],
  2: ['M29 81C28 70 34 62 45 53C40 54 35 58 29 56C24 57 18 53 18 47C18 43 22 39 27 32C31 26 36 20 41 17L42 7L51 15C68 20 78 42 72 81Z',
    ['M36 29.500a2.200 2.200 0 1 0 0.100 0', 'M51 15C56 24 58 36 54 48', 'M20.500 47.500l2.500 -1']],
  3: [sym([50, 7], [[54, 7, 56, 9.5, 56, 12.5], [56, 15, 54.5, 16.5, 53, 17.5], [59, 23, 64, 31, 64, 37], [64, 42, 61, 46, 57, 48], [64, 50], [64, 54], [57, 56], ...SKIRT]),
    ['M53 23L59 33', 'M37 52H63']],
  4: [sym([50, 15], [[56, 15], [56, 21], [62, 21], [62, 15], [73, 15], [73, 29], [65, 34], [65, 38], [64, 54, 66, 68, 70, 77], [73, 79], [73, 81]]),
    ['M28 29H72', 'M35 36H65']],
  5: [sym([50, 8], [[53.500, 8, 55.500, 10.500, 55.500, 13.500], [55.500, 16, 54, 18, 52, 19], [56, 27], [61, 16], [65, 28], [72, 20], [67, 40], [61, 44], [67, 46], [67, 50], [58, 52], [59, 62, 65, 72, 70, 77], [73, 79], [73, 81]]),
    ['M33 40Q50 45 67 40', 'M34 48H66']],
  6: [sym([50, 4], [[53, 4], [53, 9], [58, 9], [58, 15], [53, 15], [53, 21], [60, 19, 69, 22, 70, 28], [70, 34, 66, 40, 62, 44], [68, 46], [68, 50], [58, 52], [59, 62, 65, 72, 70, 77], [73, 79], [73, 81]]),
    ['M38 44Q50 40 62 44', 'M33 48H67', 'M50 21V40']],
};

export const STYLES = {
  wood: {
    name: 'Turned wood',
    light: '#e7cfa3', dark: '#9a6a44', frame: '#4a2f1f',
    fill: ['url(#ch-wood-w)', 'url(#ch-wood-b)'], line: ['#5a4126', '#1d120c'], detail: ['#7a5a36', '#8c6a4c'], width: 2.2,
  },
  ink: {
    name: 'Printed diagram',
    light: '#f8f3e4', dark: '#cfc3a2', frame: '#1c1917',
    fill: ['#fdfaf0', '#1c1917'], line: ['#1c1917', '#1c1917'], detail: ['#1c1917', '#f8f3e4'], width: 2.8,
  },
  flat: {
    name: 'Ivory and navy',
    light: '#efe6cb', dark: '#3f7f66', frame: '#b8944d',
    fill: ['#fbf6e6', '#213a5c'], line: ['#8a6a2c', '#0f1f33'], detail: ['#b8944d', '#c9a55b'], width: 2.2,
  },
};

// Shading for the wood style; put once on any page that draws it.
export const WOOD_DEFS = '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>' +
  '<linearGradient id="ch-wood-w" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#fbf3df"/><stop offset=".45" stop-color="#f3e6c4"/><stop offset="1" stop-color="#cdb685"/></linearGradient>' +
  '<linearGradient id="ch-wood-b" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#6a4630"/><stop offset=".4" stop-color="#4a2f20"/><stop offset="1" stop-color="#2a1a12"/></linearGradient>' +
  '</defs></svg>';

export function pieceSvg(type, color, style = 'wood') {
  const st = STYLES[style] || STYLES.wood, [outline, details] = SHAPES[type];
  const fill = st.fill[color], line = st.line[color], det = st.detail[color], w = st.width;
  const shadow = style === 'ink' ? '' : '<ellipse cx="50" cy="91.500" rx="30" ry="4" fill="#000" opacity=".22"/>';
  return shadow +
    `<g fill="${fill}" stroke="${line}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round">` +
    `<path d="${BASE}"/><path d="${outline}"/></g>` +
    `<g fill="none" stroke="${det}" stroke-width="${n(w * 0.8)}" stroke-linecap="round">` +
    details.map(d => `<path d="${d}"/>`).join('') + '</g>';
}
