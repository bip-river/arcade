// Checkers figures for How to play and the guide: a few squares of the real board, with
// the game's own pieces, moved by the game's own rules. A figure is written as a board
// and a script of moves; every move is checked against the rules as it is built, so a
// figure can never show a move the game would not allow (tests/guides.test.mjs builds
// them all).
//
//   rows    eight lines, top (the far side) first: r red, R red king, w white, W white king
//   crop    [first column, first row from the top, columns, rows] of the board to show
//   turn    'r' (the default) or 'w': who is to move at the start
//   script  steps, each { say, ... } with at most one of:
//             tap: 'c3'          a finger taps the piece; dots show where it can go
//             go: 'c3 e5 c7'     a legal move, one picture per hop (say may be a list, one per hop)
//             reset: rows        a new board (the old pieces fade out, the new ones in)
//           and any of: ring, ok, bad: 'c3 d4' to circle pieces; dots: 'c3' to show where
//           those pieces can go; cross: 'e1' to mark squares; turn: 'r' | 'w' to hand the move over
// Squares are named as on a printed board: columns a to h from the left, rows 1 to 8 from
// your side up.

import { moves, play, clone } from '../solve/checkers.js';
import { boardSvg, pieceSvg, LOOKS, LOOK, KING } from '../games/checkersart.js';

const Q = 100;
export const sq = n => {
  const c = n.charCodeAt(0) - 97, row = +n.slice(1);
  if (!(c >= 0 && c < 8 && row >= 1 && row <= 8) || (8 - row + c) % 2 === 0) throw new Error('Not a dark square: ' + n);
  return (8 - row) * 8 + c;
};
const list = t => (t ? t.trim().split(/\s+/).map(sq) : []);
const center = i => [(i & 7) * Q + 50, (i >> 3) * Q + 50];
const GLYPH = { '.': 0, r: 1, R: 2, w: -1, W: -2 };
const parse = rows => {
  if (rows.length !== 8 || rows.some(r => r.length !== 8)) throw new Error('A board is eight rows of eight');
  return rows.join('').split('').map(ch => { if (!(ch in GLYPH)) throw new Error('Not a piece: ' + ch); return GLYPH[ch]; });
};
const art = p => `<g transform="translate(-50 -50)">${pieceSvg({ side: p > 0 ? 1 : -1, king: Math.abs(p) === 2 ? KING : false })}</g>`;
const ground = () => boardSvg(new Array(64).fill(0)).replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');
const dot = i => { const [x, y] = center(i); return `<circle cx="${x}" cy="${y}" r="15" fill="#f8f3e4" opacity=".75"/>`; };
const cross = i => { const [x, y] = center(i); return `<path d="M${x - 20} ${y - 20}l40 40m0-40l-40 40" stroke="#f07a66" stroke-width="9" stroke-linecap="round"/>`; };
export const SIDES = LOOKS[LOOK].sides;

export function ckFig({ rows, crop = [0, 0, 8, 8], turn = 'r', script, mode = 'play', alt, start, stepMs }) {
  const items = {}, steps = [];
  let S, on = new Map(), n = 0;                      // on: square -> item name
  const place = (b, hidden) => {
    const set = {};
    b.forEach((p, i) => {
      if (!p) return;
      const k = 'p' + n++;
      items[k] = { svg: art(p), at: center(i), r: 44, hide: true };
      on.set(i, k);
      set[k] = { hide: hidden };
    });
    return set;
  };
  const begin = (b, who) => { S = { b, turn: who === 'w' ? -1 : 1, forced: true, quiet: 0, ply: 0, seen: {}, over: null }; };
  begin(parse(rows), turn);
  const first = place(S.b, false);
  for (const k in first) items[k].hide = false;

  const named = t => list(t).map(i => { if (!on.has(i)) throw new Error('No piece on ' + t); return on.get(i); });
  const dotsFor = from => moves(S).filter(m => m.from === from).map(m => m.path[0]);
  for (const s of script) {
    const says = Array.isArray(s.say) ? s.say : [s.say];
    const extra = st => {
      st.ring = [...(st.ring || []), ...named(s.ring)]; st.ok = named(s.ok); st.bad = named(s.bad);
      st.marks = (st.marks || '') + list(s.dots).flatMap(dotsFor).map(dot).join('') + list(s.cross).map(cross).join('');
      return st;
    };
    if (s.turn) S.turn = s.turn === 'w' ? -1 : 1;
    if (s.tap) {
      const i = sq(s.tap);
      if (!on.has(i)) throw new Error('No piece to tap on ' + s.tap);
      steps.push(extra({ say: says[0], tap: center(i), marks: dotsFor(i).map(dot).join(''), ring: [on.get(i)] }));
    } else if (s.go) {
      const path = list(s.go);
      const m = moves(S).find(x => x.from === path[0] && x.path.length === path.length - 1 && x.path.every((p, k) => p === path[k + 1]));
      if (!m) throw new Error(`Not a legal move for ${S.turn > 0 ? 'red' : 'white'}: ${s.go}`);
      const k = on.get(m.from);
      m.path.forEach((to, h) => {
        const set = { [k]: { at: center(to) } };
        if (m.caps[h] != null) set[on.get(m.caps[h])] = { hide: true };
        if (m.crown && h === m.path.length - 1) set[k].svg = art(S.b[m.from] * 2);
        steps.push(extra({ say: says[Math.min(h, says.length - 1)], set }));
      });
      for (const c of m.caps) on.delete(c);
      on.delete(m.from);
      on.set(m.path[m.path.length - 1], k);
      S = play(clone(S), m);
    } else if (s.reset) {
      const set = {};
      for (const k of on.values()) set[k] = { hide: true };
      on = new Map();
      begin(parse(s.reset), s.turn || 'r');
      Object.assign(set, place(S.b, false));
      steps.push(extra({ say: says[0], set }));
    } else steps.push(extra({ say: says[0] }));
  }

  const [c0, r0, cols, nrows] = crop;
  const x0 = c0 ? c0 * Q : -14, y0 = r0 ? r0 * Q : -14;
  const x1 = c0 + cols >= 8 ? 814 : (c0 + cols) * Q, y1 = r0 + nrows >= 8 ? 814 : (r0 + nrows) * Q;
  return {
    kind: 'scene', mode, alt, start, stepMs, view: [x0, y0, x1 - x0, y1 - y0], ground: ground(), items, steps,
    maxW: Math.round(Math.min(320, 230 * (x1 - x0) / (y1 - y0))), tapR: 30,
    end: S,                                           // how the board stands after the script (for tests)
  };
}

// A board written as the pieces on it, such as 'r b2 f2, w c3 e5': a letter for the
// piece (as in rows), then the squares it stands on.
export function board(text) {
  const b = new Array(64).fill('.');
  for (const part of text.split(',')) {
    const [p, ...at] = part.trim().split(/\s+/);
    if (!(p in GLYPH) || p === '.') throw new Error('Not a piece: ' + p);
    for (const n of at) b[sq(n)] = p;
  }
  return Array.from({ length: 8 }, (_, r) => b.slice(r * 8, r * 8 + 8).join(''));
}
