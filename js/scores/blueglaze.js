// Blue Glaze: Sudoku's own Score (2026-12-13; round 1 draft A, Jack's pick, with all his answers:
// each digit its own note; a finished group plays all nine digits in its shape; a clash is damped;
// pencil notes are a faint touch of their digit; the ninth of a digit rings held; the key lifts for
// the last third; it rests like a thinking game, after a minute). Sudoku is not a conductor game:
// the music stays out of the way of hard thinking and long pauses.
//
// Porcelain in the rain. A plucked zither (the Vietnamese dan tranh; Vietnam has its own
// blue-and-white porcelain), bowed vibraphone like light on glaze, a rubbed wine glass, cellos far
// below. Between moves it plays no tune of its own, only the held bed.
//   - a digit is one plucked string, and its pitch is the digit (`pitchBy: 'digit'`): a ladder of
//     nine notes in the section's pentatonic, 1 lowest, 9 highest, so a 5 always sounds like a 5
//     and any two digits sound well together. Heard from its column (`spread`).
//   - a finished group plays its nine digits in its shape: a row runs up the strings, a column
//     runs down, a box is three soft strums (1-2-3, 4-5-6, 7-8-9). The glass sings over it, one
//     note for each group finished at once.
//   - the ninth of a digit: its note, and the glass holding it an octave up.
//   - a digit that clashes with another in its row, column or box is the same string, damped.
//     A wrong digit that does not clash sounds like any other: the music never gives answers.
//   - a pencil note is a faint high touch of its digit; Fill notes is one soft shimmer; Hint is one
//     glass note; taking a digit out (undo, erase) is its string, damped.
// The journey is the grid filling: A pentatonic, open and calm; a wistful turn to F# minor in the
// middle third (same nine notes); an E major lift for the last (one note of the ladder moves,
// A to G#); the win is E major.
// What the game reports (games/sudoku.js): digit { d, pan, kinds: ['row'|'col'|'box'], units, clash,
// nine }, pencil { d, on, pan }, undo { d }, select { fill } / { hint }, gather, deal, win, and how
// much of the grid is right.
// Recordings: VCSL dan tranh (mf), bowed vibraphone, wine glasses (slow); VSCO 2 cellos (CC0).
import { roll, still, pad, THIRDS } from '../core/score.js';
import { rec, fall, at } from './shared.js';

const K = (root, bed, high, ladder, a, b) => ({ root, bed, high, ladder, phrases: [a, b] });
const dig = x => Math.max(0, Math.min(9, (x.o && x.o.d) || 0));
const cap = (m, top = 90) => { while (m > top) m -= 12; return m; };
// What a digit's pitch follows: 'digit' (its own note), 'column' (left low, right high) or 'tune'
// (the next note of a slow line). Blue Glaze follows the digit; the others are kept for trying.
function pick(S, x, note) {
  const L = x.C.ladder, by = S.pitchBy, d = dig(x);
  if (by === 'digit' && d) return L[d - 1];
  if (by === 'column') return L[Math.max(0, Math.min(8, Math.round((((x.o && x.o.pan) || 0) + 1) / 2 * 8)))];
  return note;
}
// A group finished: its nine digits in the group's shape. Returns when the figure ends.
function group(x, kind, part, at, vel, gap = 0.055) {
  const L = x.C.ladder;
  if (kind === 'row') L.forEach((m, j) => x.add(part, at + j * gap, m, vel + 0.006 * j, 2.2));
  else if (kind === 'col') [...L].reverse().forEach((m, j) => x.add(part, at + j * gap, m, vel + 0.006 * (8 - j), 2.2));
  else for (let s = 0; s < 3; s++) for (let j = 0; j < 3; j++) x.add(part, at + s * 0.2 + j * 0.022, L[3 * s + j], vel * (0.9 + 0.08 * s), 2.4);
  return at + (kind === 'box' ? 0.62 : 9 * gap + 0.05);
}

const ZIT = rec('dantranh', { release: 0.5, level: 1.25, soften: 3000 });
const VBOW = rec('vibesbow', { attack: 1.3, release: 2.6, level: 0.3, soften: 2600 });
const GLASS = rec('wineglass', { attack: 0.5, release: 2, level: 0.32, soften: 3400 });
const CELLO = rec('cellos', { attack: 1, release: 2.4, level: 0.22, soften: 1600 });
const AP = [64, 66, 69, 71, 73, 76, 78, 81, 83], EP = [64, 66, 68, 71, 73, 76, 78, 80, 83];

export const BlueGlaze = {
  id: 'blueglaze', game: 'sudoku', pitchBy: 'digit', pencil: true, bpm: 96, spread: 0.45,
  name: 'Blue Glaze', collection: 'Sudoku', players: 'zither, bowed vibraphone, wine glass', leadName: 'Zither', leadIcon: 'koto', leads: ['harp', 'piano'],
  touch: { part: 'orn', vel: 0.06, len: 0.3 },
  // the held bed is struck again every two bars: the bowed vibraphone's recorded notes are 8 s long
  amb: { level: 1, hold: 'bed', notes: 'bed', bars: 2, low: 'low', lowVel: 0.1, arp: null },
  // the four endings every Score shares (endings.js), on this band: A, A, then E
  cast: { keys: [57, 57, 52], chord: [['bed']], bass: [['low', -12]], sing: [['lead']], ring: [['glass']], hold: [['glass', 12, 0.5]], top: 86, rolled: 0.05 },
  // near the end each digit is doubled an octave up, very softly, on the zither
  crown: { part: 'orn', vel: 0.07, top: 90 },
  loud: 0.091, gain: 1.7, sectionAt: THIRDS, hall: { room: 0.88, damp: 0.45, wet: 0.3 }, most: 10,
  parts: {
    lead: { ...ZIT, len: 3, ring: true, most: 8 }, orn: { ...ZIT, vel: 0.5, len: 0.5 },
    mute: { ...rec('dantranh', { release: 0.06, level: 1.25, soften: 1300 }), len: 0.28 },
    roll: { ...ZIT, vel: 0.9, len: 2, most: 12 }, pencil: { ...ZIT, vel: 0.5, len: 0.3, most: 4 },
    bass: { ...ZIT, vel: 1.2, len: 3, most: 3 },
    bed: { ...VBOW, len: 10, most: 5 }, low: { ...CELLO, len: 8, most: 2 },
    glass: { ...GLASS, len: 5, most: 4, pan: 0.15 },
    // what the engine rings by itself (a new section's lift, a group's bell): the zither, plucked high
    bells: { ...ZIT, vel: 0.7, len: 2, most: 8 },
  },
  // ladder: what each digit plays, 1 first
  sections: [
    [K(45, [45, 52, 57, 64], [71, 76, 81], AP, [69, 71, 73, 71], [76, 73, 71, 69]),
      K(38, [38, 45, 54, 57], [69, 74, 78], AP, [73, 71, 69, 66], [69, 71, 74, 73]),
      K(42, [42, 49, 57, 61], [69, 73, 76], AP, [73, 76, 78, 76], [73, 71, 69, 71]),
      K(40, [40, 47, 52, 59], [71, 76, 78], AP, [71, 69, 66, 64], [66, 69, 71, 69])],
    [K(42, [42, 49, 57, 64], [69, 73, 76], AP, [73, 71, 69, 66], [69, 73, 76, 73]),
      K(47, [47, 54, 57, 62], [69, 74, 78], AP, [74, 73, 71, 69], [71, 74, 78, 76]),
      K(38, [38, 45, 52, 57], [69, 73, 76], AP, [76, 73, 69, 71], [73, 76, 81, 78]),
      K(40, [40, 47, 52, 59], [71, 76, 78], AP, [71, 73, 76, 73], [71, 69, 66, 69])],
    [K(40, [40, 47, 56, 59], [68, 71, 76], EP, [76, 78, 80, 78], [83, 80, 78, 76]),
      K(47, [47, 54, 59, 64], [71, 76, 78], EP, [78, 76, 73, 71], [73, 76, 78, 80]),
      K(37, [37, 44, 52, 56], [68, 71, 76], EP, [80, 78, 76, 73], [76, 78, 80, 83]),
      K(45, [45, 52, 56, 59], [68, 71, 76], EP, [76, 73, 71, 68], [71, 73, 76, 78])],
  ],
  state: () => ({ mid: still() }),
  // from the middle third, the cellos hold the chord's root under the bed
  pads(x) { if (x.sec >= 1) pad(x, this.mid, 'low', [x.C.root], 0.14, 8); },
  intro(x) {
    const t = x.t;
    x.add('bed', t, 45, 0.18, 8); x.add('bed', t + 0.5, 52, 0.14, 8);
    roll(x, 'lead', t + 0.4, [64, 69, 76], 0.26, 0.18, 3);
  },
  lead(x, note) {
    const m = pick(this, x, note);
    if (x.o && x.o.clash) { x.add('mute', x.t, m, 0.26, 0.28); return; }
    // a little stronger as the grid fills: the puzzle's own crescendo
    x.add('lead', x.t, m, 0.27 + 0.04 * x.sec, 3);
    this.groups(x);
    return m;
  },
  // after a quick run of digits, once it is over: the glass, softly, on the chord
  answer(x, kind) { if (x.rush && kind === 'place') at(x, 1, w => x.add('glass', w, cap(x.C.high[0] + 12, 88), 0.06, 3)); },
  groups(x) {
    const kinds = (x.o && x.o.kinds) || [];
    if (!kinds.length) return;
    const at = group(x, kinds[0], 'roll', x.t + 0.14, 0.13);
    // two or three groups at once: the glass sings a chord, one note for each
    kinds.forEach((k, j) => x.add('glass', at + j * 0.12, cap(x.C.high[j] + 12, 88), 0.14 + 0.02 * j, 5));
  },
  change(x) { this.pads(x); },
  stock(x) { this.pads(x); },
  // the ninth of a digit: its note, and the glass holding it an octave up
  home(x) {
    const d = dig(x), m = d ? x.C.ladder[d - 1] : x.C.high[0];
    x.add('lead', x.t, m, 0.32, 3); x.add('glass', x.t + 0.08, cap(m + 12, 88), 0.18, 6);
    this.groups(x);
  },
  undo(x) { const d = dig(x); x.add('mute', x.t, d ? x.C.ladder[d - 1] : x.C.root + 24, 0.16, 0.25); },
  flip(x) {
    const o = x.o || {}, d = dig(x);
    if (o.pencil) { if (d && o.on !== false) x.add('pencil', x.t, cap(x.C.ladder[d - 1] + 12, 93), 0.07, 0.3); return; }
    if (o.fill) { roll(x, 'pencil', x.t, x.C.ladder.slice(4).map(m => cap(m + 12, 93)), 0.035, 0.05, 0.6); x.add('glass', x.t + 0.1, cap(x.C.high[0] + 12, 88), 0.08, 3); return; }
    if (o.hint) { x.add('glass', x.t, cap(x.C.high[1] + 12, 88), 0.1, 2.5); return; }
    x.add('orn', x.t, cap(x.C.high[0] + 12, 90), 0.14, 0.5);
  },
  invalid(x) { x.add('mute', x.t, x.C.root + 24, 0.16, 0.25); },
  win(x) {
    const t = x.t, home = t + 1.5;
    for (const b of this.mid.notes) b.dur = Math.min(b.dur, t - b.t + 1.6);
    roll(x, 'roll', t, [...EP.map(m => m - 12), ...EP], 0.075, j => 0.12 + 0.008 * j, 2);
    x.add('low', home, 40, 0.24, 8); x.add('bass', home, 40, 0.24, 4);
    for (const m of [52, 56, 59, 64]) x.add('bed', home, m, 0.22, 9);
    roll(x, 'glass', home + 0.2, [76, 80, 83, 88], 0.4, 0.15, 6);
    x.add('lead', home + 2.0, 76, 0.24, 3); x.add('lead', home + 2.45, 78, 0.2, 3); x.add('lead', home + 2.9, 80, 0.26, 4);
  },
  // Sudoku has no lost game; leaving one unfinished is not played. Written for completeness.
  over(x) { const end = fall(x, 'lead', [76, 73, 69, 66], { from: 0.4, gap: 0.55, vel: 0.24, len: 3 }); x.add('glass', end + 0.6, 69, 0.08, 4); },
};
