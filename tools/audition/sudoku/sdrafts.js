// Three drafts of Sudoku's own Score (round 1, 2026-12-13). Jack: Sudoku is not a conductor
// game: the music stays out of the way of hard thinking and long pauses. What every draft shares:
//   - no tune of its own between moves: only a held bed, and long thinks rest (60 s)
//   - each digit has its own note (`pitchBy: 'digit'`): 1 lowest, 9 highest, on a ladder of
//     nine notes in the section's key (pentatonic in A and C, so any two digits sound well
//     together). A 5 always sounds like a 5 within a section. Heard from its column (o.pan).
//   - a group completed plays all nine of its digits, shaped like the group: a row runs up,
//     a column runs down, a box is three soft strums (1-2-3, 4-5-6, 7-8-9)
//   - the ninth of a digit rings that digit's note, held
//   - a digit that clashes with another in its row, column or box sounds damped (no ring).
//     A wrong digit that does not clash sounds like any other: the music never gives answers.
//   - a pencil note is a faint high touch of its digit; Fill notes is one soft shimmer
//   - the grid filling is the journey: thin at first, warmer as it fills, a lift for the last third
// What the game reports (in the PR, sudoku.js): digit { d, pan, kinds: ['row'|'col'|'box'],
// units, clash, nine }, pencil { d, on, pan }, undo { d }, select { fill } / { hint },
// gather, deal, win, and progress (right digits / empty squares at the start).
import { roll, still, pad, THIRDS } from '../../../js/core/score.js';
import { rec, fall } from '../../../js/scores/shared.js';

const K = (root, bed, high, ladder, tri, a, b) => ({ root, bed, high, ladder, tri, phrases: [a, b] });
const dig = x => Math.max(0, Math.min(9, (x.o && x.o.d) || 0));
const cap = (m, top = 90) => { while (m > top) m -= 12; return m; };
// What a digit's pitch follows (`pitchBy`): 'digit' (its own note, 1 low to 9 high), 'column'
// (where it is: left low, right high) or 'tune' (the next note of a slow line).
function pick(S, x, note) {
  const L = x.C.ladder, by = S.pitchBy, d = dig(x);
  if (by === 'digit' && d) return L[d - 1];
  if (by === 'column') return L[Math.max(0, Math.min(8, Math.round((((x.o && x.o.pan) || 0) + 1) / 2 * 8)))];
  return note;
}
// A group completed: its nine digits, in the group's shape. `part` plays them, `lift` octaves up.
function group(x, kind, part, at, vel, lift = 0, gap = 0.055) {
  const L = x.C.ladder.map(m => cap(m + 12 * lift, 92));
  if (kind === 'row') L.forEach((m, j) => x.add(part, at + j * gap, m, vel + 0.006 * j, 2.2));
  else if (kind === 'col') [...L].reverse().forEach((m, j) => x.add(part, at + j * gap, m, vel + 0.006 * (8 - j), 2.2));
  else for (let s = 0; s < 3; s++) for (let j = 0; j < 3; j++) x.add(part, at + s * 0.2 + j * 0.022, L[3 * s + j], vel * (0.9 + 0.08 * s), 2.4);
  return at + (kind === 'box' ? 0.62 : 9 * gap + 0.05);
}
const kindsOf = x => (x.o && x.o.kinds) || [];
const pencil = (x, part, vel) => { const d = dig(x); if (d && x.o.on !== false) x.add(part, x.t, cap(x.C.ladder[d - 1] + 12, 93), vel, 0.3); };

// ---------- A  Blue Glaze: porcelain in the rain ----------
// A plucked zither (the Vietnamese dan tranh; Vietnam has its own blue-and-white porcelain),
// bowed vibraphone like light on glaze, and a rubbed wine glass. Cool and clear. A digit is
// one plucked string. A group completed runs across the strings and a glass sings over it.
// A pentatonic in A, a wistful turn to F# minor in the middle third, an E major lift for the last.
const ZIT = rec('dantranh', { release: 0.5, level: 1.25, soften: 3000 });
const VBOW = rec('vibesbow', { attack: 1.3, release: 2.6, level: 0.3, soften: 2600 });
const GLASS = rec('wineglass', { attack: 0.5, release: 2, level: 0.32, soften: 3400 });
const CELLO = rec('cellos', { attack: 1, release: 2.4, level: 0.22, soften: 1600 });
const AP = [64, 66, 69, 71, 73, 76, 78, 81, 83], EP = [64, 66, 68, 71, 73, 76, 78, 80, 83];
export const BlueGlaze = {
  id: 'blueglaze', game: 'sudoku', pitchBy: 'digit', bpm: 96, spread: 0.45,
  name: 'Blue Glaze', players: 'zither, bowed vibraphone, wine glass', leadName: 'Zither',
  touch: { part: 'orn', vel: 0.06, len: 0.3 },
  amb: { level: 1, hold: 'bed', notes: 'bed', bars: 2, low: 'low', lowVel: 0.1, arp: null },
  cast: { keys: [57, 57, 52], chord: [['bed']], bass: [['low', -12]], sing: [['lead']], ring: [['glass']], hold: [['glass', 12, 0.5]], top: 86, rolled: 0.05 },
  gain: 1.7, sectionAt: THIRDS, hall: { room: 0.88, damp: 0.45, wet: 0.3 }, most: 10, rest: 60,
  parts: {
    lead: { ...ZIT, len: 3, ring: true, most: 8 }, orn: { ...ZIT, vel: 0.5, len: 0.5 },
    mute: { ...rec('dantranh', { release: 0.06, level: 1.25, soften: 1300 }), len: 0.28 },
    roll: { ...ZIT, vel: 0.9, len: 2, most: 12 }, pencil: { ...ZIT, vel: 0.5, len: 0.3, most: 4 },
    bass: { ...ZIT, vel: 1.2, len: 3, most: 3 },
    bed: { ...VBOW, len: 10, most: 5 }, low: { ...CELLO, len: 8, most: 2 },
    glass: { ...GLASS, len: 5, most: 4, pan: 0.15 },
  },
  sections: [
    [K(45, [45, 52, 57, 64], [71, 76, 81], AP, null, [69, 71, 73, 71], [76, 73, 71, 69]),
      K(38, [38, 45, 54, 57], [69, 74, 78], AP, null, [73, 71, 69, 66], [69, 71, 74, 73]),
      K(42, [42, 49, 57, 61], [69, 73, 76], AP, null, [73, 76, 78, 76], [73, 71, 69, 71]),
      K(40, [40, 47, 52, 59], [71, 76, 78], AP, null, [71, 69, 66, 64], [66, 69, 71, 69])],
    [K(42, [42, 49, 57, 64], [69, 73, 76], AP, null, [73, 71, 69, 66], [69, 73, 76, 73]),
      K(47, [47, 54, 57, 62], [69, 74, 78], AP, null, [74, 73, 71, 69], [71, 74, 78, 76]),
      K(38, [38, 45, 52, 57], [69, 73, 76], AP, null, [76, 73, 69, 71], [73, 76, 81, 78]),
      K(40, [40, 47, 52, 59], [71, 76, 78], AP, null, [71, 73, 76, 73], [71, 69, 66, 69])],
    [K(40, [40, 47, 56, 59], [68, 71, 76], EP, null, [76, 78, 80, 78], [83, 80, 78, 76]),
      K(47, [47, 54, 59, 64], [71, 76, 78], EP, null, [78, 76, 73, 71], [73, 76, 78, 80]),
      K(37, [37, 44, 52, 56], [68, 71, 76], EP, null, [80, 78, 76, 73], [76, 78, 80, 83]),
      K(45, [45, 52, 56, 59], [68, 71, 76], EP, null, [76, 73, 71, 68], [71, 73, 76, 78])],
  ],
  state: () => ({ mid: still() }),
  pads(x) { if (x.sec >= 1) pad(x, this.mid, 'low', [x.C.root], 0.14, 9); },
  intro(x) {
    const t = x.t;
    x.add('bed', t, 45, 0.18, 8); x.add('bed', t + 0.5, 52, 0.14, 8);
    roll(x, 'lead', t + 0.4, [64, 69, 76], 0.26, 0.18, 3);
  },
  lead(x, note) {
    const m = pick(this, x, note);
    if (x.o && x.o.clash) { x.add('mute', x.t, m, 0.26, 0.28); return; }
    x.add('lead', x.t, m, 0.3, 3);
    this.groups(x);
  },
  groups(x) {
    const K2 = kindsOf(x); if (!K2.length) return;
    let at = x.t + 0.14;
    at = group(x, K2[0], 'roll', at, 0.13);
    // two or three groups at once: the glass sings a chord, one note for each
    K2.forEach((k, j) => x.add('glass', at + j * 0.12, cap(x.C.high[j] + 12, 88), 0.14 + 0.02 * j, 5));
  },
  change(x) { this.pads(x); },
  answer(x) { this.pads(x); },
  // the ninth of a digit: its note, and the glass holding it an octave up
  home(x) {
    const d = dig(x), m = d ? x.C.ladder[d - 1] : x.C.high[0];
    x.add('lead', x.t, m, 0.32, 3); x.add('glass', x.t + 0.08, cap(m + 12, 88), 0.18, 6);
    this.groups(x);
  },
  undo(x) { const d = dig(x); x.add('mute', x.t, d ? x.C.ladder[d - 1] : x.C.root + 24, 0.16, 0.25); },
  flip(x) {
    const o = x.o || {};
    if (o.pencil) return pencil(x, 'pencil', 0.07);
    if (o.fill) { roll(x, 'pencil', x.t, x.C.ladder.slice(4).map(m => cap(m + 12, 93)), 0.035, 0.05, 0.6); x.add('glass', x.t + 0.1, cap(x.C.high[0] + 12, 88), 0.08, 3); return; }
    if (o.hint) { x.add('glass', x.t, cap(x.C.high[1] + 12, 88), 0.1, 2.5); return; }
    x.add('orn', x.t, cap(x.C.high[0] + 12, 90), 0.14, 0.5);
  },
  stock(x) { this.pads(x); },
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
  over(x) { const end = fall(x, 'lead', [76, 73, 69, 66], { from: 0.4, gap: 0.55, vel: 0.24, len: 3 }); x.add('glass', end + 0.6, 69, 0.08, 4); },
};

// ---------- B  Still Point: a quiet chapel ----------
// Felt piano and low strings, in the way Arvo Pärt writes (tintinnabuli: a line, and beside
// each of its notes a note of one triad that never changes). Each digit is the line: its own
// note, with a soft note of the A minor triad sounding just above it, so every digit placed is
// a small, still chord. A group completed is the nine notes and one tubular bell. Minor and
// still for two thirds, then the triad turns to A major for the last third: the light comes in.
const FELT = rec('grand', { release: 0.45, level: 0.85, soften: 2000 });
const LOWSTR = rec('low strings', { attack: 1.4, release: 2.8, level: 0.2, soften: 1700 });
const BELL = rec('chimes', { release: 2.5, level: 0.4, soften: 3000 });
const AM = [57, 59, 60, 62, 64, 65, 67, 69, 71], AJ = [57, 59, 61, 62, 64, 66, 68, 69, 71];
const MINOR = [57, 60, 64], MAJOR = [57, 61, 64];
const above = (m, tri) => { const pcs = tri.map(v => v % 12); let v = m + 1; while (!pcs.includes(v % 12)) v++; return v; };
export const StillPoint = {
  id: 'stillpoint', game: 'sudoku', pitchBy: 'digit', bpm: 84, spread: 0.4,
  name: 'Still Point', players: 'felt piano, low strings, tubular bell', leadName: 'Felt piano',
  touch: { part: 'orn', vel: 0.05, len: 0.3 },
  amb: { level: 1, hold: 'bed', notes: 'bed', bars: 2, low: null, arp: null },
  cast: { keys: [48, 48, 57], chord: [['bed']], bass: [['bass', -12]], sing: [['lead']], ring: [['bell']], hold: [['bed', 12, 0.6]], top: 84, rolled: 0.06 },
  gain: 1.8, sectionAt: THIRDS, hall: { room: 0.9, damp: 0.5, wet: 0.3 }, most: 10, rest: 60,
  parts: {
    lead: { ...FELT, len: 3.5, ring: true, most: 8 }, tint: { ...FELT, vel: 0.5, len: 3.5, ring: true, most: 6, pan: 0.1 },
    orn: { ...FELT, vel: 0.5, len: 0.6 },
    mute: { ...rec('grand', { release: 0.07, level: 0.85, soften: 1100 }), len: 0.25 },
    roll: { ...FELT, vel: 0.85, len: 2.4, most: 12 }, pencil: { ...FELT, vel: 0.45, len: 0.35, most: 4 },
    bass: { ...FELT, vel: 1.1, len: 4, most: 3 },
    bed: { ...LOWSTR, len: 12, most: 5 }, bell: { ...BELL, len: 6, most: 3, pan: -0.1 },
  },
  sections: [
    [K(45, [45, 52, 57], [64, 69, 72], AM, MINOR, [64, 62, 60, 59], [60, 62, 64, 65]),
      K(45, [45, 53, 57], [65, 69, 72], AM, MINOR, [65, 64, 62, 60], [62, 64, 65, 67]),
      K(45, [45, 50, 57], [62, 65, 69], AM, MINOR, [69, 67, 65, 64], [65, 64, 62, 60]),
      K(40, [40, 47, 52], [64, 67, 71], AM, MINOR, [67, 65, 64, 62], [64, 62, 60, 59])],
    [K(33, [33, 45, 52, 57], [64, 69, 72], AM, MINOR, [64, 65, 67, 69], [67, 65, 64, 62]),
      K(38, [38, 45, 53, 57], [62, 65, 69], AM, MINOR, [65, 64, 62, 60], [62, 65, 69, 67]),
      K(43, [43, 50, 55, 59], [62, 67, 71], AM, MINOR, [67, 69, 71, 69], [71, 69, 67, 65]),
      K(33, [33, 45, 52, 60], [64, 69, 72], AM, MINOR, [69, 67, 65, 64], [64, 62, 60, 59])],
    [K(45, [45, 52, 57, 61], [64, 69, 73], AJ, MAJOR, [64, 66, 68, 69], [71, 69, 68, 66]),
      K(38, [38, 45, 54, 57], [62, 66, 69], AJ, MAJOR, [69, 68, 66, 64], [66, 68, 69, 71]),
      K(40, [40, 47, 52, 56], [64, 68, 71], AJ, MAJOR, [71, 69, 68, 66], [68, 66, 64, 62]),
      K(45, [45, 52, 57, 61, 64], [64, 69, 73], AJ, MAJOR, [69, 71, 73, 71], [69, 68, 66, 64])],
  ],
  state: () => ({}),
  intro(x) {
    const t = x.t;
    x.add('bed', t, 45, 0.18, 9); x.add('bed', t + 0.6, 52, 0.12, 9);
    x.add('lead', t + 0.5, 57, 0.18, 3.5); x.add('tint', t + 0.5, 60, 0.12, 3.5);
    x.add('lead', t + 1.4, 64, 0.16, 3.5); x.add('tint', t + 1.4, 69, 0.1, 3.5);
  },
  lead(x, note) {
    const m = pick(this, x, note);
    if (x.o && x.o.clash) { x.add('mute', x.t, m, 0.24, 0.25); return; }
    x.add('lead', x.t, m, 0.3, 3.5);
    x.add('tint', x.t + 0.012, above(m, x.C.tri), 0.18, 3.5);
    this.groups(x);
  },
  groups(x) {
    const K2 = kindsOf(x); if (!K2.length) return;
    const end = group(x, K2[0], 'roll', x.t + 0.16, 0.12, 0, 0.065);
    const tri = x.C.tri;
    K2.forEach((k, j) => x.add('bell', end + j * 0.35, tri[j] + 12, 0.16 + 0.02 * j, 6));
  },
  home(x) {
    const d = dig(x), m = d ? x.C.ladder[d - 1] : x.C.high[0];
    x.add('lead', x.t, m, 0.32, 3.5); x.add('tint', x.t + 0.012, above(m, x.C.tri), 0.2, 3.5);
    x.add('bell', x.t + 0.1, cap(m + 12, 84), 0.17, 6);
    this.groups(x);
  },
  undo(x) { const d = dig(x); x.add('mute', x.t, d ? x.C.ladder[d - 1] : x.C.root + 24, 0.15, 0.25); },
  flip(x) {
    const o = x.o || {};
    if (o.pencil) return pencil(x, 'pencil', 0.07);
    if (o.fill) { roll(x, 'pencil', x.t, x.C.tri.map(m => m + 12).concat(x.C.tri.map(m => m + 24)), 0.05, 0.05, 0.8); return; }
    if (o.hint) { x.add('tint', x.t, x.C.tri[0] + 12, 0.12, 2); return; }
    x.add('orn', x.t, x.C.tri[2] + 12, 0.12, 0.6);
  },
  invalid(x) { x.add('mute', x.t, x.C.root + 24, 0.14, 0.25); },
  win(x) {
    const t = x.t, home = t + 1.8;
    // the line climbs through all nine, each with its triad note, then A major, held
    AJ.forEach((m, j) => { x.add('roll', t + j * 0.16, m + 12, 0.14 + 0.008 * j, 2.4); x.add('tint', t + j * 0.16 + 0.012, above(m + 12, MAJOR), 0.09, 2.4); });
    x.add('bass', home, 33, 0.24, 5);
    for (const m of [45, 52, 57, 61]) x.add('bed', home, m, 0.22, 10);
    for (const m of [69, 73, 76]) x.add('lead', home + 0.05, m, 0.2, 5);
    x.add('bell', home + 0.4, 81, 0.18, 7); x.add('bell', home + 1.6, 76, 0.13, 7);
  },
  over(x) { fall(x, 'lead', [64, 62, 60, 57], { from: 0.4, gap: 0.6, vel: 0.22, len: 3.5 }); },
};

// ---------- C  Nine Strings: a window seat ----------
// A psaltery, plucked for each digit and bowed under the grid as it fills (one instrument, two
// ways), a folk harp for the groups, cellos far below. Warm and wooden, a little old-world.
// A group completed is a harp glissando in its shape, and the bowed psaltery holds its top note.
// D major, a homely turn to G in the middle third, back to D, fuller, for the last.
const PLUCK = rec('pluckpsaltery', { release: 0.5, level: 1.3, soften: 3200 });
const BOW = rec('bowpsaltery', { attack: 0.7, release: 2.2, level: 0.22, soften: 2800 });
const FHARP = rec('folkharp', { release: 0.6, level: 1.1, soften: 3200 });
const DP = [69, 71, 74, 76, 78, 81, 83, 86, 88], GP = [67, 69, 71, 74, 76, 79, 81, 83, 86];
export const NineStrings = {
  id: 'ninestrings', game: 'sudoku', pitchBy: 'digit', bpm: 92, spread: 0.45,
  name: 'Nine Strings', players: 'psaltery, folk harp, cellos', leadName: 'Psaltery',
  touch: { part: 'orn', vel: 0.05, len: 0.3 },
  amb: { level: 1, hold: 'bed', notes: 'bed', bars: 2, low: 'bass', lowVel: 0.08, arp: 'harp', arpNotes: 'high', arpDown: 12, arpVel: 0.04 },
  cast: { keys: [50, 55, 50], chord: [['bed']], bass: [['bass', -12]], sing: [['lead']], ring: [['bow']], hold: [['bow', 24, 0.5]], top: 90, rolled: 0.07 },
  gain: 1.7, sectionAt: THIRDS, hall: { room: 0.84, damp: 0.55, wet: 0.24 }, most: 10, rest: 60,
  parts: {
    lead: { ...PLUCK, len: 3, ring: true, most: 8 }, orn: { ...PLUCK, vel: 0.5, len: 0.5 },
    mute: { ...rec('pluckpsaltery', { release: 0.06, level: 1.3, soften: 1500 }), len: 0.26 },
    harp: { ...FHARP, len: 2.4, most: 12 }, pencil: { ...PLUCK, vel: 0.45, len: 0.3, most: 4 },
    bass: { ...FHARP, vel: 1.1, len: 3, most: 3 },
    bed: { ...CELLO, len: 10, most: 4 }, bow: { ...BOW, len: 6, most: 3, pan: 0.15 },
  },
  sections: [
    [K(38, [38, 45, 50, 54], [69, 74, 78], DP, null, [74, 76, 78, 76], [81, 78, 76, 74]),
      K(47, [47, 54, 57, 62], [69, 74, 78], DP, null, [78, 76, 74, 71], [74, 76, 78, 81]),
      K(43, [43, 50, 55, 59], [67, 71, 74], DP, null, [76, 74, 71, 74], [78, 76, 74, 71]),
      K(45, [45, 52, 57, 62], [69, 74, 76], DP, null, [76, 78, 81, 78], [76, 74, 71, 69])],
    [K(43, [43, 50, 55, 59], [67, 71, 74], GP, null, [71, 74, 76, 74], [79, 76, 74, 71]),
      K(40, [40, 47, 50, 55], [67, 71, 74], GP, null, [76, 74, 71, 69], [71, 74, 76, 79]),
      K(36, [36, 43, 50, 52], [67, 72, 74], GP, null, [74, 76, 79, 76], [74, 71, 69, 67]),
      K(38, [38, 45, 50, 54], [66, 69, 74], GP, null, [69, 71, 74, 76], [74, 71, 69, 71])],
    [K(42, [42, 50, 54, 57], [69, 74, 78], DP, null, [78, 81, 83, 81], [86, 83, 81, 78]),
      K(43, [43, 50, 55, 59], [71, 74, 79], DP, null, [83, 81, 78, 76], [78, 81, 83, 86]),
      K(45, [45, 52, 57, 61], [69, 73, 76], DP, null, [81, 78, 76, 74], [76, 78, 81, 83]),
      K(38, [38, 45, 50, 54, 57], [69, 74, 78], DP, null, [78, 76, 74, 71], [74, 76, 78, 81])],
  ],
  state: () => ({ top: still() }),
  pads(x) { if (x.sec >= 1) pad(x, this.top, 'bow', [x.C.high[1]], 0.1, 7); },
  intro(x) {
    const t = x.t;
    x.add('bed', t, 38, 0.18, 8); x.add('bed', t + 0.5, 45, 0.14, 8);
    roll(x, 'harp', t + 0.3, [50, 57, 62, 66, 69], 0.12, 0.16, 3);
  },
  lead(x, note) {
    const m = pick(this, x, note);
    if (x.o && x.o.clash) { x.add('mute', x.t, m, 0.24, 0.26); return; }
    x.add('lead', x.t, m, 0.3, 3);
    this.groups(x);
  },
  groups(x) {
    const K2 = kindsOf(x); if (!K2.length) return;
    const end = group(x, K2[0], 'harp', x.t + 0.14, 0.1, -1);
    K2.forEach((k, j) => x.add('bow', end + j * 0.1, x.C.high[j % x.C.high.length] + 12, 0.12 + 0.02 * j, 5));
  },
  change(x) { this.pads(x); },
  answer(x) { this.pads(x); },
  home(x) {
    const d = dig(x), m = d ? x.C.ladder[d - 1] : x.C.high[0];
    x.add('lead', x.t, m, 0.32, 3); x.add('bow', x.t + 0.1, m, 0.16, 6);
    this.groups(x);
  },
  undo(x) { const d = dig(x); x.add('mute', x.t, d ? x.C.ladder[d - 1] : x.C.root + 36, 0.15, 0.25); },
  flip(x) {
    const o = x.o || {};
    if (o.pencil) return pencil(x, 'pencil', 0.065);
    if (o.fill) { roll(x, 'harp', x.t, x.C.ladder.slice(0, 6), 0.04, 0.06, 1.2); return; }
    if (o.hint) { x.add('bow', x.t, x.C.high[2] + 12 > 90 ? x.C.high[2] : x.C.high[2] + 12, 0.1, 2.5); return; }
    x.add('orn', x.t, cap(x.C.high[0] + 12, 90), 0.13, 0.5);
  },
  stock(x) { this.pads(x); },
  invalid(x) { x.add('mute', x.t, x.C.root + 36, 0.14, 0.25); },
  win(x) {
    const t = x.t, home = t + 1.4;
    for (const b of this.top.notes) b.dur = Math.min(b.dur, t - b.t + 1.6);
    roll(x, 'harp', t, [50, 54, 57, 62, 66, 69, 74, 78, 81, 86], 0.09, j => 0.13 + 0.01 * j, 2.2);
    x.add('bass', home, 38, 0.26, 4);
    for (const m of [38, 45, 50, 54]) x.add('bed', home, m, 0.22, 9);
    x.add('bow', home + 0.3, 78, 0.16, 7); x.add('bow', home + 0.5, 74, 0.12, 7);
    x.add('lead', home + 1.8, 78, 0.24, 3); x.add('lead', home + 2.2, 81, 0.2, 3); x.add('lead', home + 2.6, 86, 0.26, 4);
  },
  over(x) { fall(x, 'lead', [81, 78, 74, 71], { from: 0.4, gap: 0.55, vel: 0.22, len: 3 }); },
};

export const DRAFTS = { blueglaze: BlueGlaze, stillpoint: StillPoint, ninestrings: NineStrings };
