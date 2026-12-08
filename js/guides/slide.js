// Sliding blocks' strategy guide: principles only, for now. Nothing is hidden in this
// game, so every principle can be seen on the board; the first levels of the ladder are
// short enough to try each one out.

import { sbFig } from './slidefig.js';

// How to play, in pictures.
export const howto = {
  title: 'Sliding blocks',
  panels: [
    { head: 'Slide', fig: sbFig({
      alt: 'A block lying across slides sideways, and an upright block slides up and down.',
      blocks: { red: [2, 0, 2, 'across'], a: [0, 0, 2, 'across'], b: [3, 4, 3, 'upright'] },
      start: 'Drag a block to slide it.',
      script: [
        { say: 'A block lying across slides side to side.', slide: ['a', 2] },
        { say: 'An upright block slides up and down.', slide: ['b', 0] },
        { say: 'Blocks never turn or jump.', slide: ['b', 3] },
      ] }) },
    { head: 'Free the red block', fig: sbFig({
      alt: 'An upright block stands in the red block’s way. It slides down, and the red block leaves through the gap.',
      blocks: { red: [2, 0, 2, 'across'], a: [1, 3, 2, 'upright'], b: [5, 0, 3, 'across'] },
      start: 'The red block wants out through the gap.',
      script: [
        { say: 'A block is in its way.', bad: ['a'] },
        { say: 'Slide it clear…', slide: ['a', 3] },
        { say: '…and out goes the red block. Solved!', out: true },
      ] }) },
    { head: 'Moves', fig: sbFig({
      alt: 'A block slides the whole width of the yard in one move.',
      blocks: { red: [2, 0, 2, 'across'], a: [4, 0, 2, 'across'] },
      start: 'Each level shows the fewest moves it takes.',
      script: [
        { say: 'One slide is one move, short or long.', slide: ['a', 4] },
        { say: 'Can you match the fewest?' },
      ] }) },
  ],
  fine: 'Sliding the same block again right away doesn’t add a move.\nThe levels get harder as the numbers go up, and you can play any level at any time.\nHint shows a move on a shortest way out. Undo goes back as far as you like, and Reset puts the level back as it started.',
};

export const guide = {
  game: 'slide',
  title: 'Playing Sliding blocks well',
  tips: [
    { head: 'Start at the gap and work backward.', text: 'Look along the red block’s row to the gap. Every block standing in that row has to leave it. Those are your real targets.', fig: sbFig({
      mode: 'still', alt: 'Two upright blocks stand in the red block’s row, between it and the gap.',
      blocks: { red: [2, 0, 2, 'across'], a: [1, 2, 2, 'upright'], b: [2, 4, 3, 'upright'], c: [0, 3, 3, 'across'], d: [5, 1, 2, 'across'] },
      script: [{ say: 'These two block the red row. They must go.', bad: ['a', 'b'] }] }) },
    { head: 'For each block in the way, ask what stops it.', text: 'Usually another block, which is stopped by a third. Follow the chain to a block that can move now, and start there.' },
    { head: 'A long upright block clears the red row only at the bottom.', text: 'It’s three squares tall, so anywhere higher it still covers the row. Make room for it to drop all the way down.', fig: sbFig({
      alt: 'A long upright block still covers the red row one step down. Only at the bottom is the row clear.',
      blocks: { red: [2, 0, 2, 'across'], a: [0, 3, 3, 'upright'] },
      start: 'A long block stands in the red row.',
      script: [
        { say: 'One step down? Still in the way.', slide: ['a', 1], bad: ['a'] },
        { say: 'All the way down clears the row.', slide: ['a', 3], ok: ['a'] },
        { say: 'Out goes the red block!', out: true },
      ] }) },
    { head: 'A short upright block can go up or down.', text: 'Pick the side that doesn’t shut in a block you still need to move.' },
    { head: 'Sometimes the red block has to back up.', text: 'Sliding it away from the gap can let an upright block cross behind it. Going backward is often the way forward.' },
    { head: 'Empty squares are what you move with.', text: 'A slide doesn’t add or remove space. It moves the space somewhere else. Before a slide, check where the space ends up and whether the next block can use it.' },
    { head: 'Slide as far as you need in one go.', text: 'One slide is one move, however far it goes. Stopping short and sliding the same block again later costs an extra move.' },
    { head: 'To match the fewest moves, solve it first.', text: 'Once you know a way out, tap Reset and look for moves you can skip. A block you moved twice is the first place to look.' },
  ],
  fine: 'Every level can be solved. The fewest moves shown for a level is exact: a search tries every position the blocks can reach. Hint shows a move on a shortest way out from where you are.',
};
