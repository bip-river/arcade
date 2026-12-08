// Mahjong's strategy guide: principles only, for now. Tiles under other tiles are hidden,
// so a position cannot be judged for certain by eye; the principles are what the search
// behind Hint bears out most often.

export const guide = {
  game: 'mahjong',
  title: 'Playing Mahjong well',
  tips: [
    { head: 'Before you take a pair, find the rest of its kind.', text: 'Each face appears four times. How many of the four are free, and where the others lie, tells you whether the pair is safe.' },
    { head: 'All four free? Take all four.', text: 'When every tile of a kind still on the board is free, taking them can never hurt. The same goes for the last two of a kind.' },
    { head: 'Three free is the real decision.', text: 'You can take only two, and the one you leave must wait for the fourth. Leave the one doing the least harm where it is. Take the tiles that sit on other tiles or block a row.' },
    { head: 'Take from the tall stacks and the long rows first.', text: 'They hide the most tiles. A pair that uncovers something is worth more than one that only tidies an edge.' },
    { head: 'A pair that opens nothing can wait.', text: 'It will still be there later, and one of its tiles may be the partner you need for something better.' },
    { head: 'Flowers and seasons are your loosest tiles.', text: 'Any flower goes with any flower and any season with any season, so choose the two that free the most.' },
    { head: 'When you’re stuck, undo before you shuffle.', text: 'Undo goes back as far as you like, and the board as dealt can always be cleared. Shuffle is there when you’d rather keep going, but best times only count for boards cleared without it.' },
  ],
  fine: 'Every deal can be cleared: a shuffle is only dealt if a quick search finds a way through. Hint knows the hidden tiles, so the pair it rings always keeps the board clearable.',
};
