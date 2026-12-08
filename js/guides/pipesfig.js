// Pipes figures for How to play and the guide: a few squares of the board with the tank,
// and the row of pieces to come above it. The water is run by the game's own rule: it
// goes on only into a pipe that opens toward it, and a step that says otherwise throws.
//
//   cols, rows   the size of the piece of board shown
//   tank         [square, side it opens on]  (squares count from 0, left to right, top to bottom)
//   rocks        [squares]
//   pipes        { square: piece }   pipes already laid
//   queue        pieces to come, next first. A piece is its open sides: 'EW', 'NS', 'NE', 'ES', 'SW', 'NW', '+'
//   script       steps, each { say, ... } with at most one of:
//                  lay: square       a finger taps the square and the next piece goes there (empty, or a dry pipe)
//                  flow: n           the water runs on through n pipes
//                  spill: true       the water reaches an open end and runs out
//                and any of: ring, ok, bad: [squares or 'next']

import { N, E, S, W, channels, squareSvg } from '../games/pipesart.js';

const C = 22, QY = -19, MASK = { N, E, S, W };
const mask = p => (p === '+' ? 15 : [...p].reduce((m, ch) => m | MASK[ch], 0));
const opp = d => (d <= 2 ? d << 2 : d >> 2);
const draw = (o, size = C) => `<g transform="translate(${-size / 2} ${-size / 2}) scale(${size / 100})">${squareSvg(o)}</g>`;

export function pipesFig({ cols, rows, tank, rocks = [], pipes = {}, queue = [], script, mode = 'play', alt, start, still, stepMs, maxW }) {
  const at = i => [(i % cols + 0.5) * C, (((i / cols) | 0) + 0.5) * C];
  const step = (i, d) => {
    const r = ((i / cols) | 0) + (d === N ? -1 : d === S ? 1 : 0), c = i % cols + (d === E ? 1 : d === W ? -1 : 0);
    return r < 0 || r >= rows || c < 0 || c >= cols ? -1 : r * cols + c;
  };
  // What lies on each square: { name, m, w: water in each channel }.
  const G = new Array(cols * rows).fill(null);
  const items = {}, steps = [];
  const art = x => draw({ kind: 'pipe', mask: x.m, water: x.w });
  items.tank = { svg: draw({ kind: 'tank', mask: MASK[tank[1]], water: [] }), at: at(tank[0]), box: [C, C] };
  rocks.forEach((i, k) => { items['rock' + k] = { svg: draw({ kind: 'rock' }), at: at(i), box: [C, C] }; G[i] = { rock: true }; });
  G[tank[0]] = { tank: true };
  let made = 0;
  const piece = m => ({ name: 'p' + made++, m, w: m === 15 ? [null, null] : [null] });
  for (const [i, p] of Object.entries(pipes)) { const x = piece(mask(p)); G[i] = x; items[x.name] = { svg: art(x), at: at(+i), box: [C, C] }; }
  // The row of pieces to come: the next one bigger, at the left, as in the game.
  const Q = queue.map(p => piece(mask(p)));
  const qx = k => (k === 0 ? 8 : 8 + 9 + 3 + (k - 1) * 15 + 6.5);
  const qAt = k => [qx(k), QY + (k === 0 ? 0 : 1.5)];
  const qArt = (x, k) => draw({ kind: 'pipe', mask: x.m }, k === 0 ? 16 : 12);
  Q.forEach((x, k) => { items[x.name] = { svg: qArt(x, k), at: qAt(k), box: k === 0 ? [17.5, 17.5] : [13, 13] }; });
  // The water's front: the square it is in and the side it will leave by.
  let head = { i: tank[0], out: MASK[tank[1]] }, spilt = false;
  const run = set => {
    const j = step(head.i, head.out), y = j < 0 ? null : G[j], from = opp(head.out);
    const ch = y && y.m && (y.m & from) ? (y.m === 15 ? (from & (E | W) ? 0 : 1) : 0) : -1;
    if (ch < 0 || y.w[ch]) return false;
    y.w[ch] = [from, 1];
    const [a, b] = channels(y.m)[ch];
    head = { i: j, out: a === from ? b : a };
    set[y.name] = { svg: art(y) };
    return true;
  };
  const name = k => (k === 'next' ? Q[0].name : G[k] && G[k].name ? G[k].name : G[k] && G[k].tank ? 'tank' : null);
  const names = list => (list || []).map(k => { const n = name(k); if (!n) throw new Error('Nothing on square ' + k); return n; });
  const puddle = () => { const [x, y] = at(head.i), d = head.out; return `<circle cx="${x + (d === E ? 11 : d === W ? -11 : 0)}" cy="${y + (d === S ? 11 : d === N ? -11 : 0)}" r="4.2" fill="#2f6fae" stroke="#2f6fae" stroke-opacity=".35" stroke-width="3"/>`; };
  for (const s of script) {
    const st = { say: s.say, set: {} };
    if (s.lay != null) {
      const i = s.lay, x = G[i];
      if (!Q.length) throw new Error('No piece left to lay');
      if (x && (!x.m || x.w.some(Boolean) || head.i === i)) throw new Error('A piece can’t go on square ' + i);
      if (x) st.set[x.name] = { hide: true };
      const p = Q.shift();
      G[i] = p;
      st.set[p.name] = { at: at(i), svg: art(p), box: [C, C] };
      Q.forEach((q, k) => { st.set[q.name] = { at: qAt(k), svg: qArt(q, k), box: k === 0 ? [17.5, 17.5] : [13, 13] }; });
      st.tap = at(i); st.tapQuiet = false;
    }
    if (s.flow) {
      if (head.i === tank[0]) st.set.tank = { svg: draw({ kind: 'tank', mask: MASK[tank[1]], water: [[0, 1]] }) };
      for (let k = 0; k < s.flow; k++) if (!run(st.set)) throw new Error('The water can’t run on from square ' + head.i);
    }
    if (s.spill) {
      if (head.i === tank[0]) st.set.tank = { svg: draw({ kind: 'tank', mask: MASK[tank[1]], water: [[0, 1]] }) };
      if (run({})) throw new Error('The water does not spill here: the pipe goes on');
      spilt = true;
    }
    if (spilt) st.marks = puddle();
    st.ring = names(s.ring); st.ok = names(s.ok); st.bad = names(s.bad);
    steps.push(st);
  }
  // The board's empty squares, and the tray the pieces to come lie in.
  let ground = queue.length ? `<rect x="-3" y="${QY - 11}" width="${Math.max(qx(queue.length - 1) + 11, 40)}" height="22" rx="5" fill="#000" fill-opacity=".15"/><rect x="-0.9" y="${QY - 8.9}" width="17.8" height="17.8" rx="3" fill="none" stroke="#c9a55b" stroke-width="1.3"/>` : '';
  for (let i = 0; i < cols * rows; i++) { const [x, y] = at(i); ground += `<rect x="${x - C / 2 + 0.9}" y="${y - C / 2 + 0.9}" width="${C - 1.8}" height="${C - 1.8}" rx="3.2" fill="#000" fill-opacity=".13" stroke="#fff" stroke-opacity=".07" stroke-width=".5"/>`; }
  const top = queue.length ? QY - 13 : -3;
  const view = [-5, top, cols * C + 10, rows * C + 3 - top];
  return { kind: 'scene', mode, alt, start, still, stepMs, view, maxW: maxW || Math.min(300, view[2] * 2.6), tapR: 6, ground, items, steps, end: { head, spilt, left: Q.length } };
}
