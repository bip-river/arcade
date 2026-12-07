// The FreeCell solver on positions met in play, not just fresh deals: from each deal,
// make some random legal moves (as a careless player might), then ask whether the game
// can still be won. Prints how often it can say, and how long it takes to.
// Run: node tools/deals/freecell-midgame.mjs [deals] [random moves] [positions cap]
import { dealFreecell, T, C, F, canMove, isRun, safeAuto } from '../../js/games/freecell.js';
import { solveFreecell } from '../../js/solve/freecell.js';
import { mulberry32 } from '../../js/core/util.js';

const [deals = 200, steps = 30, cap = 30000] = process.argv.slice(2).map(Number);
const rnd = mulberry32(7);
const counts = { won: 0, lost: 0, open: 0 }, times = { won: [], lost: [], open: [] };
for (let g = 1; g <= deals; g++) {
  const S = dealFreecell(g), P = S.piles;
  for (let k = 0; k < steps; k++) {
    for (let m = safeAuto(P); m; m = safeAuto(P)) P[m[1]].push(P[m[0]].pop());
    const legal = [];
    for (const from of [...C, ...T]) {
      const p = P[from];
      for (let i = 0; i < p.length; i++) {
        if (from[0] === 't' && !isRun(p, i)) continue;
        for (const to of [...C, ...T]) if (canMove(P, from, i, to)) legal.push([from, i, to]);
      }
    }
    if (!legal.length) break;
    const [from, i, to] = legal[Math.floor(rnd() * legal.length)];
    P[to].push(...P[from].splice(i));
  }
  const t = performance.now();
  const r = solveFreecell(S, { nodes: cap });
  const kind = r.moves ? 'won' : r.gaveUp ? 'open' : 'lost';
  counts[kind]++; times[kind].push(performance.now() - t);
  if (kind === 'open' && process.env.DEEP) { const t2 = performance.now(), d = solveFreecell(S, { nodes: 3000000 }); console.log(`  deal ${g}: with 3,000,000 positions: ${d.moves ? 'won' : d.gaveUp ? 'still open' : 'lost'} after ${d.nodes}, ${((performance.now() - t2) / 1000).toFixed(1)} s`); }
}
const pct = (a, q) => { a.sort((x, y) => x - y); return a.length ? a[Math.min(a.length - 1, Math.floor(q * a.length))].toFixed(0) : '-'; };
console.log(`${deals} positions after ${steps} random moves, at most ${cap} positions searched:`);
for (const k of ['won', 'lost', 'open']) console.log(`  ${k.padEnd(5)} ${String(counts[k]).padStart(4)}   ms median ${pct(times[k], 0.5)}, 90% ${pct(times[k], 0.9)}, max ${pct(times[k], 1)}`);
