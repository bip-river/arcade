// Escape's strategy guide: principles only. Every room is fixed and Hint knows the way
// out of each, so lessons would only repeat it.

import { HUES } from '../games/escapeart.js';
import { scene, flatPhone } from './sketch.js';

// How to play, in pictures: a few squares of a stone room, 14 across, seen from above.
const U = 14;
const room = (cols, rows, walls = '') => `<rect width="${cols * U}" height="${rows * U}" fill="#2b2622"/>`
  + Array.from({ length: cols * rows }, (_, i) => `<rect x="${(i % cols) * U + 0.5}" y="${((i / cols) | 0) * U + 0.5}" width="${U - 1}" height="${U - 1}" rx="1" fill="#39332d"/>`).join('')
  + `<rect width="${cols * U}" height="${rows * U}" fill="none" stroke="#7d756a" stroke-width="2"/>`
  + (walls ? `<path d="${walls}" fill="none" stroke="#7d756a" stroke-width="2" stroke-linecap="round"/>` : '');
const mid = (x, y) => [(x + 0.5) * U, (y + 0.5) * U];
const walker = `<ellipse cy="3.600" rx="3.600" ry="1.300" fill="#000" opacity=".4"/><circle r="3.600" fill="#f4ecd6" stroke="#1c1917" stroke-width=".8"/><circle cx="-1.200" cy="-.6" r=".6" fill="#1c1917"/><circle cx="1.200" cy="-.6" r=".6" fill="#1c1917"/>`;
const stairs = [0, 1, 2, 3].map(k => `<rect x="${-5.5 + k * 0.9}" y="${3 - k * 2.9}" width="${11 - k * 1.8}" height="2.500" fill="${['#8a7f6f', '#a3977f', '#c2b28f', '#ead9a8'][k]}"/>`).join('');
const key = c => `<g fill="none" stroke="${HUES[c]}" stroke-width="1.500" stroke-linecap="round" stroke-linejoin="round"><circle cx="-3" cy="0" r="2.300"/><path d="M-.7 0H5M3 0v2.300M5 0v1.800"/></g>`;
const door = c => `<rect x="-1.700" y="${-U / 2 + 0.6}" width="3.400" height="${U - 1.2}" rx=".8" fill="${HUES[c]}" stroke="#1c1917" stroke-width=".6"/><circle cx="0" cy="0" r=".9" fill="#1c1917"/>`;
const gate = `<path d="M0 ${-U / 2 + 1}v${U - 2}" stroke="#c3cad1" stroke-width="1.600" stroke-dasharray="1.700 1.500"/>`;
const plate = on => `<circle r="4" fill="#1a1614" stroke="#b9b2a6" stroke-width=".6"/><circle r="2.400" fill="${on ? '#ff7a5c' : '#c8402f'}"/>`;
const esc = (cols, rows, walls, o) => scene({ h: rows * U + 8, view: [-8, -4, 116, rows * U + 8], bg: '#17130f', ground: room(cols, rows, walls), ...o });
export const howto = (o = {}) => ({
  title: 'Escape',
  panels: [
    { head: 'Walk', fig: esc(5, 3, 'M28 0v28', {
      alt: 'The phone leans right and the walker goes right. It leans away and the walker goes up. Held level, the walker stops.',
      items: { st: { svg: stairs, at: mid(0, 0), r: 8 }, w: { svg: walker, at: mid(0, 2), r: 6 }, ph: { svg: flatPhone(), at: [92, 21], r: 14 } },
      start: o.tilt === false ? 'Drag a finger the way you want to go.' : 'Lean the phone the way you want to go.',
      steps: [
        { say: 'Lean right to walk right.', set: { ph: { svg: flatPhone('E') }, w: { at: mid(2, 2) } } },
        { say: 'Lean away from you to walk up.', set: { ph: { svg: flatPhone('N') }, w: { at: mid(2, 0) } } },
        { say: 'Hold it level to stop.', set: { ph: { svg: flatPhone() } } },
      ] }) },
    { head: 'Keys and doors', fig: esc(6, 3, 'M56 0v14M56 28v14', {
      alt: 'The walker picks up a gold key, walks to the gold door, and the door opens.',
      items: { k: { svg: key('gold'), at: mid(1, 0), r: 6 }, d: { svg: door('gold'), at: [56, 21], r: 8 }, st: { svg: stairs, at: mid(5, 1), r: 8 }, w: { svg: walker, at: mid(0, 2), r: 6 } },
      start: 'A gold door is in the way.',
      steps: [
        { say: 'Walk over a key to pick it up.', set: { w: { at: mid(1, 0) }, k: { at: [-2, -1] } } },
        { say: 'It opens a door of its color.', set: { w: { at: mid(3, 1) } }, ring: ['d'] },
        { say: 'Lean into the door for a moment.', set: { d: { hide: true }, k: { hide: true } } },
        { say: 'Then the key is gone.', set: { w: { at: mid(5, 1) } } },
      ] }) },
    { head: 'Switches and gates', fig: esc(6, 3, 'M56 0v14M56 28v14', {
      alt: 'The walker steps on a red switch and a shut gate opens.',
      items: { p: { svg: plate(false), at: mid(1, 2), r: 6 }, g: { svg: gate, at: [56, 21], r: 8 }, st: { svg: stairs, at: mid(5, 1), r: 8 }, w: { svg: walker, at: mid(0, 0), r: 6 } },
      start: 'A gate is shut.',
      steps: [
        { say: 'Step on a switch…', set: { w: { at: mid(1, 2) }, p: { svg: plate(true) } } },
        { say: '…and the gate opens.', set: { g: { hide: true } } },
        { say: 'Open gates shut again, so plan ahead.', set: { w: { at: mid(4, 1) } } },
      ] }) },
    { head: 'The stairs', fig: esc(5, 3, 'M28 14h28', {
      alt: 'The walker reaches the stairs and the room is done.',
      items: { st: { svg: stairs, at: mid(4, 0), r: 8 }, w: { svg: walker, at: mid(1, 2), r: 6 } },
      start: 'Every room has stairs.',
      steps: [
        { say: 'Find your way to them…', set: { w: { at: mid(4, 2) } } },
        { say: '…to reach the next room!', set: { w: { at: mid(4, 0) } }, ok: ['st'] },
      ] }) },
  ],
  fine: 'A key opens one door of its color, then it’s gone. Stepping on a switch opens every shut gate and shuts every open one.\nIf tilt is off, drag a finger on the screen.\nUndo takes back your last key, door or switch. Hint shows what to do next and says why. Level sets the way you’re holding the phone now as standing still.',
});

export const guide = {
  game: 'escape',
  title: 'Playing Escape well',
  tips: [
    { head: 'Read the room before you walk.', text: 'The whole room shows dimly. Find the stairs, then trace back: which door or gate stands in the way, and what opens it?' },
    { head: 'Count doors against keys.', text: 'A key works once. When a color has more doors than keys, some of those doors are never meant to open. Work out which one leads on.' },
    { head: 'A switch does two things.', text: 'It opens the shut gates and shuts the open ones. Before you step on it, check what will close behind you.' },
    { head: 'Do what a gate is hiding first.', text: 'If a key sits behind an open gate, fetch it before you touch a switch. It may be harder to reach afterward.' },
    { head: 'Stepping on a switch twice puts the gates back.', text: 'Walk off and on again to undo a flip. If a switch sits in a corridor, every trip through it flips the gates.' },
    { head: 'Hold the phone level to stop.', text: 'The walker never slides on. Near a door you don’t want to open, level the phone and turn away. A door only opens if you lean into it for a moment.' },
    { head: 'Use Undo freely.', text: 'It takes back one key, door or switch at a time, as far back as the start of the room. A wrong door costs nothing but the walk.' },
  ],
  fine: 'Hint searches the whole room from where you stand. It shows the next key, door or switch on the way out that needs the fewest of them, and it says so when there’s no way out from here.',
};
