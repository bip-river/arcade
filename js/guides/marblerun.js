// Marble run's strategy guide: principles only. It's a game of touch, so there is no
// position a lesson could settle.

import { scene, marble, flatPhone } from './sketch.js';

// How to play, in pictures: a piece of track on the dark table, with the phone that tilts it.
const TRACK = 'M30 0C30 18 62 16 62 34S40 50 46 70';
const track = `<path d="${TRACK}" fill="none" stroke="#6b4a2b" stroke-width="19" stroke-linecap="butt"/><path d="${TRACK}" fill="none" stroke="#e3c58d" stroke-width="16" stroke-linecap="butt"/>`;
const ringAt = (x, y) => `<circle cx="${x}" cy="${y}" r="5.5" fill="none" stroke="#c9a55b" stroke-width="1.2"/>`;
const cup = `<circle r="6" fill="#1b120d" stroke="#c9a55b" stroke-width="1.4"/>`;
const run = o => scene({ h: 70, bg: '#1b120d', ground: track, ...o });
export const howto = (o = {}) => ({
  title: 'Marble run',
  panels: [
    { head: 'Tilt', fig: run({
      alt: 'The phone tilts one way and the other, and the marble rolls along the winding track.',
      items: { m: { svg: marble(), at: [31, 6], r: 6 }, ph: { svg: flatPhone(), at: [84, 34], r: 14 } },
      start: o.tilt === false ? 'Drag to steer the marble.' : 'Tilt the phone. The marble rolls that way.',
      steps: [
        { say: 'Lean right to roll right…', set: { ph: { svg: flatPhone('E') }, m: { at: [56, 20] } } },
        { say: '…and left to roll left.', set: { ph: { svg: flatPhone('W') }, m: { at: [52, 46] } } },
        { say: 'Follow the track down.', set: { ph: { svg: flatPhone() }, m: { at: [45, 62] } } },
      ] }) },
    { head: 'Falls', fig: run({
      alt: 'The marble rolls off the edge of the track and comes back at the last ring it passed.',
      ground: track + ringAt(41, 12),
      items: { m: { svg: marble(), at: [41, 12], r: 6 } },
      start: 'The track has no sides.',
      steps: [
        { say: 'Roll off the edge…', set: { m: { at: [62, 30] } } },
        { say: 'Roll off the edge…', set: { m: { at: [78, 36], hide: true } } },
        { say: '…and you’re back at the last ring.', set: { m: { at: [41, 12], hide: false } } },
      ] }) },
    { head: 'The cup', fig: run({
      alt: 'The marble rolls down the last of the track and into the cup.',
      items: { c: { svg: cup, at: [46, 62], r: 8 }, m: { svg: marble(), at: [60, 26], r: 6 } },
      start: 'The cup is at the bottom.',
      steps: [
        { say: 'Get there as fast as you can.', set: { m: { at: [54, 46] } } },
        { say: 'In! On to the next course.', set: { m: { at: [46, 62] } }, ok: ['c'] },
      ] }) },
  ],
  fine: 'Race: all eight courses in a row, on a countdown. Each course adds time, and the time left at the cup carries over.\nOne course: the clock counts up. Beat the brass time to earn the course’s brass mark.\nArrows on the track show a slope, which pulls the marble the way they point. A brass rail stops the marble at an edge. A turning brass arm pushes it, so wait for it to pass. Brass studs are there to collect.\nHowever you hold the phone when you tap to go is level. Without tilt, drag anywhere.',
});

export const guide = {
  game: 'marblerun',
  title: 'Playing Marble run well',
  tips: [
    { head: 'Tilt less than you think.', text: 'A small lean held steady beats a big one. The marble keeps what speed it has, so most falls come from the tilt before the one you’re making now.' },
    { head: 'Brake before the turn, not in it.', text: 'Lean back against the marble while the track is still straight. Once it’s slow, a turn is easy.' },
    { head: 'Read the arrows.', text: 'Arrows mean a slope, and the slope pulls the way they point. Going down, lean back early. Going up, keep the lean on or the marble rolls back.' },
    { head: 'On a narrow part, look ahead of the marble.', text: 'Watch where the track goes, not the marble. Line up before the track narrows and hold that line.' },
    { head: 'A rail is a brake.', text: 'Where there’s a brass rail the marble can’t fall, so lean into it and let it guide you around.' },
    { head: 'Set level the way you’ll play.', text: 'However you hold the phone when you tap to go is level. Get comfortable first, then tap.' },
    { head: 'In a race, bank time early.', text: 'Time left at the cup carries over. The first courses are where you save the seconds the last ones spend.' },
    { head: 'A fall costs more than a slow turn.', text: 'The clock runs while the marble comes back. Finish first, then speed up the easy parts.' },
    { head: 'Let the arm go by.', text: 'A turning brass arm pushes the marble, sometimes off the edge. Stop short, watch one turn, then follow it through.' },
    { head: 'Practice the course that beat you.', text: 'When a race ends, play that course by itself until you know it.' },
    { head: 'A shortcut is a bet.', text: 'Some courses split into a short narrow way and a long safe one. Take the short way only if you can hold a line.' },
  ],
  fine: 'Look ahead shows the rest of the course, down to the cup and back. The clock waits while it does. Studs don’t change your time. A pause sets level again when you tap to go.',
};
