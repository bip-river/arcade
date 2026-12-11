// Labyrinth's strategy guide: principles only. It is a game of the hands, so there is no
// position a lesson could settle; the advice is about how to hold and how to roll.

import { scene, marble, flatPhone } from './sketch.js';
import { withPuzzles } from './puzzlerun.js';

// How to play, in pictures: a small wooden board with walls, a hole and the cup.
const BOARD = `<rect x="14" y="4" width="56" height="62" rx="2.5" fill="#e3c58d" stroke="#6b432a" stroke-width="2.4"/>`
  + `<path d="M36 5v30M36 35h14M52 66v-18" fill="none" stroke="#6b432a" stroke-width="2" stroke-linecap="round"/>`;
const hole = `<circle r="4.4" fill="#1b120d"/>`;
const goal = `<circle r="4.800" fill="#3a2a1d" stroke="#c9a55b" stroke-width="1"/><path d="M0 0v-9" stroke="#3a332e" stroke-width=".8"/><path d="M0 -9l5 1.800-5 1.800z" fill="#a52a21"/>`;
const lab = o => scene({ h: 70, ground: BOARD, ...o });
export const howto = (o = {}) => ({
  title: 'Labyrinth',
  panels: [
    { head: 'Tilt', fig: lab({
      alt: 'The phone tilts and the marble rolls along the walls of the board.',
      items: { h1: { svg: hole, at: [46, 22], r: 6 }, g: { svg: goal, at: [61, 57], r: 7 }, m: { svg: marble(), at: [24, 14], r: 6 }, ph: { svg: flatPhone(), at: [86, 35], r: 14 } },
      start: o.tilt === false ? 'Drag on the board to lean it.' : 'Tilt the phone. The marble rolls downhill.',
      steps: [
        { say: 'It rolls the way you lean.', set: { ph: { svg: flatPhone('S') }, m: { at: [24, 46] } } },
        { say: 'It rolls the way you lean.', set: { ph: { svg: flatPhone('E') }, m: { at: [44, 46] } } },
        { say: 'Walls stop it.', set: { ph: { svg: flatPhone('E') }, m: { at: [47.800, 52] } } },
      ] }) },
    { head: 'Holes', fig: lab({
      alt: 'The marble rolls into a hole and starts again from the beginning.',
      items: { h1: { svg: hole, at: [46, 22], r: 6 }, g: { svg: goal, at: [61, 57], r: 7 }, m: { svg: marble(), at: [60, 44], r: 6 } },
      start: 'Keep away from the holes.',
      steps: [
        { say: 'Too close…', set: { m: { at: [57, 24] } }, bad: ['h1'] },
        { say: '…and in it goes.', set: { m: { at: [46, 22], hide: true } }, bad: ['h1'] },
        { say: 'The board starts again.', set: { m: { at: [24, 14], hide: false } } },
      ] }) },
    { head: 'The cup', fig: lab({
      alt: 'The marble rolls around the last wall and into the cup with the flag.',
      items: { h1: { svg: hole, at: [46, 22], r: 6 }, g: { svg: goal, at: [61, 57], r: 7 }, m: { svg: marble(), at: [44, 44], r: 6 } },
      start: 'The cup has a flag.',
      steps: [
        { say: 'Roll around the wall…', set: { m: { at: [61, 42] } } },
        { say: '…and into the cup. Solved!', set: { m: { at: [61, 57] } }, ok: ['g'] },
      ] }) },
  ],
  fine: 'The way you’re holding the phone when you start counts as flat. Tap Set flat to set it again.\nA marble that drops into a hole starts the board again, and the clock keeps running.\nRoute shows the way through for a few seconds. Each board keeps your best time and whether you finished it without a fall.',
});

// Three levels (Jack, 2026-12-09). No puzzles: this game is about timing and touch.
export const guide = {
  game: 'labyrinth',
  title: 'Playing Labyrinth well',
  ...withPuzzles([
    { name: 'Beginner', tips: [
    { head: 'Lean less than you think.', text: 'A small tilt moves the marble, and a big one sends it past where you wanted.' },
    { head: 'Set level where your wrists are comfortable.', text: 'Flat is however you held the phone when you started, and tapping Set flat sets it again.' },
    { head: 'Use the walls.', text: 'A marble against a wall can’t roll into a hole on the wall’s other side.' },
    ] },
    { name: 'Intermediate', tips: [
    { head: 'Level off before the marble gets there.', text: 'Start to level when it’s halfway to where you want it to stop.' },
    { head: 'Look at the route first.', text: 'Tap Hint before you start, and find the holes on the way.' },
    { head: 'Stop before a hole, then pass it.', text: 'Rest a little short of a hole, then roll past on the far side of the lane.' },
    ] },
    { name: 'Advanced', tips: [
    { head: 'Pass an open side at a steady roll.', text: 'Where a side passage has a hole in it, keep a slight lean away from the opening as you cross.' },
    { head: 'Go for no falls before you go for time.', text: 'A fall costs more time than a careful stop. Fast runs come from not stopping, and that comes after you know the board.' },
    ] },
  ]),
  fine: 'Every board is made from its number, so board 12 is always the same board. Each one is checked to have a way through with room for the marble.',
};
