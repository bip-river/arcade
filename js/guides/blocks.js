// Blocks' strategy guide: principles only. The shapes come at random and the game has no
// end to reach, so there is no position a lesson could settle for certain.

import { blockSvg } from '../games/blocksart.js';
import { scene } from './sketch.js';

// How to play, in pictures. The well is six squares wide here; squares are 8 across.
const Q = 8, WX = 26, WY = 4, WROWS = 8;
const sq = (k, x, y) => `<g transform="translate(${x * Q} ${y * Q}) scale(${Q / 100})">${blockSvg(k)}</g>`;
const shape = (k, cells) => cells.map(([x, y]) => sq(k, x, y)).join('');
const spot = (col, row) => [WX + col * Q, WY + row * Q];          // an item's top left square
const well = `<rect x="${WX - 1.2}" y="${WY - 1.2}" width="${6 * Q + 2.4}" height="${WROWS * Q + 2.4}" rx="2" fill="#1b120d" stroke="#c9a55b" stroke-width="1"/>`
  + Array.from({ length: 5 }, (_, i) => `<path d="M${WX + (i + 1) * Q} ${WY}v${WROWS * Q}" stroke="#fff" stroke-opacity=".05" stroke-width=".4"/>`).join('');
const blocksScene = o => scene({ h: WY * 2 + WROWS * Q, ground: well, ...o });
const CORNER = [[[0, 0], [0, 1], [1, 1]], [[0, 0], [1, 0], [0, 1]]];
export const howto = {
  title: 'Blocks',
  panels: [
    { head: 'Move', fig: blocksScene({
      alt: 'A falling shape slides sideways, turns, and drops to the bottom.',
      items: { p: { svg: shape(2, CORNER[0]), at: spot(2, 0), r: 0 } },
      start: 'A shape falls into the well.',
      steps: [
        { say: 'Drag left or right to slide it.', set: { p: { at: spot(0, 1) } }, tap: [40, 40] },
        { say: 'Drag left or right to slide it.', set: { p: { at: spot(4, 2) } }, tap: [64, 44] },
        { say: 'Tap to turn it.', set: { p: { svg: shape(2, CORNER[1]), at: spot(4, 3) } }, tap: [66, 34] },
        { say: 'Swipe down to drop it.', set: { p: { at: spot(4, 6) } } },
      ] }) },
    { head: 'Fill rows', fig: blocksScene({
      alt: 'A shape drops into the gap in the bottom row. The full row clears and the squares above come down.',
      items: {
        row: { svg: shape(0, [[0, 0], [1, 0], [4, 0], [5, 0]]), at: spot(0, 7), r: 0 },
        up: { svg: shape(5, [[0, 0], [5, 0]]), at: spot(0, 6), r: 0 },
        p: { svg: shape(3, [[0, 0], [1, 0]]), at: spot(1, 0), r: 0 },
      },
      start: 'The bottom row has a gap.',
      steps: [
        { say: 'Fit the shape into the gap…', set: { p: { at: spot(2, 3) } } },
        { say: 'Fit the shape into the gap…', set: { p: { at: spot(2, 7) } } },
        { say: '…and the full row clears!', set: { p: { hide: true }, row: { hide: true } } },
        { say: 'Everything above comes down.', set: { up: { at: spot(0, 7) } } },
      ] }) },
    { head: 'Game over', fig: blocksScene({
      mode: 'still', alt: 'The well is stacked to the top, with gaps in every row.',
      items: { s: { svg: shape(1, [[0, 7], [1, 7], [2, 7], [4, 7], [5, 7], [0, 6], [1, 6], [3, 6], [4, 6]]) + shape(4, [[1, 5], [3, 5], [4, 5], [5, 5], [1, 4], [2, 4], [4, 4]]) + shape(6, [[2, 3], [3, 3], [4, 3], [2, 2], [3, 2], [3, 1], [3, 0], [2, 0]]), at: spot(0, 0), r: 0 } },
      steps: [{ say: 'No room for a new shape? Game over.' }] }) },
  ],
  fine: 'Two or more rows at once score extra. Every 8 rows is a new level, and the shapes fall faster.\nKeep sets the falling shape aside and brings back the one you kept, once for each shape.\nThe dashed outline shows where the shape will land. Hint outlines a good place for it. Leaving the game or opening a menu pauses it until you tap.',
};

export const guide = {
  game: 'blocks',
  title: 'Playing Blocks well',
  tips: [
    { head: 'Keep the top flat.', text: 'A flat surface takes any shape. Every bump or pit is a place only some shapes fit, and the more of those you have, the more often a shape has nowhere good to go.' },
    { head: 'Don’t cover a gap.', text: 'An empty square with a block over it can’t be filled until everything above it clears. One covered gap can hold up three or four rows.' },
    { head: 'Look at the shapes to come.', text: 'Three are shown. Before you set this one down, check that the next one still has a flat place afterward.' },
    { head: 'Use the small shapes for repairs.', text: 'The two and the corner fill pits that nothing else fits. When one comes, look for the worst spot on the surface before you look for a row.' },
    { head: 'Keep the long bar.', text: 'Leave one column open at a side, build the rest up evenly, and hold the bar of four in Keep. Dropped into the open column it clears four rows at once, which scores seven times as much as one row.' },
    { head: 'Or keep the shape that doesn’t fit.', text: 'Keep is also a way out. When the falling shape would leave a gap wherever it goes, set it aside and take the next one.' },
    { head: 'Stay low when it gets fast.', text: 'Points rise with the level, but so does the speed. From about level 5, clear rows as they come and give up on big clears. Height is time to think.' },
    { head: 'Slide under an overhang.', text: 'A shape that has landed can still slide for a moment. Lower it beside an overhang, then slide it under to fill a gap a straight drop can’t reach.' },
  ],
  fine: 'Hint weighs each place a straight drop can reach by the stack it would leave: rows cleared, gaps covered, height and bumps. It also checks that the next shape would still have a good place. It doesn’t look at Keep, at slides under an overhang, or more than one shape ahead.',
};
