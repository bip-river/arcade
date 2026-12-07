// Klondike's strategy guide: principles only. Its hints know the cards that lie face
// down, so a lesson checked by the solver could reward luck the player had no way to
// see; until there are positions whose answer shows on the table, there are no lessons.

export const guide = {
  game: 'klondike',
  title: 'Playing Klondike well',
  tips: [
    { head: 'Turn over face-down cards first.', text: 'When you have two moves, take the one that uncovers a hidden card. Focus on the columns with the most face-down cards.' },
    { head: 'Play from the table before the stock.', text: 'A card moved within the table can uncover something. A card from the stock only adds to what’s there.' },
    { head: 'Don’t empty a column without a king ready.', text: 'Only a king can fill the gap. Without one ready, that column is wasted.' },
    { head: 'Choose which king with care.', text: 'A red king takes a black queen. Pick the king whose color lets your stuck cards move onto it.' , fig: {
      kind: 'cards', mode: 'play', span: 5, alt: 'Two kings, and a queen with a jack that only the black king can take',
      piles: [
        { cards: 'Kh', x: 0, y: 0, fan: 'none' }, { cards: 'Kc', x: 1.6, y: 0, fan: 'none' }, { cards: 'Qd Js', x: 3.4, y: 0 },
      ],
      start: 'Two kings to place, and a queen and jack that are stuck.',
      steps: [
        { say: 'The queen of diamonds needs a <b>black</b> king.', ring: ['Qd'] },
        { say: 'Place the king of clubs and the queen and jack follow. The king of hearts couldn’t have taken them.', move: [['Qd', 1], ['Js', 1]], ok: ['Kc'], bad: ['Kh'] },
      ],
    } },
    { head: 'Don’t rush cards to the foundations.', text: 'Aces and 2s can always go up. A higher card may still be needed on the table to hold a lower card of the other color, so keep the four foundations about even.' },
    { head: 'In draw three, taking a card changes what comes next.', text: 'Each card you take from the waste shifts which cards show on the next pass. If the card you need is hidden behind two others, taking one card earlier can bring it out.' },
  ],
  fine: 'Deals are random. A deal the app can prove hopeless from the start is skipped, so some deals you get still can’t be won. Hint works out its moves knowing every card, even face-down ones.',
};
