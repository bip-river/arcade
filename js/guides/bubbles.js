// Bubbles' strategy guide: principles only. The colors come at random, so there is no
// position a lesson could settle for certain.

import { bubbleSvg } from '../games/bubblesart.js';
import { scene } from './sketch.js';
import { withPuzzles } from './puzzlerun.js';

// How to play, in pictures. Bubbles are 10 across; colors: 1 red, 2 blue, 3 gold, 4 violet.
const bub = n => `<g transform="translate(-5 -5) scale(.1)">${bubbleSvg(n)}</g>`;
const ROW = [6, 14.7, 23.4, 32.1, 40.8];
const field = rows => Object.fromEntries(rows.flatMap((row, r) => row.map(([x, n, name]) => [name || `b${r}${x}`, { svg: bub(n), at: [x, ROW[r]], r: 5.6 }])));
const LINE = `<path d="M8 52h84" stroke="#f8f3e4" stroke-opacity=".6" stroke-width=".6" stroke-dasharray="2 1.6"/>`;
const aim = (...pts) => `<path d="M${pts.map(p => p.join(' ')).join('L')}" fill="none" stroke="#f8f3e4" stroke-opacity=".75" stroke-width=".8" stroke-dasharray="1.5 1.8" stroke-linecap="round"/>`;
const bubScene = o => scene({ h: 70, ground: LINE, ...o });
export const howto = {
  title: 'Bubbles',
  panels: [
    { head: 'Shoot', fig: bubScene({
      alt: 'A red bubble is shot up beside two red bubbles, and all three pop.',
      items: { ...field([[[20, 4], [30, 1, 'r1'], [40, 1, 'r2'], [50, 2], [60, 3], [70, 4], [80, 2]]]), shot: { svg: bub(1), at: [50, 62], r: 5.6 } },
      start: 'Clear every bubble from the field.',
      steps: [
        { say: 'Drag to aim…', marks: aim([50, 62], [35, 14.7]), tap: [44, 43] },
        { say: '…and let go to shoot.', set: { shot: { at: [35, 14.7] } } },
        { say: 'Three of one color pop!', set: { shot: { hide: true }, r1: { hide: true }, r2: { hide: true } } },
      ] }) },
    { head: 'Bounce', fig: bubScene({
      alt: 'A shot bounces off the side wall to reach two blue bubbles behind the others.',
      items: { ...field([[[10, 2, 'u1'], [20, 2, 'u2'], [30, 4], [40, 3], [50, 1], [60, 4]], [[35, 3], [45, 1], [55, 4]]]), shot: { svg: bub(2), at: [50, 62], r: 5.6 } },
      start: 'The blues are out of reach…',
      steps: [
        { say: '…unless you bounce off the wall.', marks: aim([50, 62], [5, 36], [15, 14.7]) },
        { say: '…unless you bounce off the wall.', set: { shot: { at: [5, 36] } }, marks: aim([50, 62], [5, 36], [15, 14.7]) },
        { say: 'Got them!', set: { shot: { at: [15, 14.7] } } },
        { say: 'Got them!', set: { shot: { hide: true }, u1: { hide: true }, u2: { hide: true } } },
      ] }) },
    { head: 'Drop', fig: bubScene({
      alt: 'Three reds pop, and the gold bubbles that hung from them fall.',
      items: { ...field([[[20, 4], [30, 4], [50, 1, 'r1'], [60, 1, 'r2'], [80, 2]], [[45, 3, 'g1'], [65, 3, 'g2']], [[40, 3, 'g3']]]), shot: { svg: bub(1), at: [50, 62], r: 5.6 } },
      start: 'The golds hang from the reds.',
      steps: [
        { say: 'Pop the reds…', set: { shot: { at: [55, 14.7] } } },
        { say: 'Pop the reds…', set: { shot: { hide: true }, r1: { hide: true }, r2: { hide: true } } },
        { say: '…and the golds fall too. Double points!', set: { g1: { at: [45, 60], hide: true }, g2: { at: [65, 60], hide: true }, g3: { at: [40, 66], hide: true } } },
      ] }) },
    { head: 'The line', fig: bubScene({
      mode: 'still', alt: 'A column of bubbles hangs down almost to the dashed line.',
      items: field([[[20, 4], [30, 1], [40, 3], [50, 2], [60, 4], [70, 1], [80, 3]], [[25, 2], [35, 4], [45, 1], [55, 3], [65, 2]], [[40, 3], [50, 4]], [[45, 1]], [[50, 2]]]),
      steps: [{ say: 'Bubbles at the dashed line end the game.' }] }) },
  ],
  fine: 'A shot that pops nothing is a miss. When the misses run out, the ceiling comes down a row.\nClear the field and the next board starts, with more to clear.\n10 points for each bubble popped, 20 for each one dropped, 100 for a board.\nSwap trades the bubble in the launcher for the one waiting. Hint shows a good shot and says why.',
};

// Three levels (Jack, 2026-12-09). No puzzles: this game is about timing and touch.
export const guide = {
  game: 'bubbles',
  title: 'Playing Bubbles well',
  ...withPuzzles([
    { name: 'Beginner', tips: [
    { head: 'Look at both bubbles before every shot.', text: 'Swap is free, and the waiting bubble often pops when the other doesn’t.' },
    { head: 'Pop what the others hang from.', text: 'Bubbles holding on to nothing drop, whatever their color, and each one scores double.' },
    ] },
    { name: 'Intermediate', tips: [
    { head: 'Use the walls.', text: 'A bounce off a side wall reaches behind bubbles a straight shot can’t get past.' },
    { head: 'Make a miss useful.', text: 'When nothing pops, put the bubble beside its own color, so the next one pops all three.' },
    { head: 'Finish off a color.', text: 'The launcher gives only colors still in the field, so clearing one makes every shot easier.' },
    ] },
    { name: 'Advanced', tips: [
    { head: 'Watch the misses left.', text: 'Only a shot that pops nothing costs a miss. With one miss left, take a small sure pop over a risky big one.' },
    { head: 'Keep the middle low rows clear.', text: 'A stray bubble low in the middle blocks your shots and is the first to reach the line. Put strays high and to the side.' },
    ] },
  ]),
  fine: 'Hint looks at this shot only. It finds the shot that clears the most now, and prefers a straight shot with room for error, but it doesn’t plan the shots after it.',
};
