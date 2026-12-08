// Makes the ladder of Sliding blocks levels (js/games/slidelevels.js), in two steps:
//   node tools/deals/slide-levels.mjs search <seed> <climbs>  > found-<seed>.txt   (run several, any seeds)
//   cat found-*.txt | node tools/deals/slide-levels.mjs ladder [most levels]  > js/games/slidelevels.js
// The ladder shipped was made from seeds 1 to 4, 400 climbs each.
// Blocks are laid at random; every position reachable from that layout is charted, and
// the level is the position farthest from a way out. One level is kept per layout, so
// no two levels are the same puzzle part-solved. The ladder then takes levels evenly
// from the easiest to the hardest found. Seeded, so a run can be repeated.
import { chart, writeLevel, startOf, keyOf } from '../../js/solve/slide.js';
import { mulberry32 } from '../../js/core/util.js';

import { readFileSync } from 'node:fs';
const MODE = process.argv[2], LIMIT = 30000;
const WANT = MODE === 'ladder' ? +process.argv[3] || 2000 : 0, CLIMBS = MODE === 'search' ? +process.argv[4] || 1000 : 0;
if (MODE !== 'search' && MODE !== 'ladder') { console.error('search <seed> <climbs>, or ladder [most levels]'); process.exit(1); }
const rnd = mulberry32(20261207 + (+process.argv[3] || 0)), pick = n => Math.floor(rnd() * n);
const found = new Map();   // moves -> [{ text, size, n }]
const seenStart = new Set();
let tried = 0;

const squares = b => { const at = []; for (let i = 0; i < b.len; i++) at.push(b.h ? b.r * 6 + b.c + i : (b.r + i) * 6 + b.c); return at; };
// Adds one block at random where there is room; false if a few tries find none.
function addBlock(blocks) {
  const g = new Uint8Array(36);
  for (const b of blocks) for (const x of squares(b)) g[x] = 1;
  for (let k = 0; k < 40; k++) {
    const h = rnd() < 0.45, len = rnd() < 0.7 ? 2 : 3, r = pick(h ? 6 : 7 - len), c = pick(h ? 7 - len : 6);
    if (h && r === 2) continue;      // a second block across on the red row could never leave it
    const b = { r, c, len, h };
    if (squares(b).some(x => g[x])) continue;
    blocks.push(b);
    return true;
  }
  return false;
}
function keep(blocks, ch) {
  if (blocks.length < Math.min(10, 3 + ch.far / 3)) return;   // a long level in a near-empty yard is dull
  const text = writeLevel(blocks, ch.farPos);
  if (seenStart.has(text)) return;
  seenStart.add(text);
  if (!found.has(ch.far)) found.set(ch.far, []);
  found.get(ch.far).push({ text, size: ch.size, n: blocks.length });
}
// A climb: start from a random yard, then change a block at a time, keeping a change
// when the level gets no shorter. A level is kept at the start and each time the climb
// has gained four moves, so the levels kept from one climb differ by several blocks.
for (let climb = 0; climb < CLIMBS; climb++) {
  let blocks = [{ r: 2, c: pick(3), len: 2, h: true }];
  const want = 3 + pick(10);
  for (let k = 0; k < 30 && blocks.length < want; k++) addBlock(blocks);
  let ch = chart(blocks, startOf(blocks), LIMIT);
  tried++;
  if (!ch || ch.far < 3) continue;
  keep(blocks, ch);
  if (rnd() < 0.35) continue;        // plain random yards make the easy end of the ladder
  let last = ch.far;
  for (let step = 0, idle = 0; idle < 60 && step < 600 ; step++) {
    const next = blocks.map(b => ({ ...b })), way = rnd();
    if (way < 0.35 && next.length > 4) next.splice(1 + pick(next.length - 1), 1);
    if (way > 0.2 && next.length < 14) addBlock(next);
    if (way > 0.85 && next.length > 5) next.splice(1 + pick(next.length - 1), 1);
    const c2 = chart(next, startOf(next), LIMIT);
    tried++;
    if (!c2 || c2.far < ch.far) { idle++; continue; }
    if (c2.far > ch.far) idle = 0; else idle++;
    blocks = next; ch = c2;
    if (ch.far >= last + 4) { keep(blocks, ch); last = ch.far; }
  }
  if (ch.far > last) keep(blocks, ch);
}
if (MODE === 'search') {
  for (const [d, list] of found) for (const o of list) console.log(d, o.size, o.text);
  console.error(`seed ${process.argv[3]}: ${tried} yards charted, ${seenStart.size} levels kept`);
  process.exit(0);
}
for (const line of readFileSync(0, 'utf8').split('\n')) {
  const [d, size, text] = line.split(' ');
  if (!text || seenStart.has(text)) continue;
  seenStart.add(text);
  if (!found.has(+d)) found.set(+d, []);
  found.get(+d).push({ text, size: +size });
}
const lengths = [...found.keys()].sort((a, b) => a - b);
console.error(`found:`, lengths.map(d => `${d}:${found.get(d).length}`).join(' '));

// The ladder climbs by fewest moves. The short lengths are common and soon learned, so
// only some are taken (10 of the 3-move levels, 5 more for each move longer, 70 at
// most); every level found at the long lengths is used. Within one length, levels are
// spread over the sizes of chart found and run from small (fewer places to go wrong)
// to large.
const out = [];
for (const d of lengths) {
  const list = found.get(d).sort((a, b) => a.size - b.size || (a.text < b.text ? -1 : 1));
  const take = Math.min(list.length, 70, 10 + 5 * (d - 3), Math.max(0, WANT - out.length));
  for (let k = 0; k < take; k++) out.push({ d, ...list[Math.floor(k * list.length / take)] });
}
console.error(`ladder: ${out.length} levels, ${out[0].d} to ${out[out.length - 1].d} moves`);
console.log(`// The ladder of Sliding blocks levels, easiest first. Made by tools/deals/slide-levels.mjs;
// do not edit by hand. Each line is "fewest moves, then that many levels" (see
// parseLevel in js/solve/slide.js for how a level is written).
export const LADDER = [`);
let i = 0;
while (i < out.length) {
  let j = i; while (j < out.length && out[j].d === out[i].d) j++;
  console.log(`  [${out[i].d}, '${out.slice(i, j).map(o => o.text).join(' ')}'],`);
  i = j;
}
console.log('];');
