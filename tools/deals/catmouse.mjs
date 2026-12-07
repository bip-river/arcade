// Cat & Mouse: works out the tables in js/games/catmouse.js. For each board of the series,
// the first layout seed that a search can clear; then seeds for fresh boards (layouts of
// the last board's kind). Usage:
//   node tools/deals/catmouse.mjs [boards=60] [fresh=240] [nodes=5000]
import * as C from '../../js/games/catmouse.js';
const N = +process.argv[2] || 60, F = +process.argv[3] || 240, nodes = +process.argv[4] || 5000;
const clears = (n, seed) => { const S = C.layout(n, seed); return C.fair(S) && !!C.solve(S, nodes).moves; };
const series = [];
for (let n = 1; n <= N; n++) { let seed = 1; while (!clears(n, seed)) seed++; series.push(seed); }
console.log(`export const BOARD_SEEDS = [${series.join(', ')}];`);
const fresh = [];
let tried = 0;
for (let seed = series[N - 1] + 1; fresh.length < F; seed++) { tried++; if (clears(N, seed)) fresh.push(seed); }
console.log(`export const FRESH_SEEDS = [${fresh.join(', ')}];`);
console.error(`fresh boards: ${fresh.length} of ${tried} layouts tried could be cleared`);
