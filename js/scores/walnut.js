// Walnut: Mines' own Score (2026-12-13; round 1 draft A, Jack's pick, with all his answers:
// a dig's note follows the number it shows; a mine sinks the music, no bang; Mines rests like a
// thinking game, after a minute). Mines is not a conductor game: the music supports focus.
//
// The tray itself plays: a soft-mallet marimba on the walnut, cellos under the felt, hand chimes
// when ground opens. Between moves it plays no tune of its own, only the held cellos, so nothing
// competes with thinking. A dig is one marimba note, heard from where it is on the board
// (`spread`), and its pitch is the number it uncovers (`pitchBy: 'number'`): a blank or a 1 low
// and settled, a 2 or 3 a step up the chord, a 4 or more reaching for a high, tense color with a
// chime answering it. So the board sounds like what it says.
// Ground opening rolls across the marimba with one chime over it (its own peal). A flag is a soft
// wooden knock and a low muted bar; taking it back is the knock alone.
// The journey is the field clearing: D Dorian at first (cellos only), violas join at a third
// cleared, it turns toward F for the last third, and the win is a D major sunrise. A mine: one low
// log drum, the cellos sink a half step, the marimba falls and stops short of home.
// What the game reports (games/mines.js): dig { num, pan }, clear { n, pan }, flag { pan },
// unflag { un, pan }, boom, win, and how much of the field is open.
// Recordings: VCSL marimba (soft mallets), hand chimes, slit drum, woodblock; VSCO 2 cellos, violas (CC0).
import { roll, still, pad, THIRDS } from '../core/score.js';
import { rec, hit, fall, at } from './shared.js';

const K = (root, bed, high, ladder, a, b) => ({ root, bed, high, ladder, phrases: [a, b] });
const num = x => Math.max(0, Math.min(8, (x.o && x.o.num) || 0));
// What a dig's pitch follows: 'number' (the number it shows), 'column' (left low, right high) or
// 'tune' (the next note of a slow line). Walnut follows the number; the others are kept for trying.
function pick(S, x, note) {
  const L = x.C.ladder, by = S.pitchBy;
  if (by === 'number') return L[Math.min(L.length - 1, num(x))];
  if (by === 'column') return L[Math.max(0, Math.min(L.length - 1, Math.round((((x.o && x.o.pan) || 0) + 1) / 2 * (L.length - 1))))];
  return note;
}

const MAR = rec('marimba', { release: 0.35, level: 0.9 });
const CHIME = rec('handchimes', { attack: 0.01, release: 1.2, level: 0.6 });
const CELLO = rec('cellos', { attack: 0.9, release: 2.2, level: 0.26, soften: 1800 });
const VIOLA = rec('violas', { attack: 0.9, release: 2.2, level: 0.2, soften: 2200 });

export const Walnut = {
  id: 'walnut', game: 'mines', pitchBy: 'number', bpm: 120, spread: 0.55,
  name: 'Walnut', collection: 'Mines', players: 'marimba, cellos, hand chimes', leadName: 'Marimba', leadIcon: 'marimba', leads: ['kalimba', 'piano'],
  touch: { part: 'orn', vel: 0.07, len: 0.25 },
  amb: { level: 1, hold: 'bed', notes: 'bed', low: null, arp: 'shine', arpNotes: 'high', arpDown: 0, arpVel: 0.05 },
  crown: { part: 'chime', vel: 0.08, top: 88 },
  // the four endings every Score shares (endings.js), on this band: F, F, then D
  cast: { keys: [53, 53, 50], chord: [['bed'], ['viola', 0.8]], bass: [['bass', -12]], sing: [['lead']], ring: [['chime']], hold: [['viola', 7, 0.6]], top: 88, rolled: 0.05 },
  loud: 0.1, gain: 1.9, sectionAt: THIRDS, hall: { room: 0.84, damp: 0.55, wet: 0.24 }, most: 10,
  parts: {
    lead: { ...MAR, len: 1.6, ring: true, most: 8 }, orn: { ...MAR, vel: 0.6, len: 0.4 },
    // the roll of ground opening: every other note on `bells`, so a peal of five is five bells
    bells: { ...MAR, vel: 1.3, len: 1.2, most: 12, pan: 0.1 }, roll: { ...MAR, vel: 1.3, len: 1.2, most: 12, pan: -0.1 },
    bass: { ...MAR, vel: 1.1, len: 2, most: 3, pan: -0.1 },
    bed: { ...CELLO, len: 9, most: 4 }, viola: { ...VIOLA, len: 9, most: 3, pan: 0.15 },
    shine: { ...CHIME, len: 4, most: 4, pan: 0.2 }, chime: { ...CHIME, len: 5, most: 6, pan: 0.1 },
    knock: { ...hit('woodblock', { level: 0.5, release: 0.1 }), len: 0.3, pan: 0 },
    log: { ...hit('slitdrum', { level: 0.5, release: 0.4 }), len: 1.2 },
  },
  // ladder: what each number plays, a blank first. Low and settled to high and tense.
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
  state: () => ({ mid: still() }),
  pads(x) { if (x.sec >= 1) pad(x, this.mid, 'viola', x.C.bed.slice(-2).map(m => m + 12), 0.16, 9); },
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
  // After a quick run of digs (a deduction worked through), one soft chime: a breath out. Never
  // after a single move, so a long think stays quiet.
  answer(x, kind) { this.pads(x); if (x.rush && kind === 'place') at(x, 1, w => x.add('shine', w, x.C.high[0], 0.07, 3)); },
  // ground opening: the marimba rolls up the chord, one chime rings over it
  peal(x, k) {
    const H = [...x.C.bed.slice(-2).map(m => m + 24), ...x.C.high];
    for (let i = 0; i < 2 * k; i++) {
      let m = H[i % H.length] + (i >= H.length ? 12 : 0); if (m > 81) m -= 12;
      x.add(i % 2 ? 'roll' : 'bells', x.t + i * 0.07, m, 0.16 + 0.01 * i, 1.2);
    }
    const top = x.C.high[2] + 12 > 88 ? x.C.high[1] : x.C.high[2] + 12;
    x.add('chime', x.t + 2 * k * 0.07 + 0.05, top, 0.14, 5);
    this.pads(x);
  },
  home(x, tone) { x.add('chime', x.t, tone + 12 > 88 ? tone : tone + 12, 0.14, 4); x.add('bells', x.t, tone, 0.18, 1.2); },
  flip(x) {
    const un = x.o && x.o.un;
    x.add('knock', x.t, { which: 0 }, un ? 0.14 : 0.26, 0.3);
    if (!un) x.add('orn', x.t + 0.01, x.C.root + 24, 0.18, 0.35);
  },
  invalid(x) { x.add('orn', x.t, x.C.root + 12, 0.16, 0.25); },
  win(x) {
    const t = x.t, home = t + 1.2;
    for (const b of this.mid.notes) b.dur = Math.min(b.dur, t - b.t + 1.6);
    roll(x, 'bells', t, [50, 54, 57, 62, 66, 69, 74, 78, 81], 0.075, j => 0.18 + 0.012 * j, 1.6);
    x.add('bass', home, 38, 0.24, 3);
    for (const m of [38, 45, 50]) x.add('bed', home, m, 0.24, 8);
    for (const m of [62, 66, 69]) x.add('viola', home + 0.3, m, 0.18, 7);
    roll(x, 'chime', home + 0.2, [74, 78, 81, 86], 0.32, 0.16, 6);
    x.add('lead', home + 2.2, 74, 0.22, 3); x.add('lead', home + 2.6, 76, 0.18, 3); x.add('lead', home + 3.0, 78, 0.24, 4);
  },
  over(x) {
    const t = x.t;
    this.mid = still();
    x.add('log', t, { which: 0 }, 0.4, 1.2);
    x.add('bed', t + 0.2, 37, 0.24, 6); x.add('bed', t + 0.2, 44, 0.18, 6);
    const end = fall(x, 'lead', [69, 65, 62, 61], { from: 0.6, gap: 0.55, vel: 0.24, len: 2.4 });
    x.add('chime', end + 0.8, 64, 0.08, 4);
  },
};
