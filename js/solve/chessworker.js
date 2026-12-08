// Runs the chess computer off the main thread, so the board stays smooth while it thinks.
// Gets { id, moves, level, what } where `moves` is the game so far from the usual starting
// position, and answers { id, move } or, for what: 'hint', { id, hint }.

import { Position } from '../games/chessrules.js';
import { choose, hint } from './chess.js';

self.onmessage = e => {
  const { id, moves, level, what } = e.data;
  const pos = new Position();
  for (const m of moves) pos.make(m);
  if (what === 'hint') self.postMessage({ id, hint: hint(pos) });
  else self.postMessage({ id, move: choose(pos, level) });
};
