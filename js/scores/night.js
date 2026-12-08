// Late night: Sunday and Veranda.
import { roll, pad, still, THIRDS, at, fall, voices, rec, wind, organ, UPRIGHT, CPIZZ } from './shared.js';

// ============================== Sunday ==============================
// Gospel and soul, with no drums: the walking bass keeps the time, at the player's pace.
// 1  an electric piano leads over the bass
// 2  to F: a tenor saxophone sings the tune an octave under; an organ holds the chords
// 3  up a step to D: the saxophone stays, a grand piano answers off the beat and doubles the tune
// Lost: the bass walks down three steps and the electric piano comes down with it, on to
// a soft minor seventh chord that the organ holds; later in the game the saxophone holds
// one low note through it.
const SAX = rec('sax', { attack: 0.05, release: 0.3, level: 2, soften: 2600 });
const GRAND = rec('grand', { release: 0.3, level: 1 });
const KS = (walk, bed, high, a, b) => ({ root: walk[0] + 12, walk, bed, high, phrases: [a, b] });
export const Sunday = {
  id: 'sunday', bpm: 100, amb: { level: 2.0 }, name: 'Sunday', collection: 'Late night', players: 'electric piano, saxophone', leadName: 'Electric piano', leads: ['sax', 'piano'], leadTrim: { sax: 0.53 }, leadIcon: 'epiano', loud: 0.2044, gain: 0.84, sectionAt: THIRDS, hall: { room: 0.82, damp: 0.5, wet: 0.22 }, most: 12,
  crown: { part: 'bells', vel: 0.16 },
  cast: { level: [0.8, 1.5], keys: [48, 53, 50], chord: [['bed']], bass: [['low', -12], ['bass', 0]], sing: [['lead']], ring: [['bells']], hold: [['sax', 7, 1]] },
  parts: {
    lead: { voice: 'epiano', len: 2.4 }, bells: { voice: 'epiano', vel: 0.7, len: 2.4, pan: 0.25 }, orn: { voice: 'epiano', vel: 0.7, len: 1, pan: 0.2 },
    sax: { ...SAX, pan: -0.2 }, bed: { ...organ({ attack: 0.25, release: 1.2, level: 0.5 }), len: 7, pan: 0.15, most: 14 },
    comp: { ...GRAND, vel: 0.8, len: 1.2, pan: 0.2 }, bass: { ...CPIZZ, vel: 0.8, len: 1.0, pan: -0.1, pulse: true }, low: { ...UPRIGHT, vel: 0.55, len: 1.1, pan: -0.1, pulse: true },
  },
  sections: [
    [KS([36, 40, 43, 45], [48, 55, 60, 64], [72, 76, 79], [67, 69, 72, 76], [76, 72, 69, 67]), KS([40, 44, 47, 50], [52, 56, 59, 62], [71, 76, 80], [68, 71, 74, 76], [76, 74, 71, 68]),
      KS([41, 45, 48, 50], [53, 57, 60, 65], [72, 77, 81], [69, 72, 77, 74], [77, 72, 69, 65]), KS([43, 47, 50, 41], [55, 59, 62, 65], [71, 74, 79], [67, 71, 74, 77], [77, 74, 71, 67])],
    [KS([41, 45, 48, 50], [53, 57, 60, 65], [72, 77, 81], [72, 74, 77, 81], [81, 77, 74, 72]), KS([45, 49, 52, 43], [57, 61, 64, 67], [73, 76, 81], [73, 76, 79, 81], [81, 79, 76, 73]),
      KS([46, 50, 53, 55], [53, 58, 62, 65], [74, 77, 82], [74, 77, 82, 79], [82, 77, 74, 70]), KS([36, 40, 43, 46], [48, 55, 58, 64], [72, 76, 82], [72, 76, 79, 82], [82, 79, 76, 72])],
    [KS([38, 42, 45, 47], [50, 57, 62, 66], [74, 78, 81], [69, 71, 74, 78], [78, 74, 71, 69]), KS([42, 46, 49, 40], [54, 58, 61, 64], [73, 78, 82], [70, 73, 76, 78], [78, 76, 73, 70]),
      KS([43, 47, 50, 52], [55, 59, 62, 67], [74, 79, 83], [71, 74, 79, 76], [79, 74, 71, 67]), KS([45, 49, 52, 43], [57, 61, 64, 67], [73, 76, 81], [69, 73, 76, 79], [79, 76, 73, 69])],
  ],
  state: () => ({ under: still(), w: 0, ahead: null }),
  pads(x) { if (x.sec || x.stage >= 1 || x.moves >= 4) pad(x, this.under, 'bed', x.sec === 2 ? voices(x, x.C.bed) : x.C.bed.slice(1, x.sec ? 4 : 3), 0.3); },
  // One step of the walking bass. If the band's own beat was dropped because the player
  // moved first, the walk takes that step again, so it stays in step with the chords.
  step(x, when, vel, dur) {
    if (this.ahead && this.ahead.gone) this.w--;
    this.ahead = null;
    const m = x.C.walk[this.w++ % 4];
    x.add('low', when, m, vel, dur);
    return x.add('bass', when, m + 12, vel, dur);
  },
  intro(x) { roll(x, 'lead', x.t, [60, 64, 67, 72], 0.07, 0.3, 2.5); x.add('low', x.t, 36, 0.3, 2); x.add('bass', x.t, 48, 0.3, 2); },
  lead(x, note, held) {
    x.add('lead', x.t, note, 0.42);
    if (x.sec >= 1) x.add('sax', x.t, note - 12, 0.4, held);
    if (x.sec === 2) { x.add('comp', x.t, note, 0.3); x.add('comp', x.t + 0.015, note + 12, 0.2); }
  },
  change(x) { this.pads(x); },
  stock(x) { this.w = 1; this.ahead = null; x.add('low', x.t, x.C.walk[0], 0.36); },
  answer(x, kind) {
    this.pads(x);
    const C = x.C;
    if (kind !== 'stock') this.step(x, x.t, 0.3);
    at(x, 0.5, w => {
      this.step(x, w, 0.24);
      if (x.sec === 2 || (x.sec === 1 && (x.stage >= 3 || x.moves % 2 === 0))) roll(x, 'comp', w, [C.bed[1] + 12, C.bed[2] + 12, C.bed[3] + 12], 0.015, x.sec === 2 ? 0.26 : 0.2);
    });
    at(x, 1, w => { this.ahead = this.step(x, w, 0.2); });
  },
  home(x, tone) { x.add('bells', x.t, tone, 0.34); x.add('bells', x.t + 0.02, tone + 12, 0.18); },
  flip(x, tone) { x.add('orn', x.t, tone - 1, 0.16, 0.14); x.add('orn', x.t + 0.07, tone, 0.24); },          // a blue note, sliding up
  invalid(x) { this.step(x, x.t, 0.3, 0.12); this.w--; },
  win(x) {
    const t = x.t, home = t + 1.35;
    for (const b of this.under.notes) b.dur = Math.min(b.dur, t - b.t + 0.8);
    x.add('low', t, 45, 0.36); x.add('bass', t, 57, 0.34); for (const m of [57, 61, 64, 67]) x.add('bed', t, m, 0.3, 0.9); roll(x, 'comp', t, [61, 64, 67, 73], 0.012, 0.44); x.add('sax', t, 64, 0.36, 0.6);
    x.add('low', t + 0.6, 43, 0.36); x.add('bass', t + 0.6, 55, 0.34); for (const m of [55, 59, 62, 67]) x.add('bed', t + 0.6, m, 0.3, 1.0); roll(x, 'comp', t + 0.6, [59, 62, 67, 71], 0.012, 0.44); x.add('sax', t + 0.6, 67, 0.36, 0.75);
    x.add('low', home, 38, 0.42, 4); x.add('bass', home, 50, 0.4, 4); for (const m of [50, 57, 62, 66, 69]) x.add('bed', home, m, 0.34, 7);
    roll(x, 'comp', home, [50, 57, 62, 66, 69, 74, 78], 0.03, 0.4, 5); roll(x, 'bells', home + 0.1, [74, 78, 81], 0.09, 0.3, 4);
    x.add('sax', home, 69, 0.4, 4.5);
  },
  over(x) {
    const up = [0, 5, 2][x.sec], t = x.t;                         // rests on A minor seventh; D minor seventh in F; B minor seventh in D
    this.under = still();
    [[0.25, 48, 76], [0.85, 47, 74], [1.6, 45, 72]].forEach(([d, low, high], j) => {
      x.add('low', t + d, low - 12 + up, 0.26 - j * 0.02, j === 2 ? 2.5 : 1.2); x.add('bass', t + d, low + up, 0.26 - j * 0.02, j === 2 ? 2.5 : 1.2);
      x.add('lead', t + d, high + up, 0.32 - j * 0.03, j === 2 ? 4 : undefined);
    });
    for (const m of [57, 60, 64, 67]) x.add('bed', t + 1.5, m + up, 0.22, 5.5);
    roll(x, 'bells', t + 1.62, [57, 64, 67].map(m => m + up), 0.05, 0.2, 4);
    if (x.sec >= 1) x.add('sax', t + 1.6, 52 + up, 0.26, 3.2);
  },
};

// ============================== Veranda ==============================
// Guitar, built in code (neither library of recordings has one). No drums.
// 1  fingerstyle: the tune on top, the thumb on the bass, two inner notes between
// 2  to A minor, the Spanish way: strummed chords falling to E, down-strokes and up-strokes
// 3  back in D, bossa nova: seventh chords plucked off the beat, an upright bass, a flute
//    holding the tune over the guitar
// Lost: the guitar comes down a minor chord, slowing, then lays the chord out one string at
// a time from the bass up.
const KV = (bed, high, a, b) => ({ root: bed[0] + 12, bed, high, phrases: [a, b] });
export const Veranda = {
  id: 'veranda', bpm: 108, amb: { level: 2.8 }, name: 'Veranda', collection: 'Late night', players: 'guitar, bass, flute', leadName: 'Classical guitar', leads: ['concertflute', 'epiano'], leadTrim: { concertflute: 0.65 }, leadIcon: 'guitar', loud: 0.1561, gain: 0.66, sectionAt: THIRDS, hall: { room: 0.82, damp: 0.5, wet: 0.24 }, most: 12,
  crown: { part: 'bells', vel: 0.16 },
  cast: { level: [1.4, 1.47], keys: [50, 48, 50], chord: [['strum']], rolled: 0.016, bass: [['bass', -12]], sing: [['lead']], ring: [['bells']], hold: [['flute', 28, 0.7]] },
  parts: {
    lead: { voice: 'guitar', len: 3 }, bass: { voice: 'guitar', vel: 0.8, len: 2.5, pan: -0.15, pulse: true }, arp: { voice: 'guitar', vel: 0.55, len: 1.6, pan: 0.25 },
    strum: { voice: 'guitar', vel: 0.4, len: 1.6, pan: 0.15, most: 24, pulse: true }, bells: { voice: 'guitar', vel: 0.7, len: 2.5, pan: 0.3 }, orn: { voice: 'guitar', vel: 0.7, len: 1, pan: 0.2 },
    flute: { ...wind('flute', 3), pan: 0.1 }, low: { ...UPRIGHT, vel: 0.5, len: 1.1, pulse: true }, bass2: { ...CPIZZ, vel: 0.7, len: 1, pulse: true },
  },
  sections: [
    [KV([50, 57, 62, 66, 69], [74, 78, 81], [69, 74, 78, 76], [78, 74, 69, 71]), KV([43, 50, 55, 59, 67], [74, 79, 83], [71, 74, 79, 78], [79, 74, 71, 69]),
      KV([47, 54, 59, 62, 66], [74, 78, 83], [71, 74, 78, 74], [78, 74, 71, 73]), KV([45, 52, 57, 61, 67], [73, 76, 79], [69, 73, 76, 79], [79, 76, 73, 71])],
    [KV([45, 52, 57, 60, 64], [72, 76, 81], [69, 72, 76, 72], [76, 72, 69, 71]), KV([43, 50, 55, 59, 67], [71, 74, 79], [67, 71, 74, 71], [74, 71, 67, 69]),
      KV([41, 48, 53, 57, 65], [72, 77, 81], [65, 69, 72, 69], [72, 69, 65, 67]), KV([40, 47, 52, 56, 64], [71, 76, 80], [64, 68, 71, 68], [71, 68, 65, 64])],
    [KV([50, 57, 61, 66, 69], [73, 78, 81], [69, 73, 74, 78], [78, 74, 73, 69]), KV([47, 54, 57, 63, 66], [75, 78, 81], [71, 75, 78, 81], [81, 78, 75, 71]),
      KV([52, 59, 62, 67, 71], [74, 79, 83], [71, 74, 76, 79], [79, 76, 74, 71]), KV([45, 52, 57, 61, 67], [73, 76, 79], [73, 76, 79, 81], [81, 79, 76, 73])],
  ],
  intro(x) { roll(x, 'lead', x.t, [50, 57, 62, 66, 69], 0.06, 0.3); },
  lead(x, note, held) { x.add('lead', x.t, note, 0.44); if (x.sec === 2) x.add('flute', x.t, note, 0.26, held); },
  stock(x) { x.add('bass', x.t, x.C.bed[0], 0.3); if (x.sec === 2) x.add('low', x.t, x.C.bed[0], 0.34); },
  answer(x, kind) {
    const B = x.C.bed;
    if (x.sec === 0) {
      if (kind !== 'stock') x.add('bass', x.t, B[0] + 12, 0.28);
      at(x, 0.25, w => x.add('arp', w, B[2], 0.24)); if (x.stage >= 1 || x.moves % 2 === 0) at(x, 0.5, w => x.add('arp', w, B[3], 0.24)); at(x, 0.75, w => x.add('arp', w, B[2], 0.2));
    } else if (x.sec === 1) {
      if (kind !== 'stock') x.add('bass', x.t, B[0] + 12, 0.28);
      roll(x, 'strum', x.t, B, 0.016, 0.26);
      at(x, 0.5, w => roll(x, 'strum', w, B.slice(1).reverse(), 0.012, 0.16));
    } else {
      if (kind !== 'stock') { x.add('low', x.t, B[0], 0.3); x.add('bass2', x.t, B[0] + 12, 0.3); }
      at(x, 0.25, w => roll(x, 'strum', w, B.slice(2), 0.004, 0.22)); at(x, 0.5, w => { x.add('low', w, B[1], 0.22); x.add('bass2', w, B[1] + 12, 0.2); });
      at(x, 0.75, w => roll(x, 'strum', w, B.slice(2), 0.004, 0.18));
    }
    at(x, 1, w => x.add('bass', w, B[0] + 12, 0.2));
  },
  home(x, tone) { x.add('bells', x.t, tone - 12, 0.3); x.add('bells', x.t + 0.08, tone, 0.26); },
  flip(x, tone) { x.add('orn', x.t, x.C.high[1], 0.2, 0.3); x.add('orn', x.t + 0.06, tone, 0.26); },
  invalid(x) { x.add('bass', x.t, x.C.bed[0], 0.3, 0.1); },
  win(x) {
    const t = x.t, home = t + 1.25, A7 = [45, 52, 57, 61, 67];
    roll(x, 'strum', t, A7, 0.014, 0.3); roll(x, 'strum', t + 0.18, A7.slice(1).reverse(), 0.012, 0.22); roll(x, 'strum', t + 0.36, A7, 0.014, 0.32);
    roll(x, 'lead', t + 0.6, [62, 64, 66, 67, 69, 71, 73, 74], 0.065, j => 0.3 + j * 0.012, 0.6);
    roll(x, 'lead', home, [50, 57, 62, 66, 69, 73, 76], 0.05, 0.36, 5);
    x.add('low', home, 38, 0.36, 3); x.add('bass2', home, 50, 0.34, 3); x.add('flute', home, 78, 0.26, 4);
  },
  over(x) {
    const minor = x.sec === 1;                                    // rests on B minor seventh, or on A minor in the Spanish section
    const end = fall(x, 'lead', minor ? [76, 74, 72, 69] : [78, 74, 71, 66], { vel: 0.34, len: 3.5 });
    x.add('bass', end, minor ? 45 : 47, 0.3, 4);
    roll(x, 'arp', end + 0.5, minor ? [52, 57, 60, 64] : [54, 57, 62, 66], 0.2, j => 0.24 - j * 0.02, 3.5);
    if (x.sec === 2) x.add('flute', end, 66, 0.2, 3);
  },
};
