// What the dealing rule lets through. Deals are plain shuffles, minus any the app can
// prove hopeless on the spot (each game's hopeless()). For a run of shuffles this
// reports how many are passed over, how long the check takes, and, by a much longer
// search, how the deals that ARE dealt divide: can be won, cannot, or not settled.
//   node tools/deals/dealt.mjs [deals per game] [only games whose name starts with this]
import * as K from '../../js/games/klondike.js';
import * as PY from '../../js/games/pyramid.js';
import * as G from '../../js/games/golf.js';
import { solveKlondike } from '../../js/solve/klondike.js';
import { solvePyramid } from '../../js/solve/pyramid.js';
import { solveGolf } from '../../js/solve/golf.js';

const N = +process.argv[2] || 150, only = process.argv[3] || '';      // e.g. `dealt.mjs 300 golf`
const klondike = S0 => deal => {
  const r = solveKlondike(deal(), { nodes: 3000000 });
  if (r.moves) return 'won';
  const full = solveKlondike(deal(), { nodes: 3000000, all: true });
  return full.moves ? 'won' : full.gaveUp ? 'open' : 'lost';
};
const plain = solve => () => deal => { const r = solve(deal()); return r.moves ? 'won' : r.gaveUp ? 'open' : 'lost'; };
const GAMES = [
  ['klondike, draw 1', s => K.dealKlondike(s, 1), K.hopeless, klondike()],
  ['klondike, draw 3', s => K.dealKlondike(s, 3), K.hopeless, klondike()],
  ['pyramid', PY.dealPyramid, PY.hopeless, plain(S => solvePyramid(S, { nodes: 3000000, redeals: 2 }))()],
  ['golf, classic', s => G.dealGolf(s, false), G.hopeless, plain(S => solveGolf(S, { nodes: 20000000 }))()],
  ['golf, kings and aces connect', s => G.dealGolf(s, true), G.hopeless, plain(S => solveGolf(S, { nodes: 20000000 }))()],
];
const pct = (a, b) => (b ? (a / b * 100).toFixed(0) : '0') + '%';
for (const [name, deal, hopeless, deep] of GAMES) {
  if (!name.startsWith(only)) continue;
  let skipped = 0, ms = 0, worst = 0;
  const tally = { won: 0, lost: 0, open: 0 }, all = { won: 0, lost: 0, open: 0 };
  for (let seed = 9001; seed <= 9000 + N; seed++) {
    const t = performance.now();
    const h = hopeless(deal(seed));
    const d = performance.now() - t; ms += d; worst = Math.max(worst, d);
    const kind = deep(() => deal(seed));
    all[kind]++;
    if (h) { skipped++; if (kind === 'won') throw new Error(`${name} deal ${seed} was passed over but can be won`); }
    else tally[kind]++;
  }
  const dealt = N - skipped;
  console.log(name.padEnd(30),
    `plain shuffles: won ${pct(all.won, N)}, lost ${pct(all.lost, N)}, unsettled ${pct(all.open, N)}`.padEnd(58),
    `| passed over ${pct(skipped, N)}`.padEnd(19),
    `| of those dealt: can be won ${pct(tally.won, dealt)}, cannot ${pct(tally.lost, dealt)}, unsettled ${pct(tally.open, dealt)}`.padEnd(70),
    `| check ${(ms / N).toFixed(0)} ms, slowest ${worst.toFixed(0)} ms, ${(ms / dealt).toFixed(0)} ms per deal dealt`);
}
