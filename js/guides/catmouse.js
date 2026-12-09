// Cat & Mouse's strategy guide: principles only, for now. They are what the search behind
// Hint does most often when it finds a catch.

import { cmFig } from './catmousefig.js';
import { withPuzzles } from './puzzlerun.js';

// How to play, in pictures. Each one is played through the game's own rules.
const pocket = () => cmFig({
  alt: 'A cat walks into a dead end. The mouse pushes a block in behind it, and the cat curls up, caught.',
  map: ['########', '#C....oM', '########'],
  start: 'A cat is in a narrow space.',
  script: [
    { say: 'It comes for the mouse…', cats: true },
    { say: 'Push a block to shut it in…', move: 'left' },
    { say: '…into three squares or fewer. Caught!', move: 'left', caught: 1, ok: ['cat0'] },
  ] });
export const howto = {
  title: 'Cat & Mouse',
  panels: [
    { head: 'Move', fig: cmFig({
      alt: 'The mouse moves one square right, one down and one right again.',
      map: ['.....', '.M...', '.....'],
      start: 'You are the mouse.',
      script: [
        { say: 'Swipe, or tap a square, to move.', move: 'right' },
        { say: 'One square at a time.', move: 'down' },
        { say: 'One square at a time.', move: 'right' },
      ] }) },
    { head: 'Push', fig: cmFig({
      alt: 'The mouse walks into a row of two blocks and pushes them along until they meet a wall.',
      map: ['......', 'M.oo.#', '......'],
      start: 'Tan blocks can be pushed.',
      script: [
        { say: 'Walk up to a block…', move: 'right' },
        { say: '…and into it. The whole row moves.', move: 'right' },
        { say: 'No room behind? It won’t move.', bad: ['5,1'] },
      ] }) },
    { head: 'Cats', fig: cmFig({
      alt: 'A cat walks toward the mouse, one square on each beat.',
      map: ['C.....', '......', '....M.'],
      start: 'Cats come for the mouse.',
      script: [
        { say: 'One step on every beat…', cats: true },
        { say: '…always toward you.', cats: true },
        { say: 'Keep moving!', move: 'right' },
        { say: 'Keep moving!', cats: true },
      ] }) },
    { head: 'Catch', fig: pocket() },
    { head: 'Lives', fig: cmFig({
      alt: 'A cat reaches the mouse. A life is lost and the cat goes back to where it started.',
      map: ['C.....', '......', '......', '...M..'],
      start: 'Don’t let a cat reach you.',
      script: [
        { say: 'Closer…', cats: true },
        { say: 'Closer…', cats: true },
        { say: '…and closer.', cats: true },
        { say: '…and closer.', cats: true },
        { say: '…and closer.', cats: true },
        { say: 'Caught! That costs one of three lives.', cats: true, life: true, bad: ['mouse'] },
      ] }) },
  ],
  fine: 'Catch every cat to clear the board. Dark walls never move.\nCats start when you make your first move. After a life is lost, the loose cats go back to where they started.\nUndo takes back your moves one at a time, but not a lost life. Hint points the way toward shutting a cat in.',
};

// Three levels (Jack, 2026-12-09). No puzzles here yet.
export const guide = {
  game: 'catmouse',
  title: 'Playing Cat & Mouse well',
  ...withPuzzles([
    { name: 'Beginner', tips: [
    { head: 'The blocks are your shelter.', text: 'A cat can’t walk through blocks, so while you’re inside the field it can only wait at the edge.' },
    { head: 'Three squares or fewer is a catch.', text: 'Shut a cat into three squares or fewer and it curls up.', fig: pocket() },
    ] },
    { name: 'Intermediate', tips: [
    { head: 'Walls do half the work.', text: 'Edges and dark walls never move, so a cat beside one needs fewer blocks.' },
    { head: 'A caught cat is a wall too.', text: 'It never moves again, so use it to catch the next cat.' },
    { head: 'Short rows push easily. Long rows lock up.', text: 'A row moves only if the square past its end is empty, so keep a few gaps.' },
    ] },
    { name: 'Advanced', tips: [
    { head: 'Make a pocket, then close it.', text: 'Cats walk the shortest way to you, so open a narrow gap toward you. When a cat walks in, push a block across the way out.' },
    { head: 'Count before you leave cover.', text: 'With the cats moving with you, the mouse takes two steps for every one of theirs. A cat four squares away needs eight of your moves to reach you.' },
    ] },
  ]),
  fine: 'Every board has a known way to catch every cat, found by a search when the board was made. Hint follows that search. With the beat on, the cats don’t wait for you, so Hint is a guide, not a sure thing.',
};
