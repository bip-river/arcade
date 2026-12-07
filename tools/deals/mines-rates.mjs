// Mines: of boards laid at random, how many can be finished without a guess, how many
// of those need the thorough step (every arrangement tried), and how long it takes to
// find a board that passes.
//   node tools/deals/mines-rates.mjs [boards per row]
import { reason, tally } from '../../js/solve/mines.js';
import { mulberry32, shuffle } from '../../js/core/util.js';

const N = +process.argv[2] || 2000;
function board(cols, rows, mines, safe, rnd) {
  const n = cols * rows, keep = new Set([safe]);
  const x = safe % cols, y = (safe / cols) | 0;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = x + dx, ny = y + dy; if (nx >= 0 && nx < cols && ny >= 0 && ny < rows) keep.add(ny * cols + nx); }
  const pool = []; for (let i = 0; i < n; i++) if (!keep.has(i)) pool.push(i);
  shuffle(pool, rnd);
  const mine = new Uint8Array(n);
  for (let k = 0; k < mines; k++) mine[pool[k]] = 1;
  return mine;
}
for (const [name, cols, rows, mines] of [['beginner', 9, 9, 10], ['intermediate', 16, 16, 40], ['expert', 30, 16, 99], ['expert tall', 16, 30, 99]]) {
  for (const where of ['middle', 'corner']) {
    const rnd = mulberry32(99);
    const safe = where === 'middle' ? ((rows / 2) | 0) * cols + ((cols / 2) | 0) : 0;
    let ok = 0, plain = 0, steps = 0, worst = 0;
    tally.cut = 0;
    const t = performance.now();
    for (let k = 0; k < N; k++) {
      const t1 = performance.now();
      const r = reason(cols, rows, board(cols, rows, mines, safe, rnd), safe);
      worst = Math.max(worst, performance.now() - t1);
      if (!r.solved) continue;
      ok++; if (!r.thorough) plain++; steps += r.thorough;
    }
    const ms = (performance.now() - t) / N;
    console.log(name.padEnd(13), where.padEnd(7),
      `no guess ${(ok / N * 100).toFixed(1)}%`.padEnd(16),
      `of those, plain rules are enough for ${(plain / Math.max(1, ok) * 100).toFixed(0)}%`.padEnd(46),
      `thorough steps per harder board ${(steps / Math.max(1, ok - plain)).toFixed(1)}`.padEnd(38),
      `| ${ms.toFixed(2)} ms a board, slowest ${worst.toFixed(0)} ms, about ${(ms * N / Math.max(1, ok)).toFixed(0)} ms to find one; limit reached ${tally.cut} times`);
  }
}
