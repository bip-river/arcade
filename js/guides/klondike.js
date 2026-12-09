// Klondike's strategy guide: principles only. Its hints know the cards that lie face
// down, so a lesson checked by the solver could reward luck the player had no way to
// see; until there are positions whose answer shows on the table, there are no lessons.

import { withPuzzles } from './puzzlerun.js';

// How to play, in pictures.
const STOCK = { cards: '#8 #9', x: 0, y: 0, fan: 'none' };
export const howto = {
  title: 'Klondike',
  panels: [
    { head: 'Build down', fig: {
      kind: 'cards', mode: 'play', span: 4, alt: 'A black 7 moves onto a red 8, and the face-down card under it turns over.',
      piles: [{ cards: '#1 7c', x: 0.5, y: 0 }, { cards: '8d', x: 1.5, y: 0 }, { cards: '#2 #3 Qh', x: 2.5, y: 0 }],
      start: 'Red on black, black on red.',
      steps: [
        { say: 'Tap a card. It goes one lower, on the other color.', tap: '7c', move: [['7c', 1]] },
        { say: 'The card under it turns over.', flip: [['#1', 'Js']] },
        { say: 'Now the jack can move too.', tap: 'Js', move: [['Js', 2]] },
      ] } },
    { head: 'Build up', fig: {
      kind: 'cards', mode: 'play', span: 4, alt: 'An ace goes up to a foundation, then the 2 and 3 of the same suit.',
      piles: [{ cards: '', x: 0, y: 0, fan: 'none', slot: true }, { cards: '', x: 1, y: 0, fan: 'none', slot: true }, { cards: '', x: 2, y: 0, fan: 'none', slot: true }, { cards: '', x: 3, y: 0, fan: 'none', slot: true },
        { cards: '9c Ah', x: 0.5, y: 1.25 }, { cards: 'Ks 2h', x: 1.5, y: 1.25 }, { cards: '3h', x: 2.5, y: 1.25 }],
      start: 'Four foundations, one for each suit.',
      steps: [
        { say: 'Aces go up first…', tap: 'Ah', move: [['Ah', 0]] },
        { say: '…then 2, 3, up to the king.', tap: '2h', move: [['2h', 0]] },
        { say: 'Get every card up there to win!', tap: '3h', move: [['3h', 0]] },
      ] } },
    { head: 'Stock', fig: {
      kind: 'cards', mode: 'play', span: 4, alt: 'The stock is tapped and turns up a card, which then plays onto the table.',
      piles: [STOCK, { cards: '', x: 1, y: 0, fan: 'none' }, { cards: '6s', x: 1, y: 1.25 }, { cards: 'Jd', x: 2, y: 1.25 }],
      start: 'No move on the table?',
      steps: [
        { say: 'Tap the stock for a new card.', tap: '#9', add: [['5h', 1]] },
        { say: 'Play it if it fits.', tap: '5h', move: [['5h', 2]] },
      ] } },
    { head: 'Empty column', fig: {
      kind: 'cards', mode: 'play', span: 4, alt: 'A king with a queen on it moves into an empty column.',
      piles: [{ cards: '', x: 0.5, y: 0, slot: true }, { cards: '#1 Kc Qd', x: 1.5, y: 0 }, { cards: '9s', x: 2.5, y: 0 }],
      start: 'A column is empty.',
      steps: [
        { say: 'Only a king can fill an empty column.', tap: 'Kc', move: [['Kc', 0], ['Qd', 0]] },
        { say: 'Cards on it come along.', flip: [['#1', '4h']] },
      ] } },
  ],
  fine: 'You can drag cards too.\n10 points for each card moved to a foundation. 5 for each card played from the waste or turned face up. Bonus points for finishing fast.\nDeals are random, so some can’t be won. Hint can see every card, even face-down ones.',
};

// Three levels (Jack, 2026-12-09). No lessons: the answer often depends on face-down
// cards nobody can see yet.
export const guide = {
  game: 'klondike',
  title: 'Playing Klondike well',
  ...withPuzzles([
    { name: 'Beginner', tips: [
    { head: 'Turn over face-down cards first.', text: 'When you have a choice, take the move that uncovers a hidden card.', fig: {
      kind: 'cards', mode: 'play', span: 4, alt: 'Two black 7s could move onto a red 8. The one with face-down cards under it moves, and a card turns over.',
      piles: [{ cards: '#1 #2 7c', x: 0.5, y: 0 }, { cards: '7s', x: 1.5, y: 0 }, { cards: '8d', x: 2.5, y: 0 }],
      start: 'Two 7s can move. Which one?',
      steps: [
        { say: 'The one with hidden cards under it.', ring: ['7c'] },
        { say: 'The one with hidden cards under it.', tap: '7c', move: [['7c', 2]] },
        { say: 'Now there’s a new card to use.', flip: [['#2', 'Ah']] },
      ] } },
    { head: 'Play from the table before the stock.', text: 'A table move can uncover a card, and a stock card can’t.' },
    { head: 'Don’t empty a column without a king ready.', text: 'Only a king can fill the gap.' },
    ] },
    { name: 'Intermediate', tips: [
    { head: 'Choose which king with care.', text: 'Pick the king whose color lets your stuck cards move onto it.' , fig: {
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
    { head: 'Two cards fit? Move the one hiding more.', text: 'When two black 6s could go on a red 7, take the one with more face-down cards under it.' },
    { head: 'Don’t rush cards to the foundations.', text: 'Aces and 2s can always go up, but a higher card may still be needed to hold a lower one.' },
    ] },
    { name: 'Advanced', tips: [
    { head: 'Keep the foundations about even.', text: 'A suit far ahead has sent up cards the table still needed. Then lower cards of the other color have nowhere to land.' },
    { head: 'In draw three, taking a card changes what comes next.', text: 'From a full stock, only every third card shows. Take one from the waste and the cards behind it shift into view.' },
    ] },
  ]),
  fine: 'Deals are random. A deal the app can prove hopeless from the start is skipped, so some deals you get still can’t be won. Hint works out its moves knowing every card, even face-down ones.',
};
