// Lantern: Escape's own Score (2026-12-13; round 1 draft A, Jack's pick, with all his answers:
// footsteps walk up and down the chord on every new square; a switch is a mechanism, and a high
// note is held while the gates are switched; the music rises a step every ten rooms; it rests
// after 30 s without a move; a door without its key is two soft low notes).
//
// Escape is not a conductor game: the player's hands are busy balancing the phone. So the music
// keeps its own slow course and never waits for, or follows, the player: the harmony moves on by
// itself, a chord every bar or two (`onBar`), and under it the folk harp keeps a slow walk of its
// own, two or three notes to the bar (`groove`), with now and then a drop of light on the hand
// chimes. There is no tune to follow, so a room can be thought through.
//
// What the player does sounds inside it. A footstep is one soft harp note of the chord that is
// sounding, the next up or down it (a walk that turns at the ends), heard from where the walker
// is in the room (`spread`). A key is two hand chimes rising, higher for each key in hand. A door
// opening is the release: the harp rolls up the chord and the cellos bloom under it. A switch is
// a soft log drum and a harp sweep (up for on, down for off), and while the gates are switched
// the violas hold a high note: the room sounds open. The stairs are a climb, a note to a stair,
// landing home in D.
// The room is the journey: D with the Dorian's raised sixth as it begins (only the held cellos and
// the harp's low walk), turning toward F as keys, doors and switches are done, and the stairs land
// in D major. Across the thirty rooms it climbs: rooms 11 to 20 sound a step higher, 21 to 30
// another, toward daylight. The last room is the win.
// What the game reports (games/escape.js, through core/sound.js): deal { room }, stride { pan },
// key { c, n, pan }, door { c, pan }, locked, lever { open, pan }, stairs, win, undo, select (Hint),
// and how far through the room it is.
// Recordings: folk harp, hand chimes, slit drum (CC0); VSCO 2 cellos, violas (CC0).
import { roll, still, hz as HZ } from '../core/score.js';
import { rec, hit, HARP } from './shared.js';

// [root, bed (the held chord: two notes a phone can play, the true bass, then the third), steps
// (the footsteps' notes, low to high), high (the chimes)]; the phrases are only for Undo.
const K = (root, bed, steps, high) => ({ root, bed, steps, high, phrases: [steps.slice(1, 5), steps.slice(2, 6)] });
// Climbing: how many semitones up the room's ten sounds. Set as each room begins (deal { room }).
let lift = 0;
export const climbOf = room => (room > 20 ? 4 : room > 10 ? 2 : 0);
// The next footstep's note: one step up or down the chord, turning at the ends.
function walkOn(me, C) {
  const L = C.steps;
  if (me.walkC !== C) { me.walkC = C; me.si = Math.min(me.si, L.length - 1); }
  let i = me.si + me.dir;
  if (i >= L.length) { me.dir = -1; i = L.length - 2; } else if (i < 0) { me.dir = 1; i = 1; }
  return L[(me.si = i)];
}

const LHARP = { ...HARP, opt: { ...HARP.opt, bank: 'folkharp', level: 1.3, release: 0.5 } };
const CHIME = rec('handchimes', { attack: 0.01, release: 1.2, level: 0.6 });
const CELLO = rec('cellos', { attack: 1.0, release: 2.4, level: 0.26, soften: 1700 });
const VIOLA = rec('violas', { attack: 1.2, release: 2.4, level: 0.18, soften: 2200 });

export const Lantern = {
  id: 'lantern', game: 'escape', bpm: 100, onBar: 0, barsPer: [2, 2, 1], drop: 999, spread: 0.5,
  name: 'Lantern', collection: 'Escape', players: 'folk harp, cellos, hand chimes', leadName: 'Folk harp', leadIcon: 'harp', leads: ['harp', 'kalimba'],
  hz: m => HZ(m + lift),
  touch: { part: 'pluck', vel: 0.06, len: 0.3 },
  amb: { level: 1, hold: 'bed', notes: 'bed', low: null, arp: null, holdVel: 0.2 },
  crown: { part: 'chime', vel: 0.08, top: 88 },
  // the four endings every Score shares (endings.js), on this band: all in D
  cast: { keys: [50, 50, 50], chord: [['bed'], ['viola', 0.8]], bass: [['bass', -12]], sing: [['pluck']], ring: [['chime']], hold: [['viola', 7, 0.6]], top: 88, rolled: 0.05 },
  loud: 0.1, gain: 1.4, sectionAt: (homes, p) => (p >= 0.66 ? 2 : p >= 0.3 ? 1 : 0), hall: { room: 0.88, damp: 0.5, wet: 0.3 }, most: 10,
  parts: {
    lead: { ...LHARP, vel: 0.85, len: 1.4, most: 6 },            // the footsteps
    pluck: { ...LHARP, vel: 1, len: 2.2, most: 8 }, bass: { ...LHARP, vel: 1.1, len: 3, most: 3, pan: -0.15 },
    bells: { ...LHARP, vel: 0.85, len: 1.6, most: 10 },           // the stairs
    bed: { ...CELLO, len: 9, most: 4 }, viola: { ...VIOLA, len: 9, most: 4, pan: 0.15 },
    chime: { ...CHIME, len: 5, most: 6, pan: 0.15 }, drip: { ...CHIME, len: 4, most: 3, pan: 0.3 },
    thud: { ...hit('slitdrum', { level: 0.45, release: 0.4 }), len: 1.2 },
  },
  sections: [
    [K(38, [50, 57, 38, 65], [50, 53, 57, 62, 64, 65, 69], [69, 74, 76]), K(36, [48, 55, 36, 64], [48, 52, 55, 60, 62, 64, 67], [67, 72, 74]),
      K(43, [55, 62, 43, 71], [50, 55, 59, 62, 64, 67, 71], [71, 74, 79]), K(38, [50, 57, 38, 65], [50, 53, 57, 59, 62, 65, 69], [69, 71, 74])],
    [K(41, [53, 60, 41, 69], [53, 57, 60, 65, 67, 69, 72], [72, 77, 79]), K(36, [48, 55, 36, 64], [48, 52, 55, 60, 64, 67, 72], [72, 76, 79]),
      K(43, [55, 62, 43, 71], [50, 55, 59, 62, 67, 71, 74], [74, 79, 83]), K(45, [57, 64, 45, 72], [52, 57, 60, 64, 69, 72, 76], [76, 81, 84])],
    [K(46, [58, 65, 46, 74], [53, 58, 62, 65, 70, 72, 74], [74, 77, 82]), K(41, [53, 60, 41, 69], [53, 57, 60, 65, 69, 72, 77], [77, 81, 84]),
      K(36, [48, 55, 36, 64], [52, 55, 60, 64, 67, 72, 76], [76, 79, 84]), K(38, [50, 57, 38, 66], [54, 57, 62, 66, 69, 74, 78], [78, 81, 86])],
  ],
  state: () => ({ si: 0, dir: 1, walkC: null, lit: false, openNotes: [], under: still() }),
  // The harp's own walk, a bar at a time: a low note on the first beat, the fifth on the third,
  // then (as the room fills in) a note between; now and then a drop of light on the chimes.
  groove({ add, t0, E, s, n, C, ended }) {
    if (ended) return;
    add('bass', t0, C.root + 12 < 45 ? C.root + 12 : C.root, 0.16 + 0.02 * s, 3);
    add('pluck', t0 + 4 * E, C.steps[1], 0.1 + 0.015 * s, 2.2);
    if (s >= 2) add('pluck', t0 + 6 * E, C.steps[2], 0.08 + 0.01 * s, 2);
    if (s >= 4) add('pluck', t0 + 2 * E, C.steps[3], 0.08, 2);
    if (n % 3 === 1) add('drip', t0 + 5 * E, C.high[n % C.high.length], 0.05 + 0.01 * s, 4);
    // the gates switched: the violas hold high notes of the chord, taken up again every two bars
    // (a recorded note lasts only a few seconds) and moving with the harmony
    if (this.lit && n % 2 === 0) this.openNotes = [C.high[0], C.high[1]].map(m => add('viola', t0, m, 0.1, 16 * E + 1));
  },
  // a room begins: a low note, the cellos, and one chime as the lantern is lit
  intro(x) {
    lift = climbOf((x.o && x.o.room) || 1);
    x.add('bass', x.t, 38, 0.2, 3); x.add('bed', x.t + 0.1, 50, 0.18, 7); x.add('bed', x.t + 0.5, 57, 0.14, 7);
    x.add('chime', x.t + 0.6, 74, 0.1, 4);
  },
  // a move of the tune (Undo's, or another game's): a footstep's note
  lead(x) { x.add('lead', x.t, walkOn(this, x.C), 0.14, 1.4); },
  flip(x) {
    const o = x.o || {};
    if (o.lever != null) return this.lever(x, !!o.open);
    if (o.stride) return x.add('lead', x.t, walkOn(this, x.C), 0.12, 1.4);
    x.add('drip', x.t, x.C.high[0], 0.08, 3);                     // Hint
  },
  // a switch: the log drum and a harp sweep; while the gates are switched the violas hold a high note
  lever(x, on) {
    x.add('thud', x.t, { which: 0 }, 0.3, 1.2);
    roll(x, 'pluck', x.t + 0.05, (on ? x.C.steps : [...x.C.steps].reverse()).slice(0, 5), 0.06, 0.12, 1.6);
    for (const n of this.openNotes) n.dur = Math.min(n.dur, x.t - n.t + 1.5);
    this.lit = on;
    this.openNotes = on ? [x.C.high[0], x.C.high[1]].map(m => x.add('viola', x.t + 0.3, m, 0.12, 6)) : [];
  },
  home(x) {
    const o = x.o || {};
    if (o.door) return this.door(x);
    // a key: two chimes rising, higher for each key in hand
    const k = Math.max(0, Math.min(4, (o.n || 1) - 1)), a = x.C.high[0] + [0, 2, 3, 5, 7][k] - 12;
    x.add('chime', x.t, a, 0.14, 4); x.add('chime', x.t + 0.14, a + 7 > 88 ? a - 5 : a + 7, 0.16, 5);
    x.add('bells', x.t, a - 12, 0.12, 2);
  },
  // a door opening: the harp rolls up the chord, the cellos bloom under it, a chime on top
  door(x) {
    roll(x, 'pluck', x.t, x.C.steps.slice(0, 6), 0.07, j => 0.12 + 0.01 * j, 2.4);
    x.add('bed', x.t + 0.1, x.C.root + 12, 0.2, 6); x.add('viola', x.t + 0.3, x.C.bed[3], 0.14, 6);
    x.add('chime', x.t + 0.45, x.C.high[2], 0.14, 5);
  },
  // a door without its key: two soft low notes
  invalid(x) { const r = x.C.root + 12 < 45 ? x.C.root + 12 : x.C.root; x.add('bass', x.t, r + 2, 0.14, 0.8); x.add('bass', x.t + 0.16, r, 0.14, 1.2); },
  // the stairs: a note to a stair, climbing (k of them), then home
  peal(x, k) {
    const up = [62, 64, 65, 67, 69, 71, 73, 74];
    for (let j = 0; j < k; j++) x.add('bells', x.t + j * 0.11, up[Math.round(j * 7 / Math.max(1, k - 1))], 0.12 + 0.01 * j, 1.6);
    const home = x.t + k * 0.11;
    x.add('bass', home, 38, 0.2, 4); x.add('bed', home, 50, 0.2, 6); x.add('bed', home, 57, 0.16, 6); x.add('viola', home + 0.1, 66, 0.14, 6);
    x.add('chime', home + 0.05, 74, 0.16, 5); x.add('chime', home + 0.35, 78, 0.12, 5);
    for (const n of this.openNotes) n.dur = Math.min(n.dur, x.t - n.t + 2);
    this.openNotes = []; this.lit = false;
  },
  // the last room: out into daylight, D major
  win(x) {
    const t = x.t, home = t + 1.4;
    for (const n of this.openNotes) n.dur = Math.min(n.dur, t - n.t + 2);
    this.openNotes = []; this.lit = false;
    roll(x, 'pluck', t, [50, 54, 57, 62, 66, 69, 74, 78, 81], 0.08, j => 0.12 + 0.012 * j, 3);
    x.add('bass', home, 38, 0.24, 5);
    for (const m of [50, 57, 38]) x.add('bed', home, m, 0.22, 9);
    for (const m of [62, 66, 69]) x.add('viola', home + 0.3, m, 0.16, 8);
    roll(x, 'chime', home + 0.2, [74, 78, 81, 86], 0.34, 0.14, 6);
  },
  // Escape has no lost game; if another game asks, the harp comes down and rests
  over(x) {
    x.add('bass', x.t, 38, 0.2, 3); x.add('bed', x.t + 0.1, 50, 0.16, 6);
    [62, 60, 57, 53].forEach((m, j) => x.add('pluck', x.t + 0.3 + j * 0.5, m, 0.12 - 0.01 * j, 2.4));
  },
};
