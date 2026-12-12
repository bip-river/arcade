// Rolling staff's guide: a toy has nothing to win, so this is ideas to try, not strategy.

import { scene } from './sketch.js';
import { withPuzzles } from './puzzlerun.js';

// How to play, in pictures: a stretch of the staff, 100 wide and 70 tall. A step (a line or a
// space) is 3 tall; step 6 (B, the middle line) sits at y 36.
const Y = s => 36 - (s - 6) * 3;
const COLORS = { C: '#d9483b', D: '#ec8a2c', E: '#dcb12a', F: '#5fae45', G: '#2a9d94', A: '#4673c4', B: '#9257c0' };
const LET = 'CDEFGAB';
const staff = `<rect width="100" height="70" fill="#f6efdd"/>` +
  [2, 4, 6, 8, 10].map(s => `<path d="M4 ${Y(s)}H96" stroke="#3a2f25" stroke-opacity=".6" stroke-width=".5"/>`).join('') +
  `<path d="M52 ${Y(10)}V${Y(2)}" stroke="#3a2f25" stroke-opacity=".6" stroke-width=".5"/>`;
const bell = s => { const c = COLORS[LET[((s % 7) + 7) % 7]]; return `<ellipse rx="3.300" ry="2.500" transform="rotate(-17)" fill="${c}" stroke="#000" stroke-opacity=".25" stroke-width=".4"/><ellipse cx="-1.100" cy="-1" rx="1" ry=".5" fill="#fff" opacity=".55"/>`; };
const marble = `<circle r="1.900" fill="#dbe6ec" stroke="#5b7180" stroke-width=".4"/><circle cx="-.6" cy="-.6" r=".6" fill="#fff"/>`;
const staffScene = o => scene({ h: 70, ground: staff, tapR: 4, ...o });
const at = (x, s, lift = 0) => [x, Y(s) - 4.6 - lift];

export const howto = {
  title: 'Rolling staff',
  panels: [
    { head: 'Play the tune', fig: staffScene({
      alt: 'A marble hops from bell to bell along the staff, ringing each one as it lands.',
      items: {
        a: { svg: bell(9), at: [20, Y(9)], box: [8, 6] }, b: { svg: bell(9), at: [36, Y(9)], box: [8, 6] },
        c: { svg: bell(10), at: [60, Y(10)], box: [8, 6] }, d: { svg: bell(11), at: [76, Y(11)], box: [8, 6] },
        m: { svg: marble, at: at(20, 9, 6), r: 0 },
      },
      start: 'Tap Play. A marble hops along the staff.',
      steps: [
        { say: 'It rings each bell it lands on.', set: { m: { at: at(20, 9) } }, ring: ['a'] },
        { say: 'Across is time…', set: { m: { at: at(36, 9) } }, ring: ['b'] },
        { say: '…and higher bells ring higher.', set: { m: { at: at(60, 10) } }, ring: ['c'] },
        { say: 'Together they play the tune.', set: { m: { at: at(76, 11) } }, ring: ['d'] },
      ] }) },
    { head: 'Change a note', fig: staffScene({
      alt: 'A finger drags a bell up the staff; it rings a higher note.',
      items: { a: { svg: bell(6), at: [50, Y(6)], box: [8, 6] } },
      start: 'Each line and space is a note.',
      steps: [
        { say: 'Drag a bell up for a higher note.', tap: [50, Y(6)], set: { a: { at: [50, Y(9)] } }, ring: ['a'] },
        { say: 'Down for a lower one.', tap: [50, Y(9)], set: { a: { at: [50, Y(4)] } }, ring: ['a'] },
        { say: 'Along to ring it later.', tap: [50, Y(4)], set: { a: { at: [70, Y(4)] } }, ring: ['a'] },
      ] }) },
    { head: 'Add and take away', fig: staffScene({
      alt: 'A tap on the staff adds a bell; a bell carried down to the trash goes away.',
      items: {
        a: { svg: bell(7), at: [40, Y(7)], box: [8, 6], hide: true },
        bin: { svg: `<circle r="5" fill="#a52a21"/><path d="M-2 -1.500h4M-1.600 -1.500l.3 4h2.600l.3 -4" stroke="#fff" stroke-width=".6" fill="none"/>`, at: [50, 62], box: [10, 10], hide: true },
      },
      start: 'Tap the staff to add a bell.',
      steps: [
        { say: 'Tap: a new bell rings.', tap: [40, Y(7)], set: { a: { hide: false } }, ring: ['a'] },
        { say: 'Carry it down to the trash…', set: { bin: { hide: false }, a: { at: [50, 56] } } },
        { say: '…and it’s gone.', set: { a: { hide: true }, bin: { hide: true } } },
      ] }) },
  ],
  fine: 'A tune opens to start. Play it, then make it yours: drag bells up, down or along, tap the staff to add one, carry one to the trash can at the foot to take it away. Every note fits the tune, so nothing sounds wrong, and a quiet band changes its chords to fit what you write. The letters at the side name each line and space. Drag the empty staff, or the strip along the top, to see the rest. Keep saves a piece under a name you give it; Tunes opens it again, or another tune.',
};

export const guide = {
  game: 'rollingstaff',
  title: 'Ideas for Rolling staff',
  ...withPuzzles([
    { name: 'Beginner', tips: [
      { head: 'Play it first.', text: 'Hear the tune as written before you change it.' },
      { head: 'Change one note.', text: 'Move one bell a step up or down and play it again: the same tune, with a twist.' },
    ] },
    { name: 'Intermediate', tips: [
      { head: 'Steps sound smooth, leaps sound bold.', text: 'The next line or space is a step; skip a few for a leap, which feels like a lift.' },
      { head: 'End where you began.', text: 'A tune that ends on the note it started from sounds finished; end on another and it wants to go on.' },
      { head: 'Add bells under the tune.', text: 'Two bells at one moment ring together, and one two or four steps below the tune note sounds warm.' },
    ] },
    { name: 'Advanced', tips: [
      { head: 'Answer a phrase.', text: 'Copy the first bar into an empty one, then change only its last note. It sounds like a question and an answer.' },
      { head: 'Give it room.', text: 'Leave a beat empty now and then. The band keeps playing, and the next bell sounds stronger for it.' },
    ] },
  ]),
};
