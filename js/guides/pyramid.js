// Pyramid's strategy guide: principles, and lessons played on real positions.
//
// A lesson's pyramid is written row by row from the top, 28 places, "--" where a card
// has gone. The stock runs bottom to top (the last card is turned next), `draw` is the
// turned card, and the waste runs bottom to top (its last card is the one showing).
// tests/guides.test.mjs checks every verdict here with the solver.
//
// Every lesson turns on the same question a player can answer from the table: which
// cards can still pair with which. None depends on the order of the stock.

export const guide = {
  game: 'pyramid',
  title: 'Playing Pyramid well',
  tips: [
    { head: 'Take kings right away.', text: 'A king goes on its own and costs nothing, so there’s never a reason to leave one.' },
    { head: 'A card can never pair with a card covering it.', text: 'One of the two would have to go first, and neither can. So before you use a card, ask which other card needs it.', lesson: 0 , fig: {
      kind: 'cards', mode: 'still', span: 3, alt: 'A six resting on a seven and a nine',
      piles: [
        { cards: '6h', x: 1, y: 0, fan: 'none' }, { cards: '7c', x: 0.5, y: 0.55, fan: 'none' }, { cards: '9d', x: 1.5, y: 0.55, fan: 'none' },
      ],
      steps: [
        { say: 'The 6 covers the 7. The 7 would have to go before the 6 could be reached, so these two can <b>never</b> make a pair.', bad: ['6h', '7c'] },
      ],
    } },
    { head: 'Count the partners.', text: 'There are four of each rank. When a pyramid card has only one partner left that it can reach, save that partner for it.', lesson: 2 },
    { head: 'The pyramid comes before the stock.', text: 'Pairing the turned card with the waste clears nothing from the pyramid, and can use up the last partner a pyramid card had.', lesson: 1 },
    { head: 'Use the first pass to look.', text: 'After each redeal the stock comes around in the same order, minus the cards you’ve taken. What you saw is what you’ll get.' },
    { head: 'Choose the pair that uncovers something.', text: 'When two pairs are both safe, take the one that frees a new card.' },
  ],
  fine: 'Lessons don’t count in your statistics. Deals are random. A deal the app can prove hopeless from the start is skipped. Lessons and hints use the same search to check whether the pyramid can still be cleared.',
  lessons: [
    {
      title: 'Who else needs it?',
      pyr: '8s Jh 2d 5h 2h Tc 6c 9d -- 4d -- 4c -- -- -- -- -- -- -- -- -- -- -- -- -- -- -- --',
      stock: '', draw: '9s', waste: '8h 8c 7d 5d 8d Ah 5c Jc 7c 6s 3h Qh 5s 6d 7h', passes: 1,
      ask: 'The 9 of spades is turned, and two 4s are free: the 4 of clubs and the 4 of diamonds. Before you choose, find the 9 of diamonds in the pyramid and work out which 4 it needs.',
      answer: '4c+9s',
      right: 'Right! The 4 of clubs covers the 9 of diamonds, so those two can never pair. The 4 of diamonds is the only 4 left that can take that 9, and you kept it.',
      wrong: {
        '4d+9s': 'Now the pyramid can’t be cleared. The 9 of diamonds needs a 4, and the only one left is the 4 of clubs, which covers it. Neither can go first. Undo and use the other 4.',
        stock: 'Now the pyramid can’t be cleared. Undo, and pair the 9 of spades with one of the two 4s.',
      },
    },
    {
      title: 'The pyramid comes first',
      pyr: 'Th Ac 2s 2c 5s 5h Qc 6h 5d 3d -- -- 4s 7s 9h -- -- -- 4c 4h -- -- -- -- -- 9s -- --',
      stock: '', draw: '4d', waste: '6c 8s Jc Qd 7c 3h Tc Ad Ts 7h 8c 3s Jd 9d 6s 8h 9c', passes: 0,
      ask: 'The 4 of diamonds is turned. It pairs with the 9 of clubs on the waste, or with the 9 of spades at the bottom of the pyramid. Look at what’s above that 9 of spades before you choose.',
      answer: '4d+9s',
      right: 'Right! The other three 4s are all above the 9 of spades, so none of them can ever pair with it. Only a 4 from the stock can take it, and the 4 of diamonds was the last one.',
      wrong: {
        '4d+9c': 'Now the pyramid can’t be cleared. The 9 of spades needs a 4, and the three that are left are all above it. The 4 of diamonds was the only one that could take it. Undo and try again.',
        stock: 'Now the pyramid can’t be cleared. Turning sent the 4 of diamonds around again for nothing. Undo and use it.',
      },
    },
    {
      title: 'Count the partners',
      pyr: '6c 2c Td Qc Kc 9d 6d 3d -- 6h 3h 3s -- -- 4c -- -- -- -- -- Ts -- -- -- -- -- -- --',
      stock: '', draw: '', waste: 'Jd 7h 7c Ac Th Jh 4h 7s As 2d Qd 9c', passes: 0,
      ask: 'The 10 of spades is free, and so are two 3s: the 3 of hearts and the 3 of spades. Near the top is the 10 of diamonds. Work out which 3s could ever pair with it, then choose.',
      answer: '3s+Ts',
      right: 'Right! The 3 of spades and the 3 of diamonds are both under the 10 of diamonds, so neither can pair with it. The 3 of hearts sits clear of it and is the only 3 that can, so it had to be kept.',
      wrong: {
        '3h+Ts': 'Now the pyramid can’t be cleared. The 10 of diamonds needs a 3, and the two that are left are both under it. The 3 of hearts was the only one clear of it. Undo and use the other 3.',
        stock: 'Now the pyramid can’t be cleared. Undo, and pair the 10 of spades with one of the two 3s.',
      },
    },
  ],
};
