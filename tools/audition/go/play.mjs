// Made-up Go sessions for auditions: real games on the app's own rules and computer player
// (js/games/gorules.js, js/solve/go.js), with the pauses people make. Each entry is
// [gap seconds, name, options, progress]; names are 'deal', 'stone' (a stone played), 'pass',
// 'select' (a Hint, or a group marked dead while counting), 'win', 'over'. Runs in Node and the browser.
//   won      you (Black, the computer's medium level standing in for you) beat the easy computer, 9 by 9
//   lost     you (Black, easy) lose to the medium computer, 9 by 9
//   friends  two friends playing quickly on 13 by 13, 70 moves (no end)
// Thinking is shortened (a few seconds, not minutes) so a whole game fits in a recording.
import { replay, step, over, score, KOMI, BLACK, WHITE, PASS, other } from '../../../js/games/gorules.js';
import { thinkNow, deadStones } from '../../../js/solve/go.js';

// What a stone tells the music (the PR's go.js reports the same).
//   color 1 Black, 2 White; who 'you' | 'cpu' | 'friend'
//   line  how far in from the nearest edge, 1 the edge; lines: the board's middle line
//   pan   its column, -1 left to 1 right; row: its row from the top, 0 to 1
//   captured  stones taken; atari  the other side's stones it leaves one move from capture
//   saved     stones of its own it brings out of atari
export function heard(G, m, who) {
  const b = G.board, c = G.turn, n = G.n, r = Math.floor(m / n), col = m % n, p = b.at(m);
  const inAtari = color => { const s = new Set(); for (let k = 0; k < 4; k++) { const q = p + b.d[k]; if (b.color[q] === color && b.atari(b.head[q])) s.add(b.head[q]); } return s; };
  let before = 0; for (const g of inAtari(c)) before += b.size[g];
  const res = step(G, m);
  if (!res.ok) return null;
  let atari = 0; for (const g of inAtari(other(c))) atari += b.size[g];
  const mine = b.head[p], saved = before && !b.atari(mine) ? before : 0;
  return { color: c, who, line: Math.min(r, col, n - 1 - r, n - 1 - col) + 1, lines: Math.ceil(n / 2), pan: +((col / (n - 1)) * 2 - 1).toFixed(2), row: +(r / (n - 1)).toFixed(2),
    captured: res.captured.length, atari, saved, n: G.count };
}
export const progressOf = G => Math.max(0, Math.min(1, G.count / (G.n * G.n * 0.8)));

function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

// levels: [Black's, White's]; who: [Black's, White's]; think(side, rnd, k) -> seconds before the move
function game({ seed, n = 9, levels, who, think, cap = 200, vs = true, playouts }) {
  const time = rng(seed + 7919), G = replay(n, []), out = [];
  const say = (gap, name, o = {}) => out.push([+gap.toFixed(3), name, o, +progressOf(G).toFixed(3)]);
  say(0.2, 'deal');
  let gap = 2.5;
  for (let k = 0; k < cap; k++) {
    const side = G.turn - 1, r = thinkNow(G, levels[side], { seed: seed * 1000 + k, playouts: playouts && playouts[side] });
    gap += think(side, time, k);
    if (r.move === PASS) { step(G, PASS); say(gap, 'pass', { color: side + 1, who: who[side], end: over(G) }); gap = 0; if (over(G)) break; gap = 0.4; continue; }
    const o = heard(G, r.move, who[side]);
    if (!o) break;
    say(gap, 'stone', o); gap = 0;
  }
  if (!over(G)) return out;
  // counting: the app marks dead stones; the player checks the board and taps a group or two
  const dead = new Set(deadStones(G.board, G.turn, { playouts: 400, seed: 3, komi: KOMI.area }));
  say(2.4, 'select', { mark: true }); say(1.6, 'select', { mark: true, un: true });
  const sc = score(G, dead, 'area');
  const humanWon = who[sc.winner - 1] !== 'cpu';
  say(3.0, vs && !humanWon ? 'over' : 'win', { winner: sc.winner, margin: sc.margin });
  return out;
}

export const SESSIONS = {
  won: () => game({ seed: 11, levels: ['medium', 'easy'], who: ['you', 'cpu'], think: (s, r, k) => (s === 0 ? (k < 10 ? 1.2 + 1.5 * r() : 2.0 + 3.2 * r()) : 0.8 + 0.5 * r()) }),
  lost: () => game({ seed: 5, levels: ['easy', 'medium'], who: ['you', 'cpu'], think: (s, r, k) => (s === 0 ? (k < 10 ? 1.2 + 1.5 * r() : 2.0 + 3.5 * r()) : 0.9 + 0.6 * r()) }),
  friends: () => game({ seed: 3, n: 13, levels: ['easy', 'easy'], who: ['friend', 'friend'], think: (s, r) => 0.7 + 1.4 * r(), cap: 70, vs: false }),
};

// node tools/audition/go/play.mjs won : prints the session
if (typeof process !== 'undefined' && process.argv[1] && process.argv[1].endsWith('play.mjs')) {
  const s = SESSIONS[process.argv[2] || 'won']();
  const st = s.filter(e => e[1] === 'stone');
  console.log(s.length, 'events', st.length, 'stones', s.reduce((a, e) => a + e[0], 0).toFixed(1), 's; end', JSON.stringify(s.at(-1)), 'captures', st.filter(e => e[2].captured).length, 'atari', st.filter(e => e[2].atari).length, 'saved', st.filter(e => e[2].saved).length,
    'lines', JSON.stringify(st.reduce((a, e) => (a[e[2].line] = (a[e[2].line] || 0) + 1, a), {})));
}
