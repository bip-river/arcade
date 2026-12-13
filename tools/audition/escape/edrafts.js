// Three drafts of Escape's own Score and sounds (round 1, 2026-12-13). Escape is not a
// conductor game: the player's hands are busy balancing the phone, so the music keeps its own
// slow course and never waits for, or follows, the player's moves. What every draft shares:
//   - the harmony moves on by itself, a chord to a bar or two (`onBar`), and a quiet figure of
//     its own plays under it (`groove`); there is no tune to follow, so a puzzle can be thought
//   - each footstep is one soft note in the chord that is sounding, heard from where the walker
//     is (o.pan, `spread`). Its pitch follows `stepBy`: 'chord' (up and down the chord, a walk),
//     'near' (higher as the stairs come nearer) or 'tap' (one soft note, always the same)
//   - a key is a small bright figure; a door opening is the release (a roll and a swell); a door
//     without its key is two soft low notes; a switch is a mechanism, and while the gates stand
//     open the room holds a high note (the room sounds open)
//   - the room is the journey: thin and low as it begins, fuller with each key, door and switch
//     done; the stairs are a climb, a note to a stair, landing home
//   - climbing: rooms 11 to 20 sound a step higher, 21 to 30 another (`climb`), toward daylight
// What the game reports (in the PR, escape.js): deal { room }, stride { pan, near },
// key { c, n, pan }, door { c, pan }, locked, lever { open, pan }, stairs, win (the last room),
// undo, select (Hint), and progress (keys, doors and switches done / needed).
import { roll, still, hz as HZ } from '../../../js/core/score.js';
import { rec, hit, HARP } from '../../../js/scores/shared.js';

// [root, bed (held chord, low), steps (footsteps, low to high), high (bright notes), phrase]
const K = (root, bed, steps, high) => ({ root, bed, steps, high, phrases: [steps.slice(1, 5), steps.slice(2, 6)] });
let lift = 0;                                    // climbing: semitones up for the room's ten
const climbOf = room => (room > 20 ? 4 : room > 10 ? 2 : 0);
export const CLIMB = { on: true };
const hzOf = m => HZ(m + lift);

// Where a footstep's note comes from (see the head of the file).
function stepNote(S, me, x) {
  const L = x.C.steps, by = S.stepBy;
  if (by === 'tap') return L[1];
  if (by === 'near') return L[Math.max(0, Math.min(L.length - 1, Math.round(((x.o && x.o.near) || 0) * (L.length - 1))))];
  // up and down the chord, one note a step, turning at the ends
  if (me.walkC !== x.C) { me.walkC = x.C; me.si = Math.min(me.si ?? 0, L.length - 1); }
  let i = (me.si ?? 0) + (me.dir ?? 1);
  if (i >= L.length) { me.dir = -1; i = L.length - 2; } else if (i < 0) { me.dir = 1; i = 1; }
  me.si = i;
  return L[i];
}
const keyStep = x => Math.max(0, Math.min(4, ((x.o && x.o.n) || 1) - 1));    // the more keys in hand, the higher

const common = {
  game: 'escape', collection: 'Escape', onBar: 0, drop: 999, sectionAt: (h, p) => (p >= 0.66 ? 2 : p >= 0.3 ? 1 : 0),
  stepBy: 'chord', climb: true,
  get hz() { return hzOf; },
};
const open = (me, x, part, notes, vel) => {             // the gates stand open: a high note held, until they shut
  for (const n of me.openNotes || []) n.dur = Math.min(n.dur, x.t - n.t + 1.5);
  me.openNotes = (x.o && x.o.open) ? notes.map(m => x.add(part, x.t + 0.3, m, vel, 60)) : [];
};

// ---------- A  Lantern: a warm light in cold stone ----------
// A folk harp carried through the rooms, cellos under it, hand chimes for what the light finds.
// Tender curiosity: warm against the dark, never hurried. D, with the Dorian's raised sixth for
// a little wonder; the room filling in turns toward F, and the stairs land in D major.
// Footsteps are soft harp notes in the chord; the harp's own figure is a slow walk of two or
// three notes to the bar. 100 beats a minute: an eighth note is a footstep at a brisk walk.
const LHARP = { ...HARP, opt: { ...HARP.opt, bank: 'folkharp', level: 1.3, release: 0.5 } };
const CHIME = rec('handchimes', { attack: 0.01, release: 1.2, level: 0.6 });
const CELLO = rec('cellos', { attack: 1.0, release: 2.4, level: 0.26, soften: 1700 });
const VIOLA = rec('violas', { attack: 1.2, release: 2.4, level: 0.18, soften: 2200 });
export const Lantern = {
  ...common, id: 'lantern', bpm: 100, barsPer: [2, 2, 1], spread: 0.5,
  name: 'Lantern', players: 'folk harp, cellos, hand chimes', leadName: 'Folk harp', leadIcon: 'harp', leads: ['harp', 'kalimba'],
  touch: { part: 'pluck', vel: 0.06, len: 0.3 },
  amb: { level: 1, hold: 'bed', notes: 'bed', low: null, arp: null, holdVel: 0.2 },
  cast: { keys: [50, 50, 50], chord: [['bed'], ['viola', 0.8]], bass: [['low', -12]], sing: [['pluck']], ring: [['chime']], hold: [['viola', 7, 0.6]], top: 88, rolled: 0.05 },
  loud: 0.1, gain: 1.4, hall: { room: 0.88, damp: 0.5, wet: 0.3 }, most: 10,
  parts: {
    lead: { ...LHARP, vel: 0.9, len: 1.6, most: 6 }, step: { ...LHARP, vel: 0.85, len: 1.4, most: 6 },
    pluck: { ...LHARP, vel: 1, len: 2.2, most: 8 }, low: { ...LHARP, vel: 1.1, len: 3, most: 3, pan: -0.15 },
    bed: { ...CELLO, len: 9, most: 4 }, viola: { ...VIOLA, len: 9, most: 4, pan: 0.15 },
    chime: { ...CHIME, len: 5, most: 6, pan: 0.15 }, drip: { ...CHIME, len: 4, most: 3, pan: 0.3 },
    tap: { ...hit('woodblock', { level: 0.35, release: 0.08 }), len: 0.2 },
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
  state: () => ({ si: 0, dir: 1, openNotes: [], under: still() }),
  // The harp's own walk, a bar at a time: a low note on the first beat, the fifth on the third,
  // then (as the room fills in) a note between; now and then a drop of light on the chimes.
  groove({ add, t0, E, s, n, C, ended }) {
    if (ended) return;
    add('low', t0, C.root + 12 < 45 ? C.root + 12 : C.root, 0.16 + 0.02 * s, 3);
    add('pluck', t0 + 4 * E, C.steps[1], 0.1 + 0.015 * s, 2.2);
    if (s >= 2) add('pluck', t0 + 6 * E, C.steps[2], 0.08 + 0.01 * s, 2);
    if (s >= 4) add('pluck', t0 + 2 * E, C.steps[3], 0.08, 2);
    if (n % 3 === 1) add('drip', t0 + 5 * E, C.high[n % C.high.length], 0.05 + 0.01 * s, 4);
  },
  intro(x) {
    lift = this.climb && CLIMB.on ? climbOf((x.o && x.o.room) || 1) : 0;
    x.add('low', x.t, 38, 0.2, 3); x.add('bed', x.t + 0.1, 38, 0.18, 7); x.add('bed', x.t + 0.5, 45, 0.14, 7);
    x.add('chime', x.t + 0.6, 74, 0.1, 4);                        // the lantern lit
  },
  flip(x) {
    if (x.o && x.o.lever != null) return this.lever(x);
    if (x.o && x.o.stride) return x.add('step', x.t, stepNote(this, this, x), 0.12, 1.4);
    x.add('drip', x.t, x.C.high[0], 0.08, 3);                     // Hint
  },
  lever(x) {
    x.add('thud', x.t, { which: 0 }, 0.3, 1.2);
    roll(x, 'pluck', x.t + 0.05, (x.o.open ? x.C.steps : [...x.C.steps].reverse()).slice(0, 5), 0.06, 0.12, 1.6);
    open(this, x, 'viola', [x.C.high[0], x.C.high[1]], 0.12);
  },
  // a key: two chimes rising, higher for each key in hand
  home(x, tone) {
    if (x.o && x.o.door) return this.door(x);
    const k = keyStep(x), a = x.C.high[0] + [0, 2, 3, 5, 7][k] - 12;
    x.add('chime', x.t, a, 0.14, 4); x.add('chime', x.t + 0.14, a + 7 > 88 ? a - 5 : a + 7, 0.16, 5);
    x.add('pluck', x.t, a - 12, 0.12, 2);
  },
  // a door opening: the harp rolls up the chord, the cellos bloom under it, a chime on top
  door(x) {
    roll(x, 'pluck', x.t, x.C.steps.slice(0, 6), 0.07, j => 0.12 + 0.01 * j, 2.4);
    x.add('bed', x.t + 0.1, x.C.root, 0.2, 6); x.add('viola', x.t + 0.3, x.C.bed[2] + 12, 0.14, 6);
    x.add('chime', x.t + 0.45, x.C.high[2], 0.14, 5);
  },
  invalid(x) { x.add('low', x.t, x.C.root + 2, 0.14, 0.8); x.add('low', x.t + 0.16, x.C.root, 0.14, 1.2); },
  // the stairs: a note to a stair, climbing, then home
  peal(x) {
    const up = [50, 52, 53, 55, 57, 59, 61, 62];
    up.forEach((m, j) => x.add('step', x.t + j * 0.11, m + 12, 0.12 + 0.01 * j, 1.6));
    const home = x.t + 8 * 0.11;
    x.add('low', home, 38, 0.2, 4); x.add('bed', home, 38, 0.2, 6); x.add('bed', home, 45, 0.16, 6); x.add('viola', home + 0.1, 66, 0.14, 6);
    x.add('chime', home + 0.05, 74, 0.16, 5); x.add('chime', home + 0.35, 78, 0.12, 5);
    for (const n of this.openNotes || []) n.dur = Math.min(n.dur, x.t - n.t + 2);
    this.openNotes = [];
  },
  win(x) {
    const t = x.t, home = t + 1.4;
    roll(x, 'pluck', t, [50, 54, 57, 62, 66, 69, 74, 78, 81], 0.08, j => 0.12 + 0.012 * j, 3);
    x.add('low', home, 38, 0.24, 5);
    for (const m of [38, 45, 50]) x.add('bed', home, m, 0.22, 9);
    for (const m of [62, 66, 69]) x.add('viola', home + 0.3, m, 0.16, 8);
    roll(x, 'chime', home + 0.2, [74, 78, 81, 86], 0.34, 0.14, 6);
  },
  over(x) { x.add('low', x.t, 38, 0.2, 3); },
};

// ---------- B  Undercroft: the vault and the drip ----------
// Mystery turning to awe. Low strings held in a long stone room, a hollow marimba for footsteps
// that echo, a glockenspiel for what glints in the dark, timpani for the old mechanisms. E
// Phrygian, the F above E kept unresolved; the room filling in brings C and G; the stairs land
// on E major, the long-awaited light. Between, only a drip now and then, high and far.
const MAR = rec('marimba', { release: 0.5, level: 0.8, soften: 2600 });
const GLOCK = rec('glock', { release: 0.4, level: 0.5, soften: 4200 });
const LOWSTR = rec('cellos', { attack: 1.4, release: 3, level: 0.26, soften: 1400 });
const HIGHSTR = rec('violas', { attack: 1.5, release: 3, level: 0.16, soften: 2000 });
const TIMP = rec('timpani', { release: 0.8, level: 0.9 });
export const Undercroft = {
  ...common, id: 'undercroft', bpm: 100, barsPer: [2, 2, 1], spread: 0.6,
  name: 'Undercroft', players: 'marimba, low strings, glockenspiel, timpani', leadName: 'Marimba', leadIcon: 'marimba', leads: ['kalimba', 'harp'],
  touch: { part: 'drip', vel: 0.05, len: 0.3 },
  amb: { level: 1, hold: 'bed', notes: 'bed', low: null, arp: null, holdVel: 0.2 },
  cast: { keys: [52, 52, 52], chord: [['bed'], ['high', 0.8]], bass: [['timp', -12]], sing: [['knock']], ring: [['glint']], hold: [['high', 7, 0.6]], top: 91, rolled: 0.06 },
  loud: 0.1, gain: 1.6, hall: { room: 0.93, damp: 0.42, wet: 0.42 }, most: 10,
  parts: {
    lead: { ...MAR, vel: 1, len: 1.6, most: 6 }, step: { ...MAR, vel: 0.95, len: 1.4, most: 6, pan: 0 },
    knock: { ...MAR, vel: 1.1, len: 1.8, most: 8 }, pulse: { ...MAR, vel: 1.1, len: 1.6, most: 4, pan: -0.1 },
    bed: { ...LOWSTR, len: 12, most: 4 }, high: { ...HIGHSTR, len: 12, most: 4, pan: 0.15 },
    glint: { ...GLOCK, len: 3, most: 6, pan: 0.2 }, drip: { ...GLOCK, len: 3, most: 3, pan: 0.35 },
    timp: { ...TIMP, len: 3, most: 3, pan: -0.05 },
    tap: { ...hit('slitdrum', { level: 0.3, release: 0.2 }), len: 0.5 },
  },
  sections: [
    [K(40, [52, 59, 40, 64], [52, 55, 59, 64, 65, 67, 71], [76, 79, 83]), K(41, [53, 60, 41, 65], [53, 57, 60, 64, 65, 69, 72], [77, 81, 84]),
      K(40, [52, 59, 40, 67], [52, 55, 59, 62, 64, 67, 71], [76, 79, 83]), K(38, [50, 57, 38, 65], [50, 53, 57, 60, 62, 65, 69], [74, 77, 81])],
    [K(45, [57, 64, 45, 72], [57, 60, 64, 67, 69, 72, 76], [81, 84, 88]), K(41, [53, 60, 41, 69], [53, 57, 60, 64, 65, 69, 72], [77, 81, 84]),
      K(43, [55, 62, 43, 71], [55, 59, 62, 66, 67, 71, 74], [79, 83, 86]), K(40, [52, 59, 40, 67], [52, 55, 59, 64, 67, 71, 76], [76, 79, 83])],
    [K(36, [48, 55, 36, 64], [52, 55, 60, 64, 67, 71, 72], [76, 79, 84]), K(41, [53, 60, 41, 69], [53, 57, 60, 65, 69, 72, 77], [77, 81, 84]),
      K(43, [55, 62, 43, 71], [55, 59, 62, 67, 71, 74, 79], [79, 83, 86]), K(40, [52, 59, 40, 68], [52, 56, 59, 64, 68, 71, 76], [80, 83, 88])],
  ],
  state: () => ({ si: 0, dir: 1, openNotes: [] }),
  // Between moves: a drip of the glockenspiel now and then, far off; as the room fills in, a
  // low marimba heartbeat on the first beat, then the third.
  groove({ add, t0, E, s, n, C, ended }) {
    if (ended) return;
    if ((n * 5) % 7 < 2) add('drip', t0 + [3, 5, 7][n % 3] * E, C.high[(n * 2) % 3], 0.04 + 0.008 * s, 3);
    if (s >= 1) add('pulse', t0, C.root + 12, 0.1 + 0.015 * s, 1.6);
    if (s >= 3) add('pulse', t0 + 4 * E, C.root + 19, 0.08 + 0.01 * s, 1.6);
    if (s >= 4 && n % 2 === 0) add('high', t0, C.bed[2] + 12, 0.1, 2 * 8 * E + 1);
  },
  intro(x) {
    lift = this.climb && CLIMB.on ? climbOf((x.o && x.o.room) || 1) : 0;
    x.add('timp', x.t, 40, 0.14, 3); x.add('bed', x.t + 0.1, 40, 0.2, 9); x.add('bed', x.t + 0.6, 47, 0.14, 9);
    x.add('drip', x.t + 1.2, 83, 0.06, 3);
  },
  flip(x) {
    if (x.o && x.o.lever != null) return this.lever(x);
    if (x.o && x.o.stride) return x.add('step', x.t, stepNote(this, this, x), 0.1, 1.4);
    x.add('glint', x.t, x.C.high[0], 0.08, 3);
  },
  lever(x) {
    x.add('timp', x.t, x.o.open ? 45 : 40, 0.22, 3);
    roll(x, 'knock', x.t + 0.04, (x.o.open ? x.C.steps : [...x.C.steps].reverse()).slice(0, 4).map(m => m - 12), 0.07, 0.12, 1.4);
    open(this, x, 'high', [x.C.high[0] - 12, x.C.high[1] - 12], 0.1);
  },
  home(x) {
    if (x.o && x.o.door) return this.door(x);
    const k = keyStep(x), a = x.C.high[0] + [0, 2, 3, 5, 7][k];
    x.add('glint', x.t, a, 0.14, 3); x.add('glint', x.t + 0.1, a + 5 > 93 ? a - 7 : a + 5, 0.12, 3); x.add('glint', x.t + 0.2, a + 12 > 93 ? a : a + 12, 0.1, 3);
  },
  door(x) {
    x.add('timp', x.t, x.C.root, 0.2, 3);
    roll(x, 'knock', x.t + 0.05, x.C.steps.slice(0, 5).map(m => m - 12), 0.08, j => 0.12 + 0.012 * j, 2);
    x.add('bed', x.t + 0.2, x.C.root, 0.22, 8); x.add('high', x.t + 0.4, x.C.bed[2] + 12, 0.14, 8);
    x.add('glint', x.t + 0.5, x.C.high[1], 0.12, 3);
  },
  invalid(x) { x.add('knock', x.t, x.C.root + 1, 0.14, 0.8); x.add('knock', x.t + 0.16, x.C.root, 0.14, 1.2); },
  peal(x) {
    const up = [52, 53, 55, 57, 59, 60, 62, 64];
    up.forEach((m, j) => x.add('step', x.t + j * 0.12, m, 0.12 + 0.012 * j, 1.6));
    const home = x.t + 8 * 0.12;
    x.add('timp', home, 40, 0.2, 3);
    for (const m of [40, 47]) x.add('bed', home, m, 0.22, 8);
    x.add('high', home + 0.2, 68, 0.16, 7); x.add('high', home + 0.2, 71, 0.12, 7);
    roll(x, 'glint', home + 0.1, [80, 83, 88], 0.16, 0.13, 3);
    for (const n of this.openNotes || []) n.dur = Math.min(n.dur, x.t - n.t + 2);
    this.openNotes = [];
  },
  win(x) {
    const t = x.t, home = t + 1.6;
    roll(x, 'knock', t, [52, 56, 59, 64, 68, 71, 76], 0.1, j => 0.12 + 0.012 * j, 2);
    x.add('timp', home, 40, 0.26, 4);
    for (const m of [40, 47, 52]) x.add('bed', home, m, 0.24, 10);
    for (const m of [64, 68, 71]) x.add('high', home + 0.4, m, 0.16, 9);
    roll(x, 'glint', home + 0.3, [76, 80, 83, 88], 0.4, 0.12, 4);
  },
  over(x) { x.add('timp', x.t, 40, 0.2, 3); },
};

// ---------- C  Tiptoe: sneaking past the guards ----------
// Playful suspense, the good kind of tension: a sly plucked bass walks under everything, the
// footsteps are plucked violins on tiptoe, a vibraphone for keys, a low clarinet answers when a
// door gives. A minor, a light swing; it brightens to C as the room fills in and lands on A
// major at the stairs. The bass walks a note to the beat; it thins to two to the bar when the
// room begins, so it never drives.
const BPIZZ = rec('cellopizz', { release: 0.18, level: 1.2 });
const VPIZZ = rec('violinpizz', { release: 0.14, level: 1.1, soften: 2800 });
const VIBES = rec('vibraphone', { release: 0.6, level: 1.2, soften: 3000 });
const CLAR = rec('clarinet', { attack: 0.06, release: 0.4, level: 0.9, soften: 2400 });
export const Tiptoe = {
  ...common, id: 'tiptoe', bpm: 100, swing: 0.6, barsPer: [1, 1, 1], spread: 0.5,
  name: 'Tiptoe', players: 'plucked strings, vibraphone, clarinet', leadName: 'Plucked violins', leadIcon: 'violin', leads: ['harp', 'kalimba'],
  touch: { part: 'pluck', vel: 0.06, len: 0.3 },
  amb: { level: 1, hold: 'pad', notes: 'bed', low: null, arp: null, holdVel: 0.14 },
  cast: { keys: [57, 57, 57], chord: [['pad']], bass: [['bass', 0]], sing: [['clar']], ring: [['vib']], hold: [['clar', 0, 0.6]], top: 88, rolled: 0.03 },
  loud: 0.1, gain: 1.65, hall: { room: 0.82, damp: 0.55, wet: 0.2 }, most: 12,
  parts: {
    lead: { ...VPIZZ, vel: 1, len: 0.8, most: 8 }, step: { ...VPIZZ, vel: 0.9, len: 0.7, most: 8 }, pluck: { ...VPIZZ, vel: 1, len: 0.8, most: 8 },
    bass: { ...BPIZZ, len: 1.2, most: 4, pan: -0.15 },
    pad: { ...VIBES, len: 6, most: 4, pan: 0.1 }, vib: { ...VIBES, len: 3, most: 8, pan: 0.2 }, hold: { ...VIBES, len: 60, most: 2, pan: 0.25 },
    clar: { ...CLAR, len: 1.4, most: 3, pan: -0.1 },
    tap: { ...hit('woodblock', { level: 0.3, release: 0.06 }), len: 0.2 },
  },
  sections: [
    [K(45, [57, 60, 64], [57, 60, 64, 67, 69, 72, 76], [76, 81, 84]), K(41, [57, 60, 65], [53, 57, 60, 64, 65, 69, 72], [77, 81, 84]),
      K(38, [57, 62, 65], [50, 53, 57, 60, 62, 65, 69], [74, 77, 81]), K(40, [56, 59, 62], [52, 56, 59, 62, 64, 68, 71], [76, 80, 83])],
    [K(48, [55, 60, 64], [55, 60, 64, 67, 72, 76, 79], [76, 79, 84]), K(45, [57, 60, 64], [57, 60, 64, 67, 69, 72, 76], [76, 81, 84]),
      K(38, [57, 62, 65], [50, 53, 57, 62, 65, 69, 74], [74, 77, 81]), K(43, [55, 59, 62], [55, 59, 62, 65, 67, 71, 74], [79, 83, 86])],
    [K(41, [57, 60, 65], [53, 57, 60, 65, 69, 72, 77], [77, 81, 84]), K(43, [55, 59, 62], [55, 59, 62, 67, 71, 74, 79], [79, 83, 86]),
      K(40, [56, 59, 64], [52, 56, 59, 64, 68, 71, 76], [76, 80, 83]), K(45, [57, 61, 64], [57, 61, 64, 69, 73, 76, 81], [81, 85, 88])],
  ],
  state: () => ({ si: 0, dir: 1, openNotes: [] }),
  // The sly bass: two notes to the bar as the room begins, then a walk on every beat.
  groove({ add, t0, E, s, n, C, ended, swing }) {
    if (ended) return;
    const beat = k => t0 + k * 2 * E, r = C.root - 12 < 36 ? C.root : C.root - 12;
    const walk = [r, r + 7, r + 12, r + 7];
    if (s < 2) { add('bass', beat(0), r, 0.18, 1.2); add('bass', beat(2), r + 7, 0.14, 1.2); }
    else for (let k = 0; k < 4; k++) add('bass', beat(k), walk[k], k ? 0.13 : 0.18, 1);
    if (s >= 3 && n % 2 === 1) add('vib', beat(3) + 2 * E * swing, C.high[0] - 12, 0.06, 2);
  },
  intro(x) {
    lift = this.climb && CLIMB.on ? climbOf((x.o && x.o.room) || 1) : 0;
    x.add('bass', x.t, 33, 0.2, 1.2); x.add('bass', x.t + 0.36, 40, 0.16, 1.2); x.add('vib', x.t + 0.72, 69, 0.08, 3);
  },
  flip(x) {
    if (x.o && x.o.lever != null) return this.lever(x);
    if (x.o && x.o.stride) return x.add('step', x.t, stepNote(this, this, x) + 12, 0.15, 0.7);
    x.add('vib', x.t, x.C.high[0], 0.08, 2);
  },
  lever(x) {
    x.add('bass', x.t, x.C.root - 12 < 36 ? x.C.root : x.C.root - 12, 0.2, 1);
    roll(x, 'pluck', x.t + 0.04, (x.o.open ? x.C.steps : [...x.C.steps].reverse()).slice(1, 6).map(m => m + 12), 0.05, 0.1, 0.8);
    open(this, x, 'hold', [x.C.high[0], x.C.high[1]], 0.07);
  },
  home(x) {
    if (x.o && x.o.door) return this.door(x);
    const k = keyStep(x), a = x.C.high[0] + [0, 2, 3, 5, 7][k] - 12;
    x.add('vib', x.t, a, 0.14, 2.4); x.add('vib', x.t + 0.12, a + 4, 0.12, 2.4); x.add('vib', x.t + 0.24, a + 7, 0.14, 3);
  },
  door(x) {
    roll(x, 'pluck', x.t, x.C.steps.slice(1, 6).map(m => m + 12), 0.06, j => 0.1 + 0.01 * j, 0.8);
    x.add('clar', x.t + 0.2, x.C.steps[2], 0.16, 0.5); x.add('clar', x.t + 0.55, x.C.steps[1], 0.14, 0.5); x.add('clar', x.t + 0.9, x.C.steps[0], 0.16, 1.4);
    x.add('vib', x.t + 0.3, x.C.high[1], 0.1, 3);
  },
  invalid(x) { const r = x.C.root - 12 < 36 ? x.C.root : x.C.root - 12; x.add('bass', x.t, r + 1, 0.15, 0.5); x.add('bass', x.t + 0.18, r, 0.15, 0.8); },
  peal(x) {
    const up = [57, 59, 60, 62, 64, 66, 68, 69];
    up.forEach((m, j) => x.add('step', x.t + j * 0.1, m + 12, 0.1 + 0.01 * j, 0.8));
    const home = x.t + 8 * 0.1;
    x.add('bass', home, 33, 0.22, 1.6); x.add('clar', home + 0.05, 64, 0.16, 1.8);
    roll(x, 'vib', home, [69, 73, 76, 81], 0.05, 0.12, 3);
    for (const n of this.openNotes || []) n.dur = Math.min(n.dur, x.t - n.t + 2);
    this.openNotes = [];
  },
  win(x) {
    const t = x.t, home = t + 1.2;
    roll(x, 'pluck', t, [69, 73, 76, 81, 85, 88], 0.09, 0.12, 0.8);
    x.add('bass', home, 33, 0.24, 2); x.add('bass', home + 0.6, 45, 0.2, 2);
    x.add('clar', home, 61, 0.16, 1); x.add('clar', home + 0.4, 64, 0.16, 1); x.add('clar', home + 0.8, 69, 0.18, 3);
    roll(x, 'vib', home + 0.2, [69, 73, 76, 81, 85], 0.1, 0.12, 4);
  },
  over(x) { x.add('bass', x.t, 33, 0.2, 1.2); },
};

export const DRAFTS = { lantern: Lantern, undercroft: Undercroft, tiptoe: Tiptoe };

// What a game's report becomes in these drafts (the PR moves this into core/sound.js WAYS).
export const WAY = {
  deal: o => ['deal', o],
  stride: o => ['flip', { ...o, stride: true, tapped: false }],
  key: o => ['home', { ...o, rank: 1 }],
  door: o => ['home', { ...o, door: true, rank: 4 }],
  locked: o => ['invalid', o],
  lever: o => ['flip', { ...o, lever: o.open ? 1 : 0 }],
  stairs: o => ['home', { ...o, peal: 8 }],
  win: o => ['win', o],
  undo: o => ['undo', o],
  select: o => ['flip', o],
};
// What Escape reports today, and how Countdown hears it (for the comparison): footsteps and the
// door are Pipes' sounds, a key is a tune note, the switch an ornament.
export const TODAY = {
  deal: o => ['deal', o], stride: o => ['flip', o], key: o => ['place', o], door: o => ['home', { ...o, rank: 3 }],
  locked: o => ['invalid', o], lever: o => ['flip', o], stairs: o => ['home', o], win: o => ['win', o], undo: o => ['undo', o], select: o => ['flip', o],
};
