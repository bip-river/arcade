// DRAFTS (2026-12-11), not in the app's list of Scores: three directions for another Klondike
// Score. Jack: "One that really tugs at the heart strings. Evokes a mix of emotions like
// longing, sadness, yearning, regret, hope, relief, love, and joy."
//
// What the three share (the feelings are laid along the game, which already has their shape):
//   - first third, a minor key: longing and sadness. A bass line that steps down, a tune
//     that leaps up and falls back, and a last chord that leans without resolving.
//   - second third, the relative major: regret turning to hope. The same shapes, rising.
//   - last third, the major key on the first third's own home note: relief, love, joy.
//   - the player is the conductor: every card plays one note of the tune, the chord moves on
//     only if a card has moved, and the band thins when the player stops to think.
//   - a card home is a small relief every time: a harp runs up the chord.
//   - no voices while playing. A real choir (VocalSet) sings only under the two endings.
//   - a won game ends on the chord a fourth up, its minor (the ache inside the joy), then home.
//     A lost game ends tenderly and unresolved: a finished piece, not a failure.
import { roll, still, THIRDS, hz } from '../../../js/core/score.js';
import { rec, hit, SECTION, HARP, HORN } from '../../../js/scores/shared.js';

const H = (root, bed, high, sing, a, b) => ({ root, bed, high, sing, phrases: [a, b] });
const CHOIR = { choir: { ...rec('choir', { attack: 0.9, release: 1.6, level: 1.8, soften: 3600 }), vel: 0.5, len: 7, pan: -0.05, most: 8 },
  choirah: { ...rec('choir ah', { attack: 0.8, release: 2, level: 1.6, soften: 3800 }), vel: 0.5, len: 8, pan: 0.05, most: 12 } };
const COMMON = {
  bed: { ...SECTION, vel: 1.3, len: 8, most: 12 },
  harp: { ...HARP, len: 2.2, pan: 0.2, most: 10 },
  bells: { ...rec('glock', { release: 0.3, level: 0.5, soften: 4200 }), len: 2, pan: 0.25, most: 8 },
  timp: { ...rec('timpani', { release: 0.5, level: 1.2 }), len: 3, most: 6 },
  cymbal: { ...hit('cymbal', { level: 0.5, release: 1.5 }), len: 6, most: 2, pan: 0.2 },
  ...CHOIR,
};

// A line played legato on a bowed or blown instrument: each note slides in from the last.
function line(add, part, t0, u, notes, vel) {
  let t = t0, prev = null;
  notes.forEach(([m, d], j) => {
    const last = j === notes.length - 1, len = d * u + (last ? 1.2 : 0.4);
    if (prev == null) add(part, t, m, vel, len); else add(part, t, { hz: hz(m), glide: Math.max(-4, Math.min(4, prev - m)), from: 0.25 }, vel * 0.95, len);
    prev = m; t += d * u;
  });
  return t;
}

const base = {
  game: 'klondike', collection: 'Klondike', sectionAt: THIRDS, onBar: 0, most: 14, rest: 120, drop: 45,
  amb: { level: 1, hold: 'bed', notes: 'bed', arp: null, low: null, holdVel: 0.16 },
  crown: { part: 'bells', vel: 0.1, top: 93 },
  state: () => ({ under: still(), n: 0, koi: 0, lastMove: -9, barIn: 0, homed: -9 }),
  waits() { return true; },
  // The band, a bar at a time. It thins when the player stops (two bars without a card),
  // and after `drop` seconds only the strings breathe.
  groove(g) {
    if (g.ended) return;
    this.barIn = g.fresh ? 0 : this.barIn + 1;
    const quiet = g.t0 - this.lastMove;
    this.band({ ...g, barIn: this.barIn, thin: quiet >= 2 * g.len && quiet >= 5, hush: g.idle >= this.drop, lift: this.homed > g.t0 - g.len });
  },
  // a new section: a swell into it (the band's side is in each band())
  arrive(x) { const h = x.C.high; roll(x, 'harp', x.t + 0.05, [h[0] - 24, h[1] - 24, h[2] - 24, h[0] - 12, h[1] - 12, h[2] - 12, h[0]], 0.09, j => 0.16 + j * 0.012, 2.4); },
  lead(x, note, held) {
    const n = this.n++;
    this.lastMove = x.t;
    this.tune(x, note, held, n, [0.46, 0.4, 0.43, 0.4][n % 4] + 0.05 * x.sec);
    if (x.sec >= 1) x.duck(0.68, 0.45);
  },
  // a card turned over: two soft notes rising (something found)
  flip(x) { const b = x.C.bed; x.add('harp', x.t, b[2] + 12, 0.14, 1.2); x.add('harp', x.grid ? x.grid(x.t + x.E) : x.t + x.E, b[3] + 12, 0.13, 1.6); },
  stock(x) { x.add('keys', x.t, x.C.root + 12, 0.035, 1.4); },
  // a card home: the harp runs up the chord, a bell on top, and the strings lean in
  home(x, tone) {
    const k = this.koi++, h = x.C.high, b = x.C.bed;
    this.homed = x.t; this.lastMove = x.t;
    roll(x, 'harp', x.t, [b[1], b[2], b[3], h[0] - 12, h[1] - 12], 0.07, j => 0.15 + 0.02 * j + 0.02 * x.sec, 2);
    x.add('bells', x.t + 0.36, tone > 91 ? tone - 12 : tone, 0.12 + 0.02 * x.sec, 2);
    if (x.sec >= 1) [b[2], b[3]].forEach(m => x.add('bed', x.t + 0.1, m + 12, 0.1 + 0.02 * x.sec, 3.5));
    if (x.sec === 2 && k % 3 === 2) x.add('cymbal', x.t, { which: 0 }, 0.1, 4);
  },
  invalid(x) { x.add('bass', x.t, x.C.root, 0.14, 0.5); },
  // Won. `key` is the home note (48 to 59). The fourth, its minor, home.
  win(x) {
    const k = this.key, u = 0.5, t0 = x.t, add = x.add;
    let land = x.down ? x.down() : t0 + 1; while (land < t0 + 1.1) land += 2 * x.E;
    for (const b of this.under.notes) b.dur = Math.min(b.dur, land - b.t + 1);
    add('cymbal', Math.max(t0, land - 1.6), { which: 0 }, 0.3, 6);
    for (let j = 0; j < 7; j++) { const w = land - 1.05 + j * 0.15; if (w >= t0) add('timp', w, k - 12, 0.1 + 0.035 * j, 1); }
    const chord = (t, semis, vel, len) => { semis.forEach((s, j) => { add('bed', t + j * 0.04, k + s, vel, len); add('choirah', t + 0.1 + j * 0.05, k + s, vel * 0.8, len); }); };
    // home
    add('timp', land, k - 12, 0.4, 3); add('cymbal', land, { which: 1 }, 0.2, 6); add('bass', land, k - 12, 0.34, 8 * u + 0.5);
    chord(land, [0, 7, 12, 16, 19], 0.26, 8 * u + 0.8);
    roll(x, 'harp', land, [0, 7, 12, 16, 19, 24, 28].map(s => k + s), 0.06, 0.2, 3);
    // the fourth, then its minor: the ache inside the joy
    const b2 = land + 8 * u, b2b = b2 + 4 * u, b3 = b2 + 8 * u;
    add('bass', b2, k - 12, 0.3, 8 * u + 0.5);
    chord(b2, [0, 5, 9, 12, 17], 0.26, 4 * u + 0.6); chord(b2b, [0, 5, 8, 12, 17], 0.24, 4 * u + 0.6);
    // the solo sings over them: up to the sixth, the minor sixth, and down to rest on the fifth
    line(add, this.solo, land, u, [[k + 24, 2], [k + 26, 2], [k + 28, 4], [k + 33, 3], [k + 31, 1], [k + 32, 4], [k + 31, 10]], 0.42);
    // home, and held
    add('timp', b3, k - 12, 0.45, 4); add('cymbal', b3, { which: 1 }, 0.26, 6); add('bass', b3, k - 12, 0.36, 9); add('bass', b3, k - 24, 0.3, 9);
    chord(b3, [0, 7, 12, 16, 19, 24], 0.3, 9);
    roll(x, 'lead', b3 + 0.1, [0, 7, 12, 16, 19, 24].map(s => k + 12 + s), 0.09, j => 0.3 - 0.01 * j, 6);
    roll(x, 'bells', b3 + 1.2, [k + 36, k + 40, k + 43], 0.22, 0.14, 3);
  },
  // Lost. The tune comes down the minor scale, and the solo is left over the chord a third
  // below, on its seventh: unresolved, and held gently.
  over(x) {
    const m = this.minor, add = x.add;
    this.under = still();
    let t = x.t + 0.3, gap = 0.6;
    for (const [j, s] of [7, 5, 3, 2].entries()) { add('lead', t, m + 12 + s, 0.34 - 0.03 * j, 4); t += gap; gap *= 1.3; }
    [-16, -9, -4, 0, 3].forEach((s, j) => { add('bed', t + j * 0.05, m + s, 0.2, 9); if (j < 3) add('choir', t + 0.3 + j * 0.08, m + s + (j ? 0 : 12), 0.16, 8); });
    add('bass', t, m - 16, 0.24, 7);
    line(add, this.solo, t + 0.4, 1, [[m + 12, 2.6], [m + 7, 5]], 0.34);
    add('lead', t + 5.2, m + 24, 0.2, 5);
  },
};

// ---------------------------------------------------------------------------------------
// A. "The Long Way Home": a grand piano and a solo violin, strings under them. D minor, to
// F, to D major; 63 to the minute. The first third is a lament: the bass walks down from D
// (D, C, B flat, G, F, E, A), and A major leans on its C sharp without being answered until
// the round begins again. The violin enters in the second third with a slow line of its
// own; in the last third it sings the player's tune with the piano, and the strings move.
const A0 = [
  H(50, [50, 57, 62, 65], [74, 77, 81], 65, [69, 77, 76, 74], [74, 76, 77, 81]),
  H(48, [48, 57, 62, 65], [74, 77, 81], 64, [77, 76, 74, 72], [69, 72, 74, 76]),
  H(46, [46, 53, 58, 62], [74, 77, 82], 62, [74, 81, 79, 77], [77, 79, 81, 82]),
  H(43, [43, 55, 58, 62], [74, 79, 82], 58, [82, 81, 79, 74], [79, 81, 82, 86]),
  H(53, [53, 57, 62, 69], [74, 77, 81], 57, [77, 76, 74, 69], [81, 77, 76, 74]),
  H(52, [52, 55, 58, 62], [76, 79, 82], 58, [79, 76, 74, 70], [82, 79, 76, 74]),
  H(45, [45, 57, 62, 64], [74, 76, 81], 62, [74, 76, 74, 69], [81, 79, 76, 74]),
  H(45, [45, 57, 61, 64], [73, 76, 81], 61, [73, 76, 73, 69], [76, 73, 69, 73]),
];
const A1 = [
  H(53, [53, 57, 60, 65], [77, 81, 84], 69, [72, 77, 79, 81], [81, 79, 77, 84]),
  H(52, [52, 55, 60, 67], [76, 79, 84], 67, [79, 76, 72, 76], [84, 79, 76, 79]),
  H(50, [50, 57, 60, 65], [77, 81, 84], 65, [77, 81, 79, 77], [81, 84, 86, 81]),
  H(46, [46, 53, 58, 62], [77, 82, 86], 62, [74, 77, 82, 81], [86, 82, 81, 77]),
  H(45, [45, 53, 60, 65], [77, 81, 84], 72, [77, 84, 81, 79], [81, 84, 86, 84]),
  H(43, [43, 53, 58, 62], [77, 79, 82], 70, [82, 81, 79, 77], [86, 82, 79, 77]),
  H(48, [48, 55, 60, 65], [77, 79, 84], 65, [77, 79, 84, 79], [84, 79, 77, 79]),
  H(48, [48, 55, 60, 64], [76, 79, 84], 64, [76, 79, 84, 88], [79, 76, 79, 84]),
];
const A2 = [
  H(50, [50, 57, 62, 66], [78, 81, 86], 66, [78, 86, 85, 81], [81, 86, 90, 88]),
  H(49, [49, 57, 64, 69], [76, 81, 85], 64, [76, 85, 83, 81], [88, 85, 81, 85]),
  H(47, [47, 57, 62, 66], [78, 83, 86], 62, [74, 83, 81, 78], [86, 83, 81, 78]),
  H(43, [43, 55, 59, 62], [79, 83, 86], 59, [79, 86, 83, 81], [83, 86, 91, 90]),
  H(42, [42, 57, 62, 69], [78, 81, 86], 66, [81, 90, 88, 86], [86, 81, 78, 81]),
  H(40, [40, 55, 59, 62], [79, 83, 86], 67, [79, 83, 86, 88], [88, 86, 83, 79]),
  H(45, [45, 57, 62, 64], [81, 86, 88], 74, [86, 88, 86, 81], [81, 86, 88, 93]),
  H(45, [45, 57, 61, 64], [81, 85, 88], 73, [85, 88, 85, 81], [88, 85, 81, 85]),
];
export const LongWayHome = {
  ...base, id: 'draftA', name: 'The Long Way Home', bpm: 63, key: 50, minor: 50, solo: 'violin', barsPer: [1, 1, 1],
  players: 'piano, solo violin, strings', leadName: 'Grand piano', leadIcon: 'piano', leads: [],
  touch: { part: 'keys', vel: 0.03, len: 0.5 },
  cast: { keys: [53, 53, 50], chord: [['bed', 0.9]], bass: [['bass', -12]], sing: [['lead']], ring: [['bells']], hold: [['violin', 12, 0.7], ['choirah', 0, 0.8], ['choirah', 7, 0.7]], top: 93 },
  loud: 0.15, gain: 0.72, hall: { room: 0.88, damp: 0.4, wet: 0.3 },
  parts: {
    ...COMMON,
    lead: { ...rec('grand', { release: 0.4, level: 1.7, soften: 4200 }), len: 2.6, pan: -0.05, most: 8 },
    keys: { ...rec('grand', { release: 0.35, level: 3.8, soften: 2600 }), len: 1.6, pan: -0.2, most: 14 },
    bass: { ...rec('cellos', { attack: 0.18, release: 0.7, level: 1.3, soften: 2400 }), len: 4, most: 4 },
    inner: { ...rec('violas', { attack: 0.35, release: 0.9, level: 0.8, soften: 2600 }), len: 4, pan: 0.1, most: 3 },
    violin: { ...rec('fiddle', { attack: 0.07, release: 0.45, level: 1.5, soften: 3800 }), len: 3, pan: 0.12, most: 3 },
    air: { ...rec('fiddle', { attack: 0.3, release: 0.9, level: 0.95, soften: 3200 }), len: 4, pan: 0.18, most: 2 },
    drive: { ...rec('low strings', { attack: 0.02, release: 0.14, level: 2.0, soften: 2400 }), len: 0.34, pan: -0.15, most: 8 },
    horn: { ...HORN, vel: 2.2, len: 4, pan: -0.1, most: 3 },
    kick: { ...hit('kick', { level: 2.4, release: 0.25 }), len: 1.4, most: 4 },
  },
  sections: [A0, A1, A2],
  intro(x) { roll(x, 'lead', x.t + 0.3, [50, 57, 62, 65, 69], 0.26, j => 0.24 + 0.015 * j, 5); x.add('bed', x.t, 50, 0.14, 7); x.add('bed', x.t, 57, 0.12, 7); },
  tune(x, note, held, n, v) {
    x.add('lead', x.t, note, v, held);
    // the violin sings the tune with the piano, an octave under its top notes: every phrase in the second third, every note in the last
    const m = note > 81 ? note - 12 : note;
    if (x.sec === 2) x.add('violin', x.t, m, 0.34, held);
    else if (x.sec === 1 && x.stage >= 3 && n % 2 === 0) x.add('violin', x.t, m, 0.26, held);
  },
  band({ add, t0, len, E, s, C, c, sec, thin, hush, moved, lift }) {
    const b = C.bed;
    if (hush) { add('inner', t0, C.sing, 0.1, len + 0.6); return; }
    if (moved) { add('cymbal', t0 - 1.4, { which: 0 }, 0.16 + 0.05 * sec, 5); [0, 1, 2, 3].forEach(j => add('timp', t0 - 0.6 + j * 0.15, C.root - 12, 0.1 + 0.04 * j, 1)); add('timp', t0, C.root - 12, 0.3, 3); }
    add('bass', t0, C.root, 0.2 + 0.025 * s, len + 0.4);
    if (sec === 2 || s >= 4) add('bass', t0, C.root - 12, 0.16, len + 0.4);
    if (thin) { add('keys', t0, b[1], 0.07, 3); add('inner', t0, C.sing, 0.1, len + 0.6); return; }
    if (sec === 0) {
      // the left hand in slow quarters, then an eighth between; a viola's inner line from the second stage
      [b[1], b[2], b[3]].forEach((m, k) => add('keys', t0 + (k + 1) * 2 * E, m, 0.08 - 0.008 * k));
      if (s >= 1) { add('keys', t0 + 7 * E, b[2], 0.06); add('inner', t0, C.sing, 0.13, len + 0.5); }
      return;
    }
    // flowing eighths on the piano, wider in the last third
    const arp = sec === 1 ? [b[1], b[2], b[3], b[2], b[1] + 12, b[3], b[2], b[3]] : [b[1], b[3], b[2] + 12, b[3], b[1] + 12, b[3] + 12, b[2] + 12, b[3]];
    arp.forEach((m, k) => { if (k) add('keys', t0 + k * E, m, (k % 2 ? 0.06 : 0.08) * (1 + 0.05 * s)); });
    if (sec === 1) { add('air', t0, C.sing, 0.2 + 0.02 * s, len + 0.5); return; }
    // the last third: the strings move in eighths, a horn holds, a soft low drum on one and three, the violas sing the inner line
    for (let k = 0; k < 8; k++) add('drive', t0 + k * E, k % 4 === 0 ? C.root + 12 : k % 2 ? b[1] : b[2], (k % 4 === 0 ? 0.2 : 0.14) + 0.015 * s);
    add('horn', t0, b[2] < 60 ? b[2] : b[2] - 12, 0.16, len + 0.4);
    add('inner', t0, C.sing, 0.2, len + 0.5);
    [0, 2].forEach(k => add('kick', t0 + k * 2 * E, { which: 0 }, k ? 0.14 : 0.2));
    if (c === 0) add('timp', t0, C.root - 12, 0.22, 3);
    if (lift) add('cymbal', t0 - 1.2, { which: 0 }, 0.12, 3);
  },
};

// ---------------------------------------------------------------------------------------
// B. "Moon Lullaby": a slow waltz, three beats to the bar. A harp with a music box over it,
// a clarinet, strings. E minor, to G; 88 to the minute. In the last third, in the middle of
// the joy, the chord of C turns minor for two bars while the clarinet steps down by half
// steps (E, E flat, D): the one dark colour in the major, and the tenderest place in it.
const B0 = [
  H(52, [52, 59, 64, 67], [76, 79, 83], 67, [71, 76, 79, 78], [83, 79, 78, 76]),
  H(50, [50, 59, 64, 67], [76, 79, 83], 66, [79, 78, 76, 71], [76, 78, 79, 83]),
  H(48, [48, 55, 59, 64], [76, 79, 84], 64, [76, 83, 79, 76], [84, 83, 79, 76]),
  H(45, [45, 57, 60, 64], [76, 81, 84], 60, [72, 76, 81, 79], [81, 79, 76, 72]),
  H(43, [43, 59, 64, 67], [76, 79, 83], 59, [79, 83, 81, 79], [76, 79, 83, 88]),
  H(42, [42, 57, 60, 64], [76, 81, 84], 60, [81, 76, 72, 76], [84, 81, 76, 72]),
  H(47, [47, 59, 64, 66], [76, 78, 83], 64, [76, 78, 76, 71], [83, 78, 76, 78]),
  H(47, [47, 59, 63, 66], [75, 78, 83], 63, [75, 78, 75, 71], [78, 75, 71, 75]),
];
const B1 = [
  H(43, [43, 55, 59, 62], [79, 83, 86], 71, [74, 79, 83, 81], [83, 86, 83, 79]),
  H(42, [42, 57, 62, 66], [78, 81, 86], 69, [81, 78, 74, 78], [86, 81, 78, 81]),
  H(40, [40, 55, 59, 64], [76, 79, 83], 67, [79, 76, 79, 83], [83, 79, 76, 79]),
  H(48, [48, 55, 60, 64], [76, 79, 84], 64, [84, 83, 79, 76], [76, 79, 84, 88]),
  H(47, [47, 55, 62, 67], [79, 83, 86], 62, [86, 83, 79, 83], [79, 83, 86, 91]),
  H(45, [45, 55, 60, 64], [76, 79, 84], 64, [84, 81, 79, 76], [88, 84, 81, 79]),
  H(50, [50, 57, 62, 67], [79, 81, 86], 67, [79, 81, 86, 81], [86, 81, 79, 81]),
  H(50, [50, 57, 62, 66], [78, 81, 86], 66, [78, 81, 86, 90], [81, 78, 81, 86]),
];
const B2 = [
  H(43, [43, 55, 59, 62], [79, 83, 86], 74, [83, 91, 90, 86], [86, 90, 91, 86]),
  H(42, [42, 59, 62, 66], [78, 83, 86], 78, [78, 86, 83, 78], [90, 86, 83, 86]),
  H(40, [40, 55, 59, 62], [79, 83, 86], 79, [79, 86, 83, 79], [88, 86, 83, 79]),
  H(48, [48, 55, 60, 64], [76, 79, 84], 76, [84, 88, 86, 84], [76, 84, 88, 91]),
  H(48, [48, 55, 63, 69], [75, 79, 84], 75, [87, 84, 81, 79], [79, 84, 87, 86]),
  H(50, [50, 55, 59, 67], [79, 83, 86], 74, [86, 83, 79, 83], [83, 86, 91, 86]),
  H(50, [50, 57, 60, 67], [76, 79, 84], 72, [84, 81, 79, 76], [88, 84, 81, 84]),
  H(50, [50, 57, 62, 66], [78, 81, 86], 69, [78, 81, 86, 90], [90, 86, 81, 78]),
];
export const MoonLullaby = {
  ...base, id: 'draftB', name: 'Moon Lullaby', bpm: 88, beats: 3, key: 55, minor: 52, solo: 'air', barsPer: [2, 2, 2],
  players: 'harp, music box, clarinet, strings', leadName: 'Harp', leadIcon: 'harp', leads: [],
  touch: { part: 'keys', vel: 0.03, len: 0.5 },
  cast: { keys: [55, 55, 55], chord: [['bed', 0.9]], bass: [['bass', -12]], sing: [['lead']], ring: [['bells']], hold: [['air', 12, 0.7], ['choirah', 0, 0.8], ['choirah', 7, 0.7]], top: 93 },
  loud: 0.15, gain: 0.72, hall: { room: 0.9, damp: 0.38, wet: 0.34 },
  parts: {
    ...COMMON,
    lead: { ...rec('harp', { release: 0.5, level: 2.4 }), len: 2.6, pan: -0.05, most: 8 },
    box: { ...rec('glock', { release: 0.3, level: 0.9, soften: 5000 }), len: 1.6, pan: 0.2, most: 5 },
    keys: { ...rec('folkharp', { release: 0.4, level: 3.5, soften: 3200 }), len: 1.6, pan: -0.2, most: 12 },
    bass: { ...rec('cellos', { attack: 0.15, release: 0.7, level: 1.2, soften: 2400 }), len: 4, most: 4 },
    pluck: { ...rec('cellopizz', { release: 0.3, level: 1.1 }), len: 1.6, most: 3 },
    air: { ...rec('clarinet', { attack: 0.12, release: 0.6, level: 2.0 }), len: 4.2, pan: 0.15, most: 2 },
    violin: { ...rec('violins', { attack: 0.1, release: 0.5, level: 0.9, soften: 3400 }), len: 3, pan: 0.12, most: 3 },
    pizz: { ...rec('violinpizz', { release: 0.2, level: 1.9 }), len: 0.8, pan: 0.2, most: 6 },
    horn: { ...HORN, len: 4, pan: -0.1, most: 3 },
  },
  sections: [B0, B1, B2],
  intro(x) { roll(x, 'lead', x.t + 0.3, [52, 59, 64, 67, 71], 0.24, j => 0.24 + 0.015 * j, 5); x.add('box', x.t + 1.8, 83, 0.12, 2); },
  tune(x, note, held, n, v) {
    x.add('lead', x.t, note, v, held);
    // the music box an octave over the harp: every other note, then every note
    if (x.sec >= 1 || n % 2 === 0) x.add('box', x.t + 0.02, note + 12 > 96 ? note : note + 12, 0.1 + 0.015 * x.sec, 1.6);
    if (x.sec === 2) x.add('violin', x.t, note > 84 ? note - 12 : note, 0.26, held);
  },
  band({ add, t0, len, E, s, C, c, sec, thin, hush, moved, barIn, fresh }) {
    const b = C.bed, beat = k => t0 + k * 2 * E;
    if (hush) { if (fresh || barIn % 2 === 0) add('air', t0, C.sing, 0.1, 2 * len); return; }
    if (moved) { add('cymbal', t0 - 1.4, { which: 0 }, 0.14 + 0.04 * sec, 5); add('timp', t0, C.root - 12 < 33 ? C.root : C.root - 12, 0.22, 3); }
    // one, and (softer) two and three
    add('pluck', t0, C.root, 0.2 + 0.02 * s, 1.6);
    if (barIn % 2 === 0) add('bass', t0, C.root, 0.14 + 0.02 * s, 2 * len + 0.3);
    if (thin) { add('keys', beat(1), b[2], 0.06); return; }
    add('keys', beat(1), b[2], 0.08); add('keys', beat(1) + 0.015, b[3], 0.07);
    if (s >= 1) { add('keys', beat(2), b[1], 0.07); add('keys', beat(2) + 0.015, b[3], 0.06); }
    // the clarinet's slow line, a note to each chord
    if (barIn % 2 === 0 && (sec >= 1 || s >= 1)) add('air', t0, C.sing, 0.2 + 0.03 * sec, 2 * len + 0.2);
    if (sec >= 1 && barIn % 2 === 1) [b[2] + 12, b[3] + 12, b[2] + 12].forEach((m, k) => add('keys', t0 + (3 + k) * E, m, 0.06));    // the second bar runs on in eighths
    if (sec === 2) {
      [1, 2].forEach(k => [b[2] + 12, b[3] + 12].forEach(m => add('pizz', beat(k), m, 0.12 + 0.01 * s)));
      if (barIn % 2 === 0) add('horn', t0, b[1], 0.14, 2 * len + 0.3);
      if (c === 0 && barIn === 0) add('timp', t0, C.root, 0.18, 3);
    }
  },
};

// ---------------------------------------------------------------------------------------
// C. "Far Shore": a slow air that becomes a jig. A folk harp, a fiddle, a drone on the
// cellos, a frame drum, a recorder for a whistle. A minor (no leading note: the old modal
// sound, which yearns without pushing), to C, to A major; six quick beats to the bar.
const C0 = [
  H(45, [45, 52, 57, 60], [72, 76, 81], 64, [69, 76, 74, 72], [72, 74, 76, 81]),
  H(43, [43, 50, 55, 59], [74, 79, 83], 62, [74, 71, 67, 71], [79, 74, 71, 74]),
  H(41, [41, 48, 57, 64], [72, 76, 81], 60, [72, 76, 81, 76], [81, 79, 76, 72]),
  H(40, [40, 52, 55, 59], [71, 76, 79], 59, [79, 76, 71, 76], [71, 74, 76, 79]),
  H(48, [48, 55, 60, 64], [72, 76, 79], 64, [76, 79, 84, 79], [84, 79, 76, 72]),
  H(47, [47, 55, 62, 67], [74, 79, 83], 62, [74, 79, 83, 79], [83, 79, 74, 71]),
  H(45, [45, 52, 57, 60], [72, 76, 81], 60, [72, 76, 81, 84], [81, 76, 72, 69]),
  H(40, [40, 52, 57, 59], [71, 76, 81], 57, [76, 81, 79, 76], [79, 76, 74, 71]),
];
const C1 = [
  H(48, [48, 55, 60, 64], [76, 79, 84], 67, [72, 79, 76, 84], [84, 79, 76, 79]),
  H(47, [47, 55, 62, 67], [74, 79, 83], 67, [79, 83, 86, 83], [86, 83, 79, 74]),
  H(45, [45, 52, 57, 60], [76, 81, 84], 69, [81, 84, 88, 84], [84, 81, 76, 81]),
  H(41, [41, 53, 57, 60], [77, 81, 84], 69, [77, 81, 84, 89], [84, 81, 77, 81]),
  H(40, [40, 55, 60, 67], [76, 79, 84], 72, [79, 84, 88, 84], [88, 84, 79, 76]),
  H(50, [50, 57, 60, 65], [77, 81, 84], 69, [77, 81, 86, 84], [86, 84, 81, 77]),
  H(43, [43, 55, 60, 62], [79, 84, 86], 72, [79, 84, 86, 84], [86, 84, 79, 84]),
  H(43, [43, 55, 59, 62], [79, 83, 86], 71, [79, 83, 86, 91], [83, 79, 83, 86]),
];
const C2 = [
  H(45, [45, 57, 61, 64], [76, 81, 85], 81, [76, 81, 85, 88], [88, 85, 81, 85]),
  H(44, [44, 56, 59, 64], [76, 80, 83], 80, [83, 88, 83, 80], [80, 83, 88, 92]),
  H(42, [42, 57, 61, 66], [78, 81, 85], 78, [81, 85, 90, 85], [90, 85, 81, 78]),
  H(50, [50, 57, 62, 66], [78, 81, 86], 74, [78, 86, 90, 86], [86, 90, 93, 90]),
  H(49, [49, 57, 64, 69], [76, 81, 85], 76, [85, 88, 93, 88], [88, 85, 81, 76]),
  H(47, [47, 57, 62, 66], [78, 83, 86], 74, [86, 83, 78, 83], [78, 83, 86, 90]),
  H(40, [40, 52, 57, 59], [76, 81, 83], 81, [81, 83, 88, 83], [88, 83, 81, 83]),
  H(40, [40, 52, 56, 59], [76, 80, 83], 80, [80, 83, 88, 92], [83, 80, 83, 88]),
];
export const FarShore = {
  ...base, id: 'draftC', name: 'Far Shore', bpm: 100, beats: 3, key: 57, minor: 57, solo: 'violin', barsPer: [2, 2, 2],
  players: 'folk harp, fiddle, whistle, frame drum', leadName: 'Folk harp', leadIcon: 'harp', leads: [],
  touch: { part: 'keys', vel: 0.03, len: 0.5 },
  cast: { keys: [48, 48, 57], chord: [['bed', 0.9]], bass: [['bass', -12]], sing: [['lead']], ring: [['bells']], hold: [['violin', 12, 0.7], ['choirah', 0, 0.8], ['choirah', 7, 0.7]], top: 93 },
  loud: 0.15, gain: 0.72, hall: { room: 0.9, damp: 0.4, wet: 0.32 },
  parts: {
    ...COMMON,
    lead: { ...rec('folkharp', { release: 0.5, level: 2.2 }), len: 2.6, pan: -0.05, most: 8 },
    keys: { ...rec('folkharp', { release: 0.4, level: 2.8, soften: 3000 }), len: 1.4, pan: -0.2, most: 12 },
    bass: { ...rec('cellos', { attack: 0.25, release: 0.9, level: 1.2, soften: 2200 }), len: 4, most: 6 },
    violin: { ...rec('fiddle', { attack: 0.06, release: 0.4, level: 1.1, soften: 3800 }), len: 3, pan: 0.12, most: 3 },
    air: { ...rec('fiddle', { attack: 0.3, release: 0.9, level: 0.95, soften: 3200 }), len: 4, pan: 0.18, most: 2 },
    whistle: { ...rec('recorder', { attack: 0.08, release: 0.5, level: 1.6 }), len: 4, pan: -0.15, most: 2 },
    drum: { ...hit('framedrum', { level: 1.45, release: 0.3 }), len: 0.8, most: 6, pan: 0.05 },
    drive: { ...rec('low strings', { attack: 0.02, release: 0.14, level: 0.9, soften: 2400 }), len: 0.3, pan: -0.15, most: 6 },
  },
  sections: [C0, C1, C2],
  intro(x) { x.add('bass', x.t, 45, 0.2, 6); x.add('bass', x.t, 52, 0.16, 6); roll(x, 'lead', x.t + 0.5, [57, 64, 69, 72, 76], 0.24, j => 0.24 + 0.015 * j, 5); },
  tune(x, note, held, n, v) {
    x.add('lead', x.t, note, v, held);
    const m = note > 83 ? note - 12 : note;
    if (x.sec === 2) x.add('violin', x.t, m, 0.32, held);
    else if (x.sec === 1 && x.stage >= 3 && n % 2 === 0) x.add('violin', x.t, m, 0.24, held);
  },
  band({ add, t0, len, E, s, C, c, sec, thin, hush, moved, barIn, fresh }) {
    const b = C.bed, two = barIn % 2 === 0;
    // the drone: the chord's root and fifth on the cellos, to each chord
    if (two) { add('bass', t0, C.root, 0.2 + 0.02 * s, 2 * len + 0.4); add('bass', t0, b[1] > C.root + 7 ? C.root + 7 : b[1], 0.14, 2 * len + 0.4); }
    if (hush) return;
    if (moved) { add('cymbal', t0 - 1.4, { which: 0 }, 0.14 + 0.04 * sec, 5); add('drum', t0, { which: 0 }, 0.4); }
    if (thin) { add('keys', t0, b[2], 0.07); return; }
    if (sec === 0) {
      add('keys', t0, b[1], 0.09); add('keys', t0 + 3 * E, b[2], 0.07);
      if (s >= 1) { add('keys', t0 + 5 * E, b[3], 0.06); if (two) add('air', t0, C.sing, 0.18, 2 * len + 0.2); }
      return;
    }
    [b[1], b[2], b[3], b[2], b[3], b[2] + 12].forEach((m, k) => add('keys', t0 + k * E, m, (k % 3 ? 0.06 : 0.09) * (1 + 0.05 * s)));
    if (sec === 1) {
      add('drum', t0, { which: 0 }, 0.16 + 0.02 * s); if (s >= 3) add('drum', t0 + 3 * E, { which: 1 }, 0.12);
      if (two) add('air', t0, C.sing, 0.2 + 0.02 * s, 2 * len + 0.2);
      return;
    }
    // the jig: the drum's lilt, the low strings on the two big beats, a whistle holding above
    [[0, 0, 0.26], [2, 1, 0.1], [3, 0, 0.18], [5, 1, 0.12]].forEach(([k, which, v]) => add('drum', t0 + k * E, { which }, v + 0.01 * s));
    if (s >= 5) add('drum', t0 + 4 * E, { which: 1 }, 0.07);
    [0, 3].forEach(k => add('drive', t0 + k * E, C.root + 12, 0.2));
    if (two) add('whistle', t0, C.sing, 0.2, 2 * len + 0.2);
  },
};

export const DRAFTS = { draftA: LongWayHome, draftB: MoonLullaby, draftC: FarShore };
