// Bubbles: how a bubble is drawn. Each drawing is the inside of an SVG with viewBox
// "0 0 100 100"; the bubble fills it. There are six colors, numbered 1 to 6, and each
// carries its own mark, so no two can be mistaken for each other by color alone.

export const COLORS = [null,
  { name: 'red', fill: '#b5372c', dark: '#6f1d16', light: '#e58a7c' },
  { name: 'blue', fill: '#2f6fae', dark: '#17406b', light: '#8dbbe6' },
  { name: 'gold', fill: '#dcb04c', dark: '#8a6417', light: '#f6e2a6' },
  { name: 'violet', fill: '#76508f', dark: '#432a57', light: '#bea1d2' },
  { name: 'ivory', fill: '#f4ecd6', dark: '#a39878', light: '#ffffff' },
  { name: 'black', fill: '#3a332e', dark: '#14110f', light: '#8c8279' },
];
export const NAMES = COLORS.map(c => (c ? c.name : ''));

// The mark of each color, drawn about the center in one stroke color.
const MARKS = [null,
  k => `<circle cx="50" cy="50" r="11" fill="${k}"/>`,                                                        // red: a dot
  k => `<circle cx="50" cy="50" r="15" fill="none" stroke="${k}" stroke-width="7"/>`,                         // blue: a ring
  k => `<path d="M50 30 68 62H32Z" fill="${k}"/>`,                                                            // gold: a triangle
  k => `<path d="M50 30V70M30 50H70" stroke="${k}" stroke-width="8" stroke-linecap="round"/>`,                // violet: a plus
  k => `<path d="M50 29 71 50 50 71 29 50Z" fill="${k}"/>`,                                                   // ivory: a diamond
  k => `<path d="M30 42H70M30 58H70" stroke="${k}" stroke-width="8" stroke-linecap="round"/>`,                // black: two bars
];

const STYLES = {
  // A: glass marbles, lit from the upper left.
  glass: (n, c) =>
    `<circle cx="50" cy="50" r="47" fill="${c.dark}"/>` +
    `<circle cx="50" cy="50" r="44.5" fill="${c.fill}"/>` +
    `<path d="M14 66A40 40 0 0 0 86 66A44.500 44.500 0 0 1 14 66Z" fill="${c.dark}" opacity=".55"/>` +
    `<g opacity=".8">${MARKS[n](n === 5 ? c.dark : c.light)}</g>` +
    `<ellipse cx="35" cy="27" rx="17" ry="10" transform="rotate(-32 35 27)" fill="#fff" opacity=".7"/>` +
    `<circle cx="67" cy="73" r="5" fill="#fff" opacity=".22"/>`,
  // B: drawn in ink on paper, flat color.
  ink: (n, c) =>
    `<circle cx="50" cy="50" r="45.500" fill="${c.fill}" stroke="#1c1917" stroke-width="4"/>` +
    MARKS[n](n === 5 || n === 3 ? '#1c1917' : '#f8f3e4'),
  // C: painted wooden beads, a brass eyelet in each.
  bead: (n, c) =>
    `<circle cx="50" cy="52" r="46" fill="#00000040"/>` +
    `<circle cx="50" cy="49" r="46" fill="${c.dark}"/>` +
    `<circle cx="50" cy="47.500" r="44" fill="${c.fill}"/>` +
    `<path d="M16 34A38 38 0 0 1 60 11" fill="none" stroke="${c.light}" stroke-width="5" stroke-linecap="round" opacity=".75"/>` +
    MARKS[n](n === 5 ? c.dark : c.light),
  // D: soap bubbles, clear in the middle, the color in the film.
  soap: (n, c) =>
    `<circle cx="50" cy="50" r="45" fill="${c.fill}" opacity=".3"/>` +
    `<circle cx="50" cy="50" r="43" fill="none" stroke="${c.fill}" stroke-width="8"/>` +
    `<circle cx="50" cy="50" r="47" fill="none" stroke="${c.light}" stroke-width="1.500" opacity=".9"/>` +
    `<g opacity=".9">${MARKS[n](c.light)}</g>` +
    `<path d="M22 40A30 30 0 0 1 46 20" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".85"/>`,
};
export const STYLE_IDS = Object.keys(STYLES);

export function bubbleSvg(n, style = 'glass') {
  const c = COLORS[n];
  return c ? (STYLES[style] || STYLES.glass)(n, c) : '';
}

// A whole SVG as a CSS url(), for a background image.
export function bubbleUrl(n, style) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${bubbleSvg(n, style)}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}
