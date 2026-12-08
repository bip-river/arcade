// How high the bidding goes in Liar's Dice before someone calls, by table and by how many
// dice are left: the last bid as a share of the dice, how far it stood above the true count,
// and how often the bid that was called turned out true.
// node tools/opponents/liarsdice-height.mjs [games]
import { newGame, choose, play, nextRound, totalDice, countAll } from '../../js/games/liarsdicerules.js';
import { mulberry32 } from '../../js/core/util.js';
const N = Number(process.argv[2]) || 300;
export function height(t, games = N, opts = { spot: 'others' }) {
  const B = { big: [0, 0, 0, 0, 0], small: [0, 0, 0, 0, 0] };       // rounds, share, over, true, best face share
  for (let i = 0; i < games; i++) {
    const rnd = mulberry32(i + 1), G = newGame(t.map(l => ({ name: l, kind: 'cpu', level: l })), opts, rnd);
    while (!G.over) {
      if (G.reveal) { nextRound(G, rnd); continue; }
      const c = choose(G, G.turn, t[G.turn], rnd);
      if (c.kind !== 'bid') {
        const n = totalDice(G), b = B[n >= 12 ? 'big' : 'small'], actual = countAll(G, G.bid.f);
        b[0]++; b[1] += G.bid.q / n; b[2] += G.bid.q - actual; b[3] += actual >= G.bid.q ? 1 : 0;
        b[4] += Math.max(...[2, 3, 4, 5, 6].map(f => countAll(G, f))) / n;
      }
      play(G, c);
    }
  }
  const f = b => `ends at ${(b[1] / b[0]).toFixed(2)} of the dice (commonest number really ${(b[4] / b[0]).toFixed(2)}), ${(b[2] / b[0]).toFixed(1)} over the truth, called bid true ${(100 * b[3] / b[0]).toFixed(0)}%`;
  return { big: f(B.big), small: f(B.small), share: B.big[1] / B.big[0], over: B.big[2] / B.big[0] };
}
if (import.meta.url === `file://${process.argv[1]}`) for (const t of [['easy', 'easy', 'easy', 'easy'], ['medium', 'medium', 'medium', 'medium'], ['hard', 'hard', 'hard', 'hard'], ['hard', 'easy', 'easy', 'easy'], ['medium', 'hard']]) {
  const h = height(t);
  console.log(t.join(','), '\n  12+ dice:', h.big, '\n  fewer:   ', h.small);
}
