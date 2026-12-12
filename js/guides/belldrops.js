// Bell drops' guide: a toy has nothing to win, so this is ideas to try, not strategy.

import { scene } from './sketch.js';
import { withPuzzles } from './puzzlerun.js';

// How to play, in pictures: a corner of the bell room, 100 wide and 70 tall.
const room = `<rect width="100" height="70" fill="#0f2a33"/><path d="M4 7.500H96" stroke="#c9a55b" stroke-opacity=".5" stroke-width=".5"/>`;
const spout = x => `<path d="M${x - 4} 1.500h8l-2.800 4.500h-2.400z" fill="#c9a55b"/>`;
// A bar drawn around its own middle: length, slant in degrees, note 0 (low) to 9 (high).
const bar = (len, deg, d = 5) => `<g transform="rotate(${deg})"><path d="M${-len / 2} 0H${len / 2}" stroke="hsl(${20 + d * 30},58%,56%)" stroke-width="2.2" stroke-linecap="round"/><path d="M${-len / 2} -.6H${len / 2}" stroke="#fff" stroke-opacity=".35" stroke-width=".5" stroke-linecap="round"/></g>`;
const marble = `<circle r="1.700" fill="#eef4f5"/><circle cx="-.5" cy="-.5" r=".6" fill="#fff"/>`;
const bellScene = o => scene({ h: 70, ground: room + spout(50), tapR: 4, ...o });

export const howto = {
  title: 'Bell drops',
  panels: [
    { head: 'Lay a bell', fig: bellScene({
      alt: 'A finger drags across the room and a bell bar appears along the drag.',
      items: { b: { svg: bar(26, 14), at: [50, 32], box: [28, 9], hide: true } },
      start: 'Drag anywhere in the room.',
      steps: [
        { say: 'Drag to lay a bell bar.', tap: [38, 29] },
        { say: 'It rings its note as you drag.', set: { b: { hide: false } } },
        { say: 'Drag it down to the trash.', tap: [50, 32], set: { b: { hide: true } } },
      ] }) },
    { head: 'Marbles ring it', fig: bellScene({
      alt: 'Marbles fall from the spout on the beat, ring one bar, roll off and ring the next.',
      items: {
        b1: { svg: bar(24, 16, 7), at: [52, 22], box: [26, 9] },
        b2: { svg: bar(30, -16, 4), at: [66, 42], box: [32, 11] },
        m: { svg: marble, at: [50, 6], r: 0, hide: true },
      },
      start: 'Tap Play: a marble falls on every beat.',
      steps: [
        { say: 'The marble strikes a bar…', set: { m: { hide: false, at: [51, 19.5] } }, ring: ['b1'] },
        { say: '…rolls off…', set: { m: { at: [66, 27] } } },
        { say: '…and rings the next, on the beat.', set: { m: { at: [68, 39.5] } }, ring: ['b2'] },
        { say: 'Each run sounds a little different.', set: { m: { at: [56, 66] } } },
      ] }) },
    { head: 'Short is high', fig: bellScene({
      alt: 'Three bars, long, middle and short, ring low, middle and high.',
      items: {
        lo: { svg: bar(40, 0, 0), at: [30, 58], box: [42, 8] },
        mid: { svg: bar(28, 0, 5), at: [55, 40], box: [30, 8] },
        hi: { svg: bar(16, 0, 9), at: [75, 22], box: [18, 8] },
      },
      start: 'A bar’s length is its note.',
      steps: [
        { say: 'A long bar rings low.', ring: ['lo'] },
        { say: 'A shorter one rings higher.', ring: ['mid'] },
        { say: 'The shortest rings highest.', ring: ['hi'] },
      ] }) },
  ],
  fine: 'Every note fits the mood, so nothing sounds wrong. Drag a bar to move it, or an end to turn it or change its note. Drag a spout along the top to start a new path; tap a dim spout to turn it on. Pick Marimba, Harp or Glass above the room for a different instrument; pick Spring, Funnel, Seesaw, Cup or Wood block to lay those. Marbles paint as they fall, and the paint fades slowly. A quiet band follows the bells you ring; turn it off in the menu.\nThere is nothing to win. Ideas at the foot of the room suggest things to try. Keep saves a machine you like, and Machines opens it again, or plays a tune.',
};

export const guide = {
  game: 'belldrops',
  title: 'Ideas for Bell drops',
  ...withPuzzles([
    { name: 'Beginner', tips: [
      { head: 'Start under the spout.', text: 'Lay one bar just below the spout, slanted, so every marble rings it and rolls off one way.' },
      { head: 'Catch it as it falls.', text: 'Lay the next bar where the marble lands, slanted back the other way.' },
    ] },
    { name: 'Intermediate', tips: [
      { head: 'Shorter bars, lower down, make a rising tune.', text: 'The marble rings them in the order it meets them, so lay the notes in the order you want to hear them.' },
      { head: 'Your lowest bells lead the band.', text: 'The band plays the chord of the lowest bell rung in the last two beats.' },
    ] },
    { name: 'Advanced', tips: [
      { head: 'A flat bar bounces; a steep one rolls.', text: 'A flat bar throws the marble up for a second ring. A steep bar sends it on quickly to the next.' },
      { head: 'Split the path.', text: 'Lay a bar with its middle under the spout. Marbles fall a hair to either side, so some go left and some go right, and the tune branches.' },
      { head: 'Spouts make rhythm.', text: 'The second spout drops every other beat and the third every third beat. Three paths that meet only now and then give a pattern that keeps turning over.' },
      { head: 'Springs and funnels steer.', text: 'A spring sends a marble back up for a second pass. A funnel gathers stray marbles and drops them on one bell, so a scattered path comes back to the tune.' },
    ] },
  ]),
};
