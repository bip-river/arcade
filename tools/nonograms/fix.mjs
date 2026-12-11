// For a picture that needs a guess: tries changing one square at a time, keeping the change
// that leaves the fewest squares unknown, until the picture solves line by line. Prints the
// new rows for a person to look over (an added square takes a neighbour's thread).
//   node tools/nonograms/fix.mjs "Picture name"
import { CHAPTERS } from '../../js/games/nonopics.js';
import { cluesOf, solveByLines } from '../../js/solve/nonogram.js';
const name = process.argv[2];
const p = CHAPTERS.flatMap(c => c.pics).find(x => x.name === name);
let rows = p.rows.map(r => [...r]);
const unknown = rs => { const pic = rs.map(r => r.map(c => (c === '.' ? 0 : 1))); const s = solveByLines(cluesOf(pic)); return s.board.flat().filter(v => v === 0).length; };
let u = unknown(rows), changes = [];
while (u > 0 && changes.length < 8) {
  let best = null;
  for (let r = 0; r < rows.length; r++) for (let c = 0; c < rows[0].length; c++) {
    const was = rows[r][c];
    const nb = [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].map(([y, x]) => rows[y] && rows[y][x]).find(v => v && v !== '.');
    if (was === '.' && !nb) continue;
    rows[r][c] = was === '.' ? nb : '.';
    const v = unknown(rows);
    // prefer fewer unknowns; prefer removing over adding at a tie
    if (!best || v < best.v) best = { r, c, v, to: rows[r][c] };
    rows[r][c] = was;
  }
  if (!best || best.v >= u) break;
  changes.push(`${best.r},${best.c} ${rows[best.r][best.c]}->${best.to}`);
  rows[best.r][best.c] = best.to; u = best.v;
}
console.log(name, u ? `still ${u} unknown` : 'solves', changes.join('  '));
console.log(rows.map(r => `'${r.join('')}',`).join('\n'));
