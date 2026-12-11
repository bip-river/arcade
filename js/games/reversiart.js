// Reversi: the drawing of the board and the discs. Three looks are drawn for the options
// page; the game uses the one named in LOOK. Each disc has two faces: `a` is the side that
// moves first (the darker), `b` the other.

export const LOOKS = {
  // Sun and moon: indigo lacquer, gold lines; brass coins with a moon face and a sun face.
  sky: {
    name: 'Sun and moon', sides: ['Moon', 'Sun'],
    board: '#1d2547', board2: '#151b36', line: '#c9a55b', frame: '#0e1226', star: '#e6cf94',
    a: { face: '#3b4670', face2: '#232b4d', rim: '#b8944d', mark: '#d9dcea' },
    b: { face: '#f2d98c', face2: '#d6ad4f', rim: '#a57c2c', mark: '#a5651f' },
  },
  // Ink and vermilion: a paper sheet with ink lines; ink stones and red seal stones.
  ink: {
    name: 'Ink and vermilion', sides: ['Ink', 'Red'],
    board: '#f6efdc', board2: '#ede3c8', line: '#2a2520', frame: '#2a2520', star: '#2a2520',
    a: { face: '#2a2520', face2: '#161310', rim: '#2a2520', mark: '#f6efdc' },
    b: { face: '#c8412c', face2: '#9e2c1c', rim: '#7a1f12', mark: '#f6efdc' },
  },
  // Ebony and pearl: a walnut board with brass lines; ebony and mother-of-pearl discs.
  pearl: {
    name: 'Ebony and pearl', sides: ['Ebony', 'Pearl'],
    board: '#6b4526', board2: '#523319', line: '#d8b878', frame: '#2f1d10', star: '#d8b878',
    a: { face: '#2b2421', face2: '#14100e', rim: '#5a4a3e', mark: '#8c7a6c' },
    b: { face: '#f4efe6', face2: '#d9d2e6', rim: '#b7ad9c', mark: '#c9d8e3' },
  },
};
export let LOOK = 'sky';
export const setLook = id => { if (LOOKS[id]) LOOK = id; };

// The marks on a face: a crescent for the moon, rays for the sun; plain grain for the rest.
function faceMarks(look, which, P) {
  if (look === 'sky') {
    if (which === 'a') return `<path d="M8-20a21 21 0 1 0 12 30A17 17 0 1 1 8-20Z" fill="${P.mark}" opacity=".85"/>`;
    let rays = '';
    for (let k = 0; k < 12; k++) {
      const a = (k * Math.PI) / 6, r1 = 17, r2 = k % 2 ? 23 : 26;
      rays += `M${(Math.cos(a) * r1).toFixed(1)} ${(Math.sin(a) * r1).toFixed(1)}L${(Math.cos(a) * r2).toFixed(1)} ${(Math.sin(a) * r2).toFixed(1)}`;
    }
    return `<circle r="11" fill="none" stroke="${P.mark}" stroke-width="3"/><path d="${rays}" stroke="${P.mark}" stroke-width="3" stroke-linecap="round"/>`;
  }
  if (look === 'ink') return `<circle r="26" fill="none" stroke="${P.mark}" stroke-width="1.6" opacity=".45"/>`;
  // pearl: a soft sheen across mother-of-pearl, a fine ring on ebony
  return which === 'b'
    ? `<path d="M-22-10Q0-26 22-10Q0-18-22-10Z" fill="#fff" opacity=".7"/><circle r="27" fill="none" stroke="${P.mark}" stroke-width="2" opacity=".6"/>`
    : `<circle r="27" fill="none" stroke="${P.mark}" stroke-width="1.6" opacity=".6"/>`;
}

// One face of a disc, drawn around 0,0 with a radius of about 41.
export function faceInner(which, look = LOOK) {
  const L = LOOKS[look], P = L[which], id = `rv-${look}-${which}`;
  return `<defs><radialGradient id="${id}" cx=".38" cy=".32" r=".75">` +
    `<stop offset="0" stop-color="${P.face}"/><stop offset="1" stop-color="${P.face2}"/></radialGradient></defs>` +
    `<circle r="41" fill="url(#${id})" stroke="${P.rim}" stroke-width="4"/>${faceMarks(look, which, P)}`;
}
// The same, as a whole SVG 100 across.
export const faceSvg = (which, look = LOOK) => `<svg viewBox="-50 -50 100 100" aria-hidden="true">${faceInner(which, look)}</svg>`;
// A disc for a picture in the guide: `r` is its radius in the picture's units.
export const discG = (which, r, look = LOOK) => `<g transform="scale(${(r / 41).toFixed(4)})">${faceInner(which, look)}</g>`;

// The board's ground for an n by n grid: the field, the lines and four star points.
export function boardSvg(n, look = LOOK) {
  const L = LOOKS[look], S = 100 / n;
  let lines = '';
  for (let k = 1; k < n; k++) lines += `M${(k * S).toFixed(3)} 0V100M0 ${(k * S).toFixed(3)}H100`;
  const q = n === 8 ? 2 : n === 6 ? 2 : 2;
  const stars = [[q, q], [n - q, q], [q, n - q], [n - q, n - q]].map(([x, y]) => `<circle cx="${(x * S).toFixed(2)}" cy="${(y * S).toFixed(2)}" r="1.1" fill="${L.star}"/>`).join('');
  return `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="rv-g-${look}" x1="0" y1="0" x2="1" y2="1">` +
    `<stop offset="0" stop-color="${L.board}"/><stop offset="1" stop-color="${L.board2}"/></linearGradient></defs>` +
    `<rect width="100" height="100" fill="url(#rv-g-${look})"/><path d="${lines}" stroke="${L.line}" stroke-width=".35" opacity=".8"/>` +
    `<rect x=".2" y=".2" width="99.6" height="99.6" fill="none" stroke="${L.line}" stroke-width=".5"/>${stars}</svg>`;
}

// The launcher's emblem: four discs on the board's corner, two of each.
export const EMBLEM = `<svg viewBox="0 0 60 60" aria-hidden="true"><rect x="6" y="6" width="48" height="48" rx="4" fill="#1d2547" stroke="#c9a55b" stroke-width="1.5"/>` +
  `<path d="M30 6V54M6 30H54" stroke="#c9a55b" stroke-width="1" opacity=".8"/>` +
  `<circle cx="18" cy="18" r="9" fill="#3b4670" stroke="#b8944d" stroke-width="1.4"/><path d="M19.500 12.500a6 6 0 1 0 3 9A5 5 0 1 1 19.500 12.500Z" fill="#d9dcea"/>` +
  `<circle cx="42" cy="42" r="9" fill="#3b4670" stroke="#b8944d" stroke-width="1.4"/><path d="M43.500 36.500a6 6 0 1 0 3 9A5 5 0 1 1 43.500 36.500Z" fill="#d9dcea"/>` +
  `<circle cx="42" cy="18" r="9" fill="#f2d98c" stroke="#a57c2c" stroke-width="1.4"/><circle cx="42" cy="18" r="3" fill="none" stroke="#a5651f" stroke-width="1.3"/>` +
  `<circle cx="18" cy="42" r="9" fill="#f2d98c" stroke="#a57c2c" stroke-width="1.4"/><circle cx="18" cy="42" r="3" fill="none" stroke="#a5651f" stroke-width="1.3"/></svg>`;
