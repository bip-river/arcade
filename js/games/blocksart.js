// How one square of a Blocks piece is drawn, in each look. Every drawing fills a
// 100 x 100 box. The screen turns these into small pictures once and stamps them.
//
// `k` is the piece's family (0 to 7): mirror twins share a family, so they share a face.

export const STYLES = { enamel: 'Enamel', wood: 'Inlaid wood', glass: 'Stained glass', ink: 'Printed in ink' };

const ENAMEL = ['#e8dfc7', '#c9a55b', '#c67a36', '#2f5f96', '#a52a21', '#6b3f73', '#2f7a57', '#2a8088'];
const WOOD = [['#efdcb5', '#d9c08f'], ['#e0bb7e', '#c79d5c'], ['#c9954f', '#a97635'], ['#4a362c', '#33241d'],
  ['#a8572f', '#8a4222'], ['#7d3324', '#5f2218'], ['#8b6238', '#6f4a26'], ['#b88a5a', '#9a6e40']];
const GLASS = ['#f3e9c4', '#f0b93a', '#e8742c', '#2f6fd0', '#d2312b', '#8a44b8', '#2f9a5a', '#26a3ad'];
const INK = '#1c1917', RED = '#a52a21', PAPER = '#f8f3e4';

const shade = (hex, f) => {
  const n = parseInt(hex.slice(1), 16);
  const ch = s => Math.max(0, Math.min(255, Math.round(((n >> s) & 255) * f + (f > 1 ? (f - 1) * 60 : 0))));
  return '#' + [16, 8, 0].map(s => ch(s).toString(16).padStart(2, '0')).join('');
};

function enamel(k) {
  const c = ENAMEL[k];
  return `<rect x="3" y="3" width="94" height="94" rx="16" fill="${shade(c, 0.62)}"/>` +
    `<rect x="3" y="3" width="94" height="88" rx="16" fill="${c}"/>` +
    `<rect x="12" y="10" width="76" height="30" rx="12" fill="#fff" opacity=".22"/>` +
    `<rect x="3" y="3" width="94" height="94" rx="16" fill="none" stroke="#0005" stroke-width="2.5"/>`;
}

function wood(k) {
  const [a, b] = WOOD[k];
  // grain: a few long curves, shifted by family so neighbours of different woods differ
  const o = k * 7;
  const grain = [18, 38, 58, 80].map((y, i) =>
    `<path d="M4 ${y + (o + i * 5) % 9}Q${30 + (o * 3) % 20} ${y - 8 + (i * 7 + o) % 12} 55 ${y + (o + i) % 7}T96 ${y + (i * 3 + o) % 10}" stroke="${b}" stroke-width="${3 + (i + k) % 3}" fill="none" opacity=".8"/>`).join('');
  return `<rect x="2" y="2" width="96" height="96" rx="7" fill="${a}"/>${grain}` +
    `<path d="M4 96V6Q4 4 6 4H96" stroke="#fff" stroke-width="3" fill="none" opacity=".28"/>` +
    `<path d="M96 4V94Q96 96 94 96H4" stroke="#000" stroke-width="3" fill="none" opacity=".3"/>` +
    `<rect x="2" y="2" width="96" height="96" rx="7" fill="none" stroke="#1c120c" stroke-width="2"/>`;
}

function glass(k) {
  const c = GLASS[k], id = 'bg' + k;
  return `<defs><radialGradient id="${id}" cx=".38" cy=".3" r=".9"><stop offset="0" stop-color="${shade(c, 1.35)}"/><stop offset=".55" stop-color="${c}"/><stop offset="1" stop-color="${shade(c, 0.55)}"/></radialGradient></defs>` +
    `<rect x="0" y="0" width="100" height="100" fill="#15120f"/>` +
    `<rect x="6" y="6" width="88" height="88" rx="4" fill="url(#${id})"/>` +
    `<path d="M14 30Q22 14 40 12" stroke="#fff" stroke-width="5" stroke-linecap="round" fill="none" opacity=".45"/>` +
    `<rect x="6" y="6" width="88" height="88" rx="4" fill="none" stroke="#000" stroke-width="2" opacity=".35"/>`;
}

// Eight marks that stay apart without colour: only the tall bar's is red.
const MARKS = [
  `<circle cx="50" cy="50" r="9" fill="${INK}"/>`,
  `<circle cx="50" cy="50" r="21" fill="none" stroke="${INK}" stroke-width="7"/>`,
  `<path d="M22 78 78 22M22 48 48 22M52 78 78 52" stroke="${INK}" stroke-width="7" stroke-linecap="round"/>`,
  `<rect x="20" y="20" width="60" height="60" rx="5" fill="${INK}"/>`,
  `<rect x="20" y="20" width="60" height="60" rx="5" fill="${RED}"/>`,
  `<path d="M50 20V80M20 50H80" stroke="${INK}" stroke-width="9" stroke-linecap="round"/>`,
  `<path d="M22 30H78M22 50H78M22 70H78" stroke="${INK}" stroke-width="7" stroke-linecap="round"/>`,
  `<path d="M50 18 82 50 50 82 18 50Z" fill="none" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/>`,
];
function ink(k) {
  return `<rect x="2" y="2" width="96" height="96" rx="9" fill="#b8a880"/>` +
    `<rect x="2" y="2" width="96" height="92" rx="9" fill="${PAPER}"/>${MARKS[k]}` +
    `<rect x="2" y="2" width="96" height="96" rx="9" fill="none" stroke="${INK}" stroke-width="3"/>`;
}

const DRAW = { enamel, wood, glass, ink };
export const blockSvg = (k, style = 'enamel') => (DRAW[style] || enamel)(((k % 8) + 8) % 8);

// The well behind the pieces, and the lines of its grid, per look.
export const WELL = {
  enamel: { back: '#1b120d', line: '#ffffff0d', rim: '#c9a55b' },
  wood: { back: '#14382b', line: '#ffffff10', rim: '#6b432a' },
  glass: { back: '#0d0b0a', line: '#ffffff0a', rim: '#3b3530' },
  ink: { back: '#efe6cb', line: '#1c191714', rim: '#1c1917' },
};
