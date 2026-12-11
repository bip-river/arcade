// Makes the bank of Sudoku puzzles (js/games/sudokubank.js):
//   node tools/deals/sudoku-bank.mjs [per level] > js/games/sudokubank.js
// A random full grid has digits taken out in pairs that mirror through the middle,
// keeping one answer, then the person-like solver in js/solve/sudoku.js grades it by the
// hardest step it needs. Easy stops at 36 to 39 digits given and needs only singles; the
// others take out all they can and are kept by their step: Medium pointing or a naked pair,
// Hard hidden pairs or triples, Expert an X-wing, Y-wing or swordfish. A puzzle the steps
// can't finish (it would need a guess) is never kept. Within a level the puzzles go from
// most digits given to fewest, then fewest steps to most. Seeded, so a run can be repeated.
import { fullGrid, unique, grade, write } from '../../js/solve/sudoku.js';
import { mulberry32 } from '../../js/core/util.js';

const PER = +process.argv[2] || 150;
const rnd = mulberry32(20261211);
const LEVELS = ['easy', 'medium', 'hard', 'expert'];
const found = { easy: [], medium: [], hard: [], expert: [] };
const seen = new Set();

function carve(floor) {
  const g = fullGrid(rnd);
  const order = [...Array(41).keys()];
  for (let a = order.length - 1; a > 0; a--) { const z = Math.floor(rnd() * (a + 1)); [order[a], order[z]] = [order[z], order[a]]; }
  let given = 81;
  for (const i of order) {
    if (given <= floor) break;
    const j = 80 - i, a = g[i], b = g[j];
    g[i] = 0; g[j] = 0;
    if (!unique(g)) { g[i] = a; g[j] = b; } else given -= i === j ? 1 : 2;
  }
  return { g, given };
}

let tries = 0;
while (LEVELS.some(l => found[l].length < PER) && tries < 2e6) {
  tries++;
  const easyTurn = found.easy.length < PER && tries % 4 === 0;
  const { g, given } = carve(easyTurn ? 36 + Math.floor(rnd() * 4) : 17);
  const r = grade(g);
  if (!r.solved) continue;
  const level = easyTurn ? (r.tier === 1 ? 'easy' : null) : LEVELS[r.tier - 1];
  if (!level || level === 'easy' && !easyTurn || found[level].length >= PER) continue;
  const text = write(g);
  if (seen.has(text)) continue;
  seen.add(text);
  found[level].push({ text, given, steps: r.steps });
}

const out = ['// The bank of Sudoku puzzles, each level easiest first. Made by tools/deals/sudoku-bank.mjs;',
  '// do not edit by hand. Each puzzle is 81 characters, row by row, "." for an empty square.',
  'export const BANK = {'];
for (const l of LEVELS) {
  found[l].sort((a, b) => b.given - a.given || a.steps - b.steps);
  out.push(`  ${l}: [`);
  for (const p of found[l]) out.push(`    '${p.text}',`);
  out.push('  ],');
}
out.push('};', '');
process.stdout.write(out.join('\n'));
console.error(`tries ${tries}; ` + LEVELS.map(l => `${l} ${found[l].length}`).join(', '));
