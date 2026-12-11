// Spider's strategy guide: principles in three levels, no lessons yet. Hint plans ahead
// knowing every card (the stock too), so a lesson checked by it could reward luck.

import { withPuzzles } from './puzzlerun.js';

const slot = (x, y) => ({ cards: '', x, y, fan: 'none', slot: true });

// How to play, in pictures.
export const howto = {
  title: 'Spider',
  panels: [
    { head: 'Build down', fig: {
      kind: 'cards', mode: 'play', span: 4, alt: 'An 8 of diamonds moves onto a 9 of spades, and the card under it turns over.',
      piles: [{ cards: '#1 8d', x: 0.5, y: 0 }, { cards: '9s', x: 1.5, y: 0 }, { cards: '#2 6h', x: 2.5, y: 0 }],
      start: 'One rank lower, any suit.',
      steps: [
        { say: 'Tap a card. It goes on a card one higher.', tap: '8d', move: [['8d', 1]] },
        { say: 'The card under it turns over.', flip: [['#1', '7c']] },
        { say: 'Now the 7 fits on the 8.', tap: '7c', move: [['7c', 1]] },
      ] } },
    { head: 'Move a run', fig: {
      kind: 'cards', mode: 'play', span: 4, alt: 'A 9 and 8 of spades move together onto a 10. A 7 of hearts on a 8 of clubs cannot move with it.',
      piles: [{ cards: '9s 8s', x: 0.5, y: 0 }, { cards: 'Th', x: 1.5, y: 0 }, { cards: '8c 7h', x: 2.5, y: 0 }],
      start: 'Cards in one suit move together.',
      steps: [
        { say: 'The 9 and 8 of spades go as one.', tap: '9s', move: [['9s', 1], ['8s', 1]] },
        { say: 'Mixed suits move one card at a time.', ring: ['7h'] },
      ] } },
    { head: 'Finish a run', fig: {
      kind: 'cards', mode: 'play', span: 4, fanY: 0.17, alt: 'An ace of spades completes a run from king to ace, and the run leaves the table.',
      piles: [{ cards: 'Ks Qs Js Ts 9s 8s 7s 6s 5s 4s 3s 2s', x: 0.5, y: 0 }, { cards: 'As', x: 2.2, y: 0 }],
      start: 'King down to ace, all one suit.',
      steps: [
        { say: 'Add the ace…', tap: 'As', move: [['As', 0]] },
        { say: '…and the run leaves the table. Make eight to win!', drop: ['Ks', 'Qs', 'Js', 'Ts', '9s', '8s', '7s', '6s', '5s', '4s', '3s', '2s', 'As'] },
      ] } },
    { head: 'Deal a row', fig: {
      kind: 'cards', mode: 'play', span: 4, alt: 'The stock is tapped and one card is dealt onto every column.',
      piles: [{ cards: '#1 #2', x: 3, y: 0, fan: 'none' }, { cards: 'Kc', x: 0, y: 1.2 }, { cards: '9d', x: 1, y: 1.2 }, { cards: '4s', x: 2, y: 1.2 }],
      start: 'No good move left?',
      steps: [
        { say: 'Tap the stock. Every column gets a card.', tap: '#2', drop: ['#2'], add: [['Qh', 1], ['3c', 2], ['Jd', 3]] },
        { say: 'Every column needs a card before you deal.', ring: ['Qh', '3c', 'Jd'] },
      ] } },
  ],
  fine: 'You can drag cards too.\nPick 1, 2 or 4 suits in the menu. One is easiest.\nPoints: start at 500, minus 1 a move, plus 100 a run.\nDeals are random, so some can’t be won, more often with more suits. Hint plans ahead knowing every card, even face-down ones and the stock.',
};

export const guide = {
  game: 'spider',
  title: 'Playing Spider well',
  ...withPuzzles([
    { name: 'Beginner', tips: [
      { head: 'Turn over hidden cards first.', text: 'When two moves look alike, take the one that uncovers a face-down card.', fig: {
        kind: 'cards', mode: 'play', span: 4, alt: 'Two 7s could move onto an 8. The one with a face-down card under it moves, and that card turns over.',
        piles: [{ cards: '#1 7c', x: 0.5, y: 0 }, { cards: '7d', x: 1.5, y: 0 }, { cards: '8s', x: 2.5, y: 0 }],
        start: 'Two 7s can move. Which one?',
        steps: [
          { say: 'The one with a hidden card under it.', ring: ['7c'] },
          { say: 'The one with a hidden card under it.', tap: '7c', move: [['7c', 2]] },
          { say: 'Now there’s a new card to use.', flip: [['#1', 'Qh']] },
        ] } },
      { head: 'Build in one suit when you can.', text: 'Only runs in one suit move together, so a mixed pile gets stuck.' },
      { head: 'Empty a column.', text: 'An empty column takes any card, which makes it the best space on the table.' },
    ] },
    { name: 'Intermediate', tips: [
      { head: 'Use an empty column as a stepping stone.', text: 'Park a card there to sort a mixed pile into one suit, then move it back.' },
      { head: 'Tidy up before you deal.', text: 'A new row lands on every column, so finish your one-suit runs first.' },
    ] },
    { name: 'Advanced', tips: [
      { head: 'Put high cards in empty columns.', text: 'A king or queen there can hold a long run. A low card soon blocks the space again.' },
      { head: 'Don’t break a run in one suit for nothing.', text: 'Split one only to uncover a card or finish a run. Joined again later, it costs moves.' },
    ] },
  ]),
  fine: 'Deals are random. Hint plans its moves knowing every card, even face-down ones and the stock.',
};
