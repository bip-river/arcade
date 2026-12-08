// How the three Liar's Dice computer players do against each other.
// node tools/opponents/liarsdice.mjs [games]
import { newGame, choose, play, nextRound } from '../../js/games/liarsdicerules.js';
import { mulberry32 } from '../../js/core/util.js';
const N = Number(process.argv[2]) || 2000;
function match(levels, opts, seed) {
  const rnd = mulberry32(seed);
  const G = newGame(levels.map(l => ({ name: l, kind: 'cpu', level: l })), opts, rnd);
  let turns = 0;
  while (!G.over) {
    if (G.reveal) { nextRound(G, rnd); continue; }
    play(G, choose(G, G.turn, levels[G.turn], rnd));
    if (++turns > 5000) throw new Error('no end');
  }
  return { w: G.winner, rounds: G.round, turns };
}
for (const opts of [{ wild: true }, { wild: false }, { wild: true, spot: 'others' }, { wild: true, spot: 'back' }]) {
  console.log(JSON.stringify(opts));
  for (const table of [['easy', 'medium'], ['medium', 'hard'], ['easy', 'hard'], ['easy', 'medium', 'hard'], ['hard', 'medium', 'medium', 'medium'], ['hard', 'easy', 'easy', 'easy'], ['medium', 'easy', 'easy', 'easy']]) {
    const wins = table.map(() => 0); let rounds = 0, turns = 0;
    for (let i = 0; i < N; i++) {
      const rot = i % table.length, t = table.map((_, k) => table[(k + rot) % table.length]);
      const r = match(t, opts, i + 1);
      wins[(r.w + rot) % table.length]++; rounds += r.rounds; turns += r.turns;
    }
    console.log('  ' + table.map((l, i) => `${l} ${(100 * wins[i] / N).toFixed(0)}%`).join('  ') + `   rounds ${(rounds / N).toFixed(1)}, bids per round ${(turns / rounds).toFixed(1)}`);
  }
}
