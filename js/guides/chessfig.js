// Chess figures for How to play and the guide: a few squares of the real board with the
// game's own pieces, moved by the game's own rules. Every move is checked against the
// rules as the figure is built (an illegal one throws), so a picture can't show a move
// the game would not allow; tests/guides.test.mjs builds them all.
//
//   fen     the position, as chess books write it (whose move it is, castling and all)
//   crop    [first file, first rank from the top, files, ranks] to show; the whole board by default
//   script  steps, each { say, ... } with at most one of:
//             tap: 'e2'          a finger taps the piece; dots show where it can go
//             go: 'e2 e4'        a legal move (castling moves its rook too; a pawn on the last row becomes a queen)
//             reset: fen         a new position (the old pieces fade out, the new ones in)
//           and any of: ring, ok, bad: 'e1 e8' to circle pieces; dots: 'd4' for where those
//           pieces can go; arrows: 'c7-e8 c7-a8'; text: { e4: '9' } words on squares;
//           text sits in the middle of an empty square; glow: 'd4 e4 d5 e5' to light squares
// White is at the bottom, as in the game when you play white.

import { Position, sqOf, findMove, from, to, kind, CASTLE_K, CASTLE_Q, EP, PAWN, KING, WHITE } from '../games/chessrules.js';
import { pieceSvg, STYLES } from '../games/chessart.js';

const STYLE = 'wood';                                          // the game's (chess.js STYLE)
const Q = 100;
const ST = STYLES[STYLE];
const DEFS = '<defs>' +
  '<linearGradient id="ch-wood-w" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#fbf3df"/><stop offset=".45" stop-color="#f3e6c4"/><stop offset="1" stop-color="#cdb685"/></linearGradient>' +
  '<linearGradient id="ch-wood-b" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#6a4630"/><stop offset=".4" stop-color="#4a2f20"/><stop offset="1" stop-color="#2a1a12"/></linearGradient>' +
  '<marker id="ch-fig-tip" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="3.2" markerHeight="3.2" orient="auto"><path d="M0 0L10 5 0 10z" fill="#a52a21"/></marker></defs>';
const xy = sq => [(sq & 7) * Q + 50, (7 - (sq >> 4)) * Q + 50];
const ok = n => { if (!/^[a-h][1-8]$/.test(n)) throw new Error('Not a square: ' + n); return sqOf(n); };
const list = t => (t ? t.trim().split(/\s+/).map(ok) : []);
const art = pc => `<g transform="translate(-50 -50)">${pieceSvg(pc & 7, pc >> 3, STYLE)}</g>`;
const ground = () => {
  let s = DEFS + `<rect x="-14" y="-14" width="828" height="828" rx="14" fill="${ST.frame}"/>`;
  for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) s += `<rect x="${f * Q}" y="${r * Q}" width="${Q}" height="${Q}" fill="${(r + f) % 2 ? ST.dark : ST.light}"/>`;
  return s;
};
const dot = sq => { const [x, y] = xy(sq); return `<circle cx="${x}" cy="${y}" r="15" fill="#1c1917" opacity=".38"/>`; };
const glow = sq => { const [x, y] = xy(sq); return `<rect x="${x - 50}" y="${y - 50}" width="100" height="100" fill="#f3d98a" opacity=".55"/>`; };
const arrow = t => {
  const [a, b] = t.split('-').map(ok), [x1, y1] = xy(a), [x2, y2] = xy(b), len = Math.hypot(x2 - x1, y2 - y1);
  const ux = (x2 - x1) / len, uy = (y2 - y1) / len;
  return `<path d="M${x1 + ux * 28} ${y1 + uy * 28}L${x2 - ux * 34} ${y2 - uy * 34}" stroke="#a52a21" stroke-width="12" stroke-linecap="round" marker-end="url(#ch-fig-tip)" opacity=".85"/>`;
};
const label = (sq, t) => { const [x, y] = xy(sq); return `<text x="${x}" y="${y + 18}" text-anchor="middle" font-size="52" font-weight="700" fill="#fdfaf0" stroke="#1c1917" stroke-width="8" paint-order="stroke">${t}</text>`; };

export function chFig({ fen, crop = [0, 0, 8, 8], script, mode = 'play', alt, start, still, stepMs }) {
  const items = {}, steps = [];
  let pos, on = new Map(), n = 0;
  const place = () => {
    const set = {};
    for (let sq = 0; sq < 128; sq++) {
      if (sq & 0x88 || !pos.b[sq]) continue;
      const k = 'p' + n++;
      items[k] = { svg: art(pos.b[sq]), at: xy(sq), r: 46, hide: true };
      on.set(sq, k);
      set[k] = { hide: false };
    }
    return set;
  };
  pos = new Position(fen);
  for (const k of Object.keys(place())) items[k].hide = false;

  const named = t => list(t).map(sq => { if (!on.has(sq)) throw new Error('No piece on ' + t); return on.get(sq); });
  const dotsFor = sq => pos.legal().filter(m => from(m) === sq).map(to);
  for (const s of script) {
    const says = Array.isArray(s.say) ? s.say : [s.say];
    const st = { say: says[0], set: {} };
    let marks = list(s.glow).map(glow).join('');
    if (s.tap) {
      const sq = ok(s.tap);
      if (!on.has(sq)) throw new Error('No piece to tap on ' + s.tap);
      st.tap = xy(sq);
      st.ring = [on.get(sq)];
      marks += dotsFor(sq).map(dot).join('');
    } else if (s.go) {
      const [a, b] = list(s.go), m = findMove(pos, a, b);
      if (!m) throw new Error('Not a legal move: ' + s.go);
      const k = on.get(a);
      st.set[k] = { at: xy(b) };
      if (on.has(b)) st.set[on.get(b)] = { hide: true };
      if (kind(m) === EP) { const s2 = b + (pos.turn === WHITE ? -16 : 16); st.set[on.get(s2)] = { hide: true }; on.delete(s2); }
      if (kind(m) === CASTLE_K || kind(m) === CASTLE_Q) {
        const rf = kind(m) === CASTLE_K ? b + 1 : b - 2, rt = kind(m) === CASTLE_K ? b - 1 : b + 1;
        st.set[on.get(rf)] = { at: xy(rt) };
        on.set(rt, on.get(rf)); on.delete(rf);
      }
      const was = pos.b[a];
      pos.make(m);
      if (pos.b[b] !== was) st.set[k].svg = art(pos.b[b]);   // a pawn made a queen
      on.delete(a); on.set(b, k);
    } else if (s.reset) {
      for (const k of on.values()) st.set[k] = { hide: true };
      on = new Map();
      pos = new Position(s.reset);
      Object.assign(st.set, place());
    }
    marks += list(s.dots).flatMap(dotsFor).map(dot).join('');
    marks += (s.arrows ? s.arrows.trim().split(/\s+/) : []).map(arrow).join('');
    for (const [sq, t] of Object.entries(s.text || {})) marks += label(ok(sq), t);
    st.marks = marks;
    st.ring = [...(st.ring || []), ...named(s.ring)];
    st.ok = named(s.ok); st.bad = named(s.bad);
    steps.push(st);
  }
  const [f0, r0, files, ranks] = crop;
  const x0 = f0 ? f0 * Q : -14, y0 = r0 ? r0 * Q : -14;
  const x1 = f0 + files >= 8 ? 814 : (f0 + files) * Q, y1 = r0 + ranks >= 8 ? 814 : (r0 + ranks) * Q;
  return {
    kind: 'scene', mode, alt, start, still, stepMs, view: [x0, y0, x1 - x0, y1 - y0], ground: ground(), items, steps,
    maxW: files === 8 && ranks === 8 ? 310 : Math.round(Math.min(320, 240 * (x1 - x0) / (y1 - y0))), tapR: 32,   // a whole board as wide as fits
    end: pos,                                                  // the position after the script (for tests)
  };
}
export { PAWN, KING };
