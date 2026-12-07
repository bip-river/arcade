// Sliding blocks' strategy guide: principles only, for now. Nothing is hidden in this
// game, so every principle can be seen on the board; the first levels of the ladder are
// short enough to try each one out.

export const guide = {
  game: 'slide',
  title: 'Playing Sliding blocks well',
  tips: [
    { head: 'Start at the gap and work backward.', text: 'Look along the red block’s row to the gap. Every block standing in that row has to leave it. Those are your real targets.' },
    { head: 'For each block in the way, ask what stops it.', text: 'Usually another block, which is stopped by a third. Follow the chain to a block that can move now, and start there.' },
    { head: 'A long upright block clears the red row only at the bottom.', text: 'It’s three squares tall, so anywhere higher it still covers the row. Make room for it to drop all the way down.' },
    { head: 'A short upright block can go up or down.', text: 'Pick the side that doesn’t shut in a block you still need to move.' },
    { head: 'Sometimes the red block has to back up.', text: 'Sliding it away from the gap can let an upright block cross behind it. Going backward is often the way forward.' },
    { head: 'Empty squares are what you move with.', text: 'A slide doesn’t add or remove space. It moves the space somewhere else. Before a slide, check where the space ends up and whether the next block can use it.' },
    { head: 'Slide as far as you need in one go.', text: 'One slide is one move, however far it goes. Stopping short and sliding the same block again later costs an extra move.' },
    { head: 'To match the fewest moves, solve it first.', text: 'Once you know a way out, tap Reset and look for moves you can skip. A block you moved twice is the first place to look.' },
  ],
  fine: 'Every level can be solved. The fewest moves shown for a level is exact: a search tries every position the blocks can reach. Hint shows a move on a shortest way out from where you are.',
};
