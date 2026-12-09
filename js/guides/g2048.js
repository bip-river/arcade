// 2048's strategy guide: principles only. New tiles arrive by chance and there is no
// solver, so there is nothing a lesson could be checked against.

import { withPuzzles } from './puzzlerun.js';

// How to play, in pictures. Tiles are named, so they slide and join as they do in the game;
// the tile a join makes is a new one that appears where the two meet.
export const howto = {
  title: '2048',
  panels: [
    { head: 'Swipe', fig: {
      kind: 'tiles', mode: 'play', alt: 'A swipe to the left slides both tiles to the left edge, and a new tile appears.',
      tiles: { a: { v: 2, at: 5 }, b: { v: 4, at: 11 }, c: { v: 2, at: 14, hide: true } },
      start: 'Swipe any way you like.',
      steps: [
        { say: 'Every tile slides as far as it can.', swipe: 'left', set: { a: { at: 4 }, b: { at: 8 } } },
        { say: 'Then a new tile pops in.', set: { c: { hide: false } } },
      ] } },
    { head: 'Join', fig: {
      kind: 'tiles', mode: 'play', alt: 'Two 2s slide together and become a 4. Then two 4s become an 8.',
      tiles: { a: { v: 2, at: 4 }, b: { v: 2, at: 7 }, c: { v: 4, at: 12 }, m: { v: 4, at: 4, hide: true }, n: { v: 8, at: 12, hide: true } },
      start: 'Two tiles with the same number can join.',
      steps: [
        { say: '2 and 2 make 4.', swipe: 'left', set: { b: { at: 4, gone: true }, a: { gone: true }, m: { hide: false } } },
        { say: '4 and 4 make 8.', swipe: 'down', set: { m: { at: 12, gone: true }, c: { gone: true }, n: { hide: false } } },
      ] } },
    { head: 'Win', fig: {
      kind: 'tiles', mode: 'play', alt: 'Two 1024 tiles join into a 2048 tile.',
      tiles: { a: { v: 1024, at: 12 }, b: { v: 1024, at: 13 }, c: { v: 64, at: 8 }, d: { v: 8, at: 9 }, e: { v: 2, at: 4 }, m: { v: 2048, at: 12, hide: true } },
      start: 'Keep joining to make bigger tiles.',
      steps: [
        { say: 'Make a 2048 tile to win!', swipe: 'left', set: { b: { at: 12, gone: true }, a: { gone: true }, m: { hide: false } } },
      ] } },
    { head: 'Game over', fig: {
      kind: 'tiles', mode: 'still', alt: 'A full board where no two tiles side by side are the same.',
      board: [2, 4, 2, 8, 4, 16, 8, 2, 2, 32, 4, 16, 8, 64, 128, 4],
      steps: [{ say: 'Board full and nothing can join? Game over.' }] } },
  ],
  fine: 'You can keep going after 2048.\nEach new tile is a 2 or a 4.\nUndo takes back your last move. Hint suggests a direction.',
};

// Three levels (Jack, 2026-12-09). No puzzles: where the next tile lands is luck.
export const guide = {
  game: '2048',
  title: 'Playing 2048 well',
  ...withPuzzles([
    { name: 'Beginner', tips: [
    { head: 'Choose a corner for your biggest tile, and keep it there.', text: 'A big tile in the middle blocks everything around it.', fig: {
      kind: 'tiles', mode: 'still', alt: 'A board with the biggest tile, 256, in the bottom left corner.',
      board: [0, 0, 0, 0, 0, 0, 0, 2, 4, 2, 8, 0, 256, 32, 16, 4],
      steps: [{ say: 'The biggest tile sits in a corner, out of the way.', ring: [12] }] } },
    { head: 'Use two directions, a third when you must, and avoid the fourth.', text: 'With the big tile bottom left, slide down and left, and almost never up.', fig: {
      kind: 'tiles', mode: 'play', alt: 'Sliding up pulls the big tile out of its corner, and a small tile lands there.',
      tiles: { a: { v: 256, at: 12 }, b: { v: 4, at: 13 }, c: { v: 2, at: 12, hide: true } },
      start: 'The 256 is safe in its corner.',
      steps: [
        { say: 'Slide up, and it leaves.', swipe: 'up', set: { a: { at: 0 }, b: { at: 1 } } },
        { say: 'A small tile can take the corner.', set: { c: { hide: false } } },
      ] } },
    ] },
    { name: 'Intermediate', tips: [
    { head: 'Keep the row beside the corner full.', text: 'A full row can’t shift sideways, so the corner tile stays put when you slide along it.' },
    { head: 'Line the tiles up in order.', text: 'Largest in the corner and the next beside it, so one join sets off the next.' , fig: {
      kind: 'tiles', mode: 'still', alt: 'Tiles from 512 in the bottom corner, in a snake of falling size',
      board: [0, 0, 0, 2, 2, 0, 0, 0, 4, 8, 16, 32, 512, 256, 128, 64],
      steps: [
        { say: 'Biggest in the corner, then each next one beside it, turning at the end of the row. A join at the tail sets off the next one up the chain.',
          ring: [12], num: { 12: 1, 13: 2, 14: 3, 15: 4, 11: 5, 10: 6, 9: 7, 8: 8, 4: 9 } },
      ],
    } },
    ] },
    { name: 'Advanced', tips: [
    { head: 'Don’t take a join that breaks the order.', text: 'A small join far from the corner is rarely worth a move in the wrong direction.' },
    { head: 'If you’re forced the wrong way, fix it right away.', text: 'Undo takes back only one move, so repair the corner on your very next slide.' },
    ] },
  ]),
  fine: 'Hint uses the same rule of thumb as this guide: keep the board open and the biggest tile in a corner. It doesn’t look ahead.',
};
