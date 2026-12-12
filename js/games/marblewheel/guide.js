// Marble wheel's How to play (in pictures) and its guide: a toy has nothing to win, so the
// guide is ideas to try, not strategy.

import { scene } from '../../guides/sketch.js';
import { withPuzzles } from '../../guides/puzzlerun.js';

// A corner of the wheel, 100 wide and 70 tall: four columns of holes over four hand bells.
const COLX = [26, 42, 58, 74], HUE = [18, 95, 172, 250];
const room = `<rect width="100" height="70" fill="#0f1f27"/>` +
  `<defs><linearGradient id="mwd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a3d17"/><stop offset=".45" stop-color="#f4dc9e"/><stop offset="1" stop-color="#5a3d17"/></linearGradient></defs>` +
  `<rect x="16" y="4" width="68" height="36" fill="url(#mwd)"/>` +
  [10, 16, 22, 28, 34].map(y => COLX.map(x => `<ellipse cx="${x}" cy="${y}" rx="2.6" ry="${2.4 - Math.abs(y - 22) / 10}" fill="#1b1208"/>`).join('')).join('') +
  COLX.map((x, i) => `<path d="M${x - 1.6} 52q-.6 3-3 6.500h9.200q-2.400-3.500-3-6.500z" fill="#b58a3c"/><path d="M${x - 2.600} 55.700h5.200" stroke="hsl(${HUE[i]},70%,58%)" stroke-width="1"/>`).join('') +
  `<path d="M12 64.500L90 67" stroke="#c9a55b" stroke-width="1"/>`;
const marble = i => `<circle r="2.3" fill="hsl(${HUE[i]},62%,56%)"/><circle cx="-.7" cy="-.8" r=".8" fill="#fff"/>`;
const wheelScene = o => scene({ h: 70, ground: room, tapR: 4, ...o });

export const howto = {
  title: 'Marble wheel',
  panels: [
    { head: 'Set a marble', fig: wheelScene({
      alt: 'A finger taps an empty hole on the wheel and a marble appears in it.',
      items: { m: { svg: marble(2), at: [58, 22], r: 0, hide: true } },
      start: 'Each column is a bell. Each row is an eighth note.',
      steps: [
        { say: 'Tap a hole to set a marble.', tap: [58, 22], set: { m: { hide: false } } },
        { say: 'Tap it again to take it out.', tap: [58, 22], set: { m: { hide: true } } },
      ] }) },
    { head: 'The wheel plays it', fig: wheelScene({
      alt: 'The wheel turns; the marble comes down to the bottom, falls and rings the bell under its column.',
      items: { m: { svg: marble(1), at: [42, 16], r: 0 } },
      start: 'Tap Play and the wheel turns.',
      steps: [
        { say: 'The marble comes down the wheel…', set: { m: { at: [42, 34] } } },
        { say: '…falls at the bottom…', set: { m: { at: [42, 49] } } },
        { say: '…and rings its bell, on the beat.', set: { m: { at: [52, 65] } } },
      ] }) },
    { head: 'Low to high', fig: wheelScene({
      alt: 'Four bells, left to right, ring from low to high.',
      items: { a: { svg: marble(0), at: [26, 49], r: 0 }, d: { svg: marble(3), at: [74, 49], r: 0 } },
      start: 'Left is low, right is high.',
      steps: [
        { say: 'A marble on the left rings low.' },
        { say: 'One on the right rings high.' },
      ] }) },
  ],
  fine: 'One turn of the wheel is the whole tune, and it plays round and round. A marble that has fallen leaves a ring of its color in its hole; it rides the lift back up and drops in again at the top. Drag the wheel to turn it by hand. Every note is in the tune’s key, and a quiet band follows what you lay; turn it off in the menu.\nThere is nothing to win. Tunes opens another tune or a wheel you kept. Keep saves a wheel you like under a name you give it.',
};

export const guide = {
  game: 'marblewheel',
  title: 'Ideas for Marble wheel',
  ...withPuzzles([
    { name: 'Beginner', tips: [
      { head: 'Change one note first.', text: 'Move one marble of the tune one column over, and let the wheel come round to it.' },
      { head: 'The thick lines are bars.', text: 'The tune starts again at the bright line, and each thick line after it begins a new bar.' },
    ] },
    { name: 'Intermediate', tips: [
      { head: 'Fill a gap.', text: 'Where a note is held, set a marble one row after it, a step up or down, to make the tune walk.' },
      { head: 'Two marbles in a row make a chord.', text: 'Set a second marble two columns to the right of a note: two apart always sounds sweet.' },
    ] },
    { name: 'Advanced', tips: [
      { head: 'Write an answer.', text: 'Leave the first four bars as they are and change the last four, so the tune asks and you answer.' },
      { head: 'A round is the tune again, later.', text: 'Try Frère Jacques: the same tune is laid four times, each two bars after the last.' },
    ] },
  ]),
};
