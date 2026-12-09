// Pyramid's strategy guide: principles, and lessons played on real positions.
//
// A lesson's pyramid is written row by row from the top, 28 places, "--" where a card
// has gone. The stock runs bottom to top (the last card is turned next), `draw` is the
// turned card, and the waste runs bottom to top (its last card is the one showing).
// tests/guides.test.mjs checks every verdict here with the solver.
//
// Every lesson turns on the same question a player can answer from the table: which
// cards can still pair with which. None depends on the order of the stock.

import { withPuzzles } from './puzzlerun.js';

// How to play, in pictures. A small pyramid: each card is covered by the two below it.
const pyr = rows => rows.flatMap((row, r) => row.split(' ').map((c, k) => ({ cards: c, x: (rows.length - 1 - r) / 2 + k + 0.5, y: r * 0.5, fan: 'none' })));
export const howto = {
  title: 'Pyramid',
  panels: [
    { head: 'Pairs that make 13', fig: {
      kind: 'cards', mode: 'play', span: 4, alt: 'A 6 and a 7 are tapped and leave. Then a king leaves on its own.',
      piles: pyr(['4s', 'Kh 9d', '6c 7d 3h']),
      start: 'Find two cards that add up to 13.',
      steps: [
        { say: 'Tap one…', tap: '6c', ring: ['6c'] },
        { say: '…and the other. 6 + 7 = 13!', tap: '7d', drop: ['6c', '7d'] },
        { say: 'A king is 13 by itself. Tap it alone.', tap: 'Kh', drop: ['Kh'] },
      ] } },
    { head: 'Free cards', fig: {
      kind: 'cards', mode: 'play', span: 4, alt: 'A covered card can’t be used. When the two cards on it are gone, it’s free.',
      piles: pyr(['4s', '9d Kh', '6c 7d 3h']),
      start: 'A card is free when nothing covers it.',
      steps: [
        { say: 'This 9 is covered. Not yet!', bad: ['9d'] },
        { say: 'Take away the two on top of it…', drop: ['6c', '7d'] },
        { say: '…and now it’s free.', ok: ['9d'] },
      ] } },
    { head: 'Stock', fig: {
      kind: 'cards', mode: 'play', span: 4, alt: 'The stock turns up a 10, which pairs with a 3 in the pyramid.',
      piles: [...pyr(['4s', '9d Kh', '6c 8d 3h']), { cards: '#1 #2', x: 1, y: 2.3, fan: 'none' }, { cards: '', x: 2.1, y: 2.3, fan: 'none' }],
      start: 'No pair in the pyramid?',
      steps: [
        { say: 'Tap the stock to turn a card.', tap: '#2', add: [['Ts', 7]] },
        { say: 'You can pair it with a free card.', tap: 'Ts', ring: ['Ts'] },
        { say: '10 + 3 = 13!', tap: '3h', drop: ['Ts', '3h'] },
      ] } },
    { head: 'Card values', fig: {
      kind: 'cards', mode: 'still', span: 4.6, alt: 'An ace counts 1, a jack 11, a queen 12 and a king 13.',
      piles: [{ cards: 'Ah', x: 0, y: 0, fan: 'none' }, { cards: 'Jc', x: 1.2, y: 0, fan: 'none' }, { cards: 'Qd', x: 2.4, y: 0, fan: 'none' }, { cards: 'Ks', x: 3.6, y: 0, fan: 'none' }],
      steps: [{ say: 'Ace 1, jack 11, queen 12, king 13.', num: { Ah: 1, Jc: 11, Qd: 12, Ks: 13 } }] } },
  ],
  fine: 'Clear the whole pyramid to win.\nWhen the stock runs out, you can deal it again twice.\nDeals are random, so some can’t be cleared. Hint shows a winning move when there is one.',
};

// The lessons, played on real positions; each level lists its own.
const LESSONS = [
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
  ];

// Three levels (Jack, 2026-12-09); the three lessons are the puzzles.
export const guide = {
  game: 'pyramid',
  title: 'Playing Pyramid well',
  ...withPuzzles([
    { name: 'Beginner', tips: [
    { head: 'Take kings right away.', text: 'A king goes on its own and costs nothing, so there’s never a reason to leave one.', fig: {
      kind: 'cards', mode: 'play', span: 4, alt: 'A free king is tapped and leaves, and the card it covered is free.',
      piles: pyr(['4s', '9d 5c', 'Kh 2d 8s']),
      start: 'A king is free.',
      steps: [
        { say: 'Tap it. It goes by itself.', tap: 'Kh', drop: ['Kh'] },
        { say: 'One card fewer, and nothing lost.' },
      ] } },
    { head: 'Choose the pair that uncovers something.', text: 'When two pairs are both safe, take the one that frees a new card.' },
    ] },
    { name: 'Intermediate', tips: [
    { head: 'A card can never pair with a card covering it.', text: 'One of the two would have to go first, and neither can.', fig: {
      kind: 'cards', mode: 'still', span: 3, alt: 'A six resting on a seven and a nine',
      piles: [
        { cards: '6h', x: 1, y: 0, fan: 'none' }, { cards: '7c', x: 0.5, y: 0.55, fan: 'none' }, { cards: '9d', x: 1.5, y: 0.55, fan: 'none' },
      ],
      steps: [
        { say: 'The 6 covers the 7. The 7 would have to go before the 6 could be reached, so these two can <b>never</b> make a pair.', bad: ['6h', '7c'] },
      ],
    } },
    { head: 'The pyramid comes before the stock.', text: 'Pairing the turned card with the waste clears nothing from the pyramid, and can use up the last partner a pyramid card had.'},
    ], puzzles: [LESSONS[0], LESSONS[1]] },
    { name: 'Advanced', tips: [
    { head: 'Count the partners.', text: 'There are four of each rank. When a pyramid card has only one partner left that it can reach, save that partner for it.'},
    { head: 'Use the first pass to look.', text: 'After each redeal the stock comes around in the same order, minus the cards you’ve taken. What you saw is what you’ll get.' },
    { head: 'Each stock card comes around three times.', text: 'You can deal the stock again twice. A pair you skip now can still be made on a later pass.' },
    ], puzzles: [LESSONS[2]] },
  ]),
  fine: 'Lessons don’t count in your statistics. Deals are random. A deal the app can prove hopeless from the start is skipped. Lessons and hints use the same search to check whether the pyramid can still be cleared.',
};
