// Golf's strategy guide: a page of principles, and lessons played on real positions.
//
// Each lesson is a position from a real deal, written out card by card so that a change
// to dealing can never move it. Columns run top to bottom (the last card is the one that
// plays); the stock runs bottom to top (the last card is turned next); the waste holds
// only the card showing, since the cards played before it no longer matter. tests/guides.test.mjs checks every verdict here with the solver.
//
// Lessons are chosen so that the right move can be seen from the cards on the table.
// The solver that checks them knows the order of the stock and a player does not, so a
// position whose answer depends on the stock would teach hindsight; none is used.

import { withPuzzles } from './puzzlerun.js';

// How to play, in pictures. `o.wrap` is the easier game, where kings and aces connect.
const cols = (...bottoms) => bottoms.map((c, x) => ({ cards: c, x, y: 0 }));
export const howto = (o = {}) => ({
  title: 'Golf',
  panels: [
    { head: 'Play', fig: {
      kind: 'cards', mode: 'play', span: 5, alt: 'An 8 is showing. A 9 plays on it, then a 10, then another 9.',
      piles: [...cols('4c 9s', '6d Ts', '3h 9d', '5s Qc', '7c 2h'), { cards: '#1 #2', x: 1, y: 1.8, fan: 'none' }, { cards: '8h', x: 2.5, y: 1.8, fan: 'none' }],
      start: 'The 8 is showing.',
      steps: [
        { say: 'Tap a card one higher or one lower.', tap: '9s', move: [['9s', 6]] },
        { say: 'Up…', tap: 'Ts', move: [['Ts', 6]] },
        { say: '…or back down. Suits don’t matter.', tap: '9d', move: [['9d', 6]] },
      ] } },
    { head: 'Stock', fig: {
      kind: 'cards', mode: 'play', span: 5, alt: 'Nothing plays on the 9, so the stock is tapped and turns up a 6. Now the 7 plays.',
      piles: [...cols('4c', '6d Jc', '3h', '5s Qc', '2h 7c'), { cards: '#1 #2', x: 1, y: 1.8, fan: 'none' }, { cards: '9d', x: 2.5, y: 1.8, fan: 'none' }],
      start: 'Nothing plays on the 9.',
      steps: [
        { say: 'Nothing plays? Tap the stock.', tap: '#2', add: [['6s', 6]] },
        { say: 'A new card. Now the 7 plays.', tap: '7c', move: [['7c', 6]] },
      ] } },
    o.wrap
      ? { head: 'Kings and aces', fig: {
        kind: 'cards', mode: 'play', span: 5, alt: 'A king plays on a queen, then an ace plays on the king.',
        piles: [...cols('4c', '6d Kh', '3h', '5s Ac', '7c'), { cards: '#1 #2', x: 1, y: 1.8, fan: 'none' }, { cards: 'Qd', x: 2.5, y: 1.8, fan: 'none' }],
        start: 'In this game, kings and aces connect.',
        steps: [
          { say: 'The king plays on the queen…', tap: 'Kh', move: [['Kh', 6]] },
          { say: '…and an ace plays on the king.', tap: 'Ac', move: [['Ac', 6]], ok: ['Ac'] },
        ] } }
      : { head: 'Kings and aces', fig: {
        kind: 'cards', mode: 'play', span: 5, alt: 'A king plays on a queen. Then nothing plays on the king.',
        piles: [...cols('4c', '6d Kh', '3h', '5s Ac', '7c'), { cards: '#1 #2', x: 1, y: 1.8, fan: 'none' }, { cards: 'Qd', x: 2.5, y: 1.8, fan: 'none' }],
        start: 'A king plays on a queen.',
        steps: [
          { say: 'A king plays on a queen.', tap: 'Kh', move: [['Kh', 6]] },
          { say: '<b>Nothing plays on a king.</b> Not even an ace.', bad: ['Kh'] },
        ] } },
    { head: 'Win', fig: {
      kind: 'cards', mode: 'play', span: 5, alt: 'The last card on the table is played. Every column is clear.',
      piles: [...cols('', '', '5s', '', ''), { cards: '#1', x: 1, y: 1.8, fan: 'none' }, { cards: '4c', x: 2.5, y: 1.8, fan: 'none' }],
      start: 'One card left on the table…',
      steps: [{ say: 'Clear every column to win!', tap: '5s', move: [['5s', 6]] }] } },
  ],
  fine: (o.wrap ? '' : 'In the classic rules only a 2 plays on an ace. For an easier game, choose “Kings and aces connect” in the menu.\n') +
    'Your score is the number of cards left. Lower is better.\nDeals are random, so many can’t be cleared. Hint knows the order of the stock and shows a winning move when there is one.',
});

// The lessons, played on real positions; each level lists its own.
const LESSONS = [
    {
      title: 'Follow each run',
      cols: ['4h Ad Ks Kh Jd', 'Kc 9c Ah Qs 8h', '2h Kd Td 5d 3h', 'Js Qc 6h 4c Qd', '4s As 7h 2c 7d', '3d 3c 5s Jc 9s', '6d 6c 7s 6s Th'],
      stock: '7c 9d Ac 3s Ts 8c 2s Tc 5c Qh 8s Jh 5h 2d 4d 9h',
      waste: '8d',
      ask: 'The 8 of diamonds is showing, and two cards play on it: the 7 of diamonds and the 9 of spades. Follow each run in your head, then play the one that keeps this deal winnable.',
      answer: '7d',
      right: 'Right! The 7 of diamonds heads down, and the run can keep going. The 9 of spades would climb 10, jack, queen and stop on the king of hearts. From there this deal cannot be cleared.',
      wrong: {
        '9s': 'Now the deal can’t be cleared. Follow the run up from the 9 of spades: 10, jack, queen, then the king of hearts, where nothing plays. Undo and try the other card.',
      },
      other: 'The deal can still be cleared, but turning skips the choice this lesson is about. Undo, then pick one of the two cards that can play.',
    },
    {
      title: 'Take kings last',
      cols: ['7h 9d Th', 'Td Tc Ad', '7d Js 6s 8c Kh', 'Ac 3h 6h', 'Ts Ah 9s 2h', 'Kd 9h Jc 8s Jh', 'Qd 9c 5h Qh 8h'],
      stock: '6d Jd 4c 2c 2d 4h Ks 5d 7c As',
      waste: 'Qc',
      ask: 'The queen of clubs is showing. The jack of hearts and the king of hearts both play on it. Which one keeps this deal winnable?',
      answer: 'Jh',
      right: 'Right! The jack of hearts starts a run of six: jack, 10, 9, 8, 7, 6. A king ends a run, because nothing plays on it, so play a king only when nothing else will.',
      wrong: {
        Kh: 'Now the deal can’t be cleared. Nothing plays on a king, so the run stopped after one card. Undo and try the jack.',
        stock: 'Now the deal can’t be cleared. Turning gave up two cards that played. Undo and choose between them.',
      },
    },
    {
      title: 'Look underneath',
      cols: ['5d 6c', 'Kd Th Jc', '4h', '2c 7s', '7d 4d Js', '2d As 3h Kc', '4c Ks'],
      stock: '3c Ad 8h 8s Qh Qd Qc',
      waste: 'Ts',
      ask: 'The 10 of spades is showing, and two jacks play on it. Look at the card under each jack before you choose.',
      answer: 'Jc',
      right: 'Right! Under the jack of clubs is the 10 of hearts, which plays straight back onto it, and then the jack of spades plays too: three cards instead of one.',
      wrong: {
        Js: 'Now the deal can’t be cleared. The jack of spades uncovered the 4 of diamonds, which does not play on a jack, and the 10 of hearts stayed buried. Undo and try the other jack.',
        stock: 'Now the deal can’t be cleared. Turning gave up both jacks. Undo and choose between them.',
      },
    },
  ];

// Three levels (Jack, 2026-12-09); the three lessons are the puzzles.
export const guide = {
  game: 'golf',
  title: 'Playing Golf well',
  ...withPuzzles([
    { name: 'Beginner', tips: [
    { head: 'Follow each run to its end before you tap.', text: 'A run upward that reaches a king stops dead, because nothing plays on a king.', fig: {
      kind: 'cards', mode: 'play', span: 5, alt: 'A run of cards climbing from an eight to a king',
      piles: [
        { cards: '4c 9s', x: 0, y: 0 }, { cards: '6d Ts', x: 1, y: 0 }, { cards: '3h Jd', x: 2, y: 0 },
        { cards: '5s Qc', x: 3, y: 0 }, { cards: '7c Kh', x: 4, y: 0 }, { cards: '8h', x: 2, y: 1.75, fan: 'none' },
      ],
      start: 'The 8 of hearts is showing. Each card at the bottom of a column plays on the next rank up.',
      steps: [
        { say: 'The 9 plays on the 8,', move: [['9s', 5]] },
        { say: 'the 10,', move: [['Ts', 5]] },
        { say: 'the jack,', move: [['Jd', 5]] },
        { say: 'the queen,', move: [['Qc', 5]] },
        { say: 'and the king. <b>Nothing plays on a king</b>, so the run ends here.', move: [['Kh', 5]], bad: ['Kh'] },
      ],
    } },
    { head: 'Keep a spread of ranks showing,', text: 'so that most stock cards have somewhere to go.' },
    { head: 'When a deal can’t be cleared, keep playing.', text: 'Your score is the number of cards left, so every card still counts.' },
    ] },
    { name: 'Intermediate', tips: [
    { head: 'Take kings last in a run.', text: 'Nothing plays on a king, so it ends any run it’s in.'},
    ], puzzles: [LESSONS[0], LESSONS[1]] },
    { name: 'Advanced', tips: [
    { head: 'Look at what each card uncovers.', text: 'When two cards of the same rank can play, take the one with a useful card under it.'},
    { head: 'Don’t play every card you can.', text: 'Each card at the bottom of a column is a place for a future stock card to land. It’s often right to turn the stock even when you have a play.' },
    ], puzzles: [LESSONS[2]] },
  ]),
  fine: 'Lessons use the classic rules and don’t count in your statistics. Deals are random. A deal the app can prove hopeless from the start is skipped. Lessons and hints use the same search to check whether a deal can still be cleared.',
};
