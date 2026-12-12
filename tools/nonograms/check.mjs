// Checks every Nonograms picture: square, a known size, known threads, and solvable one row
// or column at a time (so it has one answer and needs no guess). Prints the stuck ones.
//   node tools/nonograms/check.mjs
import { CHAPTERS, THREADS } from '../../js/games/nonopics.js';
import { cluesOf, solveByLines } from '../../js/solve/nonogram.js';
let bad = 0, n = 0;
for (const ch of CHAPTERS) for (const p of ch.pics) {
  n++;
  const H = p.rows.length, W = p.rows[0].length, why = [];
  if (p.rows.some(r => r.length !== W)) why.push('rows differ in length ' + p.rows.map(r => r.length).join(','));
  if (![5, 10, 15].includes(W) || W !== H) why.push(`size ${W}x${H}`);
  for (const r of p.rows) for (const c of r) if (c !== '.' && !THREADS[c]) why.push('unknown thread ' + JSON.stringify(c));
  if (!why.length) {
    const pic = p.rows.map(r => [...r].map(c => (c === '.' ? 0 : 1)));
    const s = solveByLines(cluesOf(pic));
    if (!s.done) why.push('needs a guess:\n' + s.board.map((r, i) => r.map(v => '?#.'[v]).join('') + '   ' + p.rows[i]).join('\n'));
  }
  if (why.length) { bad++; console.log(`${ch.name} / ${p.name}: ${[...new Set(why)].join('; ')}`); }
}
console.log(`${n - bad} of ${n} pictures fine`);
process.exitCode = bad ? 1 : 0;
