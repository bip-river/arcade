// Bead tube's guide: a toy has nothing to win, so this is ideas to try, not strategy.

import { scene } from '../../guides/sketch.js';
import { withPuzzles } from '../../guides/puzzlerun.js';
import { COLORS } from './rules.js';

// How to play, in pictures: a strip of tube over three bells, 100 wide and 70 tall.
const room = `<rect width="100" height="70" fill="#17162b"/>`
  + `<path d="M8 10H92" stroke="rgba(205,225,255,.22)" stroke-width="8" stroke-linecap="round"/><path d="M8 10H92" stroke="rgba(10,10,24,.6)" stroke-width="6.400" stroke-linecap="round"/>`
  + `<path d="M6 34L94 38" stroke="#c9a55b" stroke-width=".8"/>`;
const bead = j => `<circle r="2.700" fill="${COLORS[j]}"/><circle cx="-.9" cy="-1" r=".8" fill="#fff" opacity=".75"/>`;
const ring = `<circle r="3.700" fill="none" stroke="#f3d68d" stroke-width=".7"/>`;
const bell = j => `<rect x="-4" y="0" width="8" height="${22 - j * 3}" rx="1.400" fill="${COLORS[j]}"/>`;
const tube = o => scene({ h: 70, ground: room, tapR: 4, ...o });

export const howto = {
  title: 'Bead tube',
  panels: [
    { head: 'Beads are notes', fig: tube({
      alt: 'A row of colored beads in a glass tube; marbles drop out one by one on the beat and ring the bell of their color.',
      items: {
        a: { svg: bead(0), at: [14, 10] }, b: { svg: bead(2), at: [21, 10] }, c: { svg: bead(4), at: [28, 10] }, d: { svg: bead(2), at: [35, 10] },
        m: { svg: bead(0), at: [14, 10], hide: true },
        l0: { svg: bell(0), at: [30, 44], box: [9, 24] }, l2: { svg: bell(2), at: [50, 44], box: [9, 18] }, l4: { svg: bell(4), at: [70, 44], box: [9, 12] },
      },
      start: 'Each color is a note. Tap Play.',
      steps: [
        { say: 'On each beat, the front bead drops out…', set: { a: { hide: true }, m: { hide: false, at: [8, 30] } } },
        { say: '…its own gate drops it on its own bell…', set: { m: { at: [30, 40] } }, ring: ['l0'] },
        { say: '…and the next one follows.', set: { m: { hide: true }, b: { hide: true } }, ring: ['l2'] },
      ] }) },
    { head: 'Change a note', fig: tube({
      alt: 'A finger taps a bead in the tube, then a color below; the bead turns that color.',
      items: {
        a: { svg: bead(0), at: [30, 10] }, b: { svg: bead(2), at: [40, 10] }, c: { svg: bead(4), at: [50, 10] },
        cur: { svg: ring, at: [40, 10], hide: true }, b2: { svg: bead(5), at: [40, 10], hide: true },
        p1: { svg: bead(3), at: [36, 60] }, p2: { svg: bead(5), at: [46, 60] }, p3: { svg: bead(6), at: [56, 60] },
      },
      start: 'Tap a bead, then a color.',
      steps: [
        { say: 'Tap the bead to change.', tap: [40, 10], set: { cur: { hide: false } } },
        { say: 'Tap a color below.', tap: [46, 60], set: { b: { hide: true }, b2: { hide: false }, cur: { at: [50, 10] } } },
        { say: 'Now it plays your note.' },
      ] }) },
  ],
  fine: 'The tube starts with a tune everyone knows; change it a little or a lot. The clear bead is a rest, a beat with no note. ⌫ takes the picked bead out. Tunes has more tunes and an empty tube. A quiet band follows your beads. Every bead is a note of the scale, so nothing sounds wrong.',
};

export const guide = {
  game: 'beadtube',
  title: 'Ideas for Bead tube',
  ...withPuzzles([
    { name: 'Beginner', tips: [
      { head: 'Change one bead.', text: 'Play the tune, change just one bead, and hear your note in a tune you know.' },
      { head: 'Try another mood.', text: 'Wistful plays the same beads in a minor key, so Twinkle turns into a lullaby.' },
    ] },
    { name: 'Intermediate', tips: [
      { head: 'Steps sound like singing.', text: 'Neighboring colors make a tune that walks; save the big jumps for a surprise.' },
      { head: 'End on red.', text: 'Red is home (do): a tune that ends on red sounds finished, and anywhere else sounds like a question.' },
    ] },
    { name: 'Advanced', tips: [
      { head: 'Rests make rhythm.', text: 'A clear bead is a beat of silence. Put one after a note to make it feel long.' },
      { head: 'Answer a phrase.', text: 'String four beads, then four that start the same and end somewhere new. Tunes are built from questions and answers.' },
    ] },
  ]),
};
