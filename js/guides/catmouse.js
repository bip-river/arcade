// Cat & Mouse's strategy guide: principles only, for now. They are what the search behind
// Hint does most often when it finds a catch.

import { cmFig } from './catmousefig.js';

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

export const guide = {
  game: 'catmouse',
  title: 'Playing Cat & Mouse well',
  tips: [
    { head: 'The blocks are your shelter.', text: 'A cat can’t walk through blocks. While the mouse is inside the field with no open way in, the cats can only wait at its edge.' },
    { head: 'Make a pocket, then close it.', text: 'Cats walk the shortest way to the mouse. Open a narrow gap that leads toward you, and a cat will walk into it. Then push one block across the way out.' },
    { head: 'Three squares or fewer is a catch.', text: 'A cat doesn’t have to be boxed in tight. Shut it into a space of three squares or fewer and it curls up.', fig: pocket() },
    { head: 'Walls do half the work.', text: 'The edge of the board and the dark walls never move. A cat beside one needs fewer blocks to shut it in.' },
    { head: 'Count before you leave cover.', text: 'With the cats moving with you, the mouse takes two steps for every one of theirs. A cat four squares away needs eight of your moves to reach you.' },
    { head: 'A caught cat is a wall too.', text: 'It never moves again, and it closes off the squares around it. Use it to catch the next cat.' },
    { head: 'Short rows push easily. Long rows lock up.', text: 'A row only moves if the square past its end is empty. Keep a few gaps in the field so you can still push where you need to.' },
  ],
  fine: 'Every board has a known way to catch every cat, found by a search when the board was made. Hint follows that search. With the beat on, the cats don’t wait for you, so Hint is a guide, not a sure thing.',
};
