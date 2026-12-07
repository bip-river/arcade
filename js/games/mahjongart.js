// Mahjong's 42 tile faces, drawn plainly so they read at a glance on a phone: rings for
// dots, bars, big numbers, a compass for the winds, a shape for each dragon, blossoms
// for the flowers and a ringed sign for each season. Each is the inside of an SVG with
// viewBox "0 0 30 40". (Which number is which face: js/games/mahjongrules.js.)

const INK = '#1c1917', RED = '#a52a21', GRN = '#1e6b4a', NAVY = '#213a5c', IV = '#f8f3e4', BRASS = '#c9a55b', RUST = '#c56c2e', PLUM = '#7c1f2c';

const ring = (x, y, r = 2.8, c = NAVY) => `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${c}" stroke-width="${(r * 0.52).toFixed(2)}"/><circle cx="${x}" cy="${y}" r="${(r * 0.34).toFixed(2)}" fill="${c}"/>`;
const DOTS = [
  [[15, 20, 6.5]],
  [[15, 11, 3.6], [15, 29, 3.6]],
  [[8.5, 9, 3.2], [15, 20, 3.2], [21.5, 31, 3.2]],
  [[9, 11, 3.2], [21, 11, 3.2], [9, 29, 3.2], [21, 29, 3.2]],
  [[8.5, 10, 3], [21.5, 10, 3], [15, 20, 3], [8.5, 30, 3], [21.5, 30, 3]],
  [[9, 9], [21, 9], [9, 20], [21, 20], [9, 31], [21, 31]],
  [[8, 9], [15, 9], [22, 9], [15, 20], [8, 31], [15, 31], [22, 31]],
  [[9, 7, 2.6], [21, 7, 2.6], [9, 15.7, 2.6], [21, 15.7, 2.6], [9, 24.3, 2.6], [21, 24.3, 2.6], [9, 33, 2.6], [21, 33, 2.6]],
  [[8, 9], [15, 9], [22, 9], [8, 20], [15, 20], [22, 20], [8, 31], [15, 31], [22, 31]],
];
const dots = n => DOTS[n - 1].map(([x, y, r]) => ring(x, y, r)).join('');

const bar = (x, y, w, h) => `<rect x="${(x - w / 2).toFixed(2)}" y="${y}" width="${w}" height="${h}" rx="${Math.min(1.5, w / 2)}" fill="${GRN}"/>`;
const rowOf = (n, y, h, w = 3, step = 4.6) => Array.from({ length: n }, (_, i) => bar(15 + (i - (n - 1) / 2) * step, y, w, h)).join('');
const BARS = [
  () => bar(15, 8, 4.4, 24),
  () => rowOf(2, 9, 22, 3.6, 8),
  () => rowOf(3, 9, 22, 3.4, 6.4),
  () => rowOf(4, 10, 20, 3.2, 5.4),
  () => rowOf(5, 10, 20),
  () => rowOf(3, 7, 11.5, 3.4, 6.4) + rowOf(3, 21.5, 11.5, 3.4, 6.4),
  () => rowOf(4, 7, 11.5, 3.2, 5.4) + rowOf(3, 21.5, 11.5, 3.2, 5.4),
  () => rowOf(4, 7, 11.5, 3.2, 5.4) + rowOf(4, 21.5, 11.5, 3.2, 5.4),
  () => rowOf(3, 5.5, 8.6, 3.4, 6.4) + rowOf(3, 15.7, 8.6, 3.4, 6.4) + rowOf(3, 25.9, 8.6, 3.4, 6.4),
];

const text = (x, y, size, color, s) => `<text x="${x}" y="${y}" font-size="${size}" font-weight="700" text-anchor="middle" fill="${color}">${s}</text>`;
const number = n => `<path d="M15 4.5l3.2 3.2-3.2 3.2-3.2-3.2z" fill="${RED}"/>` + text(15, 33, 22, RED, n);

// East points right, south down, west left, north up.
const wind = (turn, letter) =>
  `<circle cx="15" cy="16" r="9.6" fill="none" stroke="${INK}" stroke-width="1.3"/>` +
  `<g transform="rotate(${turn} 15 16)"><path d="M9 16h11.5M16.5 11.8l4.2 4.2-4.2 4.2" fill="none" stroke="${INK}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></g>` +
  text(15, 37, 9, INK, letter);

const DRAGONS = [
  `<circle cx="15" cy="20" r="9.5" fill="${RED}"/><circle cx="15" cy="20" r="4.2" fill="${IV}"/>`,
  `<path d="M15 6.500L25 20 15 33.500 5 20z" fill="${GRN}"/><path d="M15 14.500L19 20 15 25.500 11 20z" fill="${IV}"/>`,
  `<rect x="6" y="8" width="18" height="24" rx="2.5" fill="none" stroke="${NAVY}" stroke-width="2.4"/><rect x="10" y="12" width="10" height="16" rx="1" fill="none" stroke="${NAVY}" stroke-width="1"/>`,
];

const blossom = c => Array.from({ length: 5 }, (_, i) => {
  const a = i * Math.PI * 2 / 5 - Math.PI / 2;
  return `<circle cx="${(15 + 5.6 * Math.cos(a)).toFixed(2)}" cy="${(20 + 5.6 * Math.sin(a)).toFixed(2)}" r="3.6" fill="${c}"/>`;
}).join('') + `<circle cx="15" cy="20" r="2.6" fill="${BRASS}"/>`;
const FLOWERS = [RED, NAVY, PLUM, RUST].map(blossom);

const hoop = `<circle cx="15" cy="20" r="11.2" fill="none" stroke="${BRASS}" stroke-width="1.6"/>`;
const SEASONS = [
  // spring: a sprout
  `<path d="M15 27.500v-9" stroke="${GRN}" stroke-width="1.8" stroke-linecap="round"/><path d="M15 19c0-4 2.500-6 6-6 0 4-2.500 6-6 6zM15 22c0-3-2-5-5.500-5 0 3.500 2 5 5.500 5z" fill="${GRN}"/>`,
  // summer: a sun
  `<circle cx="15" cy="20" r="3.8" fill="${RED}"/>` + Array.from({ length: 8 }, (_, i) => `<path d="M15 13.800v-2.600" stroke="${RED}" stroke-width="1.6" stroke-linecap="round" transform="rotate(${i * 45} 15 20)"/>`).join(''),
  // autumn: a leaf
  `<path d="M15 12c5 2.500 6 8 0 14.500-6-6.500-5-12 0-14.500z" fill="${RUST}"/><path d="M15 15v13.500" stroke="${IV}" stroke-width="1" stroke-linecap="round"/><path d="M15 26.500v2.500" stroke="${RUST}" stroke-width="1.4" stroke-linecap="round"/>`,
  // winter: a snowflake
  [0, 60, 120].map(a => `<path d="M15 12.500v15M12.800 14.300l2.200 2 2.200-2M12.800 25.700l2.200-2 2.200 2" fill="none" stroke="${NAVY}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" transform="rotate(${a} 15 20)"/>`).join(''),
].map(s => hoop + s);

export function faceArt(f) {
  if (f < 9) return dots(f + 1);
  if (f < 18) return BARS[f - 9]();
  if (f < 27) return number(f - 17);
  if (f < 31) return wind([0, 90, 180, 270][f - 27], 'ESWN'[f - 27]);
  if (f < 34) return DRAGONS[f - 31];
  return f < 38 ? FLOWERS[f - 34] : SEASONS[f - 38];
}

const made = new Map();
export function faceSvg(f) {
  if (!made.has(f)) made.set(f, `<svg viewBox="0 0 30 40" aria-hidden="true">${faceArt(f)}</svg>`);
  return made.get(f);
}
