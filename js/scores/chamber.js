// Chamber: Music Box, Cathedral and Invention.
import { roll, below, pad, still, THIRDS, at, fall, voices, rec, wind, organ, HARP, CPIZZ, SECTION, K } from './shared.js';

// ============================== Music Box ==============================
// 1  the box alone: the tune high up, the comb answering with two notes underneath
// 2  to F sharp minor: strings come in under the box, as if the room had filled
// 3  back in A: a flute holds the tune an octave under the box, the box doubles itself,
//    full strings. The win winds down like a spring running out, over a last string chord.
// Lost: the spring runs out before the tune is done. The box slows and stops a step short
// of home, and a low harp string answers.
const MB = (root, bed, comb, high, a, b) => ({ root, bed, comb, high, phrases: [a, b] });
export const MusicBox = {
  id: 'musicbox', bpm: 120, amb: { level: 0.68 }, name: 'Music Box', collection: 'Chamber', players: 'music box, strings, flute', leadName: 'Music box', leads: ['kalimba', 'harp'], leadTrim: { kalimba: 1.39, harp: 0.8 }, leadIcon: 'musicbox', loud: 0.2637, gain: 0.35, sectionAt: THIRDS, hall: { room: 0.84, damp: 0.5, wet: 0.28 }, most: 12,
  crown: { part: 'bells', vel: 0.16, top: 98 },
  cast: { level: [1.1, 1.38], keys: [57, 57, 57], chord: [['bed']], bass: [['bass', -12]], sing: [['lead', 12]], ring: [['bells', 12]], hold: [['line', 19, 0.8]], top: 98 },
  parts: {
    lead: { voice: 'musicbox', len: 2.6, most: 16 }, comb: { voice: 'musicbox', vel: 0.55, len: 1.8, pan: -0.25 }, orn: { voice: 'musicbox', vel: 0.7, len: 1, pan: 0.2 },
    bass: { ...HARP, vel: 1.6, len: 3.5, pan: -0.2 }, bells: { voice: 'glock', vel: 0.6, len: 2.4, pan: 0.25 },
    bed: { ...SECTION, vel: 2.4, len: 7, most: 14 }, line: { ...wind('flute', 3.4), pan: 0.1 },
  },
  sections: [
    [MB(57, [57, 61, 64, 69], [69, 73, 76], [85, 88, 93], [85, 88, 93, 88], [93, 88, 85, 81]), MB(62, [57, 62, 66, 69], [66, 69, 74], [86, 90, 93], [86, 90, 93, 90], [90, 86, 81, 83]),
      MB(57, [57, 61, 64, 69], [69, 73, 76], [85, 88, 93], [88, 85, 81, 85], [81, 85, 88, 93]), MB(52, [56, 59, 62, 64], [68, 71, 74], [83, 88, 92], [83, 86, 88, 86], [88, 86, 83, 80])],
    [MB(54, [54, 57, 61, 66], [66, 69, 73], [85, 90, 93], [81, 85, 90, 85], [90, 85, 81, 83]), MB(62, [57, 62, 66, 69], [66, 69, 74], [86, 90, 93], [81, 86, 90, 86], [90, 86, 81, 85]),
      MB(59, [54, 59, 62, 66], [66, 71, 74], [86, 90, 95], [83, 86, 90, 86], [90, 86, 83, 81]), MB(61, [53, 56, 59, 61], [65, 68, 71], [85, 89, 92], [80, 85, 89, 85], [89, 85, 80, 83])],
    [MB(57, [57, 61, 64, 69], [69, 73, 76], [85, 88, 93], [85, 88, 93, 92], [88, 85, 81, 83]), MB(62, [57, 62, 66, 69], [66, 69, 74], [86, 90, 93], [86, 90, 93, 90], [93, 90, 86, 85]),
      MB(52, [52, 57, 61, 64], [64, 69, 73], [85, 88, 93], [88, 93, 88, 85], [81, 85, 88, 93]), MB(52, [56, 59, 62, 64], [68, 71, 74], [83, 88, 92], [86, 88, 92, 88], [92, 88, 86, 83])],
  ],
  state: () => ({ under: still() }),
  pads(x) { if (x.sec >= 1) pad(x, this.under, 'bed', voices(x, x.C.bed), 0.22); },
  intro(x) { roll(x, 'lead', x.t, [69, 73, 76, 81, 85], 0.09, 0.3); },
  lead(x, note, held) {
    x.add('lead', x.t, note, 0.42);
    if (x.sec === 2) { x.add('line', x.t, note - 12, 0.3, held); x.add('comb', x.t + 0.015, note - 12, 0.3); }
  },
  change(x) { this.pads(x); },
  stock(x) { x.add('bass', x.t + 0.01, x.C.root - 12, 0.2); roll(x, 'comb', x.t + 0.12, x.C.comb, 0.12, 0.3); },
  answer(x, kind) {
    this.pads(x);
    if (kind === 'stock' || x.moves < 3) return;
    const C = x.C.comb, j = x.moves % 3;
    x.add('comb', x.t + 0.2, C[j], 0.26);
    if (x.homes >= 1 || x.stage >= 1) x.add('comb', x.t + 0.4, C[(j + 1) % 3], 0.22);
    if (x.stage >= 4) x.add('comb', x.t + 0.6, C[(j + 2) % 3], 0.18);
  },
  home(x, tone) { x.add('bells', x.t, tone, 0.36); x.add('lead', x.t + 0.03, tone - 12, 0.3); },
  flip(x) { const h = x.C.high; roll(x, 'orn', x.t, [h[2], h[1], h[0]], 0.05, 0.22); },
  invalid(x) { x.add('comb', x.t, x.C.root, 0.34, 0.1); },
  win(x) {
    const t = x.t;
    for (const b of this.under.notes) b.dur = Math.min(b.dur, t - b.t + 1.2);
    for (const m of [52, 56, 59, 62]) x.add('bed', t, m, 0.2, 2.4);
    roll(x, 'lead', t, [69, 73, 76, 81, 85, 88, 93], 0.08, j => 0.26 + j * 0.02);
    let when = t + 0.75, gap = 0.14;
    for (const m of [93, 92, 90, 88, 85, 88, 81]) { x.add('lead', when, m, 0.34); when += gap; gap *= 1.24; }      // slowing
    x.add('bass', when, 57, 0.36, 5); x.add('bass', when, 45, 0.26, 5); x.add('bells', when, 81, 0.3, 4);
    for (const m of [45, 57, 61, 64, 69]) x.add('bed', when - 0.5, m, 0.24, 6);
    x.add('line', when, 76, 0.22, 4);
    roll(x, 'comb', when + 0.3, [69, 73, 76, 81], 0.3, 0.3, 4);
  },
  over(x) {
    this.under = still();
    const tune = [93, 88, 85, 81, 80, 78];
    let when = x.t + 0.2, gap = 0.17, end = when;
    tune.forEach((m, j) => { end = when; x.add('lead', when, m, 0.34 - j * 0.025, j === tune.length - 1 ? 3.5 : undefined); when += gap; gap *= 1.36; });
    x.add('bass', end + 0.35, 54, 0.2, 4);
    if (x.sec >= 1) for (const m of [54, 57, 61]) x.add('bed', end, m, 0.16, 5);
  },
};

// ============================== Cathedral ==============================
// A pipe organ in a very large room, with tubular bells. Nothing keeps time here.
// 1  one quiet line over held chords and a pedal note
// 2  to A minor: a second voice joins a third or more under the tune; bells for cards home
// 3  back in C: the tune doubled at the octave, four-part chords, bells between the notes
// Lost: the line comes down by step over a minor chord and a held pedal; one bell.
const PEDAL = rec('pedal', { attack: 0.06, release: 0.6, level: 0.7 });
const CHIMES = rec('chimes', { release: 1.5, level: 0.5, soften: 3000 });                         // tubular bells
export const Cathedral = {
  id: 'cathedral', bpm: 96, touch: { part: 'orn', vel: 0.12, len: 0.3 }, amb: { level: 1.9, arp: null, low: 'low' }, name: 'Cathedral', collection: 'Chamber', players: 'organ, bells', leadName: 'Organ', leads: ['flute', 'glass'], leadTrim: { glass: 1.31 }, leadIcon: 'organ', loud: 0.0633, gain: 0.98, sectionAt: THIRDS, hall: { room: 0.95, damp: 0.35, wet: 0.5 }, most: 10,
  crown: { part: 'second', vel: 0.12, top: 88 },
  cast: { level: [1, 1.65], keys: [48, 48, 48], chord: [['bed']], bass: [['low', -12], ['bass', 0]], sing: [['lead']], ring: [['bells', -12]], hold: [['second', 28, 0.5]] },
  parts: {
    // The tune and its second voice send less than a third of themselves into the hall. A held
    // organ note is so steady that this hall's echoes beat against it: with all of it sent,
    // a note alone rose and fell by 9 dB on average and one in four dropped 6 dB within a
    // tenth of a second, which Jack heard as notes cut off (2026-12-07). The chords under
    // them and the bells go into the hall whole, so the space is still there.
    // (They are written a third stronger than before, 0.9 to 1.2 and 0.8 to 1.05, and `loud` with
    // them, to make up some of what the hall used to add: the tune still sits over the chords.)
    // The organ's notes begin a little more gently and less brightly (attack 0.1 s, nothing
    // above 3.2 kHz), and each lingers 0.6 s into the next, not 0.25: in quick play a held
    // pipe was ended by the next move after about 0.3 s, which a plucked lead hides and an
    // organ does not. Jack chose this over three other renderings on 2026-12-07 ("D").
    lead: { ...organ({ level: 1.2, attack: 0.1, soften: 3200 }), pan: 0.1, linger: 0.6, hall: 0.3 }, second: { ...organ({ level: 1.05, attack: 0.1, soften: 3200 }), pan: -0.2, linger: 0.6, hall: 0.3 },
    bed: { ...organ({ attack: 0.25, release: 1.2, level: 0.35 }), len: 7, most: 14 },
    bass: { ...PEDAL, len: 4 }, low: { ...PEDAL, vel: 0.6, len: 4 },
    bells: { ...CHIMES, len: 6, pan: 0.25, most: 16, rest: 2.4 }, orn: { ...organ({ level: 0.5, release: 0.15 }), len: 0.3, pan: 0.3 },
  },
  sections: [
    [K(48, [48, 55, 60, 64], [64, 67, 72], [67, 72, 76, 74], [76, 72, 67, 69]), K(53, [48, 53, 57, 65], [65, 69, 72], [69, 72, 77, 76], [77, 72, 69, 72]),
      K(57, [45, 52, 57, 60], [64, 69, 72], [69, 72, 76, 72], [76, 72, 69, 71]), K(55, [47, 55, 59, 62], [62, 67, 71], [67, 71, 74, 71], [74, 71, 67, 65])],
    [K(57, [45, 52, 57, 60], [64, 69, 72], [69, 72, 76, 74], [76, 72, 69, 71]), K(50, [50, 53, 57, 62], [62, 65, 69], [69, 74, 77, 74], [77, 74, 69, 72]),
      K(53, [48, 53, 57, 65], [65, 69, 72], [69, 72, 77, 76], [77, 72, 69, 67]), K(52, [47, 52, 56, 59], [64, 68, 71], [68, 71, 76, 71], [76, 71, 68, 71])],
    [K(48, [48, 55, 60, 64], [64, 67, 72], [72, 76, 79, 77], [79, 76, 72, 74]), K(57, [45, 52, 57, 60], [64, 69, 72], [72, 76, 81, 79], [81, 76, 72, 74]),
      K(53, [48, 53, 57, 65], [65, 69, 72], [72, 77, 81, 79], [81, 77, 72, 76]), K(55, [47, 55, 59, 62], [62, 67, 71], [74, 79, 83, 79], [83, 79, 74, 77])],
  ],
  state: () => ({ under: still() }),
  pads(x) { pad(x, this.under, 'bed', voices(x, x.C.bed), 0.3); },
  intro(x) { pad(x, this.under, 'bed', [48, 55], 0.3); x.add('bass', x.t, 48, 0.3); x.add('bells', x.t + 0.4, 72, 0.24); },
  lead(x, note, held) {
    const d = held + 0.25;                                       // each note lingers a quarter of a second into the next
    x.add('lead', x.t, note, 0.42, d);
    if (x.sec >= 1) x.add('second', x.t, below(note - 2, x.C.bed), 0.3, d);
    if (x.sec === 2) x.add('second', x.t, note + 12, 0.16, d);
  },
  change(x) { this.pads(x); },
  stock(x) { x.add('low', x.t, x.C.root - 12, 0.34); },
  answer(x, kind) { this.pads(x); if (x.stage >= 4 && kind === 'place' && x.moves % 4 === 0) at(x, 0.5, w => x.add('bells', w, x.C.high[x.moves % 3], 0.16)); },
  // One bell for a card home; only in the last section a second under it. (Jack, 2026-12-07:
  // "the cathedral bells feel too busy", in every game. These bells ring for six seconds.)
  home(x, tone) { x.add('bells', x.t, tone, 0.34); if (x.sec >= 2) x.add('bells', x.t + 0.12, below(tone, x.C.bed.map(m => m + 12)), 0.2); },
  // A new section: two bells, not the lift of four the other Scores play.
  arrive(x) { const h = x.C.high; x.add('bells', x.t + 0.05, h[0] - 12, 0.2); x.add('bells', x.t + 0.3, h[0], 0.22); },
  flip(x, tone) { x.add('orn', x.t, tone + 12, 0.22); x.add('orn', x.t + 0.09, x.C.high[1] + 12, 0.22); },
  invalid(x) { x.add('bass', x.t, x.C.root - 12, 0.34, 0.25); },
  win(x) {
    const t = x.t, home = t + 1.5;
    for (const b of this.under.notes) b.dur = Math.min(b.dur, t - b.t + 1.0);
    x.add('low', t, 43, 0.4, 1.7); for (const m of [55, 59, 62, 65, 71]) x.add('bed', t, m, 0.34, 1.7);      // the dominant
    x.add('low', home, 36, 0.44, 8); x.add('bass', home, 48, 0.4, 8);
    for (const m of [48, 55, 60, 64, 67, 72]) x.add('bed', home, m, 0.36, 8);
    x.add('lead', home, 76, 0.36, 7); x.add('second', home, 84, 0.14, 7);
    [72, 67, 64, 60, 72, 76].forEach((m, j) => x.add('bells', home + 0.2 + j * 0.38, m, 0.3 - j * 0.02, 6));      // a peal
  },
  over(x) {
    this.under = still();
    const t = x.t + 0.25;
    for (const m of [45, 52, 57, 60]) x.add('bed', t, m, 0.28, 7);
    x.add('low', t, 33, 0.3, 6.5); x.add('bass', t, 45, 0.24, 6.5);
    [[0, 76, 0.85], [0.75, 74, 0.95], [1.6, 72, 1.15], [2.65, 69, 4]].forEach(([d, m, len], j) => x.add('lead', t + d, m, 0.36 - j * 0.02, len));
    x.add('bells', t + 3.4, 64, 0.2, 6);
  },
};

// ============================== Invention ==============================
// Two lines chasing each other, as in a two-part invention: whatever the player's hand
// plays, a second hand plays a beat later and an octave lower.
// 1  D minor: a grand piano, the second hand following it, plucked cellos under both
// 2  to F: a violin holds the tune over the piano; the second hand fills in the steps between
// 3  back in D minor: violin and piano together, the second hand running, quiet strings
//    under them. A won game ends in D major.
// Lost: the tune comes down toward home and lands instead on B flat, the chord that
// surprises (a deceptive cadence), held softly.
const KEYS = rec('grand', { release: 0.35, level: 1.1 });
const D_MINOR = [50, 52, 53, 55, 57, 58, 60, 61];        // with both C and C sharp, as the minor key uses them
export const Invention = {
  id: 'invention', bpm: 92, amb: { level: 0.6, arp: 'left', arpNotes: 'bed', arpDown: 0 }, name: 'Invention', collection: 'Chamber', players: 'grand piano, violin, plucked cellos', leadName: 'Grand piano', leads: ['violin', 'harp'], leadTrim: { violin: 0.57, harp: 0.55 }, leadIcon: 'piano', loud: 0.082, gain: 1.53, sectionAt: THIRDS, hall: { room: 0.84, damp: 0.5, wet: 0.24 }, most: 12,
  crown: { part: 'bells', vel: 0.14 },
  cast: { level: [1.3, 1.68], keys: [53, 53, 53], chord: [['bed']], bass: [['bass', -12]], sing: [['lead']], ring: [['bells']], hold: [['violin', 12, 0.9]] },
  parts: {
    lead: { ...KEYS, len: 2.4 }, left: { ...KEYS, vel: 0.7, len: 1.6, pan: -0.25, most: 10 }, orn: { ...KEYS, vel: 0.7, len: 0.5, pan: 0.2 },
    bells: { ...KEYS, vel: 0.6, len: 2, pan: 0.25, most: 24 },
    violin: { ...rec('fiddle', { attack: 0.07, release: 0.4, level: 1.1, soften: 2000 }), pan: 0.15 }, bass: { ...CPIZZ, vel: 0.9, len: 1.4, pan: -0.2 }, bed: { ...SECTION, vel: 0.7, len: 7, most: 12 },
  },
  sections: [
    [K(50, [50, 57, 62, 65], [74, 77, 81], [74, 72, 70, 69], [70, 69, 67, 65]), K(43, [55, 58, 62, 67], [74, 79, 82], [67, 70, 74, 72], [70, 74, 79, 77]),
      K(45, [57, 61, 64, 67], [73, 76, 81], [76, 73, 69, 73], [76, 79, 77, 76]), K(50, [50, 57, 62, 65], [74, 77, 81], [77, 74, 69, 74], [72, 70, 69, 62])],
    [K(53, [53, 57, 60, 65], [72, 77, 81], [72, 74, 76, 77], [81, 79, 77, 72]), K(46, [58, 62, 65, 70], [74, 77, 82], [74, 77, 82, 81], [79, 77, 74, 70]),
      K(48, [55, 58, 60, 64], [72, 76, 79], [76, 79, 82, 79], [77, 76, 74, 72]), K(53, [53, 57, 60, 65], [72, 77, 81], [69, 72, 77, 76], [77, 72, 69, 65])],
    [K(50, [50, 57, 62, 65], [74, 77, 81], [74, 77, 81, 79], [77, 76, 74, 81]), K(43, [55, 58, 62, 67], [74, 79, 82], [82, 79, 74, 79], [77, 74, 70, 74]),
      K(45, [57, 61, 64, 67], [73, 76, 81], [73, 76, 79, 81], [79, 76, 73, 69]), K(50, [50, 57, 62, 65], [74, 77, 81], [74, 69, 65, 69], [62, 65, 69, 74])],
  ],
  state: () => ({ prev: null, n: 0, under: still() }),
  intro(x) { roll(x, 'lead', x.t, [62, 65, 69, 74], 0.16, 0.3); roll(x, 'left', x.t + 0.32, [50, 53, 57, 62], 0.16, 0.24); },
  lead(x, note, held) {
    const was = this.prev; this.prev = note;
    x.add('lead', x.t, note, x.sec === 1 ? 0.34 : 0.42);
    if (x.sec >= 1) x.add('violin', x.t, note > 74 ? note - 12 : note, x.sec === 1 ? 0.36 : 0.3, held);       // kept in the violin's warm middle: an octave down when the tune climbs
    if (was == null) return;
    // the second hand: the note before this one, an octave down, a beat behind
    at(x, 0.5, w => x.add('left', w, was - 12, 0.3));
    if (x.sec >= 1 && Math.abs(note - was) > 2) at(x, 0.75, w => x.add('left', w, below(Math.max(note, was) - 12, D_MINOR.concat(x.C.bed)), 0.22));       // a step on the way
    if (x.sec === 2) at(x, 0.25, w => x.add('left', w, below(was - 12, x.C.bed), 0.2));
  },
  change(x) { if (x.sec === 2) pad(x, this.under, 'bed', voices(x, x.C.bed), 0.18); },
  stock(x) { x.add('bass', x.t, x.C.root, 0.3); roll(x, 'left', x.t + 0.12, [x.C.bed[1], x.C.bed[2], x.C.bed[3]], 0.1, 0.2); },
  answer(x, kind) {
    if (x.sec === 2) pad(x, this.under, 'bed', voices(x, x.C.bed), 0.18);
    if (kind === 'stock') return;
    const C = x.C, n = this.n++;
    x.add('bass', x.t, n % 4 === 2 ? C.bed[1] - (C.bed[1] - C.root > 12 ? 12 : 0) : C.root, 0.28);      // the cellos walk: root, root, fifth or third, root
    if (x.stage >= 3) at(x, 1, w => x.add('bass', w, C.root + 12 > 62 ? C.root : C.root + 12, 0.18));
  },
  // a short trill, as a harpsichord player ornaments a held note
  home(x, tone) { const up = tone + (D_MINOR.some(m => (m - tone - 1) % 12 === 0) ? 1 : 2); [tone, up, tone, up, tone].forEach((m, j) => x.add('bells', x.t + j * 0.075, m, j === 4 ? 0.3 : 0.2, j === 4 ? 2 : 0.2)); },
  flip(x, tone) { x.add('orn', x.t, tone, 0.2, 0.12); x.add('orn', x.t + 0.07, below(tone, D_MINOR), 0.18, 0.12); x.add('orn', x.t + 0.14, tone, 0.24); },
  invalid(x) { x.add('bass', x.t, x.C.root, 0.3, 0.12); },
  win(x) {
    const t = x.t, home = t + 1.5;
    for (const b of this.under.notes) b.dur = Math.min(b.dur, t - b.t + 1.4);
    x.add('bass', t, 45, 0.32, 1.4); for (const m of [57, 61, 64, 67]) x.add('bed', t, m, 0.22, 1.9);      // the dominant
    roll(x, 'lead', t, [69, 71, 73, 74, 76, 77, 79, 81], 0.09, j => 0.26 + j * 0.012, 0.5);
    roll(x, 'left', t + 0.045, [57, 59, 61, 62, 64, 65, 67, 69], 0.09, 0.2, 0.5);
    x.add('lead', t + 0.9, 79, 0.3, 0.5); x.add('lead', t + 1.15, 76, 0.3, 0.5); x.add('left', t + 0.9, 61, 0.24, 0.6);
    // D major: the bright third at the end of a piece in the minor
    roll(x, 'lead', home, [50, 57, 62, 66, 69, 74], 0.03, 0.34, 6); roll(x, 'left', home, [38, 45, 50], 0.03, 0.3, 6);
    for (const m of [50, 57, 62, 66]) x.add('bed', home, m, 0.24, 7);
    x.add('bass', home, 38, 0.36, 4); x.add('violin', home, 66, 0.3, 5.5); x.add('violin', home, 69, 0.24, 5.5);
    [78, 81, 86].forEach((m, j) => x.add('bells', home + 0.25 + j * 0.16, m, 0.24 - j * 0.02, 4));
  },
  over(x) {
    this.under = still();
    x.add('bass', x.t + 0.25, 45, 0.26, 1.6);
    const end = fall(x, 'lead', [76, 74, 73, 70], { vel: 0.32, len: 4 });
    for (const m of [46, 53, 58, 62]) x.add('bed', end, m, 0.2, 6);
    x.add('bass', end, 46, 0.26, 3); x.add('left', end + 0.03, 58, 0.2, 4);
    if (x.sec >= 1) x.add('violin', end + 0.05, 65, 0.2, 3.5);
  },
};
