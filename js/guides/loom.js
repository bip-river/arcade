// The Loom's guide: a toy has nothing to win, so this is ideas to try, not strategy.

import { scene } from './sketch.js';
import { withPuzzles } from './puzzlerun.js';
import { DYES, MOODS } from '../games/loom.js';

// How to play, in pictures: four threads and four rows of the loom, the beam, and the cloth.
const T = 4, R = 4, X = 30, Y = 5, CW = 10, RH = 9, CLOTH = Y + R * RH + 8, CH = 3.2;
const cx = t => X + t * CW + CW / 2, cy = r => Y + r * RH + RH / 2;
const ground = `<rect x="0" y="0" width="100" height="70" fill="#2c2018"/>`
  + `<rect x="${X - 5}" y="${Y - 2}" width="2.4" height="66" fill="#5a3d27"/><rect x="${X + T * CW + 2.6}" y="${Y - 2}" width="2.4" height="66" fill="#5a3d27"/>`
  + Array.from({ length: T }, (_, t) => `<path d="M${cx(t)} ${Y - 2}V70" stroke="${DYES[t * 2]}" stroke-width=".8" opacity=".55"/>`).join('')
  + Array.from({ length: T * R }, (_, i) => `<circle cx="${cx(i % T)}" cy="${cy((i / T) | 0)}" r=".7" fill="#f3e6c8" opacity=".3"/>`).join('')
  + `<rect x="${X - 5}" y="${Y + R * RH + 2}" width="${T * CW + 10}" height="3" fill="#8a6440"/>`;
const float = t => `<rect x="-3.3" y="-2.6" width="6.6" height="5.2" rx="2.6" fill="${DYES[t * 2]}"/><rect x="-2.4" y="-2.1" width="4.8" height="1.4" rx=".7" fill="#fff" opacity=".3"/>`;
const shuttle = `<ellipse rx="6" ry="1.8" fill="#e3c99a"/><ellipse rx="2.3" ry=".6" fill="#6b4a2b"/>`;
// One row of cloth: the raised threads in their dyes, the rest the cream weft.
const clothSvg = ts => Array.from({ length: T }, (_, t) => `<rect x="${-T * CW / 2 + t * CW}" y="${-CH / 2}" width="${CW + 0.2}" height="${CH + 0.2}" fill="${ts.includes(t) ? DYES[t * 2] : MOODS.bright.weft}"/>`).join('');
const loomScene = o => scene({ h: 70, ground, tapR: 4, ...o });

const PATTERN = [[0, 2], [1, 1], [2, 3], [3, 0]];         // [row, thread] raised in the pictures
const floats = (hide = false) => Object.fromEntries(PATTERN.map(([r, t]) => [`f${r}`, { svg: float(t), at: [cx(t), cy(r)], box: [8, 6.4], hide }]));

export const howto = {
  title: 'Loom',
  panels: [
    { head: 'Raise threads', fig: loomScene({
      alt: 'A finger taps three rows of the loom, and a dyed thread rises on each.',
      items: floats(true),
      start: 'Each thread is a note: low at the left, high at the right.',
      steps: [
        { say: 'Tap a thread to raise it.', set: { f0: { hide: false } }, tap: [cx(2), cy(0)] },
        { say: 'Tap a thread to raise it.', set: { f1: { hide: false } }, tap: [cx(1), cy(1)] },
        { say: 'Tap it again to lower it.', set: { f2: { hide: false } }, tap: [cx(3), cy(2)] },
      ] }) },
    { head: 'Play and weave', fig: loomScene({
      alt: 'The shuttle passes down the rows. Each raised thread rings, and each row passed is woven into the cloth below.',
      items: {
        ...floats(),
        s: { svg: shuttle, at: [X - 8, cy(0)], r: 0, hide: true },
        ...Object.fromEntries(PATTERN.map(([r, t]) => [`c${r}`, { svg: clothSvg([t]), at: [X + T * CW / 2, CLOTH], r: 0, hide: true }])),
      },
      start: 'Tap Play.',
      steps: PATTERN.map(([r], i) => ({
        say: ['The shuttle plays each row…', '…one after another…', '…and weaves it into the cloth…', '…in the colors you played.'][i],
        set: {
          s: { hide: false, at: [i % 2 ? X - 8 : X + T * CW + 8, cy(r)] },
          [`c${r}`]: { hide: false, at: [X + T * CW / 2, CLOTH] },
          ...Object.fromEntries(PATTERN.slice(0, i).map(([q], k) => [`c${q}`, { at: [X + T * CW / 2, CLOTH + (i - k) * CH] }])),
        },
        ring: [`f${r}`],
      })),
    }) },
  ],
  fine: 'The shuttle starts again at the top, and the cloth keeps growing while you play. A quiet band follows the lowest notes you raise; turn it off in the menu.\nEvery note fits the mood, so nothing sounds wrong. Keep saves a piece you like, and Pieces opens it again.',
};

export const guide = {
  game: 'loom',
  title: 'Ideas for the Loom',
  ...withPuzzles([
    { name: 'Beginner', tips: [
      { head: 'Start with a few threads.', text: 'Four or five notes make a tune, and the empty rows give it a beat.' },
      { head: 'Try each mood.', text: 'The same threads sound bright, wistful or Celtic, so change the mood in the menu while it plays.' },
    ] },
    { name: 'Intermediate', tips: [
      { head: 'Your lowest notes lead the band.', text: 'The band plays the chord of the lowest thread raised in each half of the loom.' },
      { head: 'Repeat, then change one thing.', text: 'Make the bottom half copy the top half, then move one note.' },
    ] },
    { name: 'Advanced', tips: [
      { head: 'Ask, then answer.', text: 'Let the top half climb and stop high, like a question. Let the bottom half come down home, like an answer.' },
      { head: 'Weave a picture.', text: 'The cloth shows every row played. A diagonal run of threads weaves a stripe; a mirror image weaves a diamond.' },
    ] },
  ]),
};
