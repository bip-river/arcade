// FreeCell's strategy guide: principles, and lessons played on real positions.
//
// Each lesson is a position from a numbered game, part way through. `cells` are the four
// cells ("--" for an empty one), `home` the four foundations from the ace up, `cols` the
// eight columns from the top down. Every card is face up, so nothing here depends on
// luck. tests/guides.test.mjs checks every verdict with the solver.
//
// A move is named by the card that moves and where it goes: "5c>home", "5c>cell",
// "5c>6d" (onto that card) or "5c>empty".

import { withPuzzles } from './puzzlerun.js';

// How to play, in pictures.
// Four cells on the left and one foundation on the right (the game has four).
const TOP = [0, 1, 2, 3].map(x => ({ cards: '', x, y: 0, fan: 'none', slot: true }));
const HOME = [{ cards: '', x: 4.3, y: 0, fan: 'none', slot: true }];
export const howto = {
  title: 'FreeCell',
  panels: [
    { head: 'Build down', fig: {
      kind: 'cards', mode: 'play', span: 4, alt: 'A black 7 moves onto a red 8, then a red 6 onto the 7.',
      piles: [{ cards: 'Kd 7c', x: 0.5, y: 0 }, { cards: '2s 8d', x: 1.5, y: 0 }, { cards: 'Jc 6h', x: 2.5, y: 0 }],
      start: 'Every card is face up.',
      steps: [
        { say: 'Tap a card. It goes one lower, on the other color.', tap: '7c', move: [['7c', 1]] },
        { say: 'Red on black, black on red.', tap: '6h', move: [['6h', 1]] },
      ] } },
    { head: 'Cells', fig: {
      kind: 'cards', mode: 'play', span: 5.3, alt: 'A card in the way is parked in a free cell, and the ace under it goes up.',
      piles: [...TOP, ...HOME, { cards: '9d As Qh', x: 1.4, y: 1.25 }, { cards: '5c', x: 2.9, y: 1.25 }],
      start: 'Each of the four cells holds one card.',
      steps: [
        { say: 'Card in the way? Park it in a cell.', tap: 'Qh', move: [['Qh', 0]] },
        { say: 'Now the ace is free. Up it goes!', tap: 'As', move: [['As', 4]] },
      ] } },
    { head: 'Win', fig: {
      kind: 'cards', mode: 'play', span: 5.3, alt: 'An ace, 2 and 3 of the same suit go up in order.',
      piles: [...TOP, ...HOME, { cards: 'Td 3d', x: 0.9, y: 1.25 }, { cards: '8s 2d', x: 2.15, y: 1.25 }, { cards: 'Ad', x: 3.4, y: 1.25 }],
      start: 'Build each suit up from its ace.',
      steps: [
        { say: 'Ace…', tap: 'Ad', move: [['Ad', 4]] },
        { say: '…2…', tap: '2d', move: [['2d', 4]] },
        { say: '…3, up to the king. Finish all four suits to win!', tap: '3d', move: [['3d', 4]] },
      ] } },
    { head: 'Runs', fig: {
      kind: 'cards', mode: 'play', span: 5.3, alt: 'Three cards in order move together onto another column.',
      piles: [...TOP, ...HOME, { cards: 'Ks 9c 8h 7s', x: 1.4, y: 1.25 }, { cards: 'Td', x: 2.9, y: 1.25 }],
      start: '9, 8, 7: these are in order.',
      steps: [
        { say: 'Cards in order can move together…', tap: '9c', move: [['9c', 6], ['8h', 6], ['7s', 6]] },
        { say: '…if you have empty cells to carry them.', ring: ['9c', '8h', '7s'] },
      ] } },
  ],
  fine: 'You can drag cards too. Cards you no longer need go up on their own.\nEvery game here can be won. Hint shows a winning move, and tells you if the game can no longer be won.',
};

// The lessons, played on real positions; each level lists its own.
const LESSONS = [
    {
      title: 'A cell first',
      game: 158,
      cells: '9s 6d Kh 5d',
      home: ['Ah', 'As 2s 3s 4s 5s 6s 7s', 'Ad', 'Ac 2c 3c'],
      cols: ['9h Kd', 'Jh Qc Ts 7h', '8d 2h 5c Ks', '6c Td 5h 4c 3d', '4h Qh Th 8h 8c Jd Tc 9d 8s 7d', 'Jc 9c 2d 7c', '3h 4d Qs 6h', 'Kc Qd Js'],
      ask: 'All four cells are full. Two red 6s could go onto the 7 of clubs: the 6 of diamonds from its cell, or the 6 of hearts from its column. Which keeps this game winnable?',
      answer: '6d>7c',
      right: 'Right! Moving the 6 of diamonds empties a cell, and with a cell free the game opens up again. The 6 of hearts would have left all four cells full and the game stuck.',
      wrong: {
        '6h>7c': 'Now the game can’t be won. All four cells are still full. Only the queen of spades can move, and what it uncovers has nowhere to go. Undo and move the 6 from the cell.',
      },
    },
    {
      title: 'Look underneath',
      game: 108,
      cells: '4h 9h Kc 5h',
      home: ['Ah', 'As 2s 3s', 'Ac 2c 3c 4c 5c 6c 7c', 'Ad 2d'],
      cols: ['7s Qh 9c Th 8s', '6h 5s 4d', '2h 3d 7h', '3h Jh', '8d Td Ts Tc Kh Qs Jd', '8h 8c 6d Kd 6s 5d', 'Jc 9d Qc 9s 4s 7d', 'Ks Qd Js'],
      ask: 'All four cells are full. Two red 7s could go onto the 8 of spades: the 7 of hearts and the 7 of diamonds. Look at what’s under each before you choose.',
      answer: '7h>8s',
      right: 'Right! Under the 7 of hearts were the 3 of diamonds and the 2 of hearts, and both went straight home. That leaves an empty column, which is worth more than a cell.',
      wrong: {
        '7d>8s': 'Now the game can’t be won. The 7 of diamonds uncovered only the 4 of spades. That can go home, but under it is the 9 of spades, which fits nowhere, and with four full cells nothing else can move. Undo and try the other 7.',
      },
    },
    {
      title: 'Not home yet',
      game: 110,
      cells: 'Kc 9c Kd 4d',
      home: ['As 2s 3s 4s 5s 6s', 'Ac 2c 3c 4c', 'Ah 2h', 'Ad 2d'],
      cols: ['9d 6d', 'Js 3h 7c 6h 5c', 'Jc Th 9s 8h', '8s 4h 7h Ts Jh Tc 9h 8c', '5h 7s Td Jd 8d 7d 6c 5d', 'Kh Qc', '3d Qd Qs', 'Ks Qh'],
      ask: 'All four cells are full. The 5 of clubs can go home, and a tap would send it there. Before you do, look at the 4 of diamonds in its cell and ask what it’s waiting for. To move a card somewhere other than home, drag it.',
      answer: ['5c>6d', '4d>5c'],
      right: 'Right! The 4 of diamonds can only leave its cell onto a black 5, and the 5 of clubs is the only one showing. Kept on the table, it lets a cell come free.',
      wrong: {
        '5c>home': 'Now the game can’t be won. The 4 of diamonds needed the 5 of clubs to sit on. With that 5 gone home, all four cells stay full and no card fits on another. Undo, and keep the 5 on the table.',
      },
    },
  ];

// Three levels (Jack, 2026-12-09); the three lessons are the puzzles.
export const guide = {
  game: 'freecell',
  title: 'Playing FreeCell well',
  ...withPuzzles([
    { name: 'Beginner', tips: [
    { head: 'Look before the first move.', text: 'Find the aces and 2s, and see what’s on top of them.' },
    { head: 'Keep the cells empty.', text: 'Every card you park makes the run you can move shorter.', fig: {
      kind: 'cards', mode: 'steps', span: 4, alt: 'Moving three cards onto a column with two free cells',
      piles: [
        { cards: '', x: 0, y: 0, slot: 1, fan: 'none' }, { cards: '', x: 1, y: 0, slot: 1, fan: 'none' },
        { cards: '', x: 2, y: 0, slot: 1, fan: 'none' }, { cards: '', x: 3, y: 0, slot: 1, fan: 'none' },
        { cards: '7s 6h 5c', x: 0.5, y: 1.25 }, { cards: '8h', x: 2.5, y: 1.25 },
      ],
      start: 'Two cells are empty, so three cards can move at once. Tap Next.',
      steps: [
        { say: 'Park the 5 in a cell,', move: [['5c', 0]] },
        { say: 'and the 6 in another.', move: [['6h', 1]] },
        { say: 'The 7 now moves onto the 8,', move: [['7s', 5]] },
        { say: 'then the 6,', move: [['6h', 5]] },
        { say: 'then the 5. Three cards moved. <b>With one cell full, it would have been two.</b>', move: [['5c', 5]] },
      ],
    } },
    ] },
    { name: 'Intermediate', tips: [
    { head: 'Before you park a card, know how it gets out.', text: 'If you can’t see where a parked card goes next, look for another way.' },
    { head: 'Look at what a move uncovers.', text: 'When two cards could make the same move, take the one with something useful beneath it.'},
    { head: 'An empty column is worth more than a cell.', text: 'It doubles the run you can move, so don’t fill it with one low card.' },
    ], puzzles: [LESSONS[0], LESSONS[1]] },
    { name: 'Advanced', tips: [
    { head: 'Count how far a run can go.', text: 'Take the empty cells plus one, and double it for each empty column you aren’t moving into. Two cells and one column free move six cards.' },
    { head: 'Don’t rush cards home.', text: 'A card on the table can hold a lower card of the other color. Drag a card when you want it somewhere other than home.'},
    ], puzzles: [LESSONS[2]] },
  ]),
  fine: 'Lessons don’t count in your statistics. Of the first million numbered games, eight can’t be won, so they’re never dealt. Lessons and hints use the same search to check whether a game can still be won.',
};
