// How the three Hearts computer players do against each other: average points per hand,
// win rates over games to 100, and how often the moon is shot.
// node tools/opponents/hearts.mjs [hands]
import { newMatch, deal, pickPass, choosePass, chooseCard, play, applyMoon, bestMoon } from '../../js/games/heartsrules.js';
const N = Number(process.argv[2]) || 3000;
function playHand(G, levels) {
  if (G.passing) for (let p = 0; p < 4; p++) choosePass(G, p, pickPass(G, p, levels[p]));
  while (!G.over) play(G, chooseCard(G, levels[G.turn]).c);
  if (G.over.shooter != null && !G.over.way && G.opts.moon !== 'off' && G.opts.moon !== 'others' && G.scores.length) applyMoon(G, bestMoon(G));
  return G.over;
}
if (!process.argv[3]) for (const table of [['easy', 'medium', 'medium', 'medium'], ['hard', 'medium', 'medium', 'medium'], ['hard', 'easy', 'easy', 'easy'], ['medium', 'easy', 'easy', 'easy'], ['easy', 'easy', 'easy', 'easy']]) {
  const pts = [0, 0, 0, 0], wins = [0, 0, 0, 0], moons = [0, 0, 0, 0];
  let games = 0;
  for (let i = 0; i < N; i++) {
    const rot = i % 4, lv = table.map((_, k) => table[(k + rot) % 4]);
    const G = newMatch({ seed: i + 1 });
    let hands = 0;
    while (G.won == null && hands < 60) {
      if (hands) deal(G);
      const o = playHand(G, lv); hands++;
      o.add.forEach((v, p) => { pts[(p + rot) % 4] += v; });
      if (o.shooter != null) moons[(o.shooter + rot) % 4]++;
    }
    games++;
    for (const w of G.winners || []) wins[(w + rot) % 4] += 1 / G.winners.length;
  }
  console.log(table.map((l, i) => `${l} ${(pts[i] / (games ? pts.reduce((a, b) => a + b) / 26 : 1)).toFixed(2)}pts/hand wins ${(100 * wins[i] / games).toFixed(0)}% moons ${moons[i]}`).join(' | '));
}
// Hard against three Mediums with one part switched off at a time.
import { TUNE } from '../../js/games/heartsrules.js';
if (process.argv[3] === 'parts') for (const k of Object.keys(TUNE)) {
  for (const x of Object.keys(TUNE)) TUNE[x] = x !== k;
  const pts = [0, 0, 0, 0];
  for (let i = 0; i < N; i++) {
    const rot = i % 4, lv = ['hard', 'medium', 'medium', 'medium'].map((_, j) => ['hard', 'medium', 'medium', 'medium'][(j + rot) % 4]);
    const G = newMatch({ seed: (Number(process.env.SEED) || 99000) + i }); playHand(G, lv);
    G.over.add.forEach((v, p) => { pts[(p + rot) % 4] += v; });
  }
  console.log(`without ${k}: hard ${(pts[0] / N).toFixed(2)} medium ${((pts[1] + pts[2] + pts[3]) / 3 / N).toFixed(2)}`);
}
if (process.argv[3] === 'parts') {
  for (const on of [[], ['moonPass'], ['moon'], ['spoil'], ['hardLead'], ['hardFollow']]) {
    for (const x of Object.keys(TUNE)) TUNE[x] = on.includes(x);
    const pts = [0, 0, 0, 0];
    for (let i = 0; i < N; i++) {
      const rot = i % 4, lv = [0, 1, 2, 3].map(j => ['hard', 'medium', 'medium', 'medium'][(j + rot) % 4]);
      const G = newMatch({ seed: (Number(process.env.SEED) || 99000) + i }); playHand(G, lv);
      G.over.add.forEach((v, p) => { pts[(p + rot) % 4] += v; });
    }
    console.log(`only ${on.join() || 'none'}: hard ${(pts[0] / N).toFixed(2)} medium ${((pts[1] + pts[2] + pts[3]) / 3 / N).toFixed(2)}`);
  }
}
if (process.argv[3] === 'search') {
  const t0 = Date.now();
  for (const table of [['hard', 'medium', 'medium', 'medium'], ['medium', 'easy', 'easy', 'easy'], ['hard', 'easy', 'easy', 'easy']]) {
    const pts = [0, 0, 0, 0];
    for (let i = 0; i < N; i++) {
      const rot = i % 4, lv = [0, 1, 2, 3].map(j => table[(j + rot) % 4]);
      const G = newMatch({ seed: (Number(process.env.SEED) || 99000) + i }); playHand(G, lv);
      G.over.add.forEach((v, p) => { pts[(p + rot) % 4] += v; });
    }
    console.log(`${table[0]} ${(pts[0] / N).toFixed(2)} vs ${table[1]} ${((pts[1] + pts[2] + pts[3]) / 3 / N).toFixed(2)} per hand`);
  }
  console.log('ms per hand', ((Date.now() - t0) / N / 3).toFixed(1));
}
