// Quiet rooms: Parlour.
import { roll, pad, still, THIRDS, at, fall, voices, fills, HARP, CPIZZ, SECTION, SINGING } from './shared.js';

// ============================== Parlour ==============================
// 1  soft piano over low strings, a harp on the stock and the cards going home
// 2  to G: a cello sings the tune two octaves under the piano, the harp runs between the notes
// 3  back in D: violins and cello hold the tune around the piano, the piano doubles it
//    above, full strings, a glass armonica when a card goes home
// Lost: the piano comes down a minor chord, slowing, over quiet strings; the harp's lowest
// string, then one high note.
const SCALE_UP = [57, 59, 61, 62, 64, 66, 67, 69, 71, 73, 74, 76, 78, 79, 81, 83, 85, 86];   // D major, for a harp run
export const Parlour = {
  id: 'parlour', bpm: 104, amb: { level: 0.9 }, name: 'Parlour', collection: 'Quiet rooms', players: 'piano, harp, strings', leadName: 'Soft piano', leads: ['harp', 'guitar'], leadTrim: { harp: 0.52, guitar: 0.74 }, leadIcon: 'piano', loud: 0.2155, gain: 0.69, sectionAt: THIRDS, hall: { room: 0.86, damp: 0.5, wet: 0.3 }, most: 12,
  crown: { part: 'bells', vel: 0.14 },
  cast: { level: [1.08, 1.36], keys: [50, 55, 50], chord: [['bed']], bass: [['low', -12], ['bass', 0]], sing: [['lead']], ring: [['bells']], hold: [['line', 12, 0.9], ['glass', 31, 0.6]] },
  parts: {
    lead: { voice: 'piano', len: 2.6 }, top: { voice: 'piano', vel: 0.5, len: 2.2, pan: 0.2 }, orn: { voice: 'piano', vel: 0.8, len: 1.6, pan: 0.25 },
    line: { ...SINGING, vel: 1.3, pan: -0.15 }, bed: { ...SECTION, len: 7, most: 14 },
    bass: { ...CPIZZ, len: 1.8, pan: -0.2 }, low: { ...HARP, vel: 0.7, len: 4, pan: -0.25 },
    bells: { ...HARP, vel: 0.8, len: 3, pan: 0.25, most: 32 }, glass: { voice: 'glass', vel: 0.5, len: 4, pan: 0.1 },
  },
  sections: [
    [   // D, B minor, G, A
      { root: 50, bed: [50, 57, 62, 66], high: [78, 81, 86], phrases: [[66, 69, 74, 71], [74, 71, 69, 66]] },
      { root: 47, bed: [47, 54, 59, 62], high: [78, 83, 86], phrases: [[71, 74, 78, 74], [66, 71, 74, 71]] },
      { root: 55, bed: [55, 59, 62, 67], high: [79, 83, 86], phrases: [[67, 71, 74, 71], [74, 71, 67, 69]] },
      { root: 57, bed: [52, 57, 61, 64], high: [76, 81, 85], phrases: [[69, 73, 76, 73], [76, 73, 69, 64]] },
    ],
    [   // G, E minor, C, D7
      { root: 55, bed: [55, 59, 62, 67], high: [79, 83, 86], phrases: [[71, 74, 79, 78], [79, 74, 71, 74]] },
      { root: 52, bed: [52, 55, 59, 64], high: [76, 79, 83], phrases: [[76, 79, 83, 79], [71, 76, 79, 76]] },
      { root: 48, bed: [48, 55, 60, 64], high: [76, 79, 84], phrases: [[72, 76, 79, 76], [79, 76, 72, 74]] },
      { root: 50, bed: [50, 57, 60, 66], high: [78, 81, 84], phrases: [[74, 78, 81, 78], [81, 78, 74, 72]] },
    ],
    [   // D, G, B minor, A7
      { root: 50, bed: [50, 57, 62, 66], high: [78, 81, 86], phrases: [[78, 81, 86, 85], [81, 78, 74, 76]] },
      { root: 55, bed: [55, 59, 62, 67], high: [79, 83, 86], phrases: [[79, 83, 86, 83], [83, 79, 74, 76]] },
      { root: 47, bed: [47, 54, 59, 62], high: [78, 83, 86], phrases: [[78, 83, 86, 83], [83, 78, 74, 78]] },
      { root: 57, bed: [52, 57, 61, 67], high: [76, 81, 85], phrases: [[76, 81, 85, 81], [85, 81, 76, 79]] },
    ],
  ],
  state: () => ({ under: still() }),
  pads(x) { pad(x, this.under, 'bed', voices(x, x.C.bed), x.sec === 2 ? 0.3 : 0.24); },
  intro(x) { pad(x, this.under, 'bed', [50, 57], 0.2); roll(x, 'lead', x.t, [62, 66, 69, 74], 0.11, 0.3, 3); },
  lead(x, note, held) {
    x.add('lead', x.t, note, 0.42);
    if (x.sec === 1) x.add('line', x.t, note - 24, 0.32, held);
    if (x.sec === 2) { x.add('line', x.t, note - 12, 0.28, held); x.add('line', x.t, note - 24, 0.26, held); x.add('top', x.t + 0.02, note + 12 > 93 ? note : note + 12, 0.2); }
  },
  change(x) { this.pads(x); },
  stock(x) { x.add('low', x.t, x.C.root - 12, 0.3); x.add('bells', x.t + 0.16, x.C.bed[1], 0.22); x.add('bells', x.t + 0.32, x.C.bed[2], 0.2); },
  answer(x, kind) {
    this.pads(x);
    const C = x.C;
    if (x.sec === 0) { if (kind === 'place' && (x.stage >= 1 || x.moves % 2 === 0)) at(x, 0.5, w => x.add('bells', w, C.high[x.moves % 3] - 12, 0.15)); return; }
    [C.bed[1] + 12, C.bed[2] + 12, C.bed[3] + 12].slice(0, fills(x)).forEach((m, j, all) => at(x, (j + 1) / (all.length + 1), w => x.add('bells', w, m, 0.15)));
  },
  home(x, tone) { x.add('bells', x.t, tone - 12, 0.3); x.add('bells', x.t + 0.09, tone, 0.24); if (x.sec === 2) x.add('glass', x.t, x.C.bed[2] + 12, 0.2); },
  flip(x, tone) { x.add('orn', x.t, tone, 0.2); x.add('orn', x.t + 0.07, x.C.high[1], 0.2); },
  invalid(x) { x.add('lead', x.t, x.C.root - 12, 0.3, 0.16); },
  win(x) {
    const t = x.t, home = t + 1.45;
    for (const b of this.under.notes) b.dur = Math.min(b.dur, t - b.t + 1.5);
    x.add('low', t, 45, 0.34); x.add('bass', t, 57, 0.3); for (const m of [52, 57, 61, 67]) x.add('bed', t, m, 0.26, 2.6);     // the dominant
    roll(x, 'lead', t + 0.05, [61, 64, 67, 69], 0.05, 0.26, 2);
    roll(x, 'bells', t + 0.55, SCALE_UP, 0.045, j => 0.14 + j * 0.008, 2.5);
    roll(x, 'lead', home, [38, 50, 57, 62, 66, 69, 74], 0.03, 0.3, 6);
    for (const m of [38, 50, 57, 62, 66, 74]) x.add('bed', home, m, 0.26, 7);
    x.add('line', home, 62, 0.26, 6); x.add('bass', home, 50, 0.34, 3);
    x.add('bells', home + 0.1, 86, 0.3, 5); x.add('bells', home + 0.3, 90, 0.22, 4);
    x.add('glass', home + 0.2, 81, 0.2, 6); x.add('glass', home + 0.2, 86, 0.14, 6);
  },
  over(x) {
    const up = x.sec === 1 ? 5 : 0;                              // rests on B minor, or E minor in the middle section
    this.under = still();
    for (const m of [47, 54, 59, 62]) x.add('bed', x.t + 0.15, m + up, 0.22, 6.5);
    const end = fall(x, 'lead', [78, 74, 71, 66].map(m => m + up), { vel: 0.32, len: 4 });
    x.add('low', end, 35 + up, 0.26); x.add('bass', end, 47 + up, 0.24); x.add('lead', end + 0.02, 54 + up, 0.2, 4);
    x.add('bells', end + 1.2, 83 + up, 0.14);
  },
};
