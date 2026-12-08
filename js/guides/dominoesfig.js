// Dominoes figures for How to play and the guide: the line across the middle, your tiles
// standing below it, and the other player's above (face down, or face up when a hand is
// scored). A play that doesn't match an end throws as the figure is built.
//
//   line    tiles already down, left to right, such as '6-6 6-4' (each written the way it lies)
//   hand    your tiles, such as '4-2 3-1'
//   opp     the other player's: a count of face-down tiles, or tiles to show
//   script  steps, each { say, ... } with at most one of:
//             play: '4-2', end: 'L' | 'R' (R by default)   a finger taps your tile and it joins the line
//             theirs: '5-4', end                           the other player plays a tile
//             draw: '6-3'                                  you draw a tile;  oppDraw: true, they draw one
//           and any of: ring, ok, bad: '4-2 3-1' to circle tiles; ends: true to circle the
//           two open ends; note: words set beside the line

import { face, back } from '../games/dominoesart.js';

const W = 124, ROW = { opp: 13, line: 40, hand: 67 };
const parse = t => (t ? t.trim().split(/\s+/).map(x => x.split('-').map(Number)) : []);
const id = ([a, b]) => 't' + Math.min(a, b) + Math.max(a, b);
const lying = (a, b) => `<g transform="translate(-10 -5)">${face(a, b)}</g>`;
const standing = (a, b) => `<g transform="translate(-5 -10)">${face(a, b, { stands: true })}</g>`;
const hidden = `<g transform="translate(-5 -10)">${back({ stands: true })}</g>`;

export function domFig({ line = '', hand = '', opp = 0, script, mode = 'play', alt, start, still, stepMs }) {
  const items = {}, steps = [];
  let L = parse(line), H = parse(hand), O = typeof opp === 'number' ? Array.from({ length: opp }, (_, i) => 'b' + i) : parse(opp), backs = typeof opp === 'number' ? opp : 0;
  // Where everything sits now: the line centered, doubles standing across it.
  const layout = () => {
    const set = {};
    const widths = L.map(([a, b]) => (a === b ? 10.6 : 20.6));
    let x = (W - widths.reduce((s, w) => s + w, 0)) / 2;
    L.forEach((t, i) => {
      set[id(t)] = { at: [x + widths[i] / 2, ROW.line], svg: t[0] === t[1] ? standing(t[0], t[1]) : lying(t[0], t[1]), box: t[0] === t[1] ? [11.6, 21.6] : [21.6, 11.6], hide: false };
      x += widths[i];
    });
    const row = (list, y, art) => list.forEach((t, i) => {
      set[typeof t === 'string' ? t : id(t)] = { at: [(W - list.length * 12) / 2 + i * 12 + 6, y], svg: art(t), box: [11.6, 21.6], hide: false };
    });
    row(H, ROW.hand, t => standing(t[0], t[1]));
    row(O, ROW.opp, t => (typeof t === 'string' ? hidden : standing(t[0], t[1])));
    return set;
  };
  let top = O.length ? 0 : L.length ? 26 : 54;        // rows never used are left out of the picture
  const first = layout();
  for (const k in first) items[k] = { ...first[k], r: 0 };
  const need = (k, at, svg) => { if (!items[k]) items[k] = { at, svg, hide: true, r: 0 }; };
  const take = (list, t, who) => {
    const i = list.findIndex(u => typeof u !== 'string' && id(u) === id(t));
    if (i < 0) throw new Error(`${who} has no ${t.join('-')}`);
    list.splice(i, 1);
  };
  const join = (t, end = 'R') => {
    if (!L.length) { L.push(t); return; }
    const open = end === 'L' ? L[0][0] : L[L.length - 1][1];
    if (!t.includes(open)) throw new Error(`${t.join('-')} doesn't fit the ${open} end`);
    const other = t[0] === open ? t[1] : t[0];
    if (end === 'L') L.unshift([other, open]); else L.push([open, other]);
  };
  for (const s of script) {
    const st = { say: s.say };
    let tapAt = null;
    if (s.play) { const t = parse(s.play)[0]; tapAt = items[id(t)] && layout()[id(t)].at; take(H, t, 'Your hand'); join(t, s.end); }
    if (s.theirs) {
      const t = parse(s.theirs)[0];
      if (backs) { const b = O.findIndex(u => typeof u === 'string'); const k = O[b]; O.splice(b, 1); backs--; need(id(t), [W / 2, ROW.opp], standing(t[0], t[1])); st.gone = k; } else take(O, t, 'The other hand');
      join(t, s.end);
    }
    if (s.draw) { const t = parse(s.draw)[0]; need(id(t), [W - 8, ROW.line], hidden); H.push(t); }
    if (s.oppDraw) { const k = 'b' + Object.keys(items).filter(x => x[0] === 'b').length + 'x' + steps.length; need(k, [W - 8, ROW.line], hidden); O.push(k); backs++; }
    st.set = layout();
    top = Math.min(top, O.length ? 0 : L.length ? 26 : 54);
    if (st.gone) { st.set[st.gone] = { hide: true }; delete st.gone; }
    if (tapAt) st.tap = tapAt;
    const names = t => parse(t).map(id);
    st.ring = names(s.ring); st.ok = names(s.ok); st.bad = names(s.bad);
    let marks = '';
    if (s.ends && L.length) {
      const a = st.set[id(L[0])], b = st.set[id(L[L.length - 1])];
      const off = t => (t[0] === t[1] ? 0 : 5);
      marks += `<circle cx="${a.at[0] - off(L[0])}" cy="${ROW.line}" r="7.5" fill="none" stroke="#c9a55b" stroke-width="1.4"/>`;
      marks += `<circle cx="${b.at[0] + off(L[L.length - 1])}" cy="${ROW.line}" r="7.5" fill="none" stroke="#c9a55b" stroke-width="1.4"/>`;
    }
    if (s.note) marks += `<text x="${W / 2}" y="${ROW.line + 17.5}" text-anchor="middle" font-size="7" font-weight="700" fill="#f8f3e4">${s.note}</text>`;
    st.marks = marks;
    steps.push(st);
  }
  return { kind: 'scene', mode, alt, start, still, stepMs, view: [0, top, W, 80 - top], ground: '', items, steps, maxW: 320, tapR: 6, end: { line: L, hand: H, opp: O } };
}
