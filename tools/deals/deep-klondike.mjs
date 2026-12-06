// How many more deals does a longer search settle? Each deal is tried at growing limits.
import { dealKlondike, replay } from '../../js/games/klondike.js';
import { solveKlondike } from '../../js/solve/klondike.js';
const N = +process.argv[2] || 150, caps = [30000, 300000, 3000000];
for (const draw of [1, 3]) {
  const found = caps.map(() => 0), lost = caps.map(() => 0); let ms = 0;
  for (let seed = 9001; seed <= 9000 + N; seed++) {
    let done = false;
    for (let c = 0; c < caps.length; c++) {
      if (done) { continue; }
      const t = Date.now();
      const r = solveKlondike(dealKlondike(seed, draw), { nodes: caps[c] });
      ms += Date.now() - t;
      if (r.moves) { if (!replay(dealKlondike(seed, draw), r.moves)) throw new Error('bad replay'); for (let k = c; k < caps.length; k++) found[k]++; done = true; }
      else if (!r.gaveUp) {
        // the quick move set ran out: only the full move set can prove the deal lost
        const full = solveKlondike(dealKlondike(seed, draw), { nodes: caps[c], all: true });
        if (full.moves) { for (let k = c; k < caps.length; k++) found[k]++; done = true; }
        else if (!full.gaveUp) { for (let k = c; k < caps.length; k++) lost[k]++; done = true; }
      }
    }
  }
  console.log(`klondike draw ${draw}, ${N} deals:`, caps.map((c, i) => `${c / 1000}k: won ${(found[i] / N * 100).toFixed(1)}% lost ${(lost[i] / N * 100).toFixed(1)}% open ${((N - found[i] - lost[i]) / N * 100).toFixed(1)}%`).join(' | '), `(${Math.round(ms / 1000)} s)`);
}
