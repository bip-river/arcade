// Powder's strategy guide: principles only. The trees differ every run on the endless
// mountain, and a run is ridden, not worked out, so there is no position a lesson could settle.

import { scene, skier, tree, rock, phone, SNOW } from './sketch.js';

// How to play, in pictures: the hill from above, with the phone that steers it below.
const trail = pts => `<path d="M${pts.map(p => p.join(' ')).join('L')}" fill="none" stroke="#9fb3c4" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="0.1 2.4"/>`;
const TRAY = `<rect x="0" y="54" width="100" height="30" fill="#22386b"/>`;
const hill = o => scene({ h: 84, bg: SNOW, ground: TRAY, ...o });
export const howto = (o = {}) => ({
  title: 'Powder',
  panels: [
    { head: 'Steer', fig: hill({
      alt: o.tilt === false ? 'A thumb slides left and right, and the rider turns the same way.' : 'The phone tilts left and the rider turns left. It tilts right and the rider turns right. Held level, the rider goes straight.',
      items: { s: { svg: skier(), at: [50, 8], r: 6 }, ph: { svg: phone(0), at: [50, 69], r: 14 } },
      start: o.tilt === false ? 'Slide your thumb to steer.' : 'Tilt the phone to steer.',
      steps: [
        { say: 'Left…', set: { ph: { svg: phone(-24) }, s: { at: [28, 20], svg: skier(32) } }, marks: trail([[50, 8], [28, 20]]) },
        { say: '…right…', set: { ph: { svg: phone(24) }, s: { at: [68, 34], svg: skier(-34) } }, marks: trail([[50, 8], [28, 20], [68, 34]]) },
        { say: '…and level to go straight.', set: { ph: { svg: phone(0) }, s: { at: [68, 45], svg: skier(0) } }, marks: trail([[50, 8], [28, 20], [68, 34], [68, 45]]) },
      ] }) },
    { head: 'Speed', fig: scene({
      h: 60, bg: SNOW, alt: 'One rider goes straight and gets far down the hill. Another weaves and falls behind.',
      items: { a: { svg: skier(), at: [30, 8], r: 6 }, b: { svg: skier(), at: [70, 8], r: 6 } },
      start: 'Two riders start together.',
      steps: [
        { say: 'Going straight builds speed.', set: { a: { at: [30, 30] }, b: { at: [60, 18], svg: skier(30) } }, marks: trail([[30, 8], [30, 30]]) + trail([[70, 8], [60, 18]]) },
        { say: 'Turning slows you down.', set: { a: { at: [30, 52] }, b: { at: [78, 30], svg: skier(-30) } }, marks: trail([[30, 8], [30, 52]]) + trail([[70, 8], [60, 18], [78, 30]]), ok: ['a'] },
      ] }) },
    { head: 'Trees and rocks', fig: scene({
      h: 60, bg: SNOW, alt: 'The rider weaves between trees and a rock.',
      items: { t1: { svg: tree, at: [50, 24], r: 8 }, t2: { svg: tree, at: [26, 40], r: 8 }, r1: { svg: rock, at: [70, 42], r: 7 }, s: { svg: skier(), at: [50, 6], r: 6 } },
      start: 'Don’t hit a tree or a rock.',
      steps: [
        { say: 'Find the gap…', set: { s: { at: [36, 24], svg: skier(26) } }, marks: trail([[50, 6], [36, 24]]) },
        { say: '…and ride through it.', set: { s: { at: [48, 52], svg: skier(-16) } }, marks: trail([[50, 6], [36, 24], [48, 52]]) },
      ] }) },
  ],
  fine: 'Skis turn quickly and brake as they turn. A board turns slowly and keeps its speed.\nEndless mountain: the hill gets steeper and the trees closer. Three falls end the run, and your distance is your score.\nMeadow, Glades, Chute: set runs on a clock. A fall costs time.\nIf tilt is off, slide your thumb left or right. Line shows a clear way through for a few seconds. Level takes the way you’re holding the phone as level. While you tilt, tap the hill to pause.',
});

export const guide = {
  game: 'powder',
  title: 'Riding Powder well',
  tips: [
    { head: 'Look far down the hill.', text: 'The trees near you are already decided. Pick your gap among the small ones in the distance, and start toward it early.' },
    { head: 'Turn to slow down.', text: 'There’s no brake. Going straight builds speed, and every turn takes some off. When the trees thicken, make a few wide turns before you reach them.' },
    { head: 'Small tilts are enough.', text: 'A full lean is about 20 degrees. Most gaps need half that. If you’re swinging the phone, tap Level and start again from how you hold it.' },
    { head: 'Skis forgive a late turn.', text: 'They change edge quickly and brake hard as they turn. Pick skis to learn a hill.' },
    { head: 'A board needs a plan.', text: 'It comes around slowly and keeps its speed, so start each turn sooner than feels right. On the set runs that speed is worth seconds.' },
    { head: 'Stay off the forest edge.', text: 'The trees at the sides have no gaps. The middle of the hill always leaves you two ways to go.' },
    { head: 'After a fall, look before you lean.', text: 'Nothing can knock you down for a moment after you get up. Use it to find your gap, not to hurry.' },
    { head: 'On a set run, go straight where you can.', text: 'The hill is the same every time. Learn where it opens up, and don’t turn there.' },
  ],
  fine: 'Line shows one way through that is always clear. It isn’t the fastest way, and other gaps are often open.',
};
