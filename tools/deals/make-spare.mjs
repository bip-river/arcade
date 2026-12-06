// Writes js/solve/spare.js: for each card game, a list of deals already known to be
// winnable. The app looks for winnable deals as it goes; this list is what it falls
// back on if that search ever runs long. Every deal here is found by the app's own
// solver and then replayed through the game's rules.
//   node tools/deals/make-spare.mjs [how many per game]
import { writeFileSync } from 'node:fs';
import * as K from '../../js/games/klondike.js';
import * as PY from '../../js/games/pyramid.js';
import * as G from '../../js/games/golf.js';
import { mulberry32 } from '../../js/core/util.js';

const want = +process.argv[2] || 120;
const KINDS = {
  'klondike-1': K.winnable(1),
  'klondike-3': K.winnable(3),
  pyramid: PY.winnable(),
  golf: G.winnable(false),
  'golf-wrap': G.winnable(true),
};
const out = {};
let salt = 20261206;
for (const [kind, w] of Object.entries(KINDS)) {
  const rnd = mulberry32(salt++), seeds = [];
  let tried = 0;
  const t = Date.now();
  while (seeds.length < want) {
    const seed = Math.floor(rnd() * 2147483646) + 1;
    tried++;
    const r = w.solve(w.deal(seed));
    if (!r.moves) continue;
    if (!w.replay(w.deal(seed), r.moves)) throw new Error(`${kind} ${seed}: the solver's line does not win when replayed`);
    if (!seeds.includes(seed)) seeds.push(seed);
  }
  out[kind] = seeds;
  console.log(kind.padEnd(11), `${want} winnable deals from ${tried} tried (${(want / tried * 100).toFixed(0)}%), ${((Date.now() - t) / want).toFixed(0)} ms each`);
}
const body = Object.entries(out).map(([k, v]) => `  '${k}': [${v.join(', ')}],`).join('\n');
writeFileSync(new URL('../../js/solve/spare.js', import.meta.url), `// Deals known to be winnable, used only if the search for one runs long (see core/deals.js).
// Written by tools/deals/make-spare.mjs; tests/deals.test.mjs checks every one.
export const SPARE = {
${body}
};
`);
