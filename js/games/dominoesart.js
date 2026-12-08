// Dominoes: how a tile is drawn. A tile lying on its side is 20 by 10, standing it is
// 10 by 20; each is the inside of an SVG with that viewBox. Three looks were drawn for
// Jack to choose from (see LOOKS); he picked ivory with ink spots (2026-12-07).

const INK = '#1c1917', RED = '#a52a21', GRN = '#1e6b4a', NAVY = '#213a5c', IV = '#f8f3e4', BRASS = '#c9a55b', RUST = '#c56c2e', PLUM = '#7c1f2c';

export const LOOKS = {
  ivory: { name: 'Ivory, ink spots', face: IV, edge: '#b8944d', line: '#1c191755', pip: () => INK, pin: BRASS },
  colors: { name: 'Ivory, a color for each number', face: IV, edge: '#b8944d', line: '#1c191755', pip: n => [INK, NAVY, GRN, RED, RUST, PLUM, '#8a6a1f'][n], pin: BRASS },
  ebony: { name: 'Ebony, ivory spots', face: '#221d1a', edge: '#0c0a09', line: '#f8f3e455', pip: () => IV, pin: BRASS },
};
export const LOOK = 'ivory';

// Where the spots sit in a half, 10 by 10, for a tile lying on its side.
const SPOTS = [[], [[5, 5]], [[2.4, 2.4], [7.6, 7.6]], [[2.4, 2.4], [5, 5], [7.6, 7.6]], [[2.4, 2.4], [7.6, 2.4], [2.4, 7.6], [7.6, 7.6]],
  [[2.4, 2.4], [7.6, 2.4], [5, 5], [2.4, 7.6], [7.6, 7.6]], [[2.4, 2.2], [7.6, 2.2], [2.4, 5], [7.6, 5], [2.4, 7.8], [7.6, 7.8]]];

const body = (L, w, h) =>
  `<rect x=".3" y=".9" width="${w - 0.6}" height="${h - 0.9}" rx="1.5" fill="${L.edge}"/><rect x=".3" y=".2" width="${w - 0.6}" height="${h - 0.9}" rx="1.5" fill="${L.face}"/>`;

// A tile face. `a` is the left half (or the top half when it stands).
export function face(a, b, { stands = false, look = LOOK } = {}) {
  const L = LOOKS[look] || LOOKS[LOOK];
  const half = (n, d) => SPOTS[n].map(([x, y]) => {
    // standing, the half is turned a quarter: three across becomes three down
    const [px, py] = stands ? [10 - y, x + d] : [x + d, y];
    return `<circle cx="${px}" cy="${py}" r="1.05" fill="${L.pip(n)}"/>`;
  }).join('');
  const mid = stands ? `<path d="M1.6 10H8.4" stroke="${L.line}" stroke-width=".35"/>` : `<path d="M10 1.6V8.4" stroke="${L.line}" stroke-width=".35"/>`;
  const pin = `<circle cx="${stands ? 5 : 10}" cy="${stands ? 10 : 5}" r=".75" fill="${L.pin}"/>`;
  return body(L, stands ? 10 : 20, stands ? 20 : 10) + `<g transform="translate(0 -.25)">${mid}${half(a, 0)}${half(b, 10)}${pin}</g>`;
}

// The back of a tile: plain, with a fine brass line.
export function back({ stands = false, look = LOOK } = {}) {
  const L = LOOKS[look] || LOOKS[LOOK];
  const w = stands ? 10 : 20, h = stands ? 20 : 10;
  return body(L, w, h) + `<rect x="1.6" y="1.4" width="${w - 3.2}" height="${h - 3.3}" rx=".8" fill="none" stroke="${L.pin}" stroke-width=".4"/>`;
}

export const tileSvg = (inner, stands) => `<svg viewBox="0 0 ${stands ? '10 20' : '20 10'}" aria-hidden="true">${inner}</svg>`;

// The line folded to fit a width. The first tile played sits in the middle; the line
// grows right from it and folds downward, and grows left from it and folds upward, so a
// tile never moves once it is down. Sizes are in half-tiles: a tile is 2 by 1.
//   line   [[left, right], ...] as the rules keep it
//   start  where in the line the first tile played sits
//   half   how many half-tiles fit from the middle to either edge
// Returns one box per tile, in line order: { x, y, w, h, stands, a, b } with a the left
// or top half.
export function fold(line, start, half) {
  const out = new Array(line.length);
  if (!line.length) return out;
  const first = line[start], dbl = first[0] === first[1];
  out[start] = dbl ? { x: -0.5, y: -0.5, w: 1, h: 2, stands: true, a: first[0], b: first[1] } : { x: -1, y: 0, w: 2, h: 1, stands: false, a: first[0], b: first[1] };
  const arm = (from, stepI, dir0, v) => {
    let x = dir0 * (dbl ? 0.5 : 1), y = 0, dir = dir0, turned = false;
    for (let i = from; i >= 0 && i < line.length; i += stepI) {
      // near is the half that joins the line, far is the new open end
      const [l, r] = line[i], near = stepI > 0 ? l : r, far = stepI > 0 ? r : l;
      const isDbl = l === r, len = isDbl && !turned ? 1 : 2;
      const room = dir > 0 ? half - 1 - x : x - (-half + 1);
      if (room < len) {
        // no room: stand the tile at the end of the row and run the next row back under it
        const bx = dir > 0 ? x : x - 1;
        out[i] = { x: bx, y: v > 0 ? y : y - 1, w: 1, h: 2, stands: true, a: v > 0 ? near : far, b: v > 0 ? far : near };
        y += 2 * v; x = dir > 0 ? bx + 1 : bx; dir = -dir; turned = true;
        continue;
      }
      if (isDbl && !turned) out[i] = { x: dir > 0 ? x : x - 1, y: y - 0.5, w: 1, h: 2, stands: true, a: l, b: r };
      else out[i] = { x: dir > 0 ? x : x - 2, y, w: 2, h: 1, stands: false, a: dir > 0 ? near : far, b: dir > 0 ? far : near };
      x += dir * len; turned = false;
    }
  };
  arm(start + 1, 1, 1, 1);
  arm(start - 1, -1, -1, -1);
  return out;
}

// The folded line at the largest tile size that fits a board w by h (in px). Returns the
// boxes in px from the board's top left, and u, the size of a half-tile.
export function fit(line, start, w, h, { max = 30, min = 12 } = {}) {
  for (let u = max; ; u--) {
    const boxes = fold(line, start, Math.max(3, Math.floor(w / (2 * u))));
    if (!boxes.length) return { u, boxes };
    const x0 = Math.min(...boxes.map(b => b.x)), x1 = Math.max(...boxes.map(b => b.x + b.w));
    const y0 = Math.min(...boxes.map(b => b.y)), y1 = Math.max(...boxes.map(b => b.y + b.h));
    if (((y1 - y0) * u <= h && (x1 - x0) * u <= w) || u <= min) {
      const dx = w / 2 - ((x0 + x1) / 2) * u, dy = h / 2 - ((y0 + y1) / 2) * u;
      return { u, boxes: boxes.map(b => ({ ...b, x: b.x * u + dx, y: b.y * u + dy, w: b.w * u, h: b.h * u })) };
    }
  }
}
