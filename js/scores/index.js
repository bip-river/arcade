// The Scores. Each is the one Jack approved by ear (tools/audition/scores.mjs made the
// recordings he heard); this is the same writing, with instruments named instead of held.
// So far: the three that need no recordings of real instruments. The other nine arrive
// with the recordings (see the handoff notes, "Build plan").
//
// A part names its instrument (voice, from core/voices.js) with its settings. `gain` sets
// the whole Score to the loudness of the recording Jack approved.
import { roll, below, pad, still, THIRDS } from '../core/score.js';

const at = (x, f, fn) => fn(x.t + f * x.G);          // a moment between this move and the next

// ============================== Arcade: Cabinet ==============================
// The voices of a 1980s game machine, kept soft. No hiss: the beat is a falling tone.
// 1  a pulse-wave lead over a bouncing bass
// 2  to A minor: held chords come in underneath, a second voice shadows the tune, an echo follows it
// 3  up a step to D: quick arpeggios between the notes, the lead held longer
const CH = (root, arp, high, a, b) => ({ root, arp, high, phrases: [a, b] });
const lead25 = { duty: 0.25, vib: 1 }, thin = { duty: 0.125 }, hollow = { duty: 0.5 };
const Cabinet = {
  id: 'cabinet', name: 'Cabinet', collection: 'Arcade', players: 'game-chip voices', gain: 2.68, sectionAt: THIRDS, hall: { room: 0.75, damp: 0.6, wet: 0.16 },
  parts: {
    lead: { voice: 'chip', opt: { ...lead25, tau: 0.8 }, vel: 1.3, len: 0.7 }, harm: { voice: 'chip', opt: hollow, vel: 0.5, len: 0.5, pan: -0.25 },
    echo: { voice: 'chip', opt: lead25, vel: 0.4, len: 0.3, pan: 0.4 }, arp: { voice: 'chip', opt: hollow, vel: 0.5, len: 0.11, pan: -0.35 },
    pad: { voice: 'chipPad', vel: 0.13, len: 3.2, most: 10 }, bass: { voice: 'chipBass', vel: 0.26, len: 0.45 }, sub: { voice: 'chipBass', vel: 0.14, len: 0.45 },
    thump: { voice: 'chipThump', vel: 0.4, len: 0.12 }, bells: { voice: 'chip', opt: thin, len: 0.2, pan: 0.2 }, orn: { voice: 'chip', opt: thin, vel: 0.7, len: 0.14, pan: -0.2 },
  },
  sections: [
    [CH(48, [60, 64, 67], [72, 76, 79], [72, 76, 79, 76], [79, 76, 72, 74]), CH(55, [59, 62, 67], [71, 74, 79], [71, 74, 79, 74], [79, 74, 71, 74]),
      CH(57, [60, 64, 69], [72, 76, 81], [72, 76, 81, 76], [81, 76, 72, 76]), CH(53, [60, 65, 69], [72, 77, 81], [72, 77, 81, 77], [81, 77, 72, 74])],
    [CH(57, [60, 64, 69], [72, 76, 81], [69, 72, 76, 72], [76, 72, 69, 71]), CH(53, [60, 65, 69], [72, 77, 81], [69, 72, 77, 72], [77, 72, 69, 72]),
      CH(50, [62, 65, 69], [74, 77, 81], [69, 74, 77, 74], [77, 74, 69, 72]), CH(52, [59, 64, 68], [71, 76, 80], [68, 71, 76, 71], [76, 71, 68, 71])],
    [CH(50, [62, 66, 69], [74, 78, 81], [74, 78, 81, 78], [81, 78, 74, 76]), CH(57, [61, 64, 69], [73, 76, 81], [73, 76, 81, 76], [81, 76, 73, 76]),
      CH(59, [62, 66, 71], [74, 78, 83], [74, 78, 83, 78], [83, 78, 74, 78]), CH(55, [62, 67, 71], [74, 79, 83], [74, 79, 83, 79], [83, 79, 74, 76])],
  ],
  state: () => ({ held: still() }),
  pads(x) { if (x.sec >= 1) pad(x, this.held, 'pad', x.C.arp, 0.3, 3.2); },
  intro(x) { roll(x, 'lead', x.t, [60, 64, 67, 72], 0.07, 0.3, 0.25); },
  lead(x, note, held) {
    x.add('lead', x.t, note, 0.42, x.sec === 2 ? 1.4 : undefined);
    if (x.sec >= 1) x.add('harm', x.t, below(note, x.C.arp), 0.26);
  },
  change(x) { this.pads(x); },
  stock(x) { x.add('sub', x.t, x.C.root - 12, 0.36); },
  answer(x, kind, note) {
    this.pads(x);
    const C = x.C;
    if (kind !== 'stock') { x.add('bass', x.t, C.root, 0.3); x.add('sub', x.t, C.root - 12, 0.3); }
    if (kind === 'place' && x.sec >= 1) at(x, 0.25, w => x.add('echo', w, note, 0.3));
    at(x, 0.5, w => {
      x.add('bass', w, C.root + 12, 0.22);
      if (x.moves >= 3) x.add('thump', w, 36, 0.3);
      if (x.sec === 2) roll(x, 'arp', w, C.arp, 0.045, 0.3);
    });
    at(x, 1, w => x.add('bass', w, C.root, 0.2)); at(x, 1.5, w => x.add('thump', w, 36, 0.2));
  },
  home(x, tone, rank) { const h = x.C.high, s = (rank - 1) % 3; roll(x, 'bells', x.t, [h[s] - 12, h[(s + 1) % 3] - 12, h[(s + 2) % 3] - 12, h[s]], 0.055, 0.3); },
  flip(x, tone) { x.add('orn', x.t, tone - 12, 0.26); x.add('orn', x.t + 0.06, tone, 0.26); },
  invalid(x) { x.add('sub', x.t, x.C.root - 12, 0.5, 0.08); x.add('sub', x.t + 0.11, x.C.root - 12, 0.44, 0.08); },
  win(x) {
    const t = x.t, home = t + 1.25;
    for (const b of this.held.notes) b.dur = Math.min(b.dur, t - b.t + 0.6);
    x.add('bass', t, 50, 0.34); roll(x, 'lead', t, [62, 66, 69, 74, 78, 81, 86], 0.07, 0.3, 0.2);
    x.add('bass', t + 0.6, 55, 0.3); roll(x, 'lead', t + 0.6, [67, 71, 74, 79], 0.06, 0.3, 0.2);
    x.add('bass', t + 0.9, 57, 0.3); roll(x, 'lead', t + 0.9, [69, 73, 76, 81], 0.06, 0.3, 0.2);
    x.add('bass', home, 50, 0.4, 2); x.add('sub', home, 38, 0.4, 2); x.add('thump', home, 36, 0.4);
    for (const m of [62, 66, 69]) x.add('pad', home, m, 0.34, 3.5);
    for (let j = 0; j < 28; j++) x.add('lead', home + j * 0.05, [74, 78, 81, 86][j % 4], 0.32 * Math.exp(-j / 14), 0.12);
  },
};

// ============================== Far places: Bronze ==============================
// Bronze bars, kettles and gongs in a five-note tuning that sits between the piano's notes.
// 1  the bars carry the tune, slowly; a deep bar an octave under marks each phrase, a
//    hanging gong the stock
// 2  a bamboo flute holds the tune over the bars; a smaller bar doubles it faster above
// 3  everything: the deep bar follows the tune, kettles fill between the notes
// The great gong sounds when the lines come round, and at the win.
const CENTS = [0, 231, 474, 717, 955];
const bronze = d => 146.83 * Math.pow(2, Math.floor(d / 5) + CENTS[((d % 5) + 5) % 5] / 1200);
const BR = (a, b) => ({ root: a[3] % 5, high: [a[0] + 5, a[2] + 5, a[3] + 5], phrases: [a, b] });
const LINES = {
  a1: BR([6, 5, 6, 4], [6, 7, 6, 4]), a2: BR([6, 5, 4, 3], [5, 6, 4, 3]), b1: BR([7, 8, 9, 8], [9, 8, 7, 8]), b2: BR([7, 6, 5, 6], [5, 6, 7, 6]),
  c1: BR([8, 9, 10, 9], [10, 9, 8, 9]), c2: BR([8, 7, 6, 7], [6, 7, 8, 7]), d1: BR([9, 8, 7, 6], [8, 9, 7, 6]), d2: BR([5, 6, 4, 5], [6, 5, 4, 5]),
};
const GREAT = { hz: 65 };
const Bronze = {
  id: 'bronze', name: 'Bronze', collection: 'Far places', players: 'bronze bars, gongs, flute', gain: 0.28, hz: bronze, sectionAt: THIRDS, hall: { room: 0.9, damp: 0.4, wet: 0.34 },
  parts: {
    lead: { voice: 'bar', len: 3 }, peking: { voice: 'bar', vel: 0.45, len: 1.2, pan: 0.3 }, deep: { voice: 'bar', vel: 0.9, len: 6, pan: -0.2, solo: true },
    flute: { voice: 'shakuhachi', vel: 0.8, pan: 0.1 },
    bass: { voice: 'gong', vel: 0.8, len: 5, pan: -0.15, solo: true, fade: 0.4 }, big: { voice: 'gong', len: 9, solo: true, fade: 0.6 },
    bells: { voice: 'kettle', len: 2, pan: 0.25 }, orn: { voice: 'kettle', vel: 0.6, len: 1, pan: -0.25 },
  },
  sections: [[LINES.a1, LINES.a2, LINES.d1, LINES.d2], [LINES.b1, LINES.b2, LINES.c1, LINES.c2], [LINES.c1, LINES.c2, LINES.d1, LINES.d2]],
  intro(x) { x.add('big', x.t, GREAT, 0.3); x.add('deep', x.t + 0.1, 0, 0.3); roll(x, 'bells', x.t + 0.3, [10, 11, 13], 0.14, 0.24); },
  lead(x, note, held) {
    x.add('lead', x.t, note, 0.42);
    if (x.sec >= 1) x.add('flute', x.t, note, 0.4, held);
    if (x.sec === 2) x.add('deep', x.t, note - 5, 0.22, 3);
  },
  change(x) { x.add('deep', x.t, x.C.root, 0.34); },
  stock(x) { if (x.wrapped) x.add('big', x.t, GREAT, 0.36); },
  answer(x, kind, note) {
    if (kind !== 'place' || x.sec === 0) return;
    at(x, 0.25, w => x.add('peking', w, note + 5, 0.3)); at(x, 0.5, w => x.add('peking', w, note + 5, 0.26));
    if (x.sec === 2) at(x, 0.75, w => x.add('orn', w, x.C.high[x.moves % 3], 0.24));
  },
  home(x, tone) { x.add('bells', x.t, tone - 5, 0.34); x.add('bells', x.t + 0.03, tone, 0.2); x.add('deep', x.t, tone - 10, 0.22, 3); },
  flip(x, tone) { x.add('orn', x.t, tone + 1, 0.22); x.add('orn', x.t + 0.07, tone, 0.24); },
  invalid(x) { x.add('lead', x.t, x.C.root + 5, 0.34, 0.09); },
  win(x) {
    const t = x.t, home = t + 0.95;
    roll(x, 'peking', t, [14, 13, 12, 11, 10, 9, 8, 7, 6, 5], 0.075, j => 0.3 + j * 0.02);
    x.add('big', home, GREAT, 0.42, 9); x.add('bass', home, 0, 0.3, 7); x.add('deep', home, 0, 0.4, 7);
    x.add('lead', home, 5, 0.4, 5); x.add('lead', home + 0.02, 10, 0.3, 5); x.add('bells', home + 0.04, 5, 0.3, 4); x.add('bells', home + 0.06, 10, 0.2, 4);
    x.add('flute', home + 0.1, 5, 0.34, 4.5);
  },
};

// ============================== Arcade: Neon ==============================
// Soft synthesizers in a wide space.
// 1  a bell-like lead with its own echo, over slow pads
// 2  a held voice joins the lead; plucked notes run between the moves, a low tone under them
// 3  the held voice takes the tune, the bells go up an octave, the plucked notes double
const KN = (bed, a, b) => ({ root: bed[0], bed, high: [bed[1] + 12, bed[2] + 12, bed[3] + 12], phrases: [a, b] });
const Neon = {
  id: 'neon', name: 'Neon', collection: 'Arcade', players: 'synthesizers', gain: 0.4, sectionAt: THIRDS, hall: { room: 0.93, damp: 0.4, wet: 0.42 },
  parts: {
    lead: { voice: 'epiano', vel: 1.3, len: 3 }, voice: { voice: 'synthLead', pan: 0.1 }, echo: { voice: 'epiano', vel: 0.5, len: 2, pan: 0.45 },
    pad: { voice: 'synthPad', len: 7, most: 14 }, pluck: { voice: 'synthPluck', vel: 1, len: 0.6, pan: -0.3 },
    bass: { voice: 'synthSub', vel: 0.7, len: 1.6, solo: true, fade: 0.15 }, deep: { voice: 'synthSub', vel: 0.35, len: 1.6, solo: true, fade: 0.15 },
    bells: { voice: 'epiano', vel: 0.7, len: 3, pan: 0.3 }, orn: { voice: 'synthPluck', vel: 0.7, len: 0.5, pan: 0.3 },
  },
  sections: [
    [KN([52, 59, 62, 66], [67, 71, 74, 76], [76, 71, 67, 69]), KN([48, 55, 59, 64], [67, 72, 76, 74], [76, 72, 67, 71]), KN([55, 59, 62, 67], [67, 71, 74, 79], [79, 74, 71, 69]), KN([50, 57, 62, 66], [66, 69, 74, 78], [78, 74, 69, 71])],
    [KN([57, 60, 64, 67], [69, 72, 76, 79], [79, 76, 72, 71]), KN([53, 57, 60, 64], [69, 72, 77, 76], [77, 72, 69, 67]), KN([48, 55, 60, 64], [67, 72, 76, 79], [79, 76, 72, 74]), KN([55, 59, 62, 67], [67, 71, 74, 79], [79, 74, 71, 72])],
    [KN([48, 55, 59, 64], [72, 76, 79, 83], [83, 79, 76, 74]), KN([50, 57, 62, 66], [74, 78, 81, 78], [81, 78, 74, 76]), KN([52, 59, 64, 67], [76, 79, 83, 79], [83, 79, 76, 74]), KN([55, 62, 67, 71], [74, 79, 83, 86], [86, 83, 79, 78])],
  ],
  state: () => ({ under: still() }),
  pads(x) { pad(x, this.under, 'pad', x.C.bed.slice(0, x.sec === 2 ? 4 : x.sec || x.moves >= 3 ? 3 : 2), 0.3); },
  intro(x) { pad(x, this.under, 'pad', [52, 59], 0.3); roll(x, 'lead', x.t + 0.3, [64, 71, 74], 0.25, 0.26); },
  lead(x, note, held) {
    if (x.sec === 2) { x.add('voice', x.t, note, 0.42, held); x.add('lead', x.t, note + 12, 0.2); }
    else { x.add('lead', x.t, note, 0.42); if (x.sec === 1) x.add('voice', x.t, note, 0.28, held); }
  },
  change(x) { this.pads(x); },
  stock(x) { x.add('deep', x.t, x.C.root - 12, 0.36); },
  answer(x, kind, note) {
    this.pads(x);
    const G = x.G, C = x.C;
    if (x.sec === 0) { if (kind === 'place') at(x, 0.5, w => x.add('echo', w, note, 0.3)); return; }
    if (kind !== 'stock') { x.add('bass', x.t, C.root, 0.3); x.add('deep', x.t, C.root - 12, 0.3); }
    [0.25, 0.5, 0.75].forEach((f, j) => at(x, f, w => { x.add('pluck', w, C.high[j], 0.26); if (x.sec === 2) x.add('pluck', w + G / 8, C.high[(j + 1) % 3] + (j === 2 ? 12 : 0), 0.18); }));
    if (x.sec === 2) at(x, 0.5, w => x.add('bass', w, C.root, 0.2));
  },
  home(x, tone) { x.add('bells', x.t, tone, 0.34); x.add('bells', x.t + 0.1, tone + 12 > 95 ? tone : tone + 12, 0.2); },
  flip(x) { x.add('orn', x.t, x.C.high[1] + 12, 0.24); x.add('orn', x.t + 0.07, x.C.high[2] + 12, 0.24); },
  invalid(x) { x.add('deep', x.t, x.C.root - 12, 0.4, 0.15); },
  win(x) {
    const t = x.t, home = t + 1.4;
    for (const b of this.under.notes) b.dur = Math.min(b.dur, t - b.t + 1.0);
    for (const m of [48, 55, 60, 64]) x.add('pad', t, m, 0.3, 1.6); roll(x, 'pluck', t, [60, 64, 67, 72, 76, 79], 0.09, 0.26);
    for (const m of [50, 57, 62, 66]) x.add('pad', t + 0.7, m, 0.3, 1.6); roll(x, 'pluck', t + 0.7, [62, 66, 69, 74, 78, 81], 0.09, 0.26);
    for (const m of [43, 55, 59, 62, 67, 71]) x.add('pad', home, m, 0.32, 8);
    x.add('voice', home, 74, 0.36, 5); x.add('voice', home, 67, 0.26, 5); x.add('bass', home, 55, 0.4, 3); x.add('deep', home, 43, 0.4, 3);
    roll(x, 'bells', home + 0.2, [91, 86, 83, 79, 74, 71], 0.17, j => 0.3 - j * 0.02, 4);
  },
};

export const SCORES = { cabinet: Cabinet, neon: Neon, bronze: Bronze };
