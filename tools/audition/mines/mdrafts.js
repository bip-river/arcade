// Three drafts of Mines' own Score (round 1, 2026-12-13). Jack: Mines is not a conductor game:
// the music supports focus. What every draft shares:
//   - no tune of its own between moves: nothing competes with thinking; long thinks rest
//   - each dig is one soft note, heard where on the board it was (o.pan, `spread`)
//   - an area opening is its own figure (peal), a flag is a small wooden mark
//   - the field clearing is the journey: thin and low at first, warmer and fuller as it clears
//   - a mine is not a noise: the music sinks and stops, unresolved
// What the game reports (in the PR, mines.js): dig { num, pan }, clear { n, pan },
// flag { pan } / unflag { un: true }, boom, win, and progress (squares open / safe squares).
import { roll, still, pad, THIRDS } from '../../../js/core/score.js';
import { rec, hit, voices, fall } from '../../../js/scores/shared.js';

const K = (root, bed, high, ladder, a, b) => ({ root, bed, high, ladder, phrases: [a, b] });
const num = x => Math.max(0, Math.min(8, (x.o && x.o.num) || 0));
// What a dig's pitch follows (`pitchBy`): 'number' (the number it shows, low and settled to high
// and tense), 'column' (where on the board: left low, right high) or 'tune' (the next note of a slow line).
function ladderOf(C) {
  if (C.ladder) return C.ladder;
  const pcs = [...new Set([...C.bed, ...C.high].map(m => ((m % 12) + 12) % 12))], out = [];
  for (let m = 57; m <= 84 && out.length < 8; m++) if (pcs.includes(m % 12)) out.push(m);
  return out;
}
function pick(S, x, note) {
  const L = ladderOf(x.C), by = S.pitchBy;
  if (by === 'number') return L[Math.min(L.length - 1, num(x))];
  if (by === 'column') return L[Math.max(0, Math.min(L.length - 1, Math.round((((x.o && x.o.pan) || 0) + 1) / 2 * (L.length - 1))))];
  return note;
}

// ---------- A  Walnut: wood and felt ----------
// The tray itself plays: soft marimba on the walnut, cellos under the felt, hand chimes when
// ground opens. A dig's note is the number it shows: a blank or a 1 is low and settled, a 2 or
// 3 a step up the chord, a 4 or more reaches for a tense, high color. So the board sounds like
// what it says. D Dorian, unhurried; the field clearing turns it toward F, then D major at the win.
const MAR = rec('marimba', { release: 0.35, level: 0.9 });
const CHIME = rec('handchimes', { attack: 0.01, release: 1.2, level: 0.6 });
const CELLO = rec('cellos', { attack: 0.9, release: 2.2, level: 0.26, soften: 1800 });
const VIOLA = rec('violas', { attack: 0.9, release: 2.2, level: 0.2, soften: 2200 });
export const Walnut = {
  id: 'walnut', pitchBy: 'number', bpm: 120, spread: 0.55, touch: { part: 'orn', vel: 0.07, len: 0.25 },
  amb: { level: 1, hold: 'bed', notes: 'bed', low: null, arp: 'shine', arpNotes: 'high', arpDown: 0, arpVel: 0.05 },
  name: 'Walnut', players: 'marimba, cellos, hand chimes', leadName: 'Marimba', gain: 1.9, sectionAt: THIRDS,
  hall: { room: 0.84, damp: 0.55, wet: 0.24 }, most: 10,
  parts: {
    lead: { ...MAR, len: 1.6, ring: true, most: 8 }, orn: { ...MAR, vel: 0.6, len: 0.4 },
    roll: { ...MAR, vel: 1.3, len: 1.2, most: 12 },
    bed: { ...CELLO, len: 9, most: 4 }, viola: { ...VIOLA, len: 9, most: 3, pan: 0.15 },
    shine: { ...CHIME, len: 4, most: 4, pan: 0.2 }, chime: { ...CHIME, len: 5, most: 6, pan: 0.1 },
    knock: { ...hit('woodblock', { level: 0.5, release: 0.1 }), len: 0.3, pan: 0 },
    log: { ...hit('slitdrum', { level: 0.5, release: 0.4 }), len: 1.2 },
  },
  // ladder: what each number plays, blank first. Low and settled to high and tense.
  sections: [
    [K(38, [38, 45, 50], [62, 69, 74], [57, 62, 65, 69, 72, 74, 76, 79], [62, 65, 69, 67], [65, 62, 60, 62]),
      K(34, [34, 41, 46], [62, 65, 70], [58, 62, 65, 69, 70, 72, 74, 76], [65, 62, 58, 60], [62, 65, 69, 65]),
      K(36, [36, 43, 48], [60, 67, 72], [60, 64, 67, 69, 72, 74, 76, 79], [64, 67, 64, 62], [60, 62, 64, 67]),
      K(33, [33, 40, 45], [60, 64, 69], [57, 60, 64, 67, 69, 71, 72, 76], [64, 60, 57, 59], [60, 64, 67, 64])],
    [K(43, [43, 50, 55, 58], [62, 67, 70], [55, 62, 65, 67, 70, 72, 74, 77], [67, 70, 74, 72], [70, 67, 65, 67]),
      K(38, [38, 45, 50, 53], [62, 65, 69], [57, 62, 65, 69, 72, 74, 76, 79], [69, 65, 62, 64], [65, 69, 72, 69]),
      K(34, [34, 41, 46, 50], [62, 65, 70], [58, 62, 65, 69, 70, 72, 74, 77], [70, 69, 65, 62], [65, 70, 74, 70]),
      K(36, [36, 43, 48, 52], [64, 67, 72], [60, 64, 67, 69, 72, 74, 76, 79], [67, 72, 76, 74], [72, 67, 64, 67])],
    [K(41, [41, 48, 53, 57], [65, 69, 72], [60, 65, 69, 72, 74, 76, 77, 79], [69, 72, 77, 76], [72, 69, 67, 69]),
      K(34, [34, 41, 46, 50], [62, 65, 70], [58, 62, 65, 69, 70, 72, 74, 77], [70, 74, 77, 74], [74, 70, 69, 70]),
      K(36, [36, 43, 48, 52], [64, 67, 72], [60, 64, 67, 72, 74, 76, 79, 81], [72, 76, 79, 76], [76, 72, 71, 72]),
      K(38, [38, 45, 50, 54], [62, 66, 69], [57, 62, 66, 69, 71, 74, 76, 78], [69, 74, 78, 76], [74, 69, 66, 69])],
  ],
  state: () => ({ low: still(), mid: still() }),
  pads(x) {
    if (x.sec >= 1) pad(x, this.mid, 'viola', x.C.bed.slice(-2).map(m => m + 12), 0.16, 9);
  },
  intro(x) {
    const t = x.t;
    x.add('bed', t, 38, 0.2, 7); x.add('bed', t + 0.4, 45, 0.16, 7);
    roll(x, 'lead', t + 0.3, [50, 57, 62], 0.22, 0.2, 2);
  },
  lead(x, note) {
    const n = num(x), m = pick(this, x, note);
    x.add('lead', x.t, m, 0.3 + 0.015 * n, 1.6);
    // a 4 or more: the chime answers it softly, a fifth above, so care is heard
    if (n >= 4) x.add('chime', x.t + 0.12, m + 7 > 88 ? m - 5 : m + 7, 0.1, 3);
  },
  change(x) { this.pads(x); },
  answer(x) { this.pads(x); },
  peal(x, k) {
    // ground opening: the marimba rolls across it, from where it began outward, and one chime rings over it
    const H = [...x.C.bed.slice(-2).map(m => m + 24), ...x.C.high], n = Math.min(12, 3 + k);
    for (let i = 0; i < n; i++) x.add('roll', x.t + i * 0.07, H[i % H.length] + (i >= H.length ? 12 : 0) > 84 ? H[i % H.length] : H[i % H.length] + (i >= H.length ? 12 : 0), 0.16 + 0.012 * i, 1.2);
    x.add('chime', x.t + n * 0.07 + 0.05, x.C.high[x.C.high.length - 1] + 12 > 88 ? x.C.high[1] : x.C.high[x.C.high.length - 1] + 12, 0.14, 5);
    this.pads(x);
  },
  home(x, tone) { x.add('chime', x.t, tone + 12 > 88 ? tone : tone + 12, 0.14, 4); },
  flip(x) {
    // a flag set: a soft wooden knock and a low muted bar; taken back: the knock alone, softer
    const un = x.o && x.o.un;
    x.add('knock', x.t, { which: un ? 1 : 0 }, un ? 0.16 : 0.26, 0.3);
    if (!un) x.add('orn', x.t + 0.01, x.C.root + 24, 0.18, 0.35);
  },
  invalid(x) { x.add('orn', x.t, x.C.root + 12, 0.16, 0.25); },
  win(x) {
    const t = x.t, home = t + 1.2;
    for (const b of [...this.low.notes, ...this.mid.notes]) b.dur = Math.min(b.dur, t - b.t + 1.6);
    roll(x, 'roll', t, [50, 54, 57, 62, 66, 69, 74, 78, 81], 0.075, j => 0.18 + 0.012 * j, 1.6);
    for (const m of [38, 45, 50]) x.add('bed', home, m, 0.24, 8);
    for (const m of [62, 66, 69]) x.add('viola', home + 0.3, m, 0.18, 7);
    roll(x, 'chime', home + 0.2, [74, 78, 81, 86], 0.32, 0.16, 6);
    x.add('lead', home + 2.2, 74, 0.22, 3); x.add('lead', home + 2.6, 76, 0.18, 3); x.add('lead', home + 3.0, 78, 0.24, 4);
  },
  over(x) {
    // a mine: one low log, the cellos sink a half step, the marimba falls and stops short of home
    const t = x.t;
    this.low = still(); this.mid = still();
    x.add('log', t, { which: 0 }, 0.4, 1.2);
    x.add('bed', t + 0.2, 37, 0.24, 6); x.add('bed', t + 0.2, 44, 0.18, 6);
    const end = fall(x, 'lead', [69, 65, 62, 61], { from: 0.6, gap: 0.55, vel: 0.24, len: 2.4 });
    x.add('chime', end + 0.8, 64, 0.08, 4);
  },
};

// ---------- B  Lamplight: a study at night ----------
// A vibraphone and an upright bass by one lamp, slow and swung, a grand piano in the corner.
// Each dig is the next note of a slow line, so careful play spells a melody; the bass marks a
// flag; ground opening is a rolled piano chord. F major with sevenths and ninths; the field
// clearing lifts it a step to G for the last third.
const VIBES = rec('vibraphone', { release: 0.6, level: 1.3, soften: 3000 });
const GRAND = rec('grand', { release: 0.3, level: 0.9, soften: 2600 });
const UPRIGHT = rec('bass', { release: 0.12, level: 1.5 });
const VIOLAS = rec('violas', { attack: 1.1, release: 2.4, level: 0.22, soften: 1800 });
export const Lamplight = {
  id: 'lamplight', pitchBy: 'tune', bpm: 112, swing: 0.62, spread: 0.45, touch: { part: 'orn', vel: 0.07, len: 0.3 },
  amb: { level: 1, hold: 'bed', notes: 'bed', low: 'bass', lowVel: 0.1, arp: null },
  name: 'Lamplight', players: 'vibraphone, upright bass, piano', leadName: 'Vibraphone', gain: 1.45, sectionAt: THIRDS,
  hall: { room: 0.82, damp: 0.6, wet: 0.2 }, most: 10,
  parts: {
    lead: { ...VIBES, len: 2.4, ring: true }, orn: { ...VIBES, vel: 0.6, len: 0.6, pan: 0.2 },
    keys: { ...GRAND, len: 3, most: 10, pan: -0.15 }, bass: { ...UPRIGHT, len: 1.6, pan: -0.1 },
    bed: { ...VIOLAS, len: 9, most: 4 },
  },
  sections: [
    [K(41, [53, 57, 60, 64], [69, 72, 76], null, [69, 72, 74, 72], [76, 74, 72, 69]),
      K(38, [50, 53, 57, 60], [69, 72, 74], null, [72, 69, 65, 69], [74, 72, 69, 67]),
      K(46, [53, 57, 60, 62], [65, 69, 74], null, [69, 67, 65, 62], [65, 69, 72, 69]),
      K(36, [52, 55, 58, 62], [67, 70, 74], null, [67, 70, 72, 70], [72, 70, 67, 64])],
    [K(43, [53, 58, 62, 65], [70, 74, 77], null, [70, 74, 77, 74], [77, 74, 72, 70]),
      K(36, [52, 55, 58, 62], [67, 70, 72], null, [72, 70, 67, 64], [67, 70, 74, 72]),
      K(41, [52, 57, 60, 64], [69, 72, 76], null, [76, 72, 69, 72], [74, 72, 69, 67]),
      K(38, [53, 57, 60, 64], [69, 72, 77], null, [69, 72, 77, 76], [74, 72, 69, 72])],
    [K(43, [55, 59, 62, 66], [71, 74, 78], null, [74, 78, 81, 78], [79, 78, 74, 71]),
      K(40, [55, 59, 62, 67], [71, 74, 79], null, [79, 76, 74, 71], [74, 76, 79, 81]),
      K(48, [55, 59, 64, 67], [71, 76, 79], null, [76, 79, 83, 79], [81, 79, 76, 74]),
      K(38, [54, 57, 60, 64], [69, 72, 78], null, [72, 74, 78, 76], [74, 72, 69, 74])],
  ],
  state: () => ({ held: still() }),
  intro(x) { roll(x, 'keys', x.t, [41, 53, 57, 60, 64], 0.06, 0.16, 4); x.add('lead', x.t + 0.8, 69, 0.2, 3); },
  lead(x, note) {
    const n = num(x);
    note = pick(this, x, note);
    x.add('lead', x.t, note, 0.3, 2.4);
    // a higher number: the piano adds the chord's color under it, softly
    if (n >= 3) x.add('keys', x.t + 0.03, x.C.bed[Math.min(3, n - 1)], 0.1, 2);
  },
  answer(x) {},
  peal(x, k) {
    const C = x.C, list = [C.root, ...C.bed, ...C.high].slice(0, Math.min(8, 3 + k));
    roll(x, 'keys', x.t, list, 0.045, j => 0.14 + 0.01 * j, 3);
    x.add('orn', x.t + list.length * 0.045 + 0.08, C.high[C.high.length - 1], 0.16, 1.4);
  },
  home(x, tone) { x.add('orn', x.t, tone, 0.18, 1.2); },
  flip(x) {
    const un = x.o && x.o.un;
    x.add('bass', x.t, un ? x.C.root + 7 : x.C.root, un ? 0.14 : 0.24, un ? 0.4 : 0.9);
  },
  invalid(x) { x.add('bass', x.t, x.C.root, 0.16, 0.3); },
  win(x) {
    const t = x.t, I = t + 1.6;
    roll(x, 'keys', t, [43, 57, 60, 64, 67], 0.05, 0.16, 1.6);                  // G minor 9 ...
    x.add('bass', t, 43, 0.3, 1.5); x.add('bass', t + 0.8, 36, 0.3, 1);
    roll(x, 'keys', t + 0.8, [48, 58, 62, 64, 69], 0.05, 0.16, 1.2);           // ... C 13 ...
    x.add('bass', I, 41, 0.34, 4);
    roll(x, 'keys', I, [41, 52, 57, 60, 64, 67], 0.07, 0.18, 6);               // ... F major 9
    [72, 76, 79, 81].forEach((m, j) => x.add('lead', I + 0.4 + j * 0.3, m, 0.22 + 0.02 * j, 4));
  },
  over(x) {
    const t = x.t;
    x.add('keys', t, 29, 0.24, 2.4); x.add('keys', t, 30, 0.2, 2.4); x.add('keys', t, 36, 0.16, 2.4);
    [41, 40, 39, 38].forEach((m, j) => x.add('bass', t + 0.5 + j * 0.55, m, 0.24 - 0.02 * j, 1));
    x.add('lead', t + 3, 74, 0.16, 4); x.add('lead', t + 3.05, 68, 0.12, 4);
  },
};

// ---------- C  First Light: mist lifting off a field ----------
// Hand chimes and glass in mist, high strings far off. The music starts with open, hollow
// chords (no thirds) and gains its warmth as the field clears: thirds come in at a third
// cleared, the violins at two thirds, and the win is sunrise in full A major.
// Each dig is a soft hand chime on a slow rising line; ground opening is light through glass.
const STRINGS = rec('strings', { attack: 1.2, release: 2.6, level: 0.18, soften: 2600 });
export const FirstLight = {
  id: 'firstlight', pitchBy: 'tune', bpm: 120, spread: 0.6, touch: { part: 'orn', vel: 0.06, len: 0.3 },
  amb: { level: 1, hold: 'bed', notes: 'bed', low: null, arp: null },
  name: 'First Light', players: 'hand chimes, glass, strings', leadName: 'Hand chimes', gain: 1.9, sectionAt: THIRDS,
  hall: { room: 0.92, damp: 0.4, wet: 0.38 }, most: 12,
  parts: {
    lead: { ...CHIME, len: 4, ring: true, most: 8 }, orn: { ...CHIME, vel: 0.5, len: 1.2, pan: 0.2 },
    glass: { voice: 'glass', vel: 0.4, len: 2.6, pan: -0.15 }, bed: { ...STRINGS, len: 10, most: 5 },
  },
  sections: [
    [K(45, [45, 52, 57, 64], [69, 76, 81], null, [69, 71, 76, 71], [74, 76, 69, 71]),
      K(38, [38, 45, 50, 57], [69, 74, 76], null, [69, 74, 76, 74], [71, 69, 74, 69]),
      K(40, [40, 47, 52, 59], [71, 76, 78], null, [71, 76, 78, 76], [74, 71, 76, 71]),
      K(42, [42, 49, 54, 61], [69, 73, 78], null, [73, 71, 69, 73], [76, 73, 71, 69])],
    [K(45, [45, 52, 57, 61], [69, 73, 76], null, [73, 76, 78, 76], [81, 78, 76, 73]),
      K(38, [38, 45, 50, 54], [69, 74, 78], null, [74, 78, 76, 74], [78, 81, 78, 76]),
      K(40, [40, 47, 52, 56], [68, 71, 76], null, [71, 76, 80, 76], [78, 76, 71, 73]),
      K(42, [42, 49, 54, 57], [69, 73, 78], null, [73, 76, 78, 81], [78, 76, 73, 76])],
    [K(45, [45, 52, 57, 61, 64], [73, 76, 81], null, [76, 81, 85, 81], [83, 81, 76, 78]),
      K(38, [38, 45, 50, 54, 57], [74, 78, 81], null, [78, 81, 83, 81], [85, 83, 81, 78]),
      K(42, [42, 49, 54, 57, 61], [73, 78, 81], null, [81, 78, 76, 78], [81, 85, 88, 85]),
      K(40, [40, 47, 52, 56, 59], [71, 76, 80], null, [80, 83, 81, 80], [76, 80, 83, 81])],
  ],
  state: () => ({ high: still() }),
  pads(x) { if (x.sec >= 2) pad(x, this.high, 'bed', x.C.high.slice(0, 2), 0.12, 10); },
  intro(x) { x.add('bed', x.t, 45, 0.16, 8); x.add('bed', x.t + 0.5, 52, 0.12, 8); x.add('lead', x.t + 1, 69, 0.2, 4); x.add('lead', x.t + 1.6, 76, 0.16, 4); },
  lead(x, note) {
    const n = num(x);
    note = pick(this, x, note);
    x.add('lead', x.t, note, 0.26, 4);
    if (n >= 3) x.add('glass', x.t + 0.05, note - 12, 0.08 + 0.01 * n, 1.8);
  },
  change(x) { this.pads(x); },
  answer(x) { this.pads(x); },
  peal(x, k) {
    const H = x.C.high, n = Math.min(10, 3 + k);
    for (let i = 0; i < n; i++) { const m = H[i % H.length] + 12 * Math.floor(i / H.length); x.add('glass', x.t + i * 0.09, m > 90 ? m - 12 : m, 0.1 + 0.008 * i, 1.6); }
    x.add('orn', x.t + n * 0.09, H[H.length - 1], 0.16, 3);
    this.pads(x);
  },
  home(x, tone) { x.add('orn', x.t, tone, 0.18, 3); },
  flip(x) {
    const un = x.o && x.o.un;
    x.add('glass', x.t, (un ? x.C.high[1] : x.C.high[0]) - 12, un ? 0.07 : 0.11, un ? 0.5 : 0.8);
  },
  invalid(x) { x.add('glass', x.t, x.C.root + 12, 0.08, 0.4); },
  win(x) {
    const t = x.t, sun = t + 1.4;
    for (const b of this.high.notes) b.dur = Math.min(b.dur, t - b.t + 1.6);
    for (const m of [38, 50, 57, 66]) x.add('bed', t, m, 0.16, 2.2);
    for (const m of [45, 52, 57, 61, 64, 69, 73]) x.add('bed', sun, m, 0.2, 9);
    roll(x, 'lead', sun + 0.1, [69, 73, 76, 81, 85, 88], 0.18, j => 0.18 + 0.015 * j, 6);
    roll(x, 'glass', sun + 1.4, [81, 85, 88], 0.4, 0.12, 4);
  },
  over(x) {
    const t = x.t;
    this.high = still();
    for (const m of [41, 48, 53]) x.add('bed', t + 0.2, m, 0.16, 6);
    const end = fall(x, 'lead', [76, 72, 69, 65], { from: 0.4, gap: 0.6, vel: 0.2, len: 4 });
    x.add('glass', end + 1, 64, 0.06, 3);
  },
};

export const DRAFTS = { walnut: Walnut, lamplight: Lamplight, firstlight: FirstLight };
