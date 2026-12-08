// Mahjong figures for How to play: a few tiles drawn as the game draws them. A tile is
// placed by column, row and layer (x, y, z; halves allowed), and a pair that the rules
// wouldn't let you take throws as the figure is built.
//
//   tiles   { name: { f: face (see mahjongart.js), x, y, z } }
//   script  steps, each { say, ... } with at most one of:
//             pick: name            a finger taps a free tile and it lights up
//             take: [a, b]          a finger taps b, and the pair leaves
//           and any of: ring, ok, bad: [names]

import { faceArt } from '../games/mahjongart.js';
import { kindOf } from '../games/mahjong.js';

const W = 30, H = 40, D = 4;
const body = lit => `<g transform="translate(${-W / 2} ${-H / 2})">`
  + `<rect x="${D}" y="${D}" width="${W}" height="${H}" rx="3.3" fill="#b8944d"/>`
  + `<rect x="${D / 2}" y="${D / 2}" width="${W}" height="${H}" rx="3.3" fill="#d9cfb4"/>`
  + `<rect width="${W}" height="${H}" rx="3.3" fill="${lit ? '#fff3c9' : '#f7f1e1'}" stroke="${lit ? '#b8862d' : '#0000002e'}" stroke-width="${lit ? 1.8 : 0.5}"/>`;
const tile = (f, lit) => `${body(lit)}<g font-family="var(--serif)">${faceArt(f)}</g></g>`;

export function mjFig({ tiles, script, mode = 'play', alt, start, still, stepMs, maxW }) {
  const names = Object.keys(tiles).sort((a, b) => (tiles[a].z || 0) - (tiles[b].z || 0) || tiles[a].y - tiles[b].y || tiles[a].x - tiles[b].x);
  const pos = t => [(t.x + 0.5) * W - (t.z || 0) * D, (t.y + 0.5) * H - (t.z || 0) * D];
  const gone = new Set();
  const here = k => !gone.has(k);
  const free = k => {
    const t = tiles[k], z = t.z || 0;
    const others = names.filter(o => o !== k && here(o)).map(o => tiles[o]);
    if (others.some(o => (o.z || 0) === z + 1 && Math.abs(o.x - t.x) < 1 && Math.abs(o.y - t.y) < 1)) return false;
    const side = d => others.some(o => (o.z || 0) === z && Math.abs(o.y - t.y) < 1 && o.x - t.x === d);
    return !(side(-1) && side(1));
  };
  const items = {}, steps = [];
  for (const k of names) items[k] = { svg: tile(tiles[k].f), at: pos(tiles[k]), box: [W + 3, H + 3] };
  let held = null;
  for (const s of script) {
    const st = { say: s.say, ring: s.ring, ok: s.ok, bad: s.bad, set: {} };
    if (held && !s.take) { st.set[held] = { svg: tile(tiles[held].f) }; held = null; }
    if (s.pick) {
      if (!here(s.pick) || !free(s.pick)) throw new Error(s.pick + ' is not free');
      held = s.pick;
      st.set[held] = { svg: tile(tiles[held].f, true) };
      st.tap = pos(tiles[held]);
    }
    if (s.take) {
      const [a, b] = s.take;
      if (!here(a) || !here(b) || !free(a) || !free(b)) throw new Error(`${a} and ${b} are not both free`);
      if (kindOf(tiles[a].f) !== kindOf(tiles[b].f)) throw new Error(`${a} and ${b} don't match`);
      gone.add(a); gone.add(b); held = null;
      st.set[a] = { hide: true }; st.set[b] = { hide: true };
      st.tap = pos(tiles[b]); st.tapQuiet = true;      // with motion off, no ring is left on the bare table
    }
    for (const k of [...(s.ok || [])]) if (!free(k)) throw new Error(k + ' is shown as free but is not');
    for (const k of [...(s.bad || [])]) if (free(k)) throw new Error(k + ' is shown as stuck but is free');
    steps.push(st);
  }
  const xs = names.map(k => pos(tiles[k])[0]), ys = names.map(k => pos(tiles[k])[1]);
  const x0 = Math.min(...xs) - W / 2 - 8, y0 = Math.min(...ys) - H / 2 - 8;
  const view = [x0, y0, Math.max(...xs) + W / 2 + D + 8 - x0, Math.max(...ys) + H / 2 + D + 8 - y0];
  return { kind: 'scene', mode, alt, start, still, stepMs, view, maxW: maxW || Math.min(320, view[2] * 1.9), tapR: 9, items, steps, end: { left: names.filter(here) } };
}
