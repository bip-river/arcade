// Reversi: the computer's thinking, off the main thread so the music and the discs keep
// moving while it thinks.
import { choose, hint } from './reversi.js';

self.onmessage = e => {
  const { id, what, S, level } = e.data;
  const out = what === 'hint' ? hint(S) : choose(S, level);
  self.postMessage({ id, out });
};
