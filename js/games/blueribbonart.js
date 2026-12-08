// Blue Ribbon: the people, places and things of the county fair, drawn for this game.
// Ink line on ivory with one blue. Card numbers follow js/solve/mystery.js with
// MAP_SIZES: 0-5 who, 6-14 where (in map order), 15-20 what.

const INK = '#1c1917', PAPER = '#f3e9cf', WHITE = '#fffdf6', BLUE = '#2f5f9e', RED = '#a52a21', STRAW = '#dcbb6c';
const g = body => `<g fill="${PAPER}" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round">${body}</g>`;
const bust = (extra, body = PAPER) => g(`<path d="M7 38c0-8 6-11 13-11s13 3 13 11z" fill="${body}"/><circle cx="20" cy="17.500" r="7"/>${extra}`);

export const KINDS = ['Who', 'Where', 'Carried in'];

export const CARDS = [
  // ----- who -----
  { name: 'Baker', art: bust(`<path d="M13 13c-4-1-4-7 1-7 1-3 6-4 8-1 3-2 8 2 5 6v2H13z" fill="${WHITE}"/><path d="M17 30v8M23 30v8" stroke-width="1"/>`, WHITE) },
  { name: 'Beekeeper', art: bust(`<path d="M8 13h24M14 13c0-5 3-7 6-7s6 2 6 7z" fill="${STRAW}"/><path d="M11 14v9q9 5 18 0v-9" fill="none" stroke-width="1" stroke-dasharray="1.500 2"/>`) },
  { name: 'Judge', art: bust(`<path d="M12 11h16M14 11V3h12v8z" fill="${INK}"/><path d="M14 8.500h12" stroke="${BLUE}" stroke-width="2"/><circle cx="26" cy="33" r="2.800" fill="${BLUE}"/><path d="M25 35.500l-1 3.500M27 35.500l1 3.500" stroke="${BLUE}"/>`) },
  { name: 'Fiddler', art: bust(`<path d="M12.500 13c0-5 3.500-7 7.500-7s7.500 2 7.500 7zM27 13h6" fill="${RED}"/><path d="M9 37 31 25" stroke-width="1.200"/><ellipse cx="14" cy="34.500" rx="4" ry="2.600" transform="rotate(-28 14 34.500)" fill="${STRAW}"/>`) },
  { name: 'Farmer', art: bust(`<path d="M13 16c2-3 12-3 14 0l1-4c-4-3-12-3-16 0z" fill="${RED}"/><path d="M34 38V16M31 10v6h6v-6M34 10v6" fill="none"/>`) },
  { name: 'Balloon seller', art: bust(`<circle cx="20" cy="9.500" r="3" fill="${INK}"/><circle cx="33" cy="8" r="5" fill="${BLUE}"/><path d="M33 13q-2 8 1 14" fill="none" stroke-width="1"/><circle cx="7" cy="11" r="4" fill="${RED}"/><path d="M7 15q2 7-1 12" fill="none" stroke-width="1"/>`) },
  // ----- where (map order) -----
  { name: 'Pie tent', art: g(`<path d="M20 7 5 19v15h30V19z"/><path d="M5 19h30M16 34V25h8v9"/><path d="M20 7V2l5 1.500-5 1.500" fill="${BLUE}"/><path d="M5 19l5 3 5-3 5 3 5-3 5 3 5-3" fill="none"/>`) },
  { name: 'Big wheel', art: g(`<circle cx="20" cy="17" r="13"/><path d="M20 4v26M7 17h26M10.800 7.800l18.400 18.400M29.200 7.800 10.800 26.200" stroke-width="1"/><circle cx="20" cy="17" r="2.500" fill="${BLUE}"/><path d="M20 17 12 37M20 17l8 20M9 37h22" fill="none"/>`) },
  { name: 'Barn', art: g(`<path d="M6 36V20l5-9 9-5 9 5 5 9v16z" fill="${RED}"/><path d="M14 36V24h12v12M14 24l12 12M26 24 14 36" fill="${PAPER}"/><rect x="17.500" y="12" width="5" height="5" fill="${PAPER}"/>`) },
  { name: 'Bandstand', art: g(`<path d="M4 16 20 5l16 11z" fill="${BLUE}"/><path d="M8 16v14M32 16v14M16 16v14M24 16v14" fill="none"/><path d="M4 30h32v6H4z"/><path d="M20 5V2"/>`) },
  { name: 'Cider stall', art: g(`<path d="M5 9h30l-2 9H7z" fill="${WHITE}"/><path d="M11 9l-1 9M17 9v9M23 9v9M29 9l1 9" stroke="${RED}" stroke-width="2"/><path d="M8 18v18M32 18v18M8 27h24" fill="none"/><ellipse cx="20" cy="32" rx="6" ry="4.500" fill="${STRAW}"/><path d="M14.500 30.500h11M14.500 33.500h11" stroke-width="1"/>`) },
  { name: 'Duck pond', art: g(`<ellipse cx="20" cy="27" rx="16" ry="9" fill="#bcd3ea"/><path d="M14 22c0-3 2-5 4.500-5s4 1.500 4 3.500h3l-2 2c2 3 0 7-5 7-4 0-7-2-7-5 0-1 1-2.500 2.500-2.500z" fill="${WHITE}"/><circle cx="19" cy="19.500" r=".8" fill="${INK}" stroke="none"/><path d="M27 31q2 1.500 4 0M8 29q2 1.500 4 0" fill="none" stroke-width="1"/>`) },
  { name: 'Hay maze', art: g(`<rect x="4" y="24" width="14" height="11" rx="2" fill="${STRAW}"/><rect x="18" y="24" width="14" height="11" rx="2" fill="${STRAW}"/><rect x="11" y="13" width="14" height="11" rx="2" fill="${STRAW}"/><path d="M8 24v11M14 24v11M22 24v11M28 24v11M15 13v11M21 13v11" stroke-width="1"/><path d="M30 12l5-4M32 16l5-1" fill="none" stroke-width="1"/>`) },
  { name: 'Gate', art: g(`<path d="M6 37V10M34 37V10" fill="none" stroke-width="2.500"/><path d="M6 12q14-9 28 0" fill="none"/><path d="M9 11l2 5 3-6zM17 8l1.500 5.500L22 8zM26 9l2 5 3-4z" fill="${BLUE}"/><path d="M3 37h34"/>`) },
  { name: 'Stables', art: g(`<path d="M3 17 20 8l17 9v19H3z"/><path d="M9 36V23h9v13M22 36V23h9v13M9 29h9M22 29h9" fill="${STRAW}"/><path d="M17 15.500a3 3 0 1 1 6 0" fill="none" stroke="${BLUE}" stroke-width="2"/>`) },
  // ----- carried in -----
  { name: 'Wheelbarrow', art: g(`<path d="M10 14h22l-5 13H15z" fill="${BLUE}"/><path d="M10 14 3 11M27 27l7 8M15 27l-3 8" fill="none"/><circle cx="21" cy="32" r="4.500"/>`) },
  { name: 'Picnic basket', art: g(`<path d="M6 18h28l-3 16H9z" fill="${STRAW}"/><path d="M11 18c0-14 18-14 18 0" fill="none"/><path d="M8 24h24M9.500 29h21M15 18l2 16M25 18l-2 16" stroke-width="1"/>`) },
  { name: 'Hat box', art: g(`<path d="M8 17h24v15a4 4 0 0 1-4 4H12a4 4 0 0 1-4-4z" fill="${WHITE}"/><rect x="6" y="12" width="28" height="6" rx="2" fill="${BLUE}"/><path d="M14 12c0-8 12-8 12 0" fill="none"/><path d="M14 17v19M26 17v19" stroke="${BLUE}" stroke-width="1.200"/>`) },
  { name: 'Milk churn', art: g(`<path d="M12 36V19q0-5 4-7v-4h8v4q4 2 4 7v17z" fill="#d9dde0"/><path d="M14 8h12M12 24h16" fill="none"/><path d="M9 20q-3 4 0 8M31 20q3 4 0 8" fill="none"/>`) },
  { name: 'Wagon', art: g(`<path d="M6 14h26v12H6z" fill="${RED}"/><path d="M32 22l6-9" fill="none"/><circle cx="12" cy="30" r="4.500"/><circle cx="26" cy="30" r="4.500"/><circle cx="12" cy="30" r="1" fill="${INK}"/><circle cx="26" cy="30" r="1" fill="${INK}"/>`) },
  { name: 'Tuba case', art: g(`<path d="M13 4h6v15c7 0 13 4 13 10s-5 8-12 8-12-2-12-8c0-4 2-7 5-9z" fill="${INK}"/><path d="M14 8h4M18 30h5" stroke="${STRAW}" stroke-width="2"/><path d="M19 12q5-1 6 3" fill="none"/>`) },
];

export const cardName = c => CARDS[c].name;
// "the Baker", "the Pie tent": how a card reads in a sentence.
export const the = c => 'the ' + CARDS[c].name;
export const cardSvg = (c, size = 40) => `<svg class="br-art" width="${size}" height="${size}" viewBox="0 0 40 40" aria-hidden="true">${CARDS[c].art}</svg>`;

// The launcher's emblem: a blue rosette.
export const EMBLEM =
  `<path d="M23 34 17 56l8-5 4 7 5-20zM37 34l6 22-8-5-4 7-5-20z" fill="${BLUE}"/>` +
  `<path d="M30 5l4.500 4 6-.5 1.500 5.800 5.200 3-2.300 5.500 2.300 5.500-5.200 3-1.500 5.800-6-.5-4.500 4-4.500-4-6 .5-1.500-5.800-5.200-3 2.300-5.500-2.300-5.500 5.200-3 1.500-5.800 6 .5z" fill="${BLUE}"/>` +
  `<circle cx="30" cy="22.800" r="9.500" fill="${WHITE}"/><text x="30" y="27.500" text-anchor="middle" font-size="13" font-family="Georgia, serif" font-style="italic" fill="${INK}" stroke="none">1</text>`;

// Each player's token on the map: You (or Player 1) in ink, then blue, red and straw.
export const TOKENS = [INK, BLUE, RED, '#b07a1e'];
