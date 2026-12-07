// Far places: Bronze. Built in code.
import { roll, THIRDS, at } from './shared.js';

// ============================== Bronze ==============================
// Bronze bars, kettles and gongs in a five-note tuning that sits between the piano's notes.
// 1  the bars carry the tune, slowly; a deep bar an octave under marks each phrase, a
//    hanging gong the stock
// 2  a bamboo flute holds the tune over the bars; a smaller bar doubles it faster above
// 3  everything: the deep bar follows the tune, kettles fill between the notes
// The great gong sounds when the lines come round, and at the win.
// Lost: the bars step down, slowing, to a note that is not the home note; the hanging
// gong sounds once under them, and a single kettle far above.
const CENTS = [0, 231, 474, 717, 955];
const bronze = d => 146.83 * Math.pow(2, Math.floor(d / 5) + CENTS[((d % 5) + 5) % 5] / 1200);
const BR = (a, b) => ({ root: a[3] % 5, high: [a[0] + 5, a[2] + 5, a[3] + 5], phrases: [a, b] });
const LINES = {
  a1: BR([6, 5, 6, 4], [6, 7, 6, 4]), a2: BR([6, 5, 4, 3], [5, 6, 4, 3]), b1: BR([7, 8, 9, 8], [9, 8, 7, 8]), b2: BR([7, 6, 5, 6], [5, 6, 7, 6]),
  c1: BR([8, 9, 10, 9], [10, 9, 8, 9]), c2: BR([8, 7, 6, 7], [6, 7, 8, 7]), d1: BR([9, 8, 7, 6], [8, 9, 7, 6]), d2: BR([5, 6, 4, 5], [6, 5, 4, 5]),
};
const GREAT = { hz: 65 };
export const Bronze = {
  id: 'bronze', name: 'Bronze', collection: 'Far places', players: 'bronze bars, gongs, flute', leadName: 'Bronze bars', loud: 0.2348, gain: 0.28, hz: bronze, sectionAt: THIRDS, hall: { room: 0.9, damp: 0.4, wet: 0.34 },
  parts: {
    lead: { voice: 'bar', len: 3 }, peking: { voice: 'bar', vel: 0.45, len: 1.2, pan: 0.3, most: 12 }, deep: { voice: 'bar', vel: 0.9, len: 6, pan: -0.2, solo: true },
    flute: { voice: 'shakuhachi', vel: 0.8, pan: 0.1 },
    bass: { voice: 'gong', vel: 0.8, len: 5, pan: -0.15, solo: true, fade: 0.4 }, big: { voice: 'gong', len: 9, solo: true, fade: 0.6 },
    bells: { voice: 'kettle', len: 2, pan: 0.25, most: 10 }, orn: { voice: 'kettle', vel: 0.6, len: 1, pan: -0.25 },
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
  over(x) {
    let when = x.t + 0.2, gap = 0.55;
    for (const [j, d] of [9, 8, 6].entries()) { x.add('lead', when, d, 0.34 - j * 0.03, 4); when += gap; gap *= 1.35; }
    const end = when - gap / 1.35;
    x.add('bass', end, 1, 0.3, 6); x.add('deep', end + 0.05, 1, 0.3, 6);
    x.add('bells', end + 1.3, 11, 0.16, 3);
  },
};
