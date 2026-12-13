// Three drafts of Dominoes' own Score (round 1, 2026-12-13). Dominoes is not a conductor game:
// two players take turns, and the music keeps them company while they think.
// What every draft shares (the Dominoes ideas):
//   - the spots are notes: each number, blank to six, is one of seven notes, low to high
//     (a `ladder` on every chord). A tile plays its two numbers: first, softly, the number it
//     joins on (that note was heard when the end was left open, so the line links note to note,
//     as the tiles do), then the number it leaves open
//   - two voices: your tiles on one instrument, the other side's on another, a little lower and
//     to the left, so the hand is a conversation. Between friends, Player 1 and Player 2
//   - a double is its note with its octave, struck together
//   - drawing from the pile moves the harmony on; a pass is a held breath (two soft notes falling)
//   - when a player is down to one tile, the band leans in: a held chord that has not resolved
//   - the last tile of a hand is a flourish; the hand's end resolves it (warmer when you won it)
//   - the match is the journey: the music fills out as the scores climb toward 50
// What the game reports (in the PR, dominoes.js): domino { who, a, b, double, left, out, pan },
// draw { who }, pass { who }, hand { won, blocked } after the last tile, deal, win, over, progress.
import { roll, still, pad, THIRDS } from '../../../js/core/score.js';
import { rec, hit, at, fall } from '../../../js/scores/shared.js';

const K = (root, bed, high, ladder, lean) => ({ root, bed, high, ladder, lean, phrases: [[0, 0, 0, 0], [0, 0, 0, 0]] });
const pip = v => Math.max(0, Math.min(6, v | 0));

// A tile, played by the voice of whoever played it. V: { part, shift, lo, hi, vel, len } for that seat.
// `pitchBy`: 'pips' (both numbers, the join softly first), 'open' (only the number left open) or
// 'tune' (a slow tune that ignores the spots: the Score's next note). `other`: 'own' (the other
// side has its own instrument), 'same' (your instrument, lower) or 'quiet' (only your tiles play).
// `clack`: how loud a soft wooden clack is when a tile lands (0 for none), heard at once.
function tile(S, x, note) {
  const o = x.o || {}, who = o.who ? 1 : 0, L = x.C.ladder, t = x.t, by = S.pitchBy || 'pips';
  if (S.clack) x.add('clack', x.raw ?? t, { which: 0 }, S.clack * (who ? 0.8 : 1), 0.25);
  if (who && S.other === 'quiet') return t;
  const V = who && S.other === 'same' ? { ...S.voices[0], shift: S.voices[0].shift - 12, lo: 0, hi: 0, vel: S.voices[0].vel * 0.85 } : S.voices[who];
  const fold = m => { while (V.hi && m > V.hi) m -= 12; while (V.lo && m < V.lo) m += 12; return m; };
  const a = fold((by === 'tune' ? note : L[pip(o.a)]) + V.shift), b = fold((by === 'tune' ? note : L[pip(o.b)]) + V.shift);
  const late = Math.max(0.16, x.E || 0.3);
  if (o.double) {
    x.add(V.part, t, a, V.vel, V.len);
    x.add(V.part, t + 0.02, a + 12, V.vel * 0.8, V.len);
    S.dbl?.(x, a, who);
    return t;
  }
  if (by !== 'pips') { x.add(V.part, t, b, V.vel, V.len); return t; }
  if (o.first || o.link === false) x.add(V.part, t, a, V.vel * 0.8, V.len);
  else if ((S.linkVel ?? 0.55) > 0) x.add(V.part, t, a, V.vel * (S.linkVel ?? 0.55), V.len * 0.6);
  x.add(V.part, t + late, b, V.vel, V.len);
  return t + late;
}

// The band leans in while a player holds one tile: a chord that does not resolve, held until the hand ends.
function lean(S, x) {
  const me = S, o = x.o || {};
  if (o.left !== 1 || o.out || me.leaning) return;
  me.leaning = x.C.lean.map((m, j) => x.add(S.leanPart, x.t + 0.1 + j * 0.06, m + (S.leanUp || 0), S.leanVel ?? 0.12, 12));
}
function unlean(S, x, after = 0.6) {
  if (!S.leaning) return;
  for (const n of S.leaning) n.dur = Math.min(n.dur, x.t - n.t + after);
  S.leaning = null;
}

// ---------- A  Ivory: four hands at an upright piano ----------
// The tiles are ivory, and so are the keys. You play the right hand, the other side the left:
// a duet at one upright piano in a front room, in waltz time. Cellos hold the harmony under it,
// violas from a third of the way to 50, violins for the last third. Tenderness and nostalgic
// happiness: a family game after dinner. E-flat major; the win is a waltz cadence.
const UP = rec('upright', { release: 0.5, level: 1.0 });
const CELLO = rec('cellos', { attack: 0.9, release: 2.2, level: 0.24, soften: 1800 });
const VIOLA = rec('violas', { attack: 0.9, release: 2.2, level: 0.18, soften: 2200 });
const VIOLIN = rec('violins', { attack: 1.0, release: 2.4, level: 0.13, soften: 2600 });
export const Ivory = {
  id: 'ivory', name: 'Ivory', players: 'upright piano four hands, cellos, violas, violins', leadName: 'Upright piano',
  bpm: 92, beats: 3, gain: 1.9, sectionAt: THIRDS, spread: 0.25, most: 12,
  hall: { room: 0.78, damp: 0.6, wet: 0.2 },
  touch: { part: 'touchp', vel: 0.05, len: 0.25 },
  amb: { level: 1, hold: 'bed', notes: 'bed', low: null, arp: 'comp', arpNotes: 'high', arpDown: 12, arpVel: 0.045 },
  voices: [{ part: 'lead', shift: 0, vel: 0.32, len: 2.4 }, { part: 'left', shift: -12, vel: 0.28, len: 2.6 }],
  leanPart: 'viola', leanVel: 0.11, pitchBy: 'pips', other: 'own', clack: 0,
  parts: {
    lead: { ...UP, len: 2.4, ring: true, most: 8, pan: 0.15 }, left: { ...UP, len: 2.6, ring: true, most: 8, pan: -0.2 },
    roll: { ...UP, vel: 0.9, len: 3, most: 12 }, comp: { ...UP, vel: 0.8, len: 0.9, most: 6, pan: -0.1 }, touchp: { ...UP, len: 0.3, pan: 0.15 },
    clack: { ...hit('claves', { level: 0.45, release: 0.08 }), len: 0.25, pan: 0.05 },
    bass: { ...UP, vel: 1.1, len: 2.5, most: 3, pan: -0.25 },
    bed: { ...CELLO, len: 9, most: 4, pan: -0.1 }, viola: { ...VIOLA, len: 9, most: 4, pan: 0.1 }, violin: { ...VIOLIN, len: 9, most: 3, pan: 0.2 },
  },
  // ladder: blank to six. Every note is in the chord or its gentle colors, so any tile sounds well.
  sections: [
    [K(39, [39, 46, 51], [67, 70, 75], [63, 65, 67, 70, 72, 75, 79], [51, 56, 58]),
      K(44, [44, 51, 56], [68, 72, 75], [63, 65, 68, 70, 72, 75, 77], [56, 61, 63]),
      K(36, [36, 43, 48], [67, 72, 75], [63, 65, 67, 70, 72, 75, 79], [48, 53, 55]),
      K(46, [46, 53, 58], [70, 74, 77], [62, 65, 67, 70, 72, 74, 77], [58, 63, 65])],
    [K(36, [36, 43, 48, 51], [67, 72, 75], [60, 63, 67, 70, 72, 75, 79], [48, 53, 55]),
      K(44, [44, 51, 56, 60], [68, 72, 75], [63, 65, 68, 72, 75, 77, 80], [56, 61, 63]),
      K(43, [43, 51, 55, 58], [67, 70, 75], [63, 67, 70, 72, 75, 79, 82], [55, 60, 62]),
      K(46, [46, 53, 58, 62], [70, 74, 77], [62, 65, 70, 72, 74, 77, 81], [58, 63, 65])],
    [K(44, [44, 51, 56, 60], [72, 75, 80], [63, 68, 72, 75, 77, 80, 84], [56, 61, 63]),
      K(46, [46, 53, 58, 62], [70, 74, 77], [65, 70, 72, 74, 77, 79, 82], [58, 63, 65]),
      K(43, [43, 50, 55, 58], [67, 70, 74], [62, 65, 67, 70, 74, 77, 79], [55, 60, 62]),
      K(41, [41, 48, 53, 56], [65, 68, 72], [60, 63, 65, 68, 72, 75, 77], [53, 58, 60])],
  ],
  state: () => ({ mid: still(), hi: still(), leaning: null }),
  pads(x) {
    if (x.sec >= 1) pad(x, this.mid, 'viola', x.C.bed.slice(1, 3).map(m => m + 12), 0.14, 9);
    if (x.sec >= 2) pad(x, this.hi, 'violin', [x.C.high[0], x.C.high[1]], 0.12, 9);
  },
  intro(x) {
    const t = x.t;
    x.add('bed', t, 39, 0.18, 7);
    roll(x, 'roll', t + 0.2, [51, 58, 63, 67], 0.09, 0.16, 3);
  },
  lead(x, note) { tile(this, x, note); lean(this, x); if (x.o && x.o.out) this.last(x); },
  dbl() {},
  // the last tile of the hand: both hands run up the chord, softly
  last(x) {
    const w = x.t + 0.7, L = x.C.ladder;
    roll(x, 'roll', w, [x.C.root + 12, ...L.slice(0, 5)], 0.08, j => 0.14 + 0.01 * j, 3);
  },
  change(x) { this.pads(x); if (x.stage >= 1) x.add('bass', x.t, x.C.root + 12, 0.16, 2.5); },
  answer(x) {
    this.pads(x);
    // later in the match, the left hand keeps the waltz between moves: one low note on the next bar
    if (x.stage >= 3 && !x.rush && x.down) x.add('bass', x.down(), x.C.root + 12, 0.12, 2);
  },
  stock(x) { x.add('left', x.t + 0.05, x.C.bed[1] + 12, 0.1, 1.5); if (this.clack) x.add('clack', x.raw ?? x.t, { which: 0 }, this.clack * 0.5, 0.2); },
  home(x) {
    // the hand is over: a rolled chord. Yours: up, and home. Theirs: down, softer. Blocked: it hangs.
    const o = x.o || {}, t = x.t + 0.5, C = x.C;
    unlean(this, x);
    if (o.blocked) { roll(x, 'roll', t, [C.root + 12, C.root + 17, C.root + 19, C.root + 24], 0.12, 0.13, 4); return; }
    const up = [51, 58, 63, 67, 70, 75];
    if (o.won) { x.add('bass', t, 39, 0.24, 4); roll(x, 'roll', t, up, 0.08, j => 0.15 + 0.01 * j, 4); x.add('bed', t, 39, 0.2, 6); }
    else { x.add('bass', t, 44, 0.18, 4); roll(x, 'roll', t, [75, 72, 68, 63, 56], 0.1, 0.12, 4); x.add('bed', t, 44, 0.16, 6); }
  },
  flip(x) {
    // a pass: the player's own voice, two soft notes falling
    const o = x.o || {}, V = this.voices[o.who ? 1 : 0], L = x.C.ladder;
    x.add(V.part, x.t, L[3] + V.shift, 0.14, 1.5); x.add(V.part, x.t + 0.35, L[2] + V.shift, 0.11, 2);
  },
  invalid(x) { x.add('left', x.t, x.C.root + 12, 0.12, 0.4); },
  win(x) {
    const t = x.t, home = t + 1.4;
    unlean(this, x, 0.3);
    for (const b of [...this.mid.notes, ...this.hi.notes]) b.dur = Math.min(b.dur, t - b.t + 1.6);
    x.add('bass', t, 46, 0.22, 2); roll(x, 'roll', t + 0.33, [58, 62, 65, 68], 0.04, 0.15, 1.5); roll(x, 'roll', t + 0.66, [58, 62, 65, 68], 0.04, 0.13, 1.5);
    x.add('lead', t, 74, 0.26, 1.2); x.add('lead', t + 0.66, 77, 0.24, 1.2);
    x.add('bass', home, 39, 0.3, 5); x.add('bed', home, 39, 0.24, 8); x.add('bed', home, 46, 0.2, 8);
    x.add('viola', home + 0.2, 63, 0.16, 7); x.add('violin', home + 0.4, 79, 0.14, 7);
    roll(x, 'roll', home, [51, 55, 58, 63, 67, 70, 75], 0.07, j => 0.16 + 0.012 * j, 5);
    x.add('lead', home + 1.0, 79, 0.24, 4); x.add('lead', home + 1.33, 82, 0.2, 4); x.add('lead', home + 1.66, 87, 0.22, 5);
  },
  over(x) {
    const t = x.t;
    unlean(this, x, 0.3);
    x.add('bed', t + 0.2, 44, 0.2, 7); x.add('bass', t + 0.2, 44, 0.18, 4);
    const end = fall(x, 'left', [67, 65, 63, 60], { from: 0.5, gap: 0.5, vel: 0.24, len: 3 });
    roll(x, 'roll', end + 0.8, [56, 60, 63, 68], 0.12, 0.1, 5);
  },
};

// ---------- B  Malecón: a bolero by the sea wall ----------
// Evening on the sea wall, where people play dominoes on a folding table. Your tiles on a
// small finger-picked guitar (a strumstick, bright like a tres), the other side's on a muted
// trumpet, a voice across the table. Every tile lands with a soft clack of claves, as a real
// tile does. An upright bass walks in from a third of the way to 50; soft bongos for the last
// third. Warm, sociable, a little wistful. A minor to C major; the win opens into C major 9.
const STR = rec('strumstick', { release: 0.3, level: 1.0 });
const MUTE = rec('harmontrumpet', { attack: 0.06, release: 0.35, level: 0.55, soften: 2600 });
const CLAR = rec('clarinet', { attack: 0.5, release: 1.4, level: 0.3, soften: 2000 });
export const Malecon = {
  id: 'malecon', name: 'Malecón', players: 'strumstick, muted trumpet, clarinets, upright bass, claves, bongos', leadName: 'Strumstick',
  bpm: 84, gain: 2.1, sectionAt: THIRDS, spread: 0.3, most: 12,
  hall: { room: 0.6, damp: 0.5, wet: 0.14 },
  touch: { part: 'strum', vel: 0.04, len: 0.25 },
  amb: { level: 1, hold: 'bed', notes: 'bed', low: 'bass', lowVel: 0.1, arp: null },
  voices: [{ part: 'lead', shift: 0, vel: 0.32, len: 1.6 }, { part: 'horn', shift: -12, lo: 57, hi: 75, vel: 0.24, len: 1.1 }],
  linkVel: 0.6, leanPart: 'bed', leanVel: 0.13, pitchBy: 'pips', other: 'own', clack: 0.16,
  parts: {
    lead: { ...STR, len: 1.6, ring: true, most: 8, pan: 0.2 }, strum: { ...STR, vel: 0.8, len: 1.4, most: 10, pan: 0.05 },
    horn: { ...MUTE, len: 1.1, ring: false, pan: -0.25 },
    bed: { ...CLAR, len: 8, most: 4, pan: -0.05 },
    bass: { ...rec('bass', { release: 0.12, level: 1.6 }), vel: 0.7, len: 1.2, pan: -0.05 },
    clack: { ...hit('claves', { level: 0.45, release: 0.08 }), len: 0.25, pan: 0.05 },
    bongo: { ...hit('bongos', { level: 0.5, release: 0.1 }), len: 0.4, pan: 0.15 },
  },
  sections: [
    [K(45, [45, 52, 57, 60], [69, 72, 76], [64, 67, 69, 72, 74, 76, 79], [57, 62, 64]),
      K(50, [50, 57, 60, 65], [69, 72, 74], [62, 65, 69, 72, 74, 77, 81], [62, 67, 69]),
      K(43, [43, 50, 55, 59], [71, 74, 77], [62, 65, 67, 71, 74, 77, 79], [55, 60, 62]),
      K(48, [48, 55, 59, 64], [71, 72, 76], [64, 67, 71, 72, 76, 79, 83], [60, 65, 67])],
    [K(41, [41, 48, 52, 57], [69, 72, 76], [64, 65, 69, 72, 76, 77, 81], [53, 58, 60]),
      K(40, [40, 47, 52, 56], [68, 71, 74], [62, 64, 68, 71, 74, 76, 80], [52, 57, 59]),
      K(45, [45, 52, 55, 60], [67, 69, 72], [64, 67, 69, 72, 76, 79, 81], [57, 62, 64]),
      K(50, [50, 57, 60, 65], [69, 72, 77], [62, 65, 69, 72, 74, 77, 81], [62, 67, 69])],
    [K(41, [41, 48, 52, 57], [72, 76, 79], [65, 69, 72, 76, 79, 81, 84], [53, 58, 60]),
      K(43, [43, 50, 53, 59], [71, 74, 77], [65, 67, 71, 74, 77, 79, 83], [55, 60, 62]),
      K(40, [40, 47, 52, 56], [68, 71, 76], [64, 68, 71, 74, 76, 80, 83], [52, 57, 59]),
      K(45, [45, 52, 55, 60], [69, 72, 76], [64, 67, 69, 72, 76, 79, 81], [57, 62, 64])],
  ],
  state: () => ({ mid: still(), leaning: null }),
  pads(x) { if (x.stage >= 1) pad(x, this.mid, 'bed', x.C.bed.slice(1, 3).map(m => m + 12), 0.12, 8); },
  intro(x) {
    const t = x.t;
    x.add('bass', t, 45, 0.24, 1.6);
    roll(x, 'strum', t + 0.4, [57, 64, 69, 72], 0.03, 0.14, 2);
  },
  lead(x, note) {
    tile(this, x, note); lean(this, x);
    if (x.o && x.o.out) roll(x, 'strum', x.t + 0.75, [x.C.root + 12, ...x.C.high, x.C.high[0] + 12], 0.035, 0.16, 2.5);
  },
  // a double: the claves answer it twice
  dbl(x) { if (this.clack) x.add('clack', x.t + (x.E || 0.36), { which: 0 }, this.clack * 0.75, 0.25); },
  change(x) { this.pads(x); },
  // between moves: from a third of the way, the bass walks one bar of the bolero (root, then fifth);
  // in the last third, the bongos with it. Never in a run, and dropped if the next move comes first.
  answer(x) {
    this.pads(x);
    if (x.rush || x.sec < 1) return;
    const C = x.C;
    at(x, 0.6, w => { x.add('bass', w, C.root, 0.24, 1.0); if (x.sec >= 2) x.add('bongo', w, { which: 0 }, 0.1, 0.3); });
    at(x, 1.6, w => { x.add('bass', w, C.root + 7, 0.18, 0.9); if (x.sec >= 2) x.add('bongo', w, { which: 0 }, 0.08, 0.3); });
  },
  stock(x) { x.add('strum', x.t + 0.05, x.C.high[0] - 12, 0.08, 1); if (this.clack) x.add('clack', x.raw ?? x.t, { which: 0 }, this.clack * 0.5, 0.2); },
  home(x) {
    const o = x.o || {}, t = x.t + 0.5, C = x.C;
    unlean(this, x);
    if (o.blocked) { roll(x, 'strum', t, [52, 59, 62, 64, 71], 0.05, 0.12, 3); x.add('horn', t + 0.3, 71, 0.12, 1.4); return; }
    if (o.won) { x.add('bass', t, 48, 0.26, 2); roll(x, 'strum', t, [48, 55, 59, 64, 67, 74], 0.035, 0.15, 3); x.add('horn', t + 0.4, 67, 0.16, 1.6); }
    else { x.add('bass', t, 45, 0.22, 2); roll(x, 'strum', t, [45, 52, 57, 60, 64, 71], 0.04, 0.13, 3); }
  },
  flip(x) { const o = x.o || {}, V = this.voices[o.who ? 1 : 0], L = x.C.ladder; x.add(V.part, x.t, L[3] + V.shift, 0.13, 1); x.add(V.part, x.t + 0.4, L[2] + V.shift, 0.1, 1.4); },
  invalid(x) { x.add('clack', x.t, { which: 0 }, 0.08, 0.2); x.add('bass', x.t, x.C.root, 0.16, 0.3); },
  win(x) {
    const t = x.t, home = t + 1.3;
    unlean(this, x, 0.3);
    for (const b of this.mid.notes) b.dur = Math.min(b.dur, t - b.t + 1.5);
    x.add('bass', t, 43, 0.26, 1.2); roll(x, 'strum', t, [43, 53, 59, 62, 65], 0.03, 0.15, 1.3);
    x.add('horn', t + 0.2, 65, 0.2, 0.5); x.add('horn', t + 0.6, 67, 0.2, 0.5); x.add('horn', t + 0.95, 71, 0.22, 0.4);
    x.add('clack', t, { which: 0 }, 0.12); x.add('clack', t + 0.43, { which: 0 }, 0.12); x.add('clack', t + 0.86, { which: 0 }, 0.12);
    x.add('bass', home, 36, 0.3, 4); x.add('bed', home, 52, 0.2, 7); x.add('bed', home, 59, 0.18, 7);
    roll(x, 'strum', home, [48, 55, 59, 62, 64, 71, 74, 79], 0.04, j => 0.15 + 0.012 * j, 5);
    x.add('horn', home + 0.1, 72, 0.24, 3.4); x.add('bongo', home, { which: 0 }, 0.12, 0.4);
    roll(x, 'lead', home + 1.4, [79, 83, 86], 0.24, 0.2, 3);
  },
  over(x) {
    const t = x.t;
    unlean(this, x, 0.3);
    x.add('bass', t + 0.2, 40, 0.2, 2); x.add('bed', t + 0.2, 52, 0.16, 6); x.add('bed', t + 0.2, 56, 0.14, 6);
    const end = fall(x, 'horn', [71, 69, 68, 64], { from: 0.5, gap: 0.55, vel: 0.22, len: 1.6 });
    roll(x, 'strum', end + 0.7, [45, 52, 57, 60, 64], 0.06, 0.12, 4);
  },
};

// ---------- C  Teahouse: two zithers and a bowed psaltery ----------
// Dominoes began in China, about nine hundred years ago. A quiet room with tea: your tiles
// on a dan tranh (a Vietnamese zither, like the guzheng), the other side's on a plucked
// psaltery, high and clear. A bowed psaltery holds a soft drone and moves with the harmony
// from a third of the way; a small hand bell rings for doubles. Serenity, with a little
// mystery; the last third opens wider, and the win is a bell over an open fifth.
// D major pentatonic (D E F# A B), slow.
const ZITHER = rec('dantranh', { release: 0.45, level: 1.0 });
const PLUCK = rec('psalterypluck', { release: 0.4, level: 0.8 });
const BOW = rec('psaltery', { attack: 0.7, release: 1.8, level: 0.22, soften: 2600 });
const BELL = rec('handbells', { attack: 0.005, release: 1.5, level: 0.45 });
export const Teahouse = {
  id: 'teahouse', name: 'Teahouse', players: 'dan tranh, psaltery bowed and plucked, hand bell, gong', leadName: 'Dan tranh',
  bpm: 72, gain: 2.8, sectionAt: THIRDS, spread: 0.3, most: 12,
  hall: { room: 0.86, damp: 0.5, wet: 0.26 },
  touch: { part: 'pl', vel: 0.05, len: 0.3 },
  amb: { level: 1, hold: 'bed', notes: 'bed', low: null, arp: null },
  voices: [{ part: 'lead', shift: 0, vel: 0.32, len: 2.6 }, { part: 'pl', shift: 12, lo: 70, hi: 91, vel: 0.2, len: 2 }],
  linkVel: 0.5, leanPart: 'bed', leanVel: 0.12, leanUp: 12, pitchBy: 'pips', other: 'own', clack: 0,
  parts: {
    lead: { ...ZITHER, len: 2.6, ring: true, most: 8, pan: 0.2 }, bass: { ...ZITHER, vel: 1, len: 3, most: 4, pan: -0.1 },
    pl: { ...PLUCK, len: 2, ring: true, most: 8, pan: -0.3 },
    bed: { ...BOW, ring: false, len: 10, most: 4, pan: 0 },
    bell: { ...BELL, len: 4, most: 3, pan: 0.15 },
    gong: { ...hit('gong', { level: 0.4, release: 1.5 }), len: 5, pan: 0 },
    clack: { ...hit('claves', { level: 0.45, release: 0.08 }), len: 0.25, pan: 0.05 },
  },
  sections: [
    [K(50, [50, 57], [74, 78, 81], [62, 64, 66, 69, 71, 74, 76], [62, 67, 69]),
      K(50, [50, 57], [74, 76, 81], [62, 64, 66, 69, 71, 74, 78], [62, 67, 69]),
      K(47, [47, 54], [71, 74, 78], [59, 62, 64, 66, 71, 74, 76], [59, 64, 66]),
      K(50, [50, 57], [74, 78, 81], [62, 64, 66, 69, 71, 74, 76], [62, 67, 69])],
    [K(43, [43, 50, 55], [71, 74, 79], [62, 64, 67, 71, 74, 76, 79], [55, 60, 62]),
      K(50, [50, 57, 62], [74, 78, 81], [62, 66, 69, 71, 74, 78, 81], [62, 67, 69]),
      K(47, [47, 54, 59], [71, 74, 78], [59, 62, 66, 69, 71, 74, 78], [59, 64, 66]),
      K(45, [45, 52, 57], [69, 73, 76], [61, 64, 66, 69, 71, 76, 78], [57, 62, 64])],
    [K(43, [43, 50, 55, 59], [74, 79, 83], [64, 67, 71, 74, 76, 79, 83], [55, 60, 62]),
      K(40, [40, 47, 52, 55], [71, 76, 79], [62, 64, 67, 71, 74, 76, 79], [52, 57, 59]),
      K(47, [47, 54, 59, 62], [74, 78, 83], [62, 66, 69, 71, 74, 78, 81], [59, 64, 66]),
      K(45, [45, 52, 57, 61], [73, 76, 81], [64, 66, 69, 71, 73, 76, 81], [57, 62, 64])],
  ],
  state: () => ({ mid: still(), leaning: null }),
  pads(x) { if (x.sec >= 1) pad(x, this.mid, 'bed', x.C.bed.slice(-2).map(m => { while (m < 69) m += 12; return m; }), 0.12, 10); },
  intro(x) {
    const t = x.t;
    x.add('bed', t, 69, 0.14, 8); x.add('bed', t + 0.5, 74, 0.12, 8);
    x.add('bass', t + 0.3, 50, 0.2, 3);
  },
  lead(x, note) {
    const end = tile(this, x, note); lean(this, x);
    if (x.o && x.o.out) { roll(x, 'lead', end + 0.4, [...x.C.ladder.slice(2)], 0.11, j => 0.12 + 0.012 * j, 3); x.add('bell', end + 1.2, x.C.high[2] > 84 ? x.C.high[1] : x.C.high[2], 0.14, 4); }
  },
  // a double: the hand bell rings its note, an octave up, very softly
  dbl(x, m) { x.add('bell', x.t + 0.06, m + 12 > 88 ? m : m + 12, 0.1, 4); },
  change(x) { this.pads(x); if (x.sec >= 1 && !x.rush) x.add('bass', x.t, x.C.root + 12, 0.14, 3); },
  answer(x) {
    this.pads(x);
    // the last third: after a quiet move, the zither touches the chord's high note once, far off
    if (x.sec >= 2 && !x.rush) at(x, 1.5, w => x.add('lead', w, x.C.high[1], 0.07, 3));
  },
  stock(x) { x.add('bass', x.t + 0.05, x.C.root + 12, 0.12, 2); if (this.clack) x.add('clack', x.raw ?? x.t, { which: 0 }, this.clack * 0.5, 0.2); },
  home(x) {
    const o = x.o || {}, t = x.t + 0.5, C = x.C;
    unlean(this, x);
    if (o.blocked) { x.add('bass', t, 52, 0.16, 3); x.add('lead', t + 0.3, 64, 0.12, 3); x.add('lead', t + 0.6, 69, 0.1, 3); return; }
    if (o.won) { x.add('bass', t, 50, 0.22, 4); roll(x, 'lead', t + 0.1, [62, 66, 69, 74], 0.14, 0.15, 4); x.add('bell', t + 0.7, 81, 0.12, 4); }
    else { x.add('bass', t, 47, 0.18, 4); roll(x, 'pl', t + 0.1, [78, 74, 71, 66], 0.16, 0.13, 4); }
  },
  flip(x) { const o = x.o || {}, V = this.voices[o.who ? 1 : 0], L = x.C.ladder; x.add(V.part, x.t, L[3] + V.shift, 0.13, 2); x.add(V.part, x.t + 0.45, L[2] + V.shift, 0.1, 2.5); },
  invalid(x) { x.add('bass', x.t, x.C.root + 12, 0.12, 0.5); },
  win(x) {
    const t = x.t, home = t + 1.6;
    unlean(this, x, 0.3);
    for (const b of this.mid.notes) b.dur = Math.min(b.dur, t - b.t + 1.8);
    roll(x, 'lead', t, [62, 64, 66, 69, 71, 74], 0.12, j => 0.16 + 0.01 * j, 2.5);
    x.add('gong', home, { which: 0 }, 0.14, 5);
    x.add('bass', home, 38, 0.26, 5); x.add('bass', home, 45, 0.2, 5);
    x.add('bed', home, 69, 0.18, 8); x.add('bed', home, 74, 0.16, 8);
    x.add('bell', home + 0.4, 74, 0.16, 5); x.add('bell', home + 1.4, 81, 0.12, 5);
    roll(x, 'pl', home + 0.8, [78, 81, 86], 0.3, 0.14, 3);
  },
  over(x) {
    const t = x.t;
    unlean(this, x, 0.3);
    x.add('bed', t + 0.2, 71, 0.14, 7); x.add('bed', t + 0.2, 78, 0.12, 7);
    const end = fall(x, 'lead', [71, 69, 66, 64], { from: 0.5, gap: 0.6, vel: 0.22, len: 3 });
    x.add('bass', end + 0.6, 47, 0.16, 4); x.add('pl', end + 1.2, 71, 0.08, 3);
  },
};

export const DRAFTS = { ivory: Ivory, malecon: Malecon, teahouse: Teahouse };
