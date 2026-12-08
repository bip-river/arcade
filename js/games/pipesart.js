// Pipes: how a pipe, the tank and a blocked square are drawn. Each drawing is the inside
// of an SVG with viewBox "0 0 100 100". A piece is a set of openings (N 1, E 2, S 4, W 8);
// water is drawn along each channel's centre line, filled from the side it came in by.

export const N = 1, E = 2, S = 4, W = 8;
const MID = { [N]: [50, 0], [E]: [100, 50], [S]: [50, 100], [W]: [0, 50] };
const CORNER = { [N | E]: [100, 0], [E | S]: [100, 100], [S | W]: [0, 100], [W | N]: [0, 0] };

// The centre line of a channel from side a to side b (or from the middle to side b when a is 0).
export function channel(a, b) {
  const [x1, y1] = a ? MID[a] : [50, 50], [x2, y2] = MID[b];
  const c = CORNER[a | b];
  if (!a || !c) return `M${x1} ${y1}L${x2} ${y2}`;
  const cross = (x1 - c[0]) * (y2 - c[1]) - (y1 - c[1]) * (x2 - c[0]);
  return `M${x1} ${y1}A50 50 0 0 ${cross > 0 ? 1 : 0} ${x2} ${y2}`;
}

// The channels of a piece, as pairs of sides. A cross is two straight channels.
export function channels(mask) {
  if (mask === 15) return [[W, E], [N, S]];
  const s = [N, E, S, W].filter(d => mask & d);
  return s.length === 2 ? [[s[0], s[1]]] : [];
}

const STYLES = {
  // A: brass tubes on ivory tiles.
  brass: {
    tile: '<rect x="3" y="3" width="94" height="94" rx="9" fill="#f8f3e4"/><rect x="3" y="3" width="94" height="94" rx="9" fill="none" stroke="#00000024" stroke-width="1.5"/>',
    pipe: d => `<path d="${d}" stroke="#5c3d1c" stroke-width="38"/><path d="${d}" stroke="#c9a55b" stroke-width="32"/><path d="${d}" stroke="#ecd9a2" stroke-width="9" opacity=".55"/>`,
    end: s => { const [x, y] = MID[s], v = s === N || s === S; return `<rect x="${v ? x - 22 : x - (s === E ? 8 : 0)}" y="${v ? y - (s === S ? 8 : 0) : y - 22}" width="${v ? 44 : 8}" height="${v ? 8 : 44}" rx="2" fill="#b38d45" stroke="#5c3d1c" stroke-width="2"/>`; },
    water: '#2f6fae', width: 18,
    tank: '<circle cx="50" cy="50" r="30" fill="#5c3d1c"/><circle cx="50" cy="50" r="26.5" fill="#c9a55b"/>',
    tankIn: 21, ring: '#f8f3e4',
    rock: '<rect x="6" y="6" width="88" height="88" rx="10" fill="#3c2a1d"/><path d="M22 30l14-8 18 6 16-4 10 14-6 18 8 14-14 12-20-4-14 6-12-14 4-16z" fill="#56402c"/>',
  },
  // B: pipes drawn in ink on ivory tiles, as in a drawing.
  ink: {
    tile: '<rect x="3" y="3" width="94" height="94" rx="9" fill="#f8f3e4"/><rect x="3" y="3" width="94" height="94" rx="9" fill="none" stroke="#00000024" stroke-width="1.5"/>',
    pipe: d => `<path d="${d}" stroke="#1c1917" stroke-width="34"/><path d="${d}" stroke="#f8f3e4" stroke-width="28"/>`,
    end: () => '',
    water: '#3b78b5', width: 22,
    tank: '<circle cx="50" cy="50" r="29" fill="#1c1917"/><circle cx="50" cy="50" r="26" fill="#f8f3e4"/>',
    tankIn: 22, ring: '#1c1917',
    rock: '<rect x="6" y="6" width="88" height="88" rx="10" fill="#e8dfc7"/><path d="M18 34l46-16M14 54l64-22M18 74l66-24M36 86l50-18" stroke="#675d4f" stroke-width="4" stroke-linecap="round"/>',
  },
  // C: channels cut into walnut tiles.
  walnut: {
    tile: '<rect x="3" y="3" width="94" height="94" rx="9" fill="#5a3f28"/><path d="M8 22c30-6 54 4 84-2M8 48c26 4 56-6 84 2M8 76c34-5 52 5 84-1" stroke="#6b4c31" stroke-width="3" fill="none"/><rect x="3" y="3" width="94" height="94" rx="9" fill="none" stroke="#00000066" stroke-width="2"/>',
    pipe: d => `<path d="${d}" stroke="#7a5a3a" stroke-width="34"/><path d="${d}" stroke="#1a110c" stroke-width="28"/>`,
    end: () => '',
    water: '#8cc8e6', width: 22,
    tank: '<circle cx="50" cy="50" r="30" fill="#7a5a3a"/><circle cx="50" cy="50" r="27" fill="#1a110c"/>',
    tankIn: 22, ring: '#f8f3e4',
    rock: '<rect x="6" y="6" width="88" height="88" rx="10" fill="#1a110c"/><rect x="18" y="18" width="64" height="64" rx="6" fill="none" stroke="#3a2a1d" stroke-width="4"/>',
  },
  // D: glass tubes laid straight on the felt, no tiles.
  glass: {
    tile: '',
    pipe: d => `<path d="${d}" stroke="#f8f3e4" stroke-width="34" opacity=".85"/><path d="${d}" stroke="#2c6b53" stroke-width="27"/><path d="${d}" stroke="#ffffff" stroke-width="5" opacity=".18"/>`,
    end: () => '',
    water: '#6fb7ea', width: 25,
    tank: '<circle cx="50" cy="50" r="31" fill="#f8f3e4" opacity=".85"/><circle cx="50" cy="50" r="27.5" fill="#2c6b53"/>',
    tankIn: 24, ring: '#f8f3e4',
    rock: '<rect x="8" y="8" width="84" height="84" rx="12" fill="#153f2f"/><rect x="8" y="8" width="84" height="84" rx="12" fill="none" stroke="#0e2c21" stroke-width="3"/>',
  },
};
export const STYLE_IDS = Object.keys(STYLES);

// One square's drawing. kind: 'pipe' (mask), 'tank' (mask is its one opening) or 'rock'.
// water: for each channel index, [side it entered by, fraction filled 0..1]. For a tank,
// water[0] = fraction of the way out; wait = fraction of the countdown still to run.
export function squareSvg({ kind, mask = 0, water = [], wait = 0, style = 'brass' }) {
  const st = STYLES[style] || STYLES.brass;
  if (kind === 'rock') return st.rock;
  let out = st.tile;
  const ends = [N, E, S, W].filter(d => mask & d).map(st.end).join('');
  if (kind === 'tank') {
    const d = channel(0, mask);
    out += `<g fill="none">${st.pipe(d)}</g>${ends}${st.tank}`;
    const w = water[0];
    if (wait > 0) {
      // The countdown: a ring around the tank that empties as the water gets ready.
      const r = 15, len = 2 * Math.PI * r;
      out += `<circle cx="50" cy="50" r="${st.tankIn}" fill="${st.water}" opacity=".35"/>` +
        `<circle cx="50" cy="50" r="${r}" fill="none" stroke="${st.ring}" stroke-width="6" stroke-dasharray="${(len * wait).toFixed(1)} 200" transform="rotate(-90 50 50)" stroke-linecap="round"/>`;
    } else out += `<circle cx="50" cy="50" r="${st.tankIn}" fill="${st.water}"/>`;
    if (w && w[1] > 0) out += `<path d="${d}" fill="none" stroke="${st.water}" stroke-width="${st.width}" pathLength="100" stroke-dasharray="${(w[1] * 100).toFixed(1)} 200"/>`;
    return out;
  }
  const ch = channels(mask);
  // A cross shows the straight-on channel last, so the one with water in it reads on top.
  const order = ch.map((c, i) => i).sort((i, j) => (water[i] ? 1 : 0) - (water[j] ? 1 : 0));
  for (const i of order) {
    const [a, b] = ch[i], w = water[i];
    out += `<g fill="none">${st.pipe(channel(a, b))}</g>`;
    if (w && w[1] > 0) {
      const from = w[0], to = from === a ? b : a;
      out += `<path class="water" d="${channel(from, to)}" fill="none" stroke="${st.water}" stroke-width="${st.width}" pathLength="100" stroke-dasharray="${(w[1] * 100).toFixed(1)} 200"/>`;
    }
  }
  return out + ends;
}
