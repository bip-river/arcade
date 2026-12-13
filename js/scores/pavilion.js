// Pavilion: Mahjong's own Score (2026-12-13; round 1 draft A2, my read with all of Jack's
// answers: a pair's note is the tile's own; the first tile asks, its mate answers; a held chord
// between moves with a soft pulse later on; a layer cleared is a landmark; no moves left settles
// unresolved, no noise; Mahjong rests like a thinking game, after a minute). Mahjong is not a
// conductor game: the music keeps the player company while they look for pairs.
//
// An afternoon pavilion by the water. A plucked psaltery plays every pair; a dan tranh (a zither,
// cousin of the guzheng, its strings tuned to five notes: B, C#, D#, F#, G#) gives the low notes
// and its own slow glissando when a layer clears; a bowed psaltery holds a thin high air over low
// cellos; a Nepalese hand bell rings for flowers and seasons; a soft gong marks the landmarks. Every
// note of the Score is one of the zither's five, so whatever overlaps is in tune. (Sudoku's own
// Score leads on the dan tranh, so here it never carries the pairs.)
//
// A pair is a question and its answer: the first tile picked sounds its note softly (flip), and
// its mate answers on the same note with the string an octave under it (lead). The note is the
// tile's own (`pitchBy: 'tile'`): the 1 to 9 of a suit climb a ladder of nine notes, winds and
// dragons are low open fifths on the zither, flowers and seasons ring the hand bell. So the board
// sounds like what it shows. ('tune' instead takes the next note of a slow line; 'layer' sets the
// note by how high the tile sat.) Heard from where the tile is on the board (o.pan, `spread`).
// The journey is the board coming down: B (settled), then G# minor (a little wistful), then
// opening out, higher and wider; the win comes home to B with the glissando and the gong.
// What the game reports (games/mahjong.js): select { kind, pan, z }, match { kind, pan, z, bell,
// layer }, undo, gather (shuffle), over (no moves), win, and how much of the board is gone.
// Recordings (CC0, VCSL): psaltery (plucked and bowed), dan tranh and its glissandi, Nepalese hand
// bell, gong; VSCO 2 cellos.
import { roll, still, pad, THIRDS } from '../core/score.js';
import { rec, hit, fall, at } from './shared.js';

const K = (root, bed, high, ladder, a, b) => ({ root, bed, high, ladder, phrases: [a, b] });
// a tile: 0 to 8 dots, 9 to 17 bars, 18 to 26 numbers, 27 to 30 winds, 31 to 33 dragons, 34 flowers, 35 seasons
const kindOf = x => (x.o && x.o.kind != null ? x.o.kind : -1);
const rung = k => (k >= 0 && k < 27 ? k % 9 : -1);
// The note a tile plays (null: an honor tile, played low on the zither).
export function pick(S, x, note) {
  const L = x.C.ladder, k = kindOf(x), by = S.pitchBy;
  if (by === 'tile' && k >= 0) { const r = rung(k); return r >= 0 ? L[r] : k >= 34 ? L[L.length - 2] : null; }
  if (by === 'layer' && x.o && x.o.z != null) return L[Math.min(L.length - 1, 1 + 2 * x.o.z)];
  return note;
}
// winds a low open fifth, dragons the same an octave up
const honor = (x, vel) => { const k = kindOf(x), r = x.C.root + (k >= 31 ? 24 : 12); x.add('bass', x.t, r, vel, 3); x.add('bass', x.t + 0.06, r + 7, vel * 0.85, 3); };

const PLUCK = rec('pluckpsaltery', { release: 0.5, level: 1.05, soften: 2800 });
const DT = rec('dantranh', { release: 0.5, level: 1, soften: 3200 });
const BOW = rec('bowpsaltery', { attack: 0.8, release: 2, level: 0.45, soften: 2600 });
const CELLO = rec('cellos', { attack: 1, release: 2.4, level: 0.16, soften: 1600 });
// ladder: what the 1 to 9 of a suit play, all five notes from G#4 up (a step higher at the end)
const L1 = [68, 71, 73, 75, 78, 80, 83, 85, 87], L3 = [71, 73, 75, 78, 80, 83, 85, 87, 90];

export const Pavilion = {
  id: 'pavilion', game: 'mahjong', pitchBy: 'tile', bpm: 72, spread: 0.5,
  name: 'Pavilion', collection: 'Mahjong', players: 'psaltery, zither, hand bells, gong', leadName: 'Psaltery', leadIcon: 'dulcimer', leads: ['harp', 'kalimba'],
  touch: { part: 'orn', vel: 0.06, len: 0.3 },
  // the cellos' recorded notes run 7 to 10 s, so the held bed is struck again every two bars
  amb: { level: 1, hold: 'bed', notes: 'bed', bars: 2, low: null, arp: 'orn', arpNotes: 'high', arpDown: 0, arpVel: 0.045 },
  crown: { part: 'orn', vel: 0.07, top: 90 },
  // the four endings every Score shares (endings.js), on this band
  cast: { keys: [59, 56, 59], chord: [['bed'], ['air', 0.7]], bass: [['bass', -12]], sing: [['lead']], ring: [['bells']], hold: [['air', 12, 0.6]], top: 90, rolled: 0.06 },
  loud: 0.1, gain: 1.7, sectionAt: THIRDS, hall: { room: 0.86, damp: 0.5, wet: 0.26 }, most: 10,
  parts: {
    lead: { ...PLUCK, len: 3.5, ring: true, most: 8 }, orn: { ...PLUCK, vel: 0.55, len: 1.2 }, ask: { ...PLUCK, vel: 0.5, len: 2, pan: -0.05 },
    bells: { ...PLUCK, vel: 0.6, len: 3, pan: 0.25 },
    bass: { ...DT, vel: 0.75, len: 4, most: 4, pan: -0.1 },
    bed: { ...CELLO, len: 9, most: 4 }, air: { ...BOW, ring: false, len: 8, most: 3, pan: 0.2 },
    hb: { ...hit('handbells', { level: 0.45, release: 1 }), len: 3, most: 3, pan: 0.25 },
    gong: { ...hit('gong', { level: 0.35, release: 2 }), len: 8, most: 2, pan: 0 },
    gliss: { ...hit('dangliss', { level: 0.4, release: 1.5 }), len: 6, most: 1, pan: 0.05 },
  },
  sections: [
    // B (gong mode): settled, open
    [K(47, [47, 54, 59], [71, 75, 78], L1, [71, 73, 75, 73], [75, 71, 68, 71]),
      K(44, [44, 51, 56], [68, 71, 75], L1, [68, 71, 73, 71], [71, 68, 66, 68]),
      K(47, [47, 54, 63], [71, 75, 80], L1, [75, 78, 75, 73], [73, 71, 68, 71]),
      K(54, [54, 61, 68], [73, 78, 80], L1, [78, 75, 73, 75], [73, 71, 73, 75])],
    // G# minor (yu mode): a little wistful
    [K(44, [44, 51, 59, 63], [68, 71, 75], L1, [68, 71, 75, 73], [71, 68, 66, 68]),
      K(49, [49, 56, 61, 66], [68, 73, 78], L1, [73, 71, 68, 66], [68, 71, 73, 71]),
      K(42, [42, 49, 54, 61], [66, 73, 78], L1, [66, 68, 73, 71], [68, 66, 63, 66]),
      K(44, [44, 51, 56, 63], [68, 75, 80], L1, [75, 73, 71, 68], [71, 73, 75, 78])],
    // opening out: higher, wider, toward B
    [K(47, [47, 54, 59, 63], [75, 78, 83], L3, [78, 80, 83, 80], [80, 78, 75, 78]),
      K(54, [54, 61, 66, 68], [73, 78, 80], L3, [78, 75, 73, 75], [75, 78, 80, 78]),
      K(44, [44, 51, 56, 63], [75, 80, 83], L3, [80, 83, 80, 78], [78, 75, 73, 75]),
      K(49, [49, 56, 61, 66], [73, 78, 80], L3, [73, 75, 78, 80], [80, 78, 75, 73])],
  ],
  state: () => ({ mid: still() }),
  pads(x) { if (x.sec >= 1) pad(x, this.mid, 'air', x.C.high.slice(0, 2), 0.14, 8); },
  intro(x) {
    const t = x.t;
    x.add('bed', t, 47, 0.18, 7); x.add('bed', t + 0.5, 54, 0.14, 7);
    roll(x, 'bass', t + 0.4, [59, 63, 66, 71], 0.18, 0.2, 3);
  },
  // the answer: the tile's note, and the string an octave under it a moment later
  lead(x, note) {
    const k = kindOf(x), m = pick(this, x, note);
    if (m == null) return honor(x, 0.26);
    x.add('lead', x.t, m, 0.3, 3.5);
    x.add('orn', x.t + 0.11, m - 12, 0.12, 2);
    if (k >= 34) x.add('hb', x.t + (k === 34 ? 0.2 : 0.3), { which: 0 }, k === 34 ? 0.16 : 0.13, 3);
  },
  // the question: the first tile picked, its note, soft
  flip(x) {
    const k = kindOf(x), m = this.pitchBy === 'tile' && k >= 0 ? (rung(k) >= 0 ? x.C.ladder[rung(k)] : x.C.root + 24) : x.C.high[0];
    x.add('ask', x.t, m, 0.2, 2);
  },
  change(x) { this.pads(x); },
  // after a quick run of pairs, the bowed psaltery breathes one high note. Never after one move.
  answer(x, kind) { this.pads(x); if (x.rush && kind === 'place') at(x, 1, w => x.add('air', w, x.C.high[1], 0.1, 4)); },
  // a layer cleared away: the zither's slow glissando and a soft gong, then the pair's note
  home(x, tone, rank) {
    x.add('gliss', x.t, { which: 0 }, 0.22, 6);
    x.add('gong', x.t + 0.05, { which: 0 }, 0.14 + 0.02 * Math.min(4, rank / 2), 7);
    x.add('lead', x.t + 1.1, tone, 0.24, 3.5);
    this.pads(x);
  },
  // a shuffle: the psaltery runs down the chord
  stock(x) { roll(x, 'orn', x.t, x.C.high.slice().reverse(), 0.09, 0.14, 1.5); },
  invalid(x) { x.add('ask', x.t, x.C.root + 24, 0.14, 1); },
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
  // no moves left: a soft gong, the cellos on C# (no home), the psaltery falls and stops short
  over(x) {
    const t = x.t;
    this.mid = still();
    x.add('gong', t, { which: 0 }, 0.16, 7);
    x.add('bed', t + 0.2, 49, 0.2, 6); x.add('bed', t + 0.2, 56, 0.16, 6);
    const end = fall(x, 'lead', [75, 73, 68, 66], { from: 0.6, gap: 0.6, vel: 0.24, len: 3.5 });
    x.add('air', end + 0.6, 73, 0.1, 5);
  },
};
