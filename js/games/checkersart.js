// Checkers: the drawing of the board and the pieces. Four looks were drawn for the
// options sheet (2026-12-07); the game uses the one named in LOOK.

export const LOOKS = {
  walnut: { sides: ['Red', 'White'], name: 'Walnut and maple, ivory and oxblood pieces', dark: '#5a3a1e', light: '#dcbf8a', frame: '#2f1d10', line: '#c9a55b',
    a: { face: '#8f2a22', edge: '#5d1712', groove: '#b5463b', mark: '#f0d9a8' }, b: { face: '#f3ead2', edge: '#b9a981', groove: '#d8caa2', mark: '#7a5a2a' } },
  baize: { sides: ['Blue', 'Gold'], name: 'Felt and ivory, navy and brass pieces', dark: '#1d5540', light: '#efe6cb', frame: '#123628', line: '#c9a55b',
    a: { face: '#213a5c', edge: '#0f1f36', groove: '#3d5a85', mark: '#e6d3a0' }, b: { face: '#c9a55b', edge: '#7c5f24', groove: '#e6cf94', mark: '#3a2a10' } },
  ink: { sides: ['Black', 'White'], name: 'Ink on paper, like a printed diagram', dark: 'url(#hatch)', light: '#f8f3e4', frame: '#1c1917', line: '#1c1917', flat: true,
    a: { face: '#1c1917', edge: '#1c1917', groove: '#f8f3e4', mark: '#f8f3e4' }, b: { face: '#f8f3e4', edge: '#1c1917', groove: '#1c1917', mark: '#1c1917' } },
  navy: { sides: ['Red', 'White'], name: 'Navy and ivory inlay, brass-rimmed pieces', dark: '#1f3554', light: '#f1e9d2', frame: '#b8944d', line: '#b8944d',
    a: { face: '#a52a21', edge: '#c9a55b', groove: '#c9574c', mark: '#f3e3b4', rim: '#c9a55b' }, b: { face: '#f6efdc', edge: '#c9a55b', groove: '#cdbf9a', mark: '#8a6a2a', rim: '#c9a55b' } },
};
export const LOOK = 'walnut';
// How a king is drawn: Jack chose a crown on the one piece (2026-12-07).
export const KING = 'crown';

const CROWN = 'M-9 6h18l2.4-11.5-6.4 5L0-9l-5 8.500-6.400-5Z';

// One disc, centered on 0,0 in a square 100 across. `lift` raises it (the top of a stack).
function disc(P, flat, lift = 0) {
  const y = -lift;
  if (flat) {
    return `<circle cx="0" cy="${y}" r="36" fill="${P.face}" stroke="${P.edge}" stroke-width="3.2"/>` +
      `<circle cx="0" cy="${y}" r="26" fill="none" stroke="${P.groove}" stroke-width="2"/>`;
  }
  return `<ellipse cx="0" cy="${y + 7}" rx="37" ry="36" fill="${P.edge}"/>` +
    `<circle cx="0" cy="${y}" r="36.500" fill="${P.rim || P.edge}"/>` +
    `<circle cx="0" cy="${y}" r="${P.rim ? 32.500 : 35}" fill="${P.face}"/>` +
    `<circle cx="0" cy="${y}" r="35" fill="none" stroke="${P.groove}" stroke-width="2.200" stroke-dasharray="2.600 3.200" opacity="${P.rim ? 0 : 0.75}"/>` +
    `<circle cx="0" cy="${y}" r="26" fill="none" stroke="${P.groove}" stroke-width="2.200"/>` +
    `<circle cx="0" cy="${y}" r="17" fill="none" stroke="${P.groove}" stroke-width="1.600" opacity=".8"/>`;
}

// A piece as the inside of an SVG 100 across. side: 1 moves first ("a"), -1 the other.
// king: false, 'stack' (a second piece on top) or 'crown' (a crown on the one piece).
export function pieceSvg({ side, king = false, look = LOOK }) {
  const L = LOOKS[look], P = side > 0 ? L.a : L.b;
  let s = `<g transform="translate(50 50)">`;
  if (!L.flat) s += `<ellipse cx="0" cy="12" rx="38" ry="35" fill="#000" opacity=".28"/>`;
  if (king === 'stack') s += `<g transform="translate(0 5)">${disc(P, L.flat)}</g>` + disc(P, L.flat, 6) ;
  else s += disc(P, L.flat);
  if (king === 'crown') s += `<path d="${CROWN}" fill="${P.mark}" transform="scale(1.25)"/>`;
  return s + `</g>`;
}

export const defs = `<defs><pattern id="hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="5" height="5" fill="#f8f3e4"/><path d="M0 0V5" stroke="#1c1917" stroke-width="1.500"/></pattern></defs>`;

// The whole board as one SVG. b: 64 squares (1, 2 dark man and king; -1, -2 light).
// marks: { from, to: [squares], must: [squares] } to show a chosen piece and where it can go.
export function boardSvg(b, { look = LOOK, king = 'stack', size = 360, marks = {} } = {}) {
  const L = LOOKS[look], q = 100;
  let s = `<svg width="${size}" height="${size}" viewBox="-14 -14 828 828" style="display:block">${defs}` +
    `<rect x="-14" y="-14" width="828" height="828" rx="16" fill="${L.frame}"/>` +
    `<rect x="-4" y="-4" width="808" height="808" fill="none" stroke="${L.line}" stroke-width="2.500"/>`;
  for (let i = 0; i < 64; i++) {
    const r = i >> 3, c = i & 7;
    s += `<rect x="${c * q}" y="${r * q}" width="${q}" height="${q}" fill="${(r + c) % 2 ? L.dark : L.light}"/>`;
  }
  for (const i of marks.to || []) s += `<circle cx="${(i & 7) * q + 50}" cy="${(i >> 3) * q + 50}" r="15" fill="${L.flat ? '#1c1917' : '#f8f3e4'}" opacity="${L.flat ? 0.55 : 0.6}"/>`;
  for (let i = 0; i < 64; i++) {
    if (!b[i]) continue;
    const r = i >> 3, c = i & 7, sel = marks.from === i;
    s += `<g transform="translate(${c * q} ${r * q - (sel ? 6 : 0)})">` +
      (sel ? `<circle cx="50" cy="52" r="44" fill="none" stroke="${L.flat ? '#a52a21' : '#f3d98a'}" stroke-width="5"/>` : '') +
      pieceSvg({ side: b[i] > 0 ? 1 : -1, king: Math.abs(b[i]) === 2 ? king : false, look }) + `</g>`;
  }
  return s + `</svg>`;
}
