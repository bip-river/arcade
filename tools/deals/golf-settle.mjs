// Golf: how quickly is a deal settled one way or the other, at growing search limits?
// This is the measurement behind the limits in hopeless() in js/games/golf.js.
//   node tools/deals/golf-settle.mjs
import { dealGolf } from '../../js/games/golf.js';
import { solveGolf } from '../../js/solve/golf.js';
for (const wrap of [false, true]) for (const cap of [20000, 60000, 200000, 600000]) {
  let won = 0, lost = 0, open = 0, ms = 0, worst = 0; const N = 400;
  for (let seed = 7001; seed <= 7000 + N; seed++) {
    const t = performance.now(); const r = solveGolf(dealGolf(seed, wrap), { nodes: cap }); const d = performance.now() - t; ms += d; worst = Math.max(worst, d);
    if (r.moves) won++; else if (r.gaveUp) open++; else lost++;
  }
  // deals that would be dealt: everything not proven lost
  console.log(`${wrap ? 'wrap   ' : 'classic'} cap ${String(cap).padStart(6)}: won ${(won / N * 100).toFixed(1)}%  proven lost ${(lost / N * 100).toFixed(1)}%  unsettled ${(open / N * 100).toFixed(1)}%  | of deals dealt, winnable at least ${(won / (won + open) * 100).toFixed(0)}%  | ${(ms / N).toFixed(1)} ms each, worst ${worst.toFixed(0)}, per dealt deal ${(ms / (won + open)).toFixed(0)} ms`);
}
