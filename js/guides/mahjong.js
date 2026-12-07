// Mahjong's strategy guide: principles only, for now. Tiles under other tiles are hidden,
// so a position cannot be judged for certain by eye; the principles are what the search
// behind Hint bears out most often.

export const guide = {
  game: 'mahjong',
  title: 'Playing Mahjong well',
  tips: [
    { head: 'Before you take a pair, find the rest of its kind.', text: 'Each face appears four times. How many of the four are free, and where the others lie, tells you whether the pair is safe.' },
    { head: 'All four free? Take all four.', text: 'When every tile of a kind still on the board is free, taking them can never hurt. The same goes for the last two of a kind.' },
    { head: 'Three free is the real decision.', text: 'You can take only two, and the one you leave must wait for the fourth. Leave the one that is doing least harm where it is: take the tiles that lie on other tiles or that close in a row.' },
    { head: 'Take from the tall stacks and the long rows first.', text: 'They hide the most tiles. A pair that uncovers something is worth more than a pair that only tidies an edge.' },
    { head: 'A pair that opens nothing can wait.', text: 'It will still be there later, and one of its tiles may be the partner you need for something better.' },
    { head: 'Flowers and seasons are your loosest tiles.', text: 'Any flower goes with any flower and any season with any season, so choose the two that free the most.' },
    { head: 'When you are stuck, undo before you shuffle.', text: 'Undo goes back as far as you like, and the board as dealt can always be cleared. Shuffle is there when you would rather go on, but a best time is kept only for a board cleared without it.' },
  ],
  fine: 'Hint knows the hidden tiles, as it does in Klondike: the pair it rings keeps the board clearable.',
};
