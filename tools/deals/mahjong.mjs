// Mahjong: of plain shuffles, how many does the deal keep (a way to clear the board found
// in the moment allowed), and how many is it sure can never be cleared?
//   node tools/deals/mahjong.mjs [shuffles per shape, default 400]
import { LAYOUT_IDS, LAYOUTS, shuffled, solve, replay } from '../../js/games/mahjong.js';

const N = +process.argv[2] || 400;
for (const id of LAYOUT_IDS) {
  let win = 0, lost = 0, unknown = 0, ms = 0, worst = 0;
  for (let s = 1; s <= N; s++) {
    const S = shuffled(id, s * 7919), t = Date.now(), r = solve(S, 6000), took = Date.now() - t;
    ms += took; worst = Math.max(worst, took);
    if (r.moves) { win++; if (!replay(S, r.moves)) throw new Error(`${id} ${s}: the line found does not clear the board`); }
    else if (r.gaveUp) unknown++; else lost++;
  }
  const pc = n => (100 * n / N).toFixed(1) + '%';
  console.log(`${LAYOUTS[id].name.padEnd(7)} kept ${pc(win)}, passed over ${pc(lost + unknown)} (certain to be lost ${pc(lost)}, not settled ${pc(unknown)}); ${(ms / N).toFixed(0)} ms a shuffle, ${worst} ms at worst`);
}
