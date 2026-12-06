import { dealPyramid, replay } from '../../js/games/pyramid.js';
import { solvePyramid } from '../../js/solve/pyramid.js';
const N = +process.argv[2] || 100, caps = [15000, 400000, 3000000];
const found = caps.map(() => 0), lost = caps.map(() => 0); let ms = 0;
for (let seed = 9001; seed <= 9000 + N; seed++) {
  let done = false;
  for (let c = 0; c < caps.length && !done; c++) {
    const t = Date.now();
    const r = solvePyramid(dealPyramid(seed), { nodes: caps[c], redeals: 2 });
    ms += Date.now() - t;
    if (r.moves) { if (!replay(dealPyramid(seed), r.moves)) throw new Error('bad replay'); for (let k = c; k < caps.length; k++) found[k]++; done = true; }
    else if (!r.gaveUp) { for (let k = c; k < caps.length; k++) lost[k]++; done = true; }
  }
}
console.log(`pyramid, ${N} deals:`, caps.map((c, i) => `${c / 1000}k: won ${(found[i] / N * 100).toFixed(1)}% lost ${(lost[i] / N * 100).toFixed(1)}% open ${((N - found[i] - lost[i]) / N * 100).toFixed(1)}%`).join(' | '), `(${Math.round(ms / 1000)} s)`);
