// How the FreeCell solver fares on numbered deals: how many it wins, how many positions
// it looks at, and how long it takes. Run: node tools/deals/freecell-solve.mjs [from] [to] [nodes]
import { dealFreecell, replay } from '../../js/games/freecell.js';
import { solveFreecell } from '../../js/solve/freecell.js';

const [from = 1, to = 1000, cap = 200000] = process.argv.slice(2).map(Number);
let won = 0, lost = 0, open = 0, ms = 0, worst = 0, worstGame = 0, nodes = 0, bad = 0, steps = 0;
const slow = [];
for (let g = from; g <= to; g++) {
  const t = performance.now();
  const r = solveFreecell(dealFreecell(g), { nodes: cap });
  const d = performance.now() - t;
  ms += d; nodes += r.nodes;
  if (d > worst) { worst = d; worstGame = g; }
  if (r.moves) { won++; steps += r.moves.length; if (!replay(dealFreecell(g), r.moves)) bad++; }
  else if (r.gaveUp) { open++; slow.push(g); }
  else { lost++; console.log(`game ${g}: proved unwinnable (${r.nodes} positions)`); }
}
const n = to - from + 1;
console.log(`${n} deals: ${won} won, ${lost} proved lost, ${open} gave up after ${cap} positions; ${bad} lines failed to replay`);
console.log(`average ${(ms / n).toFixed(1)} ms, ${Math.round(nodes / n)} positions, ${Math.round(steps / Math.max(1, won))} moves a line; slowest game ${worstGame}, ${worst.toFixed(0)} ms`);
if (slow.length) console.log('gave up on:', slow.slice(0, 30).join(' '));
