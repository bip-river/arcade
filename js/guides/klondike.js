// Klondike's strategy guide: principles only. Its hints know the cards that lie face
// down, so a lesson checked by the solver could reward luck the player had no way to
// see; until there are positions whose answer shows on the table, there are no lessons.

export const guide = {
  game: 'klondike',
  title: 'Playing Klondike well',
  tips: [
    { head: 'Turn over face-down cards first.', text: 'When two moves are open, take the one that uncovers a hidden card, and work hardest on the columns with the most cards face down.' },
    { head: 'Play from the table before the stock.', text: 'A card moved within the table can uncover something. A card from the stock only adds to what is there.' },
    { head: 'Don’t empty a column without a king ready.', text: 'Only a king can fill the gap, so an empty column with no king to put in it is a column you have lost the use of.' },
    { head: 'Choose which king with care.', text: 'A red king wants a black queen next. Pick the king whose color lets the cards you are stuck on move across.' },
    { head: 'Don’t hurry cards to the foundations.', text: 'Aces and twos always go up. A higher card may still be needed on the table to hold a lower card of the other color, so keep the four foundations close to level.' },
    { head: 'In draw three, taking a card changes what comes next.', text: 'Each card you take from the waste shifts which cards show on the next pass. If the card you need is hidden behind two others, taking one card earlier can bring it out.' },
  ],
};
