// Checkers puzzles from the strategy guide (js/guides/checkers.js): a position, and a
// line of moves in turn. The player's moves are the even ones (any of those split by '|'
// is right); the odd ones are the other side's answers. The game (js/games/checkers.js)
// plays them; tests/guides.test.mjs proves each with the game's own search.

import { sq } from './checkersfig.js';

const GLYPH = { '.': 0, r: 1, R: 2, w: -1, W: -2 };

// A puzzle's position as a game state, red to move.
export function puzzleState(P) {
  const b = P.rows.join('').split('').map(ch => GLYPH[ch]);
  return { b, turn: 1, forced: true, quiet: 0, ply: 0, seen: {}, over: null };
}

// The moves a step of the line allows, each as { from, path } of board squares.
export const stepMoves = (P, i) => P.line[i].split('|').map(t => {
  const [from, ...path] = t.trim().split(/\s+/).map(sq);
  return { from, path };
});
const same = (a, b) => a.from === b.from && a.path.join() === b.path.join();

// With a move `m` just played at step `i`: 'wrong', or what comes next: 'reply' (the
// other side answers), 'next' (the player again) or 'done'. Without a move: the move the
// line plays at step `i`.
export function puzzleStep(P, i, m) {
  if (!m) return stepMoves(P, i)[0];
  if (!stepMoves(P, i).some(x => same(x, m))) return 'wrong';
  if (i + 1 >= P.line.length) return 'done';
  return (i + 1) % 2 ? 'reply' : 'next';
}

// What the bar over the board says the puzzle is: "Advanced puzzle 1 of 3: Corner the king".
export function puzzleTitle(guide, n) {
  const P = guide.lessons[n], L = guide.levels[P.level];
  return `${L.name} puzzle ${P.n + 1} of ${L.puzzles.length}: ${P.title}`;
}
