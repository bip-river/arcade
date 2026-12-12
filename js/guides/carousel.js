// Bell carousel's guide: a toy has nothing to win, so this is ideas to try, not strategy.

import { scene } from './sketch.js';
import { withPuzzles } from './puzzlerun.js';

// How to play, in pictures: the ring from above, 100 wide and 70 tall, eight slots shown.
const HUES = [4, 28, 48, 112, 172, 212, 270, 4];
const bell = (d, r = 4.6 - d * 0.25) => `<circle cy=".9" r="${r}" fill="hsl(${HUES[d]},55%,${d === 7 ? 58 : 40}%)"/><circle r="${r * 0.94}" fill="hsl(${HUES[d]},62%,${d === 7 ? 70 : 54}%)"/><circle cx="${-r * 0.3}" cy="${-r * 0.3}" r="${r * 0.3}" fill="#fff" opacity=".35"/><circle r="${r * 0.2}" fill="#2a1c13"/>`;
const C = [50, 33], R = 20;
const slot = i => [+(C[0] + R * Math.cos(-Math.PI / 2 + i * Math.PI / 4)).toFixed(1), +(C[1] + R * Math.sin(-Math.PI / 2 + i * Math.PI / 4) * 0.8).toFixed(1)];
const cups = [...Array(8).keys()].map(i => { const [x, y] = slot(i); return `<ellipse cx="${x}" cy="${y}" rx="3.2" ry="2.6" fill="#1d130d" stroke="#8a6a32" stroke-width=".4"/>`; }).join('');
const deck = `<rect width="100" height="70" fill="#1f150e"/><ellipse cx="${C[0]}" cy="${C[1] + 2}" rx="${R + 8}" ry="${(R + 8) * 0.8}" fill="#36241a"/><ellipse cx="${C[0]}" cy="${C[1]}" rx="${R + 8}" ry="${(R + 8) * 0.8}" fill="#4a3222" stroke="#c9a55b" stroke-width=".7"/><ellipse cx="${C[0]}" cy="${C[1]}" rx="${R - 7}" ry="${(R - 7) * 0.8}" fill="#5b1f26"/>${cups}<path d="M48.8 0h2.4v6h-2.4z" fill="#c9a55b"/><path d="M46.5 5.5h7l-2 2.2h-3z" fill="#c9a55b"/>`;
const marble = `<circle r="1.600" fill="#eef4f5"/><circle cx="-.5" cy="-.5" r=".6" fill="#fff"/>`;
const tray = `<rect x="14" y="58" width="72" height="10" rx="3" fill="#3a281c" stroke="#c9a55b" stroke-width=".5"/>`;
const ringScene = o => scene({ h: 70, ground: deck, tapR: 4, ...o });
// Twinkle's first eight notes, as they sit round the ring
const TW = [0, 0, 4, 4, 5, 5, 4, -1];
const onRing = (list, hide = []) => Object.fromEntries(list.map((d, i) => [`b${i}`, d < 0 ? null : { svg: bell(d), at: slot(i), box: [10, 9], hide: hide.includes(i) }]).filter(e => e[1]));

export const howto = {
  title: 'Bell carousel',
  panels: [
    { head: 'The ring plays', fig: ringScene({
      alt: 'A ring of bells under a spout. A marble falls on each beat and rings the bell under the spout; the ring turns to the next.',
      items: { ...onRing(TW), m: { svg: marble, at: [50, 8], r: 0, hide: true } },
      start: 'Tap Play: the ring turns, a marble falls on every beat.',
      steps: [
        { say: 'A marble rings the bell under the spout…', set: { m: { hide: false, at: slot(0) } }, ring: ['b0'] },
        { say: '…the ring turns, and the next one rings.', set: { m: { at: slot(1) } }, ring: ['b1'] },
        { say: 'An empty slot is a rest.', set: { m: { at: slot(7) } } },
      ] }) },
    { head: 'Change the tune', fig: ringScene({
      ground: deck + tray,
      alt: 'A bell is dragged from the tray at the foot into an empty slot on the ring.',
      items: { ...onRing(TW), n: { svg: bell(7), at: [76, 63], box: [10, 9] } },
      start: 'Bells wait in the tray at the foot.',
      steps: [
        { say: 'Drag a bell into a slot.', tap: [76, 63], set: { n: { at: slot(7) } }, ring: ['n'] },
        { say: 'Drag one off the ring to take it out.', tap: slot(2), set: { b2: { hide: true } } },
        { say: 'The tune changes as it turns.', ring: ['b3'] },
      ] }) },
    { head: 'Big is low', fig: ringScene({
      ground: '<rect width="100" height="70" fill="#1f150e"/>' + tray,
      alt: 'Three bells, big, middle and small, ring low, middle and high.',
      items: { lo: { svg: bell(0, 7), at: [28, 34], box: [15, 15] }, mid: { svg: bell(4, 5.5), at: [50, 34], box: [12, 12] }, hi: { svg: bell(7, 4), at: [72, 34], box: [9, 9] } },
      start: 'A bell’s size is its note.',
      steps: [
        { say: 'A big bell rings low.', ring: ['lo'] },
        { say: 'A smaller one rings higher.', ring: ['mid'] },
        { say: 'The smallest rings highest.', ring: ['hi'] },
      ] }) },
  ],
  fine: 'Read the ring clockwise from the spout to see what comes next; the gold star marks the start. Tap a bell to hear it. Tap a bell in the tray, then tap slots to fill them. Drop a bell on another and they swap. Every bell fits every mood, so nothing sounds wrong. A quiet band follows your bells; turn it off in the menu.\nThere is nothing to win. Tunes opens a tune everyone knows, or one you kept. Ideas at the foot suggest things to try.',
};

export const guide = {
  game: 'carousel',
  title: 'Ideas for Bell carousel',
  ...withPuzzles([
    { name: 'Beginner', tips: [
      { head: 'Listen once, then change one bell.', text: 'Play a tune all the way round, then swap two bells, so you hear what changed.' },
      { head: 'Gaps give a tune room to breathe.', text: 'Take a bell out and the one before it rings on through the rest, like a long note.' },
    ] },
    { name: 'Intermediate', tips: [
      { head: 'End where you started.', text: 'A tune that ends on a red bell sounds finished; end anywhere else and it wants to go round again.' },
      { head: 'Steps sound smooth; leaps stand out.', text: 'Bells side by side in the tray make a smooth tune, and one big jump is the moment people remember.' },
    ] },
    { name: 'Advanced', tips: [
      { head: 'Say it twice, then change it.', text: 'Make the first four bells, copy them into the next four, then change only the end of the copy. Most of the tunes in Tunes are built this way.' },
      { head: 'The band reads every two beats.', text: 'It picks a chord to fit the bells it hears. Two bells from the same chord in a pair (red and yellow, or orange and green) give it a clear choice.' },
    ] },
  ]),
};
