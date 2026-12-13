// Three drafts of Mahjong's own Score (round 1, 2026-12-13). Mahjong is not a conductor game:
// the music keeps the player company while they look for pairs. What every draft shares:
//   - no tune of its own between moves: only a held chord and, later in a game, a slow soft
//     pulse; long looks rest (nothing competes with searching the board)
//   - a pair is a question and its answer: the first tile picked sounds one soft note, its mate
//     answers on the same note, fuller, with a second string over it. So a pair rings as a pair
//   - a pair's note is the tile's own (`pitchBy: 'tile'`): the 1 to 9 of a suit climb a ladder
//     of nine notes, winds and dragons are low open fifths, flowers and seasons ring a bell. The
//     board sounds like what it shows. ('tune' instead takes the next note of a slow line;
//     'layer' sets the note by how high the tile sat.)
//   - heard from where the tile is on the board (o.pan, `spread`)
//   - the journey is the board coming down: a layer cleared away is a landmark (the Score's own
//     figure), the harmony warms by thirds of the tiles taken, the win resolves
//   - no moves left is not a noise: the music settles on a chord that does not resolve
// What the game reports (in the PR, mahjong.js): select { kind, pan }, match { kind, pan, z,
// bell, layer }, undo, gather (shuffle), over (no moves), win, and how much of the board is gone.
import { roll, still, pad, THIRDS } from '../../../js/core/score.js';
import { rec, hit, fall, at } from '../../../js/scores/shared.js';

const K = (root, bed, high, ladder, a, b) => ({ root, bed, high, ladder, phrases: [a, b] });
// a tile: 0 to 8 dots, 9 to 17 bars, 18 to 26 numbers, 27 to 30 winds, 31 to 33 dragons, 34 flowers, 35 seasons
const kindOf = x => (x.o && x.o.kind != null ? x.o.kind : -1);
const rung = k => (k >= 0 && k < 27 ? k % 9 : -1);
// The note a tile plays: its number on the ladder; an honor tile the chord's root (and a fifth),
// low; with 'layer', the higher the tile sat the higher the note; with 'tune', the tune's note.
function pick(S, x, note) {
  const L = x.C.ladder, k = kindOf(x), by = S.pitchBy;
  if (by === 'tile' && k >= 0) { const r = rung(k); return r >= 0 ? L[r] : k >= 34 ? L[L.length - 2] : null; }
  if (by === 'layer' && x.o && x.o.z != null) return L[Math.min(L.length - 1, 1 + 2 * x.o.z)];
  return note;
}
// winds a low open fifth, dragons the same an octave up
const honor = (x, part, vel) => { const k = kindOf(x), r = x.C.root + (k >= 31 ? 24 : 12); x.add(part, x.t, r, vel, 3); x.add(part, x.t + 0.06, r + 7, vel * 0.85, 3); };

// ---------- A  Pavilion: a zither by the water ----------
// A dan tranh (a zither, cousin of the guzheng, its sixteen strings tuned to five notes: B, C#,
// D#, F#, G#) plays every pair, a bowed psaltery holds a thin high air over low cellos, Nepalese
// hand bells ring for flowers and seasons, and a soft gong and the zither's own slow glissando mark
// a layer cleared. Every note of the Score is one of the zither's five, so whatever overlaps is in
// tune. Serene and intimate, a little wistful in the middle (G# minor), opening out at the end.
const DT = rec('dantranh', { release: 0.5, level: 1, soften: 3200 });
const PSAL = rec('bowpsaltery', { attack: 0.8, release: 2, level: 0.45, soften: 2600 });
const CELLO = rec('cellos', { attack: 1, release: 2.4, level: 0.16, soften: 1600 });
export const Pavilion = {
  id: 'pavilion', game: 'mahjong', pitchBy: 'tile', bpm: 72, spread: 0.5,
  name: 'Pavilion', collection: 'Mahjong', players: 'zither, bowed psaltery, hand bells, gong', leadName: 'Zither',
  touch: { part: 'orn', vel: 0.06, len: 0.3 },
  amb: { level: 1, hold: 'bed', notes: 'bed', low: null, arp: 'orn', arpNotes: 'high', arpDown: 0, arpVel: 0.045 },
  crown: { part: 'orn', vel: 0.08, top: 83 },
  cast: { keys: [47, 44, 47], chord: [['bed'], ['air', 0.7]], bass: [['bass', 0]], sing: [['lead']], ring: [['bells']], hold: [['air', 12, 0.6]], top: 83, rolled: 0.06 },
  loud: 0.1, gain: 1.7, sectionAt: THIRDS, hall: { room: 0.86, damp: 0.5, wet: 0.26 }, most: 10,
  parts: {
    lead: { ...DT, len: 3.5, ring: true, most: 8 }, orn: { ...DT, vel: 0.6, len: 1.2 },
    ask: { ...DT, vel: 0.55, len: 2, pan: -0.05 },
    bass: { ...DT, vel: 0.75, len: 4, most: 4, pan: -0.1 },
    bed: { ...CELLO, len: 9, most: 4 }, air: { ...PSAL, ring: false, len: 8, most: 3, pan: 0.2 },
    bells: { ...DT, vel: 0.7, len: 3, pan: 0.25 }, hb: { ...hit('handbells', { level: 0.45, release: 1 }), len: 3, most: 3, pan: 0.25 },
    gong: { ...hit('gong', { level: 0.35, release: 2 }), len: 8, most: 2, pan: 0 },
    gliss: { ...hit('dangliss', { level: 0.4, release: 1.5 }), len: 6, most: 1, pan: 0.05 },
  },
  // ladder: what the 1 to 9 of a suit play. All five notes, from D#4 up.
  sections: [
    // B (gong mode): settled, open
    [K(47, [47, 54, 59], [71, 75, 78], [63, 66, 68, 71, 73, 75, 78, 80, 83], [71, 73, 75, 73], [75, 71, 68, 71]),
      K(44, [44, 51, 56], [68, 71, 75], [63, 66, 68, 71, 73, 75, 78, 80, 83], [68, 71, 73, 71], [71, 68, 66, 68]),
      K(47, [47, 54, 63], [71, 75, 80], [63, 66, 68, 71, 73, 75, 78, 80, 83], [75, 78, 75, 73], [73, 71, 68, 71]),
      K(54, [54, 61, 68], [73, 78, 80], [63, 66, 68, 71, 73, 75, 78, 80, 83], [78, 75, 73, 75], [73, 71, 73, 75])],
    // G# minor (yu mode): a little wistful
    [K(44, [44, 51, 59, 63], [68, 71, 75], [63, 66, 68, 71, 73, 75, 78, 80, 83], [68, 71, 75, 73], [71, 68, 66, 68]),
      K(49, [49, 56, 61, 66], [68, 73, 78], [63, 66, 68, 71, 73, 75, 78, 80, 83], [73, 71, 68, 66], [68, 71, 73, 71]),
      K(42, [42, 49, 54, 61], [66, 73, 78], [63, 66, 68, 71, 73, 75, 78, 80, 83], [66, 68, 73, 71], [68, 66, 63, 66]),
      K(44, [44, 51, 56, 63], [68, 75, 80], [63, 66, 68, 71, 73, 75, 78, 80, 83], [75, 73, 71, 68], [71, 73, 75, 78])],
    // opening out: higher, wider, toward B
    [K(47, [47, 54, 59, 63], [75, 78, 83], [66, 68, 71, 73, 75, 78, 80, 83, 85], [78, 80, 83, 80], [80, 78, 75, 78]),
      K(54, [54, 61, 66, 70], [73, 78, 82], [66, 68, 71, 73, 75, 78, 80, 83, 85], [78, 75, 73, 75], [75, 78, 80, 78]),
      K(44, [44, 51, 56, 63], [75, 80, 83], [66, 68, 71, 73, 75, 78, 80, 83, 85], [80, 83, 80, 78], [78, 75, 73, 75]),
      K(49, [49, 56, 61, 66], [73, 78, 80], [66, 68, 71, 73, 75, 78, 80, 83, 85], [73, 75, 78, 80], [80, 78, 75, 73])],
  ],
  state: () => ({ mid: still() }),
  pads(x) { if (x.sec >= 1) pad(x, this.mid, 'air', x.C.high.slice(0, 2), 0.14, 8); },
  intro(x) {
    const t = x.t;
    x.add('bed', t, 47, 0.18, 7); x.add('bed', t + 0.5, 54, 0.14, 7);
    roll(x, 'lead', t + 0.4, [59, 63, 66, 71], 0.18, 0.2, 3);
  },
  // the answer: the tile's note, and the string an octave over it a moment later
  lead(x, note) {
    const k = kindOf(x), m = pick(this, x, note);
    if (m == null) return honor(x, 'bass', 0.26);
    x.add('lead', x.t, m, 0.32, 3.5);
    x.add('orn', x.t + 0.11, m + 12 > 85 ? m - 12 : m + 12, 0.14, 2);
    if (k >= 34) x.add('hb', x.t + 0.2, { which: k === 34 ? 0 : 1 }, 0.16, 3);
  },
  // the question: the first tile picked, its note, soft
  flip(x) {
    const k = kindOf(x), m = this.pitchBy === 'tile' && k >= 0 ? (rung(k) >= 0 ? x.C.ladder[rung(k)] : x.C.root + 24) : x.C.high[0];
    x.add('ask', x.t, m, 0.2, 2);
  },
  change(x) { this.pads(x); },
  // after a quick run of pairs, the psaltery breathes one high note. Never after one move.
  answer(x, kind) { this.pads(x); if (x.rush && kind === 'place') at(x, 1, w => x.add('air', w, x.C.high[1], 0.1, 4)); },
  // a layer cleared away: the zither's slow glissando and a soft gong, the cellos lifting
  home(x, tone, rank) {
    x.add('gliss', x.t, { which: 0 }, 0.22, 6);
    x.add('gong', x.t + 0.05, { which: 0 }, 0.14 + 0.02 * Math.min(4, rank / 2), 7);
    x.add('lead', x.t + 1.1, tone, 0.24, 3.5);
    this.pads(x);
  },
  stock(x) { roll(x, 'orn', x.t, x.C.high.slice().reverse(), 0.09, 0.14, 1.5); },
  invalid(x) { x.add('ask', x.t, x.C.root + 12, 0.14, 1); },
  win(x) {
    const t = x.t, home = t + 1.6;
    for (const b of this.mid.notes) b.dur = Math.min(b.dur, t - b.t + 1.6);
    x.add('gliss', t, { which: 0 }, 0.26, 6);
    x.add('gong', home, { which: 1 }, 0.18, 8);
    x.add('bass', home, 47, 0.3, 5);
    for (const m of [47, 54, 59]) x.add('bed', home, m, 0.24, 8);
    for (const m of [75, 78, 83]) x.add('air', home + 0.4, m, 0.14, 7);
    roll(x, 'lead', home + 0.3, [59, 63, 66, 71, 75, 78, 80], 0.16, j => 0.2 + 0.008 * j, 4);
    x.add('hb', home + 2.2, { which: 0 }, 0.16, 3);
  },
  over(x) {
    const t = x.t;
    this.mid = still();
    x.add('gong', t, { which: 0 }, 0.16, 7);
    x.add('bed', t + 0.2, 49, 0.2, 6); x.add('bed', t + 0.2, 56, 0.16, 6);
    const end = fall(x, 'lead', [75, 73, 68, 66], { from: 0.6, gap: 0.6, vel: 0.24, len: 3.5 });
    x.add('air', end + 0.6, 73, 0.1, 5);
  },
};

// ---------- B  Moon Gate: glass in a night garden ----------
// A soft vibraphone (no motor) plays every pair, rubbed wine glasses hold the chord high over
// low violas, a harp gives the bass, and mark trees shimmer when a layer clears. Extended chords
// (ninths, an F# lydian corner in the middle) in E flat: dreamlike, a little mysterious,
// moonlight on ivory. Night, where Pavilion is afternoon.
const VIBE = rec('vibraphone', { release: 0.6, level: 0.55 });
const GLASS = rec('wineglass', { attack: 1.1, release: 2.4, level: 0.42, soften: 3200 });
const VIOLA = rec('violas', { attack: 1, release: 2.4, level: 0.1, soften: 2000 });
export const MoonGate = {
  id: 'moongate', game: 'mahjong', pitchBy: 'tile', bpm: 66, spread: 0.5,
  name: 'Moon Gate', collection: 'Mahjong', players: 'vibraphone, wine glasses, harp, mark trees', leadName: 'Vibraphone',
  touch: { part: 'orn', vel: 0.06, len: 0.4 },
  amb: { level: 1, hold: 'bed', notes: 'bed', low: null, arp: 'orn', arpNotes: 'high', arpDown: 0, arpVel: 0.05 },
  crown: { part: 'orn', vel: 0.08, top: 88 },
  cast: { keys: [51, 48, 51], chord: [['bed'], ['glass', 0.8]], bass: [['bass', -12]], sing: [['lead']], ring: [['bells']], hold: [['glass', 12, 0.6]], top: 88, rolled: 0.05 },
  loud: 0.1, gain: 1.6, sectionAt: THIRDS, hall: { room: 0.9, damp: 0.45, wet: 0.3 }, most: 10,
  parts: {
    lead: { ...VIBE, len: 3, ring: true, most: 8 }, orn: { ...VIBE, vel: 0.5, len: 1.5 }, ask: { ...VIBE, vel: 0.5, len: 2 },
    bells: { ...VIBE, vel: 0.7, len: 3, pan: 0.25 },
    bass: { ...rec('harp', { release: 0.4, level: 0.55 }), len: 3, most: 4, pan: -0.1 },
    bed: { ...VIOLA, len: 9, most: 4 }, glass: { ...GLASS, ring: false, len: 8, most: 3, pan: 0.2 },
    trees: { ...hit('marktrees', { level: 0.18, release: 2 }), len: 6, most: 1, pan: 0.3 },
  },
  // ladder: E flat pentatonic, B flat 3 up
  sections: [
    [K(39, [51, 58, 62, 65], [74, 77, 82], [58, 60, 63, 65, 67, 70, 72, 75, 77], [70, 72, 74, 72], [74, 70, 67, 70]),
      K(36, [48, 55, 58, 62], [70, 74, 79], [58, 60, 63, 65, 67, 70, 72, 75, 77], [67, 70, 72, 70], [70, 67, 65, 67]),
      K(44, [44, 51, 55, 62], [72, 75, 79], [58, 60, 63, 65, 67, 70, 72, 75, 77], [72, 75, 74, 72], [70, 72, 75, 79]),
      K(46, [46, 53, 56, 60], [72, 75, 77], [58, 60, 63, 65, 67, 70, 72, 75, 77], [75, 72, 70, 72], [70, 67, 70, 72])],
    [K(42, [42, 49, 53, 60], [70, 73, 77], [58, 61, 63, 65, 68, 70, 73, 75, 77], [70, 73, 77, 75], [73, 70, 68, 70]),
      K(44, [44, 51, 55, 58], [70, 75, 79], [58, 60, 63, 65, 67, 70, 72, 75, 77], [75, 72, 70, 67], [70, 72, 75, 72]),
      K(41, [41, 48, 51, 56], [68, 72, 77], [58, 60, 63, 65, 68, 70, 72, 75, 77], [72, 70, 68, 65], [68, 72, 75, 72]),
      K(46, [46, 53, 56, 61], [70, 73, 77], [58, 61, 63, 65, 68, 70, 73, 75, 77], [77, 75, 73, 70], [73, 70, 68, 70])],
    [K(44, [44, 51, 55, 60], [72, 75, 79], [60, 63, 65, 67, 70, 72, 75, 77, 79], [75, 79, 82, 79], [79, 75, 72, 75]),
      K(36, [48, 55, 58, 62], [74, 79, 82], [60, 63, 65, 67, 70, 72, 75, 77, 79], [79, 77, 74, 77], [77, 79, 82, 79]),
      K(41, [41, 48, 51, 55], [72, 77, 81], [60, 63, 65, 67, 70, 72, 75, 77, 79], [77, 81, 79, 77], [75, 77, 79, 81]),
      K(46, [46, 53, 58, 62], [74, 77, 82], [60, 63, 65, 67, 70, 72, 75, 77, 79], [77, 74, 70, 74], [74, 77, 79, 82])],
  ],
  state: () => ({ mid: still() }),
  pads(x) { if (x.sec >= 1) pad(x, this.mid, 'glass', x.C.high.slice(0, 2), 0.12, 8); },
  intro(x) {
    const t = x.t;
    x.add('bed', t, 51, 0.16, 7); x.add('glass', t + 0.3, 74, 0.1, 7);
    roll(x, 'lead', t + 0.5, [63, 67, 70, 74], 0.22, 0.18, 3);
  },
  lead(x, note) {
    const k = kindOf(x), m = pick(this, x, note);
    if (m == null) return honor(x, 'bass', 0.3);
    x.add('lead', x.t, m, 0.3, 3);
    x.add('orn', x.t + 0.13, m + 7 > 88 ? m - 5 : m + 7, 0.12, 2);
  },
  flip(x) {
    const k = kindOf(x), m = this.pitchBy === 'tile' && k >= 0 ? (rung(k) >= 0 ? x.C.ladder[rung(k)] : x.C.root + 24) : x.C.high[0];
    x.add('ask', x.t, m, 0.18, 2);
  },
  change(x) { this.pads(x); },
  answer(x, kind) { this.pads(x); if (x.rush && kind === 'place') at(x, 1, w => x.add('glass', w, x.C.high[2], 0.1, 4)); },
  home(x, tone, rank) {
    x.add('trees', x.t, { which: 0 }, 0.2, 6);
    roll(x, 'lead', x.t + 0.15, [...x.C.bed.slice(1).map(m => m + 12), ...x.C.high].filter(m => m <= 88), 0.11, j => 0.16 + 0.01 * j, 3);
    x.add('bass', x.t, x.C.root, 0.3, 3);
    this.pads(x);
  },
  stock(x) { roll(x, 'orn', x.t, x.C.high.slice().reverse(), 0.1, 0.14, 1.5); },
  invalid(x) { x.add('ask', x.t, x.C.root + 24, 0.12, 1); },
  win(x) {
    const t = x.t, home = t + 1.5;
    for (const b of this.mid.notes) b.dur = Math.min(b.dur, t - b.t + 1.6);
    x.add('trees', t, { which: 0 }, 0.24, 6);
    roll(x, 'lead', t + 0.2, [58, 62, 65, 70, 74, 77, 82], 0.1, j => 0.18 + 0.01 * j, 2.5);
    x.add('bass', home, 39, 0.34, 4); x.add('bass', home + 0.1, 51, 0.26, 4);
    for (const m of [51, 58, 62, 65]) x.add('bed', home, m, 0.2, 8);
    for (const m of [74, 79, 82]) x.add('glass', home + 0.3, m, 0.12, 7);
    roll(x, 'lead', home + 0.4, [70, 74, 77, 79, 82], 0.3, 0.2, 4);
  },
  over(x) {
    const t = x.t;
    this.mid = still();
    x.add('bass', t, 41, 0.26, 4);
    x.add('bed', t + 0.2, 53, 0.18, 6); x.add('bed', t + 0.2, 60, 0.14, 6);
    const end = fall(x, 'lead', [77, 74, 70, 68], { from: 0.5, gap: 0.6, vel: 0.24, len: 3 });
    x.add('glass', end + 0.6, 72, 0.08, 5);
  },
};

// ---------- C  Ink: a felt piano at the window ----------
// A grand piano played soft and close, the felt dulling its edge, plays every pair; low cellos and
// violas hold the chord; nothing else. The quietest of the three, and the most personal:
// a desk, brush and ink, an afternoon. F major, warm and a little nostalgic. A layer cleared
// is a slow rolled chord; no bells, flowers and seasons answer an octave up.
const FELT = rec('grand', { release: 0.5, level: 0.9, soften: 1700 });
const CELLOS = rec('cellos', { attack: 1, release: 2.4, level: 0.22, soften: 1600 });
const VIOLAS = rec('violas', { attack: 1, release: 2.4, level: 0.22, soften: 2000 });
export const Ink = {
  id: 'ink', game: 'mahjong', pitchBy: 'tile', bpm: 69, spread: 0.45,
  name: 'Ink', collection: 'Mahjong', players: 'felt piano, cellos, violas', leadName: 'Felt piano',
  touch: { part: 'orn', vel: 0.05, len: 0.4 },
  amb: { level: 1, hold: 'bed', notes: 'bed', low: null, arp: 'orn', arpNotes: 'high', arpDown: 12, arpVel: 0.05 },
  crown: { part: 'orn', vel: 0.07, top: 88 },
  cast: { keys: [53, 50, 53], chord: [['bed'], ['viola', 0.8]], bass: [['bass', -12]], sing: [['lead']], ring: [['bells']], hold: [['viola', 12, 0.6]], top: 88, rolled: 0.05 },
  loud: 0.1, gain: 1.6, sectionAt: THIRDS, hall: { room: 0.8, damp: 0.6, wet: 0.2 }, most: 10,
  parts: {
    lead: { ...FELT, len: 3.5, ring: true, most: 8 }, orn: { ...FELT, vel: 0.5, len: 1.5 }, ask: { ...FELT, vel: 0.5, len: 2 },
    bells: { ...FELT, vel: 0.6, len: 3, pan: 0.2 },
    bass: { ...FELT, vel: 0.9, len: 4, most: 4, pan: -0.15 },
    bed: { ...CELLOS, len: 9, most: 4 }, viola: { ...VIOLAS, len: 9, most: 3, pan: 0.15 },
  },
  // ladder: F pentatonic from C4
  sections: [
    [K(41, [41, 48, 52, 57], [69, 72, 76], [60, 62, 65, 67, 69, 72, 74, 77, 79], [69, 72, 74, 72], [72, 69, 67, 69]),
      K(38, [38, 45, 53, 57], [65, 69, 74], [60, 62, 65, 67, 69, 72, 74, 77, 79], [69, 65, 62, 65], [65, 67, 69, 72]),
      K(46, [46, 53, 57, 62], [69, 74, 77], [60, 62, 65, 67, 69, 72, 74, 77, 79], [74, 72, 69, 67], [69, 72, 74, 77]),
      K(48, [48, 55, 58, 62], [67, 72, 74], [60, 62, 65, 67, 69, 72, 74, 77, 79], [72, 74, 72, 67], [69, 67, 65, 67])],
    [K(45, [45, 52, 55, 60], [69, 72, 76], [60, 62, 64, 67, 69, 72, 74, 76, 79], [72, 69, 67, 64], [67, 69, 72, 69]),
      K(38, [38, 45, 53, 60], [65, 69, 72], [60, 62, 65, 67, 69, 72, 74, 77, 79], [69, 72, 74, 72], [72, 69, 65, 69]),
      K(43, [43, 50, 53, 58], [65, 70, 74], [58, 60, 62, 65, 67, 70, 72, 74, 77], [70, 67, 65, 62], [65, 67, 70, 67]),
      K(48, [48, 55, 58, 64], [67, 70, 76], [60, 62, 64, 67, 70, 72, 74, 76, 79], [76, 74, 72, 70], [72, 70, 67, 70])],
    [K(46, [46, 53, 57, 62], [74, 77, 81], [62, 65, 67, 69, 72, 74, 77, 79, 81], [77, 81, 79, 77], [79, 77, 74, 77]),
      K(45, [45, 53, 57, 60], [72, 77, 81], [62, 65, 67, 69, 72, 74, 77, 79, 81], [81, 79, 77, 74], [77, 79, 81, 84]),
      K(43, [43, 50, 53, 58], [74, 77, 82], [62, 65, 67, 70, 72, 74, 77, 79, 82], [77, 74, 72, 70], [72, 74, 77, 79]),
      K(48, [48, 55, 58, 65], [72, 77, 79], [62, 65, 67, 69, 72, 74, 77, 79, 81], [79, 77, 74, 72], [74, 77, 79, 81])],
  ],
  state: () => ({ mid: still() }),
  pads(x) { if (x.sec >= 1) pad(x, this.mid, 'viola', x.C.bed.slice(-2).map(m => m + 12), 0.14, 9); },
  intro(x) {
    const t = x.t;
    x.add('bed', t, 41, 0.18, 7); x.add('bed', t + 0.4, 48, 0.14, 7);
    roll(x, 'lead', t + 0.3, [53, 60, 65, 69], 0.2, 0.18, 3);
  },
  lead(x, note) {
    const k = kindOf(x), m = pick(this, x, note);
    if (m == null) return honor(x, 'bass', 0.24);
    x.add('lead', x.t, m, 0.28, 3.5);
    x.add('orn', x.t + 0.12, m - 12 >= 53 ? m - 12 : m + 12, 0.12, 2.5);
  },
  flip(x) {
    const k = kindOf(x), m = this.pitchBy === 'tile' && k >= 0 ? (rung(k) >= 0 ? x.C.ladder[rung(k)] : x.C.root + 24) : x.C.high[0];
    x.add('ask', x.t, m, 0.16, 2);
  },
  change(x) { this.pads(x); },
  answer(x, kind) { this.pads(x); if (x.rush && kind === 'place') at(x, 1, w => x.add('orn', w, x.C.high[0], 0.08, 3)); },
  home(x, tone, rank) {
    roll(x, 'lead', x.t, [x.C.root + 12, ...x.C.bed.slice(1).map(m => m + 12), tone], 0.14, j => 0.16 + 0.015 * j, 4);
    x.add('bed', x.t, x.C.root, 0.18, 6);
    this.pads(x);
  },
  stock(x) { roll(x, 'orn', x.t, x.C.high.slice().reverse(), 0.1, 0.12, 1.5); },
  invalid(x) { x.add('ask', x.t, x.C.root + 12, 0.12, 1); },
  win(x) {
    const t = x.t, home = t + 1.4;
    for (const b of this.mid.notes) b.dur = Math.min(b.dur, t - b.t + 1.6);
    roll(x, 'lead', t, [60, 65, 69, 72, 76, 77, 81], 0.14, j => 0.16 + 0.012 * j, 3);
    x.add('bass', home, 29 + 12, 0.28, 5);
    for (const m of [41, 48, 57]) x.add('bed', home, m, 0.22, 8);
    for (const m of [64, 69, 72]) x.add('viola', home + 0.3, m, 0.16, 7);
    roll(x, 'lead', home + 0.5, [65, 69, 72, 76, 79], 0.28, 0.2, 4);
  },
  over(x) {
    const t = x.t;
    this.mid = still();
    x.add('bed', t + 0.1, 43, 0.2, 6); x.add('bed', t + 0.1, 50, 0.16, 6);
    const end = fall(x, 'lead', [74, 72, 70, 67], { from: 0.5, gap: 0.6, vel: 0.22, len: 3.5 });
    x.add('viola', end + 0.6, 65, 0.1, 5);
  },
};

// ---------- A2  Pavilion, re-voiced (2026-12-13) ----------
// Sudoku's own Score (Blue Glaze) leads on the same dan tranh, so here the pairs move to a plucked
// psaltery (brighter, glassier, a hammered-dulcimer cousin), a fourth higher; the zither keeps only
// the low honor tiles and its glissando when a layer clears. Everything else is Pavilion.
const PLUCK = rec('pluckpsaltery', { release: 0.5, level: 1.05, soften: 2800 });
const UP = [[68, 71, 73, 75, 78, 80, 83, 85, 87], [68, 71, 73, 75, 78, 80, 83, 85, 87], [71, 73, 75, 78, 80, 83, 85, 87, 90]];
export const Pavilion2 = {
  ...Pavilion, id: 'pavilion2', name: 'Pavilion (psaltery lead)', players: 'plucked psaltery, zither, bowed psaltery, hand bells, gong', leadName: 'Psaltery',
  crown: { part: 'orn', vel: 0.07, top: 90 },
  parts: { ...Pavilion.parts, lead: { ...PLUCK, len: 3.5, ring: true, most: 8 }, orn: { ...PLUCK, vel: 0.55, len: 1.2 }, ask: { ...PLUCK, vel: 0.5, len: 2, pan: -0.05 }, bells: { ...PLUCK, vel: 0.6, len: 3, pan: 0.25 } },
  sections: Pavilion.sections.map((sec, i) => sec.map(C => ({ ...C, ladder: UP[i] }))),
  lead(x, note) {
    const k = kindOf(x), m = pick(this, x, note);
    if (m == null) return honor(x, 'bass', 0.26);
    x.add('lead', x.t, m, 0.3, 3.5);
    x.add('orn', x.t + 0.11, m - 12, 0.12, 2);
    if (k >= 34) x.add('hb', x.t + 0.2, { which: k === 34 ? 0 : 1 }, 0.16, 3);
  },
  win(x) {
    const t = x.t, home = t + 1.6;
    for (const b of this.mid.notes) b.dur = Math.min(b.dur, t - b.t + 1.6);
    x.add('gliss', t, { which: 0 }, 0.26, 6);
    x.add('gong', home, { which: 1 }, 0.18, 8);
    x.add('bass', home, 47, 0.3, 5);
    for (const m of [47, 54, 59]) x.add('bed', home, m, 0.24, 8);
    for (const m of [75, 78, 83]) x.add('air', home + 0.4, m, 0.14, 7);
    roll(x, 'lead', home + 0.3, [71, 75, 78, 80, 83, 87], 0.16, j => 0.18 + 0.008 * j, 4);
    x.add('hb', home + 2.2, { which: 0 }, 0.16, 3);
  },
};

export const DRAFTS = { pavilion: Pavilion, pavilion2: Pavilion2, moongate: MoonGate, ink: Ink };
