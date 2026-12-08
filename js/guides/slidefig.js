// Sliding blocks figures for How to play and the guide: the yard with its gap, and blocks
// that slide by the game's own rules. A slide that is blocked throws as the figure is built.
//
//   blocks  { name: [row, column, length, 'across' | 'upright'] }, the red block first
//   script  steps, each { say, ... } with at most one of:
//             slide: [name, to]     a finger presses the block and it slides to that column (across) or row (upright)
//             out: true             the red block slides out through the gap (its way must be clear)
//           and any of: ring, ok, bad: [names]

import { SIZE, EXIT_ROW, grid, reach } from '../solve/slide.js';

const C = 20, PAD = 4;
const WOOD = ['#d0a36c', '#b98850', '#6f4a28'], RED = ['#bd4a3a', '#a33427', '#6b2018'];
function art(len, across, red) {
  const w = (across ? len : 1) * C - 1.6, h = (across ? 1 : len) * C - 1.6, [hi, lo, under] = red ? RED : WOOD;
  const id = (red ? 'r' : 'w') + (across ? 'a' : 'u');
  let grain = '';
  for (let k = 5; k < (across ? w : h) - 2; k += 5) grain += across ? `M${-w / 2 + k} ${-h / 2 + 2}v${h - 4}` : `M${-w / 2 + 2} ${-h / 2 + k}h${w - 4}`;
  return `<defs><linearGradient id="sbf-${id}" x1="0" y1="0" x2="${across ? 0 : 1}" y2="${across ? 1 : 0}"><stop offset="0" stop-color="${hi}"/><stop offset="1" stop-color="${lo}"/></linearGradient></defs>`
    + `<rect x="${-w / 2}" y="${-h / 2 + 1}" width="${w}" height="${h}" rx="2.4" fill="${under}"/>`
    + `<rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h - 0.6}" rx="2.4" fill="url(#sbf-${id})"/>`
    + `<path d="${grain}" stroke="${under}" stroke-opacity=".14" stroke-width=".7" fill="none"/>`;
}
const YARD = SIZE * C;
const ground = `<rect x="${-PAD}" y="${-PAD}" width="${YARD + PAD * 2}" height="${YARD + PAD * 2}" rx="5" fill="#3d2b1e" stroke="#c9a55b" stroke-opacity=".56" stroke-width=".6"/>`
  + `<rect x="${YARD - 1}" y="${EXIT_ROW * C + 1}" width="${PAD + 9}" height="${C - 2}" rx="3" fill="#33241a" stroke="#c9a55b" stroke-opacity=".5" stroke-width=".5"/>`
  + `<rect width="${YARD}" height="${YARD}" rx="2" fill="#33241a"/>`
  + Array.from({ length: (SIZE - 1) * (SIZE - 1) }, (_, i) => `<circle cx="${(i % (SIZE - 1) + 1) * C}" cy="${(((i / (SIZE - 1)) | 0) + 1) * C}" r=".9" fill="#0000004d"/>`).join('')
  + `<path d="M${YARD + 5} ${EXIT_ROW * C + 6}l4 4-4 4" fill="none" stroke="#c9a55b" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>`;

export function sbFig({ blocks, script, mode = 'play', alt, start, still, stepMs }) {
  const names = Object.keys(blocks);
  const B = names.map(k => { const [r, c, len, way] = blocks[k]; return { r, c, len, h: way === 'across' }; });
  if (!B[0].h || B[0].r !== EXIT_ROW || B[0].len !== 2) throw new Error('The first block must be the red one, lying across on the gap row');
  const pos = B.map(b => (b.h ? b.c : b.r));
  if (!grid(B, pos)) throw new Error('Blocks overlap or stick out of the yard');
  const center = i => { const b = B[i]; return b.h ? [(pos[i] + b.len / 2) * C, (b.r + 0.5) * C] : [(b.c + 0.5) * C, (pos[i] + b.len / 2) * C]; };
  const items = {}, steps = [];
  names.forEach((k, i) => { const b = B[i]; items[k] = { svg: art(b.len, b.h, i === 0), at: center(i), box: [(b.h ? b.len : 1) * C + 1.5, (b.h ? 1 : b.len) * C + 1.5] }; });
  for (const s of script) {
    const st = { say: s.say, ring: s.ring, ok: s.ok, bad: s.bad, set: {} };
    if (s.slide) {
      const [k, to] = s.slide, i = names.indexOf(k);
      if (i < 0) throw new Error('No block ' + k);
      const [lo, hi] = reach(B, pos, i);
      if (to < lo || to > hi || to === pos[i]) throw new Error(`${k} can't slide to ${to}`);
      st.tap = center(i); st.tapQuiet = true;
      pos[i] = to;
      st.set[k] = { at: center(i) };
    }
    if (s.out) {
      if (reach(B, pos, 0)[1] !== SIZE - 2) throw new Error('The red block is not free to leave');
      st.tap = center(0); st.tapQuiet = true;
      pos[0] = SIZE - 2;
      st.set[names[0]] = { at: [YARD + 2.5 * C, (EXIT_ROW + 0.5) * C], hide: true };
    }
    steps.push(st);
  }
  return { kind: 'scene', mode, alt, start, still, stepMs, view: [-PAD - 3, -PAD - 3, YARD + PAD * 2 + 20, YARD + PAD * 2 + 6], maxW: 250, tapR: 6, ground, items, steps, end: { pos: pos.slice() } };
}
