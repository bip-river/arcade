// Made-up Chess sessions for auditions: real games on the app's own rules and computer player
// (js/games/chessrules.js, js/solve/chess.js), with the pauses people make. Each entry is
// [gap seconds, name, options, progress]; names are 'deal', 'select' (a piece picked up),
// 'chess' (a move), 'win', 'over'. Runs in Node and in the browser.
//   won      you (White, the computer's medium level standing in for you) beat the easy computer
//   lost     you (White, easy) lose to the medium computer
//   friends  two friends playing quickly, face to face, 40 moves or to the end
// Thinking is shortened (a few seconds, not minutes) so a whole game fits in a recording.
import { Position, PAWN, KNIGHT, BISHOP, ROOK, QUEEN, KING, from, to, promo, kind, EP, CASTLE_K, CASTLE_Q, outcome } from '../../../js/games/chessrules.js';
import { choose } from '../../../js/solve/chess.js';

const WORTH = [0, 1, 3, 3, 5, 9, 0];
export function material(pos) { let s = 0; for (let sq = 0; sq < 128; sq++) if (!(sq & 0x88) && pos.b[sq]) s += WORTH[pos.b[sq] & 7]; return s; }
export const progressOf = pos => Math.max(0, Math.min(1, Math.max((78 - material(pos)) / 60, pos.moveCount() / 120)));
// From the mover's side: 0 is its own back rank, 7 the far one.
export const rankFor = (sq, side) => (side ? 7 - (sq >> 4) : sq >> 4);
export const panOf = sq => +(((sq & 7) / 7) * 2 - 1).toFixed(2);

// What a move tells the music (the PR's chess.js reports the same).
export function report(pos, m, who) {
  const side = pos.turn, f = from(m), t = to(m), k = kind(m), piece = pos.b[f] & 7;
  const capSq = k === EP ? t + (side ? 16 : -16) : pos.b[t] ? t : -1, taken = capSq >= 0 ? pos.b[capSq] & 7 : 0;
  pos.make(m);
  const st = outcome(pos);
  const o = { side, who, piece, rank: rankFor(t, side), from: rankFor(f, side), pan: panOf(t), left: material(pos) };
  if (taken) { o.taken = taken; o.takenRank = rankFor(capSq, side ^ 1); }
  if (st.check) o.check = true;
  if (k === CASTLE_K || k === CASTLE_Q) o.castle = k === CASTLE_K ? 'king' : 'queen';
  if (promo(m)) o.promo = promo(m);
  return { o, st };
}

function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

// levels: [White's, Black's]; who: [White's, Black's]; think(side, rnd, n) -> seconds before the move
function game({ seed, levels, who, think, pick = 1.2, cap = 160, vs = true }) {
  const rnd = rng(seed), time = rng(seed + 7919), pos = new Position(), out = [];      // (the moves don't depend on the timing)
  const say = (gap, name, o = {}) => out.push([+gap.toFixed(3), name, o, +progressOf(pos).toFixed(3)]);
  say(0.2, 'deal');
  let gap = 2.5;
  for (let n = 0; n < cap; n++) {
    const side = pos.turn, m = choose(pos, levels[side], rnd);
    if (!m) break;
    const human = who[side] !== 'cpu', t = think(side, time, n);
    if (human) {        // a piece picked up a moment before it is put down
      const pk = Math.min(pick * (0.6 + 0.8 * time()), t * 0.5), f = from(m);
      say(gap + t - pk, 'select', { side, who: who[side], piece: pos.b[f] & 7, rank: rankFor(f, side), pan: panOf(f) });
      gap = pk;
    } else gap += t;
    const { o, st } = report(pos, m, who[side]);
    say(gap, 'chess', o);
    gap = 0;
    if (st.over) {
      const winner = st.winner;
      // as chess.js: a loss to the computer, or a draw, is 'over'; a win (or a friend's) is 'win'
      const lostToCpu = vs && winner != null && who[winner] === 'cpu';
      say(0.35, lostToCpu || winner == null ? 'over' : 'win', { winner, draw: winner == null, how: st.over });
      return out;
    }
  }
  return out;
}

export const game_ = game;
export const SESSIONS = {
  won: () => game({ seed: 27, levels: ['medium', 'easy'], who: ['you', 'cpu'], think: (s, r, n) => (s === 0 ? (n < 8 ? 1.4 + 1.6 * r() : 2.2 + 3 * r()) : 0.9 + 0.5 * r()) }),
  lost: () => game({ seed: 30, levels: ['easy', 'medium'], who: ['you', 'cpu'], think: (s, r, n) => (s === 0 ? (n < 8 ? 1.4 + 1.6 * r() : 2.2 + 3.5 * r()) : 1.0 + 0.6 * r()) }),
  friends: () => game({ seed: 3, levels: ['medium', 'medium'], who: ['friend', 'friend'], think: (s, r) => 0.7 + 1.3 * r(), pick: 0.5, cap: 80, vs: false }),
};

// node tools/audition/chess/play.mjs won : prints the session
if (typeof process !== 'undefined' && process.argv[1] && process.argv[1].endsWith('play.mjs')) {
  const s = SESSIONS[process.argv[2] || 'won']();
  const moves = s.filter(e => e[1] === 'chess');
  console.log(s.length, 'events', moves.length, 'moves', s.reduce((a, e) => a + e[0], 0).toFixed(1), 's; end', JSON.stringify(s.at(-1)), 'captures', moves.filter(e => e[2].taken).length, 'checks', moves.filter(e => e[2].check).length, 'castles', moves.filter(e => e[2].castle).length, 'promos', moves.filter(e => e[2].promo).length);
}
