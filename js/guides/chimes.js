// Chimes' strategy guide: principles only. The ball never stands still, so there is no
// position a lesson could settle for certain.

import { scene, arrow } from './sketch.js';
import { withPuzzles } from './puzzlerun.js';

// How to play, in pictures: glass bars at night, a pearl of light, a paddle of pale light.
const HUES = [278, 248, 212, 176, 136, 48, 22];
const NIGHT = `<rect x="4" y="2" width="92" height="66" rx="2" fill="#0f1030"/>`;
const bar = row => `<rect x="-5.500" y="-1.800" width="11" height="3.600" rx="1.100" fill="hsl(${HUES[row]} 88% 64%)"/><rect x="-4.600" y="-1.300" width="9.200" height=".7" rx=".35" fill="#fff" opacity=".45"/>`;
const ball = `<circle r="3.600" fill="#fff3c0" opacity=".25"/><circle r="1.600" fill="#fffbea"/>`;
const paddle = `<rect x="-9" y="-1.100" width="18" height="2.200" rx="1.100" fill="#eef0ff"/>`;
const light = (d, row = 3) => `<path d="${d}" fill="none" stroke="hsl(${HUES[row]} 95% 62%)" stroke-opacity=".55" stroke-width="1.100" stroke-linecap="round"/>`;
const wall = (rows, hide = []) => Object.fromEntries(rows.flatMap((row, r) => [0, 1, 2, 3, 4, 5, 6].map(c => [`b${r}${c}`, { svg: bar(row), at: [14 + c * 12, 10 + r * 5], r: 0, hide: hide.includes(`b${r}${c}`) }])));
const chimesScene = o => scene({ h: 70, ground: NIGHT, ...o });

export const howto = {
  title: 'Chimes',
  panels: [
    { head: 'Break the wall', fig: chimesScene({
      alt: 'The ball flies up from the paddle and breaks a glass bar. The bar rings a note.',
      items: { ...wall([1, 3, 5]), p: { svg: paddle, at: [50, 62], r: 0 }, o: { svg: ball, at: [50, 58.400], r: 4 } },
      start: 'A ball rests on the paddle.',
      steps: [
        { say: 'Tap to serve.', tap: [50, 40], set: { o: { at: [56, 36] } } },
        { say: 'Each glass bar it breaks rings a note!', set: { o: { at: [62, 24] }, b23: { hide: true } } },
        { say: 'Higher rows ring higher.', set: { o: { at: [70, 14] }, b14: { hide: true } } },
        { say: 'Then it falls back down.', set: { o: { at: [80, 40] } } },
      ] }) },
    { head: 'Move the paddle', fig: chimesScene({
      alt: 'A finger drags low on the screen. The paddle moves as far as the finger, and the ball bounces off it.',
      items: { ...wall([2, 4]), p: { svg: paddle, at: [30, 62], r: 0 }, o: { svg: ball, at: [72, 34], r: 4 }, f: { svg: arrow(-8, 0, 8, 0), at: [50, 52], r: 0, hide: true } },
      start: 'Drag anywhere, even beside the paddle.',
      steps: [
        { say: 'Drag anywhere to move it.', set: { f: { hide: false }, p: { at: [52, 62] }, o: { at: [62, 48] } } },
        { say: 'Catch the ball…', set: { f: { hide: true }, p: { at: [57, 62] }, o: { at: [58, 58.400] } } },
        { say: 'Its ends send the ball wide.', set: { o: { at: [80, 30] } } },
      ] }) },
    { head: 'A picture in light', fig: chimesScene({
      mode: 'still', alt: 'The wall is gone. Lines of colored light cross the night where the ball flew.',
      items: {
        l1: { svg: light('M0 0L20 -40L40 -12L58 -46', 2), at: [30, 58], r: 0 },
        l2: { svg: light('M0 0L-18 -30L-4 -50L16 -20', 5), at: [60, 58], r: 0 },
        l3: { svg: light('M0 0L26 -34L44 -8', 0), at: [20, 52], r: 0 },
        p: { svg: paddle, at: [50, 62], r: 0 },
      },
      steps: [{ say: 'The ball draws its path in light!' }] }) },
  ],
  fine: 'The ball speeds up with every bar. Now and then a bar lets an extra fall: Sustain widens the paddle, Harmony adds a second ball, Rubato slows the ball.\nClear a wall and it plays your notes back.\nThree balls to start. Every third wall cleared adds one, up to five.\n10 a bar, times the wall’s number, and 100 times its number for clearing it.\nHint marks where the ball will come down.',
};

// Three levels, as for the other games played in real time. No puzzles: this game is
// about timing and touch.
export const guide = {
  game: 'chimes',
  title: 'Playing Chimes well',
  ...withPuzzles([
    { name: 'Beginner', tips: [
      { head: 'Keep your thumb low.', text: 'The paddle moves as far as your finger from wherever you touch, so rest your thumb at the bottom, out of the ball’s way.' },
      { head: 'Watch the ball, not the paddle.', text: 'Move to where the ball is going, and let the paddle follow your thumb.' },
    ] },
    { name: 'Intermediate', tips: [
      { head: 'Aim with the paddle’s ends.', text: 'The middle sends the ball straight up, and the farther out it lands, the wider it goes.' },
      { head: 'Open a gap at the side.', text: 'Break through one side of the wall, and the ball can bounce along the top, breaking bars from above.' },
      { head: 'Play the high rows.', text: 'Top rows ring the highest bells, so aim up there when you want the music to rise.' },
    ] },
    { name: 'Advanced', tips: [
      { head: 'Take the last bars from an angle.', text: 'A lone bar is hard to hit straight on. Come at it from the side, off a wall.' },
      { head: 'Every third wall earns a ball.', text: 'Up to five. On a hard wall, careful beats fast.' },
      { head: 'Every bar makes it faster.', text: 'The ball speeds up a little with each bar, and slows again only when a ball is lost. Catch Rubato when it gets too quick.' },
      { head: 'Harmony is free.', text: 'The second ball costs nothing to lose. Keep your eye on the first one.' },
    ] },
  ]),
  fine: 'Hint follows the ball off the sides and top, and marks where it will reach the paddle if no bar is in its way.',
};
