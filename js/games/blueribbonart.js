// Blue Ribbon: the people, places and things of the county fair, drawn for this game.
// Ink line on ivory with one blue. Card numbers follow js/solve/mystery.js with
// MAP_SIZES: 0-5 who, 6-14 where (in map order), 15-20 what.

const INK = '#1c1917', PAPER = '#f3e9cf', WHITE = '#fffdf6', BLUE = '#2f5f9e', RED = '#a52a21', STRAW = '#dcbb6c';
const g = body => `<g fill="${PAPER}" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round">${body}</g>`;


// ---------- faces ----------
// A head and shoulders on a 60 x 60 square: the six fairgoers and the players at the table.
function face({ skin, hair, style, coat, hat = '', extra = '' }) {
  const hairs = {
    bun: `<path d="M17 27c0-10 6-15 13-15s13 5 13 15c-3-5-8-7-13-7s-10 2-13 7z" fill="${hair}"/><circle cx="30" cy="10" r="5" fill="${hair}"/>`,
    short: `<path d="M17 28c-1-11 5-16 13-16s14 5 13 16c-2-4-5-7-13-7s-11 3-13 7z" fill="${hair}"/>`,
    curls: `<g fill="${hair}"><circle cx="19" cy="22" r="5"/><circle cx="25" cy="16" r="5.500"/><circle cx="32" cy="15" r="5.500"/><circle cx="39" cy="19" r="5"/><circle cx="42" cy="26" r="4"/><circle cx="17" cy="29" r="3.500"/></g>`,
    long: `<path d="M18 27c2-7 7-10 12-10s10 3 12 10c-4-3-8-4-12-4s-8 1-12 4z" fill="${hair}"/>`,
    bald: `<path d="M18 28c0-3 1-5 2-6M42 28c0-3-1-5-2-6" stroke="${hair}" stroke-width="3" fill="none"/>`,
    braid: `<path d="M17 28c-1-11 5-16 13-16s14 5 13 16c-2-4-5-7-13-7s-11 3-13 7z" fill="${hair}"/><path d="M42 26c4 4 4 12 1 18" stroke="${hair}" stroke-width="4" fill="none" stroke-linecap="round"/>`,
  };
  return `<g stroke="${INK}" stroke-width="1.4" stroke-linejoin="round" stroke-linecap="round">` +
    `<path d="M8 60c0-12 9-17 22-17s22 5 22 17z" fill="${coat}"/><path d="M25 43v4c0 3 10 3 10 0v-4" fill="${skin}"/>` +
    (style === 'long' ? `<path d="M15 40c-2-18 4-28 15-28s17 10 15 28h-5V27c-4-3-15-3-20 0v13z" fill="${hair}"/>` : '') +
    `<ellipse cx="30" cy="29" rx="12" ry="13.500" fill="${skin}"/>${hairs[style]}` +
    `<circle cx="25.500" cy="30" r="1.300" fill="${INK}" stroke="none"/><circle cx="34.500" cy="30" r="1.300" fill="${INK}" stroke="none"/>` +
    `<path d="M23.500 26h4M32.500 26h4" stroke-width="1.100"/><path d="M26 36.500q4 3 8 0" fill="none"/>` +
    `<circle cx="22.500" cy="34" r="2" fill="#e8a89a" stroke="none" opacity=".55"/><circle cx="37.500" cy="34" r="2" fill="#e8a89a" stroke="none" opacity=".55"/>${hat}${extra}</g>`;
}
const FACES = [
  { skin: '#f1cfae', hair: '#8a5a33', style: 'bun', coat: WHITE, hat: `<path d="M19 17c-5-1-4-9 2-8 1-4 8-6 10-2 4-3 10 1 8 6l-1 4c-6-2-13-2-19 0z" fill="${WHITE}"/>`, extra: `<path d="M24 49h12v11H24z" fill="${WHITE}"/>` },
  { skin: '#c68e62', hair: '#2b1d14', style: 'curls', coat: STRAW, hat: `<path d="M12 19h36M19 19c0-7 5-10 11-10s11 3 11 10z" fill="${STRAW}"/>`, extra: `<circle cx="47" cy="44" r="3" fill="${STRAW}"/><path d="M45 44h4M44.500 42l-2-2M49.500 42l2-2" stroke-width="1"/>` },
  { skin: '#e9c3a0', hair: '#d9d4c9', style: 'bald', coat: INK, hat: `<path d="M18 18h24M21 18V6h18v12z" fill="${INK}"/><path d="M21 14h18" stroke="${BLUE}" stroke-width="2.500"/>`, extra: `<circle cx="38" cy="51" r="3.500" fill="${BLUE}"/><path d="M36.500 54l-1 5M39.500 54l1 5" stroke="${BLUE}" stroke-width="2"/><path d="M25 40q5 2 10 0" stroke="${INK}" stroke-width="2.500" fill="none"/>` },
  { skin: '#8d5a3b', hair: '#1c1917', style: 'short', coat: RED, hat: `<path d="M18 21c0-8 5-11 12-11s12 3 12 11zM40 21h8" fill="${RED}"/>`, extra: `<path d="M6 58 24 47" stroke-width="1.200"/><ellipse cx="12" cy="56" rx="5" ry="3" transform="rotate(-30 12 56)" fill="#b07a1e"/>` },
  { skin: '#f0c4a0', hair: '#c46a2b', style: 'short', coat: '#6f8fb5', hat: `<path d="M14 22c4-5 28-5 32 0l-2-6c-4-4-24-4-28 0z" fill="${STRAW}"/>`, extra: `<path d="M22 46v14M38 46v14" stroke-width="2.500"/>` },
  { skin: '#f5d6bd', hair: '#e2b64a', style: 'braid', coat: '#d9a5b3', extra: `<path d="M50 34V20M54 34V16" stroke-width="1"/><circle cx="50" cy="14" r="5" fill="${BLUE}"/><circle cx="55" cy="10" r="4.500" fill="${RED}"/>` },
];
// The players at the table, by seat: the first is the person (or Player 1), then Ada, Bram and Cleo.
export const RIVALS = ['Ada', 'Bram', 'Cleo'];
const SEATS = [
  { skin: '#e7bd98', hair: '#4a3220', style: 'short', coat: INK, hat: `<path d="M17 21c0-7 6-11 13-11s13 4 13 11zM16 21h28" fill="#8a7458"/>` },
  { skin: '#a9714b', hair: '#1c1917', style: 'long', coat: BLUE },
  { skin: '#f3d2b5', hair: '#6b4a2b', style: 'short', coat: RED, extra: `<path d="M28.700 30.500h2.600" stroke-width="1"/><circle cx="25.500" cy="30.500" r="3.200" fill="none"/><circle cx="34.500" cy="30.500" r="3.200" fill="none"/>` },
  { skin: '#d9a77f', hair: '#9b3b1f', style: 'curls', coat: '#b07a1e' },
];
const round = (body, size, cls) => `<svg class="${cls}" width="${size}" height="${size}" viewBox="0 0 60 60" aria-hidden="true"><circle cx="30" cy="30" r="30" fill="#efe6cb"/><g clip-path="circle(30px at 30px 30px)">${body}</g></svg>`;
export const seatSvg = (seat, size = 30) => round(face(SEATS[seat % SEATS.length]), size, 'br-face');
export const faceArt = who => face(FACES[who]);

export const KINDS = ['Who', 'Where', 'Carried in'];

export const CARDS = [
  // ----- who: six fairgoers, each with a name and a trade -----
  { name: 'Mabel Crust', role: 'the baker', who: 0 },
  { name: 'Hattie Honeywell', role: 'the beekeeper', who: 1 },
  { name: 'Judge Hollis', role: 'the prize judge', who: 2 },
  { name: 'Fen Tuckett', role: 'the fiddler', who: 3 },
  { name: 'Otis Barley', role: 'the farmer', who: 4 },
  { name: 'Lulu Pip', role: 'the balloon seller', who: 5 },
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
// How a card reads in a sentence: "Mabel Crust", "the Pie tent".
export const the = c => (CARDS[c].who != null ? CARDS[c].name : 'the ' + CARDS[c].name);
export const cardSvg = (c, size = 40) => (CARDS[c].who != null ? round(face(FACES[CARDS[c].who]), size, 'br-art')
  : `<svg class="br-art" width="${size}" height="${size}" viewBox="0 0 40 40" aria-hidden="true">${CARDS[c].art}</svg>`);
// The drawing alone, to place in a larger picture: [the markup, the side of its square].
export const rawArt = c => (CARDS[c].who != null ? [face(FACES[CARDS[c].who]), 60] : [CARDS[c].art, 40]);

// The launcher's emblem: a blue rosette.
export const EMBLEM =
  `<path d="M23 34 17 56l8-5 4 7 5-20zM37 34l6 22-8-5-4 7-5-20z" fill="${BLUE}"/>` +
  `<path d="M30 5l4.500 4 6-.5 1.500 5.800 5.200 3-2.300 5.500 2.300 5.500-5.200 3-1.500 5.800-6-.5-4.500 4-4.500-4-6 .5-1.500-5.800-5.200-3 2.300-5.500-2.300-5.500 5.200-3 1.500-5.800 6 .5z" fill="${BLUE}"/>` +
  `<circle cx="30" cy="22.800" r="9.500" fill="${WHITE}"/><text x="30" y="27.500" text-anchor="middle" font-size="13" font-family="Georgia, serif" font-style="italic" fill="${INK}" stroke="none">1</text>`;

