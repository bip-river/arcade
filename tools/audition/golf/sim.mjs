// Made-up but real games of Golf for the auditions: real deals, real rules, a player's pace.
//   import { session } from './sim.mjs'; session('won' | 'close' | 'fast') -> [[seconds, name, options, progress], ...]
// 'won'   a deal that can be cleared, played along the solver's line at a thoughtful pace (a win)
// 'close' a deal played by a plain player (first card that plays), lost with three or fewer cards left
// 'fast'  quick runs, lost with many cards left
import { dealGolf, T, plays, left, heard } from '../../../js/games/golf.js';
import { solveGolf } from '../../../js/solve/golf.js';
import { rankOf, faceUp } from '../../../js/core/cards.js';

let seed = 11;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const r = (a, b) => a + rnd() * (b - a);

// a player's moves: the solver's line, or the first card that plays (else the stock)
function greedy(S) {
  const P = S.piles, w = P.waste[P.waste.length - 1];
  const ok = T.filter(t => P[t].length && plays(P[t][P[t].length - 1], w, S.wrap));
  if (ok.length) return { play: ok.sort((a, b) => P[b].length - P[a].length)[0], choices: ok.length };
  return P.stock.length ? { turn: true } : null;
}

function playOut(S, moves, pace) {
  const P = S.piles, out = [[0, 'deal', {}, 0]];
  let t = 0.8, i = 0, undone = false;
  while (true) {
    const m = moves ? moves[i++] : greedy(S);
    if (!m) break;
    if (m.turn) {
      if (!P.stock.length) break;
      t += pace === 'fast' ? r(0.45, 0.75) : r(0.9, 1.8);
      P.waste.push(faceUp(P.stock.pop())); S.run = 0;
      out.push([t, 'draw', { rank: rankOf(P.waste[P.waste.length - 1]), stock: P.stock.length, pan: -0.15 }, 1 - left(P) / 35]);
      continue;
    }
    const first = !S.run, choices = m.choices || 1;
    t += pace === 'fast' ? (first ? r(0.6, 1.2) : r(0.27, 0.42)) : first ? r(1.2, 3.2) + (choices > 1 ? r(1, 3) : 0) : r(0.45, 0.9);
    // now and then a card tapped that doesn't play, a moment before the right one
    if (pace !== 'fast' && rnd() < 0.05) {
      const bad = T.find(c => P[c].length && !plays(P[c][P[c].length - 1], P.waste[P.waste.length - 1], S.wrap));
      if (bad) { out.push([t, 'invalid', { rank: rankOf(P[bad][P[bad].length - 1]), pan: +((T.indexOf(bad) - 3) / 3).toFixed(2) }]); t += r(0.7, 1.2); }
    }
    const was = P.waste[P.waste.length - 1];
    P.waste.push(P[m.play].pop()); S.run = (S.run || 0) + 1;
    out.push([t, 'chain', heard(S, m.play, was), 1 - left(P) / 35]);
    // once in a careful game: a card taken back, and played again
    if (pace !== 'fast' && !undone && S.run === 3 && rnd() < 0.3) {
      undone = true; t += r(1.2, 2);
      out.push([t, 'undo', {}, 1 - (left(P) + 1) / 35]);
      t += r(1.5, 2.5);
      out.push([t, 'chain', heard(S, m.play, was), 1 - left(P) / 35]);
    }
  }
  const n = left(P);
  out.push([t + 0.45 + (n ? 0 : 0.3), n ? 'over' : 'win', { left: n, stock: P.stock.length }]);
  return { events: out, left: n };
}

export function session(take) {
  for (let s = 1; s < 4000; s++) {
    seed = s * 7919 + (take === 'fast' ? 3 : take === 'close' ? 2 : 1);
    const S = dealGolf(s * 31 + 7);
    if (take === 'won') {
      const res = solveGolf(dealGolf(s * 31 + 7), { nodes: 200000 });
      if (!res.moves || res.moves.filter(m => m.turn).length < 12) continue;
      // the solver's line, with how many cards could have played at each step (for the pace)
      const moves = res.moves.map(m => (m.play ? { ...m, choices: 1 } : m));
      return playOut(S, moves, 'careful').events;
    }
    const g = playOut(S, null, take === 'fast' ? 'fast' : 'careful');
    if (take === 'close' && g.left >= 1 && g.left <= 3) return g.events;
    if (take === 'fast' && g.left >= 6 && g.left <= 12) return g.events;
  }
  throw new Error('no deal found for ' + take);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  for (const take of ['won', 'close', 'fast']) {
    const e = session(take), runs = [];
    let run = 0; for (const [, n, o] of e) { if (n === 'chain') run = o.n; else if (n === 'draw' && run) { runs.push(run); run = 0; } }
    console.log(take, e.length, 'events', e.at(-1)[0].toFixed(1) + ' s', e.at(-1)[1], JSON.stringify(e.at(-1)[2]), 'runs', runs.join(' '), 'cleared', e.filter(x => x[2] && x[2].cleared).map(x => x[2].cleared).join(' '));
  }
}
