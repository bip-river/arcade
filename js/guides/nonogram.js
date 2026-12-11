// Nonograms' strategy guide: principles only, in three levels. Every picture in the game
// can be solved one row or column at a time, so each tip is a way of reading one line.

import { ngFig } from './nonofig.js';
import { withPuzzles } from './puzzlerun.js';

const TULIP = ['r.r.r', 'rrrrr', '.rrr.', '..g..', '.ggg.'];

// How to play, in pictures.
export const howto = {
  title: 'Nonograms',
  panels: [
    { head: 'Read the numbers', fig: ngFig({
      rows: TULIP,
      alt: 'A row marked 5 is filled all the way across. A row marked 1 1 1 gets three single squares with gaps between.',
      start: 'Numbers count filled squares, in runs.',
      script: [
        { say: '5: five filled, side by side.', band: ['row', 1], row: 1 },
        { say: '1 1 1: three ones, with gaps.', band: ['row', 0], row: 0 },
        { say: 'Gaps are crossed off.' },
      ] }) },
    { head: 'Fill and cross', fig: ngFig({
      rows: TULIP, board: ['#x#x#', '#####', '.....', '.....', '.....'],
      alt: 'The first column says 2. Its two squares are already filled, so the rest are crossed off.',
      start: 'Drag along a line to fill a run.',
      script: [
        { say: 'This column says 2, and has two.', band: ['col', 0] },
        { say: 'So the rest are empty: cross them.', cross: [[2, 0], [3, 0], [4, 0]] },
        { say: 'Switch to Cross to mark them.' },
      ] }) },
    { head: 'See the picture', fig: ngFig({
      rows: TULIP, board: ['#x#x#', '#####', 'x...x', 'xx.xx', 'x...x'],
      alt: 'The last rows are filled in, and the finished picture, a tulip, blooms into red and green.',
      start: 'Finish every line…',
      script: [
        { say: '3 in the middle.', row: 2 },
        { say: 'Then 1, and 3.', row: 3 },
        { say: 'Last row…', row: 4 },
        { say: 'Solved! The picture blooms.', bloom: true },
      ] }) },
  ],
  fine: 'Every picture can be solved one row or column at a time, with no guessing.\nA finished row or column takes on a hint of colour; the whole picture blooms when it’s done.\nHint points to a line you can work out now and says why. If something is wrong, Hint finds it first.',
};

export const guide = {
  game: 'nonogram',
  title: 'Solving Nonograms well',
  ...withPuzzles([
    { name: 'Beginner', tips: [
      { head: 'Start with the biggest numbers.', text: 'A run longer than half its line always covers the middle squares, however it sits.', fig: ngFig({
        rows: ['..ooooooo.'],
        alt: 'A run of 7 in a row of 10. Pushed all the way left or all the way right, it covers the same four middle squares, so those are filled.',
        start: 'A 7 in a row of ten.',
        script: [
          { say: 'Pushed left, it covers these…', run: [0, 0, 7] },
          { say: '…pushed right, these.', run: [0, 3, 7] },
          { say: 'Four are filled either way.', fill: [[0, 3], [0, 4], [0, 5], [0, 6]] },
        ] }) },
      { head: 'Do the 0s and full lines first.', text: 'A 0 is all crosses, and a number as long as its line fills it.' },
      { head: 'Cross off what you know is empty.', text: 'Crosses are as useful as stitches: they stop runs from fitting where they can’t.' },
    ] },
    { name: 'Intermediate', tips: [
      { head: 'Work from the edges.', text: 'A filled square near an edge means the first run must reach it, so count on from the edge.' },
      { head: 'Finish a run with crosses.', text: 'When a run is as long as its number, cross the squares at both ends.' },
      { head: 'Go back and forth.', text: 'Each square you mark in a row is a new clue for its column, so switch often.' },
    ] },
    { name: 'Advanced', tips: [
      { head: 'Slide every run both ways.', text: 'Push all the runs as far left as they’ll go, then as far right. Where the same run covers a square both times, it’s filled.' },
      { head: 'Stuck? Find the tightest line.', text: 'Look for the line whose runs plus gaps nearly fill it. It has the fewest ways to fit, so it gives away the most.' },
    ] },
  ]),
  fine: 'Every picture was checked by a solver that reads one line at a time, so none needs a guess. Hint uses the same reading: it points to the line that settles the most squares from where you are.',
};
