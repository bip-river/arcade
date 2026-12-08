// Roots: Barn Dance and Harbour.
import { roll, below, THIRDS, at, fall, fills, rec, hit, UPRIGHT, CPIZZ, SECTION, FIDDLE, K } from './shared.js';

// ============================== Barn Dance ==============================
// 1  a banjo leads and rolls; upright bass on root and fifth, a mandolin chops off the beat
// 2  to E minor: a fiddle (a real one) takes the tune, held and singing, over the banjo's
//    rolls; a guitar strums on the beat
// 3  back in G: banjo and fiddle together, guitar, mandolin, everyone in
// Lost: the bass walks down three steps to the minor, the fiddle comes down with it and
// holds, the guitar strums once, slowly, and the banjo has two last notes.
const G_SCALE = [55, 57, 59, 60, 62, 64, 66];
const BD = {
  G: (a, b) => ({ root: 43, fifth: 38, inner: [62, 59, 67], chop: [71, 74, 79], strum: [55, 59, 62, 67, 71], high: [71, 74, 79], phrases: [a, b] }),
  C: (a, b) => ({ root: 36, fifth: 43, inner: [64, 60, 67], chop: [72, 76, 79], strum: [48, 55, 60, 64, 67], high: [72, 76, 79], phrases: [a, b] }),
  D: (a, b) => ({ root: 38, fifth: 45, inner: [66, 62, 69], chop: [74, 78, 81], strum: [50, 57, 62, 66, 69], high: [69, 74, 78], phrases: [a, b] }),
  Em: (a, b) => ({ root: 40, fifth: 47, inner: [64, 59, 67], chop: [71, 76, 79], strum: [52, 59, 64, 67, 71], high: [71, 76, 79], phrases: [a, b] }),
};
export const BarnDance = {
  id: 'barndance', bpm: 126, amb: { level: 3.6, hold: null, arp: 'roll', arpNotes: 'inner', low: 'bass' }, name: 'Barn Dance', collection: 'Roots', players: 'banjo, fiddle, mandolin', leadName: 'Banjo', leads: ['fiddle', 'mandolin'], leadTrim: { fiddle: 0.45 }, leadIcon: 'banjo', loud: 0.0989, gain: 1.45, sectionAt: THIRDS, hall: { room: 0.8, damp: 0.55, wet: 0.2 }, most: 12,
  crown: { part: 'roll', vel: 0.2 },
  cast: { level: [1, 1.5], keys: [55, 55, 55], chord: [['strum']], rolled: 0.014, bass: [['bass', -12], ['bass2', 0]], sing: [['lead']], ring: [['bells']], hold: [['fiddle', 12, 1], ['fiddle', 19, 0.9]] },
  parts: {
    lead: { voice: 'banjo', vel: 1.8, len: 1.4 }, roll: { voice: 'banjo', vel: 0.7, len: 0.8, pan: 0.15 }, orn: { voice: 'banjo', vel: 1.0, len: 0.6 },
    fiddle: { ...FIDDLE, pan: -0.25 }, strum: { voice: 'guitar', vel: 0.22, len: 1.3, pan: 0.2, most: 16, pulse: true },
    bass: { ...UPRIGHT, vel: 0.55, len: 1.0, pan: -0.1, pulse: true }, bass2: { ...CPIZZ, vel: 0.75, len: 0.9, pan: -0.1, pulse: true },
    chop: { voice: 'chop', len: 0.12, pan: 0.3 }, bells: { voice: 'mandolin', vel: 0.7, len: 0.5, pan: 0.3, most: 24 },
  },
  sections: [
    [BD.G([67, 71, 74, 71], [74, 71, 67, 64]), BD.C([72, 76, 79, 76], [67, 72, 76, 72]), BD.G([74, 71, 67, 71], [67, 64, 62, 67]), BD.D([74, 78, 81, 78], [69, 66, 62, 66])],
    [BD.Em([71, 76, 79, 76], [79, 76, 71, 74]), BD.C([72, 76, 79, 76], [79, 76, 72, 74]), BD.G([71, 74, 79, 74], [79, 74, 71, 74]), BD.D([69, 74, 78, 74], [78, 74, 69, 72])],
    [BD.G([74, 71, 67, 71], [67, 71, 74, 79]), BD.C([76, 72, 67, 72], [72, 76, 79, 76]), BD.G([67, 71, 74, 79], [79, 74, 71, 67]), BD.D([78, 74, 69, 74], [74, 78, 81, 78])],
  ],
  state: () => ({ n: 0 }),
  boom(x, when, m, vel, len) { x.add('bass', when, m, vel, len); x.add('bass2', when, m + 12, vel, len); },       // the bass, and an octave up where a phone can sound it
  intro(x) { roll(x, 'lead', x.t, [55, 59, 62, 67], 0.1, 0.3); roll(x, 'strum', x.t + 0.5, [55, 59, 62, 67, 71], 0.012, 0.2); },
  lead(x, note, held) {
    if (x.sec === 1) x.add('fiddle', x.t, note, 0.5, held);
    else { x.add('lead', x.t, note, 0.42); if (x.sec === 2) x.add('fiddle', x.t, note, 0.34, held); }
  },
  stock(x) { x.add('bass2', x.t, x.C.root + 12, 0.36); },
  answer(x, kind) {
    const C = x.C, n = this.n++;
    if (kind !== 'stock') this.boom(x, x.t, n % 2 ? C.fifth : C.root, 0.32);
    if (x.sec >= 1) roll(x, 'strum', x.t, C.strum, 0.012, 0.2);
    at(x, 0.25, w => x.add('roll', w, C.inner[n % 3], 0.3));
    if (x.moves >= 3) at(x, 0.5, w => roll(x, 'chop', w, C.chop, 0.006, 0.3));
    if (x.sec >= 1 || x.homes >= 1 || x.stage >= 1) at(x, 0.75, w => x.add('roll', w, x.sec === 1 ? C.inner[(n + 1) % 3] : 67, 0.26));
    at(x, 1, w => this.boom(x, w, n % 2 ? C.root : C.fifth, 0.24)); at(x, 1.5, w => roll(x, 'chop', w, C.chop, 0.006, 0.2));
  },
  home(x, tone) { const under = below(tone, x.C.chop); for (let j = 0; j < 7; j++) { x.add('bells', x.t + j * 0.055, tone, 0.3 - j * 0.015); if (j % 2 === 0) x.add('bells', x.t + j * 0.055, under, 0.18); } },
  flip(x, tone) { x.add('orn', x.t, below(tone - 12, G_SCALE), 0.2, 0.2); x.add('orn', x.t + 0.06, tone - 12, 0.28); },      // a hammer-on
  invalid(x) { x.add('bass', x.t, x.C.root, 0.3, 0.1); x.add('bass2', x.t, x.C.root + 12, 0.3, 0.1); },
  win(x) {
    const t = x.t, home = t + 0.75;
    this.boom(x, t, 38, 0.34); roll(x, 'lead', t, [55, 57, 59, 62, 64, 67, 71, 74], 0.085, j => 0.3 + j * 0.01, 0.6);
    x.add('fiddle', t, 66, 0.3, 0.7); x.add('fiddle', t, 62, 0.26, 0.7);
    this.boom(x, home, 43, 0.4); roll(x, 'lead', home, [55, 62, 67, 71, 74, 79], 0.035, 0.34, 2.5); roll(x, 'strum', home, [55, 59, 62, 67, 71], 0.014, 0.3, 3);
    x.add('fiddle', home, 67, 0.36, 2.6); x.add('fiddle', home, 74, 0.3, 2.6);
    for (let j = 0; j < 20; j++) { x.add('bells', home + j * 0.055, 79, 0.28 - j * 0.008); if (j % 2 === 0) x.add('bells', home + j * 0.055, 74, 0.2 - j * 0.006); }
    this.boom(x, home + 1.3, 38, 0.3); roll(x, 'chop', home + 1.55, [71, 74, 79], 0.006, 0.3);
    this.boom(x, home + 1.8, 43, 0.36); roll(x, 'lead', home + 1.8, [55, 62, 67, 71], 0.02, 0.3, 2.5); roll(x, 'strum', home + 1.8, [55, 59, 62, 67, 71], 0.014, 0.26, 3);
  },
  over(x) {
    const t = x.t, steps = [[0.25, 43, 71, 0.65], [0.85, 42, 69, 0.8], [1.6, 40, 64, 3.2]];
    steps.forEach(([d, low, high, len], j) => { this.boom(x, t + d, low, 0.3 - j * 0.02, j === 2 ? 2.5 : undefined); x.add('fiddle', t + d, high, 0.32 - j * 0.04, len); });
    roll(x, 'strum', t + 1.6, [52, 59, 64, 67, 71], 0.035, 0.2, 3);
    x.add('roll', t + 2.5, 64, 0.2); x.add('roll', t + 3.2, 59, 0.15, 1.6);
  },
};

// ============================== Harbour ==============================
// A folk harp, a whistle, a fiddle and a hand drum, over a drone that does not move.
// 1  the harp alone carries the tune over the drone
// 2  to the minor: the whistle takes the tune, held; the harp runs under it, the drum comes in softly
// 3  back home: fiddle and whistle together, harp, drum on and off the beat
// Lost: the drone stays. The harp comes down over it, slowing, to rest on a note that is
// not the drone's; later in the game the whistle holds that note with it.
const FOLKHARP = rec('folkharp', { release: 0.4, level: 1.4 });
const WHISTLE = rec('recorder', { attack: 0.04, release: 0.25, level: 1.2, soften: 3000 });      // an alto recorder, standing in for a whistle
// The hand drum's two strokes. (As auditioned and approved: the open stroke of the large
// drum, and a muted tap on the small one.)
const OPEN = { which: 0 }, TAP = { which: 1 };
export const Harbour = {
  id: 'harbour', bpm: 112, touch: { part: 'bells' }, amb: { hold: 'drone' }, name: 'Harbour', collection: 'Roots', players: 'harp, whistle, fiddle', leadName: 'Folk harp', leads: ['whistle', 'fiddle'], leadTrim: { whistle: 0.48, fiddle: 0.54 }, leadIcon: 'harp', loud: 0.1015, gain: 1.13, sectionAt: THIRDS, hall: { room: 0.84, damp: 0.5, wet: 0.26 }, most: 12,
  crown: { part: 'arp', vel: 0.2 },
  cast: { level: [1.1, 1.28], keys: [50, 55, 50], chord: [['drone'], ['arp']], rolled: 0.05, bass: [['bass', -12]], sing: [['lead']], ring: [['bells']], hold: [['fiddle', 12, 1], ['whistle', 24, 0.8]] },
  parts: {
    lead: { ...FOLKHARP, len: 3 }, arp: { ...FOLKHARP, vel: 0.6, len: 2, pan: 0.25, most: 18 }, bass: { ...FOLKHARP, vel: 0.9, len: 3.5, pan: -0.2 },
    whistle: { ...WHISTLE, pan: 0.15 }, fiddle: { ...FIDDLE, pan: -0.25 },
    drone: { ...SECTION, vel: 0.6, len: 7 }, drum: { ...hit('framedrum', { level: 0.9 }), len: 2, pan: -0.05, pulse: true },
    bells: { ...FOLKHARP, vel: 0.8, len: 2.5, pan: 0.25 }, orn: { ...WHISTLE, vel: 0.7, len: 0.16, pan: 0.2 },
  },
  sections: [
    [K(50, [50, 57, 62, 66], [74, 78, 81], [69, 74, 78, 76], [78, 74, 69, 71]), K(48, [48, 55, 60, 64], [72, 76, 79], [67, 72, 76, 72], [76, 72, 67, 69]),
      K(55, [55, 59, 62, 67], [74, 79, 83], [67, 71, 74, 71], [74, 71, 67, 69]), K(50, [50, 57, 62, 66], [74, 78, 81], [66, 69, 74, 69], [74, 69, 66, 64])],
    [K(52, [52, 59, 64, 67], [76, 79, 83], [71, 76, 79, 76], [79, 76, 71, 74]), K(50, [50, 57, 62, 66], [74, 78, 81], [69, 74, 78, 74], [78, 74, 69, 73]),
      K(57, [57, 61, 64, 69], [73, 76, 81], [69, 73, 76, 73], [76, 73, 69, 71]), K(52, [52, 59, 64, 67], [76, 79, 83], [67, 71, 76, 74], [76, 71, 67, 69])],
    [K(50, [50, 57, 62, 66], [74, 78, 81], [74, 78, 81, 78], [81, 78, 74, 76]), K(55, [55, 59, 62, 67], [74, 79, 83], [74, 79, 83, 79], [83, 79, 74, 78]),
      K(57, [57, 61, 64, 69], [73, 76, 81], [73, 76, 81, 76], [81, 76, 73, 76]), K(50, [50, 57, 62, 66], [74, 78, 81], [78, 74, 69, 74], [74, 78, 81, 86])],
  ],
  state: () => ({ held: [], humSec: -1, until: 0 }),
  hum(x) {                                             // the drone: two notes, renewed while the player plays
    if (this.humSec === x.sec && x.t < this.until - 2.5) return;
    for (const b of this.held) b.dur = Math.min(b.dur, x.t - b.t + 1.7);
    this.held = (x.sec === 1 ? [52, 59] : [50, 57]).map(m => x.add('drone', x.t, m, 0.3));
    this.humSec = x.sec; this.until = x.t + 7;
  },
  intro(x) { this.hum(x); roll(x, 'lead', x.t + 0.2, [50, 57, 62, 66, 69], 0.1, 0.3); },
  lead(x, note, held) {
    if (x.sec === 0) x.add('lead', x.t, note, 0.44);
    else if (x.sec === 1) { x.add('whistle', x.t, note, 0.46, held); x.add('lead', x.t, note - 12, 0.2); }
    else { x.add('fiddle', x.t, note - 12, 0.32, held); x.add('whistle', x.t, note, 0.34, held); x.add('lead', x.t, note - 12, 0.26); }
  },
  change(x) { this.hum(x); },
  stock(x) { x.add('bass', x.t, x.C.root - 12, 0.26); },
  answer(x, kind) {
    this.hum(x);
    const C = x.C, between = [C.bed[1] + 12, C.bed[2] + 12, C.bed[3] + 12];
    if (x.sec === 0) { if (kind === 'place' && (x.stage >= 1 || x.moves % 2 === 0)) at(x, 0.5, w => x.add('arp', w, between[1], 0.24)); return; }
    between.slice(0, fills(x)).forEach((m, j, all) => at(x, (j + 1) / (all.length + 1), w => x.add('arp', w, m, 0.24)));
    if (kind === 'stock') return;
    x.add('drum', x.t, x.sec === 2 ? TAP : OPEN, 0.3);
    if (x.sec === 2) at(x, 0.5, w => x.add('drum', w, OPEN, 0.2));
    at(x, 1, w => x.add('drum', w, OPEN, 0.16));
  },
  home(x, tone) { x.add('bells', x.t, tone - 12, 0.3); x.add('bells', x.t + 0.08, tone, 0.26); },
  flip(x, tone) { x.add('orn', x.t, x.C.high[1], 0.22); x.add('orn', x.t + 0.07, tone, 0.26, 0.22); },       // a quick grace note, as a whistle player cuts a note
  invalid(x) { x.add('drum', x.t, OPEN, 0.3); x.add('bass', x.t, x.C.root - 12, 0.26, 0.15); },
  win(x) {
    const t = x.t, home = t + 1.0;
    roll(x, 'arp', t, [62, 64, 66, 67, 69, 71, 73, 74, 76, 78, 79, 81, 83, 85, 86], 0.05, j => 0.2 + j * 0.01, 2);
    roll(x, 'whistle', t + 0.3, [74, 76, 78, 81], 0.14, 0.3, 0.16);
    for (const b of this.held) b.dur = Math.min(b.dur, home - b.t + 1.0);
    for (const m of [50, 57, 62]) x.add('drone', home, m, 0.34, 7);
    roll(x, 'lead', home, [50, 57, 62, 66, 69, 74, 78], 0.04, 0.34, 5);
    x.add('fiddle', home, 62, 0.34, 4.5); x.add('fiddle', home, 69, 0.3, 4.5); x.add('whistle', home, 74, 0.3, 4);
    x.add('drum', home, TAP, 0.4); x.add('bass', home, 38, 0.34, 5);
  },
  over(x) {
    const minor = x.sec === 1;                                    // the middle section's drone is on E
    this.held = []; this.until = 0; this.humSec = -1;
    for (const m of minor ? [52, 59] : [50, 57]) x.add('drone', x.t + 0.1, m, 0.28, 6.5);
    const end = fall(x, 'lead', minor ? [79, 76, 74, 71] : [78, 76, 74, 71], { vel: 0.34, len: 3.5 });
    x.add('bass', end, minor ? 40 : 47, 0.26);
    if (x.sec >= 1) { x.add('whistle', end + 0.05, 71, 0.2, 2.6); x.add('drum', end, TAP, 0.2); }
  },
};
