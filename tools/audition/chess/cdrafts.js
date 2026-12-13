// Three drafts of Chess's own Score and sounds (round 1, 2026-12-13). Chess is not a conductor
// game: it's hard thinking with long pauses, so no draft plays a tune of its own while anyone
// thinks. Between moves there is only a held chord. What every draft shares:
//   - two voices, one for each army. White's moves are one instrument and Black's another, so the
//     game is heard as a conversation (`voiceBy`: 'color', or 'person': you are always the first
//     voice and your opponent the second, whichever color you play)
//   - what a move plays (`pitchBy`):
//       'piece'  each piece has its own figure, so you hear what moved: a pawn one note, a knight
//                a leap, a bishop a slide, a rook a note and its octave together, the queen a
//                rolled chord, the king one low, quiet note. How far up the board it lands (from
//                its own side) sets how high: a pawn walking up the board climbs toward its crown
//       'square' one note, set by how far up the board the piece lands
//       'tune'   one note, the next of a slow line
//     Every note is from the chord that is sounding, and heard from the piece's file (`spread`).
//   - a capture (`takeBy`): 'lost' the taken piece's own note, in its owner's voice, damped and
//     falling (louder for a bigger piece); 'bell' a bell, higher for a bigger piece (as today);
//     'none' the move alone
//   - check (`checkBy`): 'hold' a note that doesn't belong to the chord is held until the next
//     move resolves it; 'pair' a brighter pair of notes; 'none'
//   - castling: the king's note, then the rook's. A pawn crowned: its last step, then the new
//     piece's chord blooms, with a bell over it
//   - the game's journey (`journey`): 'thin' the music follows the pieces on the board: a full
//     held chord in the opening, thinner as pieces come off, and the endgame a single high line
//     over one low note, exposed and tense; 'build' fuller as the game goes on (as other games);
//     'none' nothing between moves
//   - the end: a win is the winner's voice resolving home, the other answering softly under it;
//     a loss to the computer is the computer's voice resolving and yours falling short; a draw
//     is both voices meeting on an open fifth, neither resolving
//   - a piece picked up (`pickBy`): 'touch' a faint touch of that piece's own note; 'tap' the
//     same faint note for every piece; 'none'
// What the game reports (in the PR, chess.js): chess { side, who, piece, rank, from, pan, left,
// taken, takenRank, check, castle, promo }, select { side, piece, rank, pan } (a piece picked
// up), undo { side }, invalid, deal, win / over { winner, draw }, and how far along the game is.
import { still } from '../../../js/core/score.js';
import { rec } from '../../../js/scores/shared.js';

const PAWN = 1, KNIGHT = 2, BISHOP = 3, ROOK = 4, QUEEN = 5, KING = 6;
const WORTH = [0, 1, 3, 3, 5, 9, 0];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// The notes of a chord (pitch classes from its root) from `lo` up: a voice's ladder, eight notes.
const KINDS = { M: [0, 4, 7, 14], m: [0, 3, 7, 14], M7: [0, 4, 7, 11], m7: [0, 3, 7, 10], V: [0, 4, 7, 10], sus: [0, 5, 7, 10], sus2: [0, 2, 7, 14], o: [0, 3, 6, 9] };
function ladder(root, kind, lo, n = 8) {
  const pcs = new Set(KINDS[kind].map(i => (root + i) % 12)), out = [];
  for (let m = lo; out.length < n; m++) if (pcs.has(((m % 12) + 12) % 12)) out.push(m);
  return out;
}
// A chord: root (a low note), kind, and where each voice's ladder starts. `tense` is the note held
// in check: a step above a chord note, wanting to fall back to it (`calm`).
function chord(root, kind, { w, b, bed, high, tense }) {
  const third = KINDS[kind][1], fifth = KINDS[kind][2];
  const t = tense ?? root + 24 + (third === 3 || third === 4 ? 5 : 1);     // a fourth over the root (or the step above it)
  const W = ladder(root, kind, w), B = ladder(root, kind, b);
  return {
    root, kind, w: W, b: B, bed: bed ?? [root, root + fifth, root + 12 + third, root + 24], high: high ?? ladder(root, kind, 72, 3),
    tense: t, calm: t - (third === 3 ? 2 : 1),
    phrases: [[W[2], W[3], W[4], W[3]], [W[4], W[3], W[2], W[1]]],      // four moves to a chord; the notes go unplayed
  };
}
const sectionAt = (h, p) => (p >= 0.62 ? 2 : p >= 0.28 ? 1 : 0);

// ---------- what every draft shares ----------
function voiceOf(S, x, side = (x.o && x.o.side) || 0) {
  const o = x.o || {};
  const first = S.voiceBy === 'person' && o.who && o.who !== 'friend' ? o.who === 'you' : side === 0;
  return first ? { part: 'w', L: x.C.w, lo: 'wlo' } : { part: 'b', L: x.C.b, lo: 'blo' };
}
// The notes a piece plays, [[delay, note, strength, length], ...], on a voice's ladder.
function figure(S, x, piece, rank, L, note) {
  const i = clamp(rank, 0, 7), at = j => L[clamp(j, 0, L.length - 1)];
  if (S.pitchBy === 'tune') { let m = note; while (m > L[7]) m -= 12; while (m < L[0]) m += 12; return [[0, m, 1, 1]]; }
  if (S.pitchBy === 'square') return [[0, at(i), 1, 1]];
  switch (piece) {
    case KNIGHT: { const lo = i >= 3 ? i - 3 : i + 3; return [[0, at(lo), 0.7, 0.5], [0.1, at(i), 1, 1]]; }
    case BISHOP: { const from = i >= 1 ? i - 1 : i + 1; return [[0, at(from), 0.75, 0.6], [0.14, at(i), 1, 1]]; }
    case ROOK: return [[0, at(i), 1, 1], [0.012, at(i) - 12, 0.8, 1]];
    case QUEEN: return [[0, at(i), 0.85, 1], [0.055, at(i + 2), 0.85, 1], [0.11, at(i + 4), 1, 1.1]];
    case KING: return [[0, at(Math.min(i, 1)), 0.8, 1.6]];
    default: return [[0, at(i), 1, 1]];
  }
}
function play(S, x, part, figs, t, vel, len) { for (const [d, m, v, l] of figs) x.add(part, t + d, m, vel * v, len * l); }
// The check note, held until the next move lets it go (and falls to its resolution).
function resolve(me, x) {
  if (!me.tense || !me.tense.length) return;
  for (const n of me.tense) n.dur = Math.min(n.dur, Math.max(0.2, x.t - n.t + 0.6));
  if (me.tenseAt != null) x.add('tense', x.t + 0.25, me.calmNote, 0.1, 3);
  me.tense = []; me.tenseAt = null;
}

const common = {
  game: 'chess', collection: 'Chess', bpm: 76, spread: 0.5, sectionAt, most: 12,
  voiceBy: 'color', pitchBy: 'piece', takeBy: 'lost', checkBy: 'hold', journey: 'thin', pickBy: 'touch',
  // what the game reports, heard this Score's way (core/sound.js wayFor)
  way(name, o) { const f = WAY[name]; return f ? f(o) : null; },
  state: () => ({ tense: [], tenseAt: null, calmNote: 0, left: 78, bed: [], bedC: null, bedUntil: -9 }),
  intro(x) {
    const t = x.t, C = x.C;
    this.left = 78;
    x.add('bed', t, C.bed[0], 0.16, 7); x.add('bed', t + 0.4, C.bed[1], 0.12, 7);
    // the two voices take their seats: White's note, Black's answer
    x.add('w', t + 0.5, C.w[3], 0.16, 2); x.add('b', t + 1.1, C.b[3], 0.15, 2);
  },
  lead(x, note) {
    const o = x.o || {}, side = o.side || 0, v = voiceOf(this, x, side), t = x.t;
    if (o.left != null) this.left = o.left;
    resolve(this, x);
    const vel = this.moveVel ?? 0.26;
    if (o.castle) {                                  // the king steps aside, the rook comes round
      play(this, x, v.part, figure(this, x, KING, 0, v.L, note), t, vel, 1.6);
      play(this, x, v.part, figure(this, x, ROOK, 1, v.L, note), t + 0.2, vel * 0.9, 1.4);
    } else if (o.promo) {                            // the last step, then the new piece blooms
      play(this, x, v.part, figure(this, x, PAWN, 7, v.L, note), t, vel, 1.2);
      play(this, x, v.part, figure(this, x, o.promo, 7, v.L, note).length > 1 ? [[0, v.L[4], 1, 1], [0.06, v.L[6], 1, 1], [0.12, v.L[7], 1, 1.4]] : [[0, v.L[7], 1, 1.4]], t + 0.32, vel, 2);
      x.add('shine', t + 0.5, x.C.high[2], 0.14, 5);
    } else play(this, x, v.part, figure(this, x, o.piece || PAWN, o.rank ?? 2, v.L, note), t, vel, this.moveLen ?? 2.2);
    if (o.taken) this.take(x, o, side);
    if (o.check) this.check(x, v);
    return undefined;
  },
  // a capture: the taken piece's note, in its owner's voice, damped and falling
  take(x, o, side) {
    const w = WORTH[o.taken] || 1, t = x.t + 0.3;
    if (this.takeBy === 'bell') { x.add('shine', x.t + 0.08, x.C.high[clamp(o.taken - 1, 0, 2)] + (o.taken >= 4 ? 12 : 0), 0.1 + 0.015 * w, 3); return; }
    if (this.takeBy !== 'lost') return;
    const owner = voiceOf(this, { ...x, o: { ...o, who: o.who === 'you' ? 'cpu' : o.who === 'cpu' ? 'you' : o.who } }, side ^ 1);
    const figs = figure(this, x, o.taken, o.takenRank ?? 3, owner.L), head = figs[figs.length - 1][1];
    const below = owner.L[Math.max(0, owner.L.indexOf(head) - 1)] ?? head - 2;
    x.add(owner.part, t, head, 0.1 + 0.012 * w, 0.45);
    x.add(owner.part, t + 0.22, below, 0.08 + 0.01 * w, 1.4);
    if (w >= 5) x.add('low', t + 0.1, x.C.root - 12 * (x.C.root > 47), 0.1 + 0.01 * w, 4);           // a rook or the queen: felt low down
  },
  check(x, v) {
    if (this.checkBy === 'pair') { x.add(v.part, x.t + 0.3, v.L[6], 0.16, 1.6); x.add(v.part, x.t + 0.42, v.L[7], 0.18, 2); return; }
    if (this.checkBy !== 'hold') return;
    const m = x.C.tense;
    this.calmNote = x.C.calm; this.tenseAt = x.t;
    this.tense = [x.add('tense', x.t + 0.3, m, 0.11, 40)];
  },
  // a piece picked up: a faint touch of its note, in its voice
  flip(x) {
    const o = x.o || {};
    if (o.hint) { x.add('shine', x.t, x.C.high[1], 0.07, 3); return; }
    if (o.pick) {
      if (this.pickBy === 'none') return;
      const v = voiceOf(this, x, o.side || 0), figs = this.pickBy === 'tap' ? [[0, v.L[4], 1, 1]] : figure(this, x, o.piece || PAWN, o.rank ?? 1, v.L);
      x.add('orn', x.t, figs[figs.length - 1][1] + 12, 0.045, 0.4);
      return;
    }
    x.add('orn', x.t, x.C.high[0], 0.06, 0.4);
  },
  home(x, tone) { x.add('shine', x.t, tone, 0.1, 3); },      // (the game sends none; the engine's warm-up does)
  undo(x) { const v = voiceOf(this, x, (x.o && x.o.side) || 0); x.add('mute', x.t, v.L[3], 0.12, 0.3); resolve(this, x); },
  invalid(x) { x.add('mute', x.t, x.C.root + 12, 0.12, 0.25); },
  change() {},
  // Between moves, when the journey follows the board: the held chord, re-struck every two bars,
  // fuller with more pieces on the board, and in the endgame one high note over the root.
  groove({ add, t0, len, C, ended }) {
    if (ended) return;
    if (this.tense.length && t0 - this.tense[0].t > 6 && t0 - this.tense[0].t < 40) this.tense = [add('tense', t0, C.tense, 0.07, 2 * len + 1)];   // a long think in check: the note is held on
    if (this.journey !== 'thin') return;
    if (this.bedC === C && t0 < this.bedUntil - 0.5 * len) return;
    for (const n of this.bed) n.dur = Math.min(n.dur, Math.max(0.2, t0 - n.t + 1.4));
    const left = this.left ?? 78, notes = left > 52 ? C.bed.slice(0, 3) : left > 26 ? [C.bed[0], C.bed[2]] : [C.bed[0]];
    this.bed = notes.map(m => add('bed', t0, m, this.bedVel ?? 0.16, 2 * len + 1.6));
    if (left <= 26) this.bed.push(add('air', t0, C.high[0], 0.07, 2 * len + 1.6));    // the endgame: exposed, high
    this.bedC = C; this.bedUntil = t0 + 2 * len;
  },
  // the end. o.winner: the side that won (null: a draw)
  win(x) { this.end(x, true); },
  over(x) { this.end(x, false); },
  end(x, won) {
    const o = x.o || {}, t = x.t, home = this.final, draw = o.draw || o.winner == null;
    resolve(this, x);
    for (const n of this.bed) n.dur = Math.min(n.dur, t - n.t + 1.6);
    this.bed = [];
    const W = voiceOf(this, { ...x, o: { side: o.winner ?? 0 } }, o.winner ?? 0), L = voiceOf(this, { ...x, o: { side: (o.winner ?? 0) ^ 1 } }, (o.winner ?? 0) ^ 1);
    if (draw) {        // both voices on an open fifth, neither resolving
      x.add('bed', t + 0.2, home.root, 0.18, 8); x.add('bed', t + 0.2, home.root + 7, 0.14, 8);
      x.add(W.part, t + 0.3, home.w[0] + 7, 0.2, 3); x.add(L.part, t + 0.6, home.b[0], 0.2, 3);
      x.add(W.part, t + 1.4, home.w[0] + 12, 0.18, 4); x.add(L.part, t + 1.7, home.b[0] + 7, 0.16, 4);
      return;
    }
    // the winner's voice climbs home; the other answers softly under it
    const up = W.part === 'w' ? home.w : home.b, dn = L.part === 'w' ? home.w : home.b;
    up.slice(0, 6).forEach((m, j) => x.add(W.part, t + 0.1 + j * 0.16, m, 0.18 + 0.012 * j, 2.4));
    const land = t + 0.1 + 6 * 0.16 + 0.3;
    for (const m of home.bed) x.add('bed', land, m, 0.2, 9);
    x.add('low', land, home.root, 0.18, 6);
    x.add(W.part, land, up[7], 0.26, 4); x.add(W.part, land + 0.02, up[5], 0.18, 4);
    x.add('shine', land + 0.4, home.high[2], 0.12, 6);
    if (won || o.who === 'friend') x.add(L.part, land + 0.9, dn[2], 0.14, 3);
    else {             // lost to the computer: your voice falls short of home
      [dn[4], dn[3], dn[2], dn[1]].forEach((m, j) => x.add(L.part, land + 1.0 + j * 0.5 * (1 + 0.2 * j), m - (j === 3 ? 1 : 0), 0.15 - 0.015 * j, 2.6));
    }
  },
};
// The ambience a journey asks of the engine: 'thin' writes its own bed (groove above); 'build' lets
// the engine hold the chord, fuller as the game goes on; 'none' plays nothing between moves.
export const ambFor = (j, base = {}) => (j === 'build' ? { level: 1, hold: 'bed', notes: 'bed', bars: 2, low: 'low', lowVel: 0.08, arp: null, holdVel: 0.16, ...base } : { level: 1, hold: null, low: null, arp: null, ...base });

// ---------- A  Study: two minds by lamplight ----------
// A harpsichord for White and plucked cellos for Black: a two-part invention written by the
// players. Wood and quill against wood and gut, violas holding the chord, a solo violin for the
// note held in check. Focused, intimate, a little wry: D minor, opening into F in the middlegame,
// the endgame bare and suspended; a win lands in D major.
const HARPSI = rec('harpsichord', { release: 0.35, level: 0.95, soften: 3800 });
const PIZZ = rec('cellopizz', { release: 0.3, level: 1.05, soften: 2600 });
const VIOLA = rec('violas', { attack: 1.1, release: 2.4, level: 0.2, soften: 2200 });
const CELLO = rec('cellos', { attack: 1.0, release: 2.4, level: 0.22, soften: 1700 });
const SOLO = rec('fiddle', { attack: 0.6, release: 1.6, level: 0.6, soften: 2400 });
const sA = (r, k, o = {}) => chord(r, k, { w: 62, b: 45, ...o });
export const Study = {
  ...common, id: 'study', name: 'Study', players: 'harpsichord, plucked cellos, violas, violin', leadName: 'Harpsichord', leadIcon: 'harpsichord', leads: ['harp', 'piano'],
  bpm: 76, touch: { part: 'orn', vel: 0.04, len: 0.3 }, amb: ambFor('thin'), bedVel: 0.13,
  loud: 0.1, gain: 2.6, hall: { room: 0.82, damp: 0.5, wet: 0.24 },
  parts: {
    w: { ...HARPSI, len: 2.2, ring: true, most: 8 }, lead: { ...HARPSI, len: 2.2, ring: true, most: 8 }, orn: { ...HARPSI, vel: 0.6, len: 0.4, most: 3 },
    b: { ...PIZZ, len: 2.2, ring: true, most: 8, pan: -0.05 }, bass: { ...PIZZ, vel: 1.1, len: 2.4, most: 3 },
    bed: { ...VIOLA, len: 9, most: 5 }, low: { ...CELLO, len: 8, most: 2 }, air: { ...VIOLA, len: 9, most: 2, pan: 0.15 },
    tense: { ...SOLO, len: 8, most: 2, pan: 0.2 }, shine: { ...HARPSI, vel: 0.8, len: 2, most: 6, pan: 0.15 },
    mute: { ...rec('harpsichord', { release: 0.05, level: 0.95, soften: 1400 }), len: 0.25 },
  },
  sections: [
    [sA(50, 'm'), sA(46, 'M'), sA(43, 'm', { b: 43 }), sA(45, 'sus')],
    [sA(41, 'M', { w: 60 }), sA(48, 'M', { w: 60 }), sA(43, 'm7', { b: 43 }), sA(45, 'V')],
    [sA(50, 'sus2', { w: 64 }), sA(46, 'M7', { w: 64 }), sA(43, 'm', { w: 64, b: 43 }), sA(45, 'sus', { w: 64 })],
  ],
  final: sA(50, 'M'),
};

// ---------- B  Court: the game of kings ----------
// A French horn for White and a bassoon for Black, played softly: two nobles at the board. Low
// strings hold the chord, high violins the note in check; a rook or the queen taken is a soft
// timpani stroke under the owner's sigh, and a tubular bell crowns a pawn. Stately and warm, with
// gravity: E flat, darkening to C minor in the middlegame; the endgame bare; a win in full E flat.
const HORN = rec('courthorn', { attack: 0.08, release: 0.6, level: 0.7, soften: 2400 });
const BASSOON = rec('bassoon', { attack: 0.05, release: 0.4, level: 0.85, soften: 2600 });
const LOWSTR = rec('cellos', { attack: 1.2, release: 2.6, level: 0.22, soften: 1500 });
const HIGHSTR = rec('violins', { attack: 0.9, release: 2, level: 0.13, soften: 2600 });
const sB = (r, k, o = {}) => chord(r, k, { w: 55, b: 46, ...o });
export const Court = {
  ...common, id: 'court', name: 'Court', players: 'French horn, bassoon, low strings, timpani', leadName: 'French horn', leadIcon: 'horn', leads: ['clarinet', 'flute'],
  bpm: 72, touch: { part: 'orn', vel: 0.04, len: 0.3 }, amb: ambFor('thin'), moveVel: 0.24, moveLen: 1.8,
  loud: 0.1, gain: 3.0, hall: { room: 0.88, damp: 0.5, wet: 0.3 },
  parts: {
    w: { ...HORN, len: 1.8, ring: false, most: 6 }, lead: { ...HORN, len: 1.8, ring: false, most: 6 }, orn: { ...rec('chimes', { release: 1, level: 0.3, soften: 3000 }), len: 1, most: 2 },
    b: { ...BASSOON, len: 1.8, ring: false, most: 6, pan: -0.05 }, bass: { ...BASSOON, vel: 1.1, len: 2, most: 3 },
    bed: { ...LOWSTR, len: 9, most: 5 }, low: { ...rec('timpani', { release: 0.8, level: 0.55 }), len: 3, most: 2 }, air: { ...HIGHSTR, len: 9, most: 2, pan: 0.15 },
    tense: { ...HIGHSTR, vel: 2.6, len: 8, most: 2, pan: 0.2 }, shine: { ...rec('chimes', { release: 2, level: 0.35, soften: 3200 }), len: 5, most: 3, pan: 0.15 },
    mute: { ...rec('bassoon', { attack: 0.02, release: 0.08, level: 0.7, soften: 1500 }), len: 0.25 },
  },
  sections: [
    [sB(51, 'M'), sB(44, 'M', { b: 44 }), sB(48, 'm'), sB(46, 'M')],
    [sB(48, 'm'), sB(44, 'M7', { b: 44 }), sB(41, 'm7', { b: 44 }), sB(43, 'V', { b: 43 })],
    [sB(51, 'sus2', { w: 58 }), sB(44, 'M7', { w: 58, b: 44 }), sB(41, 'm7', { w: 58, b: 44 }), sB(46, 'sus', { w: 58 })],
  ],
  final: sB(51, 'M'),
};
// ---------- C  Vigil: a board by night ----------
// A vibraphone (motor off) for White and tubular bells, far off, for Black, over a quiet pipe
// organ. A clock tower at midnight, two minds keeping watch. Still, mysterious, reverent: E minor,
// turning to G in the middlegame; the endgame one high organ note over the pedal; a win is E major,
// first light.
const VIBES = rec('vibraphone', { release: 0.9, level: 0.75, soften: 3400 });
const BELLS = rec('chimes', { release: 1.6, level: 0.52, soften: 2800 });
const ORGAN = rec('organ', { attack: 1.2, release: 2.6, level: 0.2, soften: 2000 });
const PEDAL = rec('pedal', { attack: 1.0, release: 2.4, level: 0.26, soften: 900 });
const sC = (r, k, o = {}) => chord(r, k, { w: 64, b: 55, ...o });
export const Vigil = {
  ...common, id: 'vigil', name: 'Vigil', players: 'vibraphone, tubular bells, quiet organ', leadName: 'Vibraphone', leadIcon: 'vibraphone', leads: ['kalimba', 'harp'],
  bpm: 66, touch: { part: 'orn', vel: 0.04, len: 0.3 }, amb: ambFor('thin'), moveVel: 0.24, moveLen: 3,
  loud: 0.1, gain: 4.0, hall: { room: 0.92, damp: 0.45, wet: 0.36 },
  parts: {
    w: { ...VIBES, len: 3, ring: true, most: 8 }, lead: { ...VIBES, len: 3, ring: true, most: 8 }, orn: { ...VIBES, vel: 0.6, len: 0.5, most: 3 },
    b: { ...BELLS, len: 3.4, ring: true, most: 6, pan: -0.08 }, bass: { ...PEDAL, vel: 1, len: 3, most: 2 },
    bed: { ...ORGAN, len: 9, most: 5 }, low: { ...PEDAL, len: 7, most: 2 }, air: { ...ORGAN, vel: 0.8, len: 9, most: 2, pan: 0.15 },
    tense: { ...ORGAN, vel: 2.2, len: 8, most: 2, pan: 0.2 }, shine: { ...rec('glock', { release: 1.2, level: 0.3, soften: 4200 }), len: 4, most: 4, pan: 0.2 },
    mute: { ...rec('vibraphone', { release: 0.06, level: 0.75, soften: 1500 }), len: 0.25 },
  },
  sections: [
    [sC(40, 'm'), sC(48, 'M7', { b: 55 }), sC(45, 'm7'), sC(47, 'sus')],
    [sC(43, 'M'), sC(50, 'M'), sC(40, 'm7'), sC(48, 'M7')],
    [sC(40, 'sus2', { w: 67 }), sC(45, 'm7', { w: 67 }), sC(48, 'M7', { w: 67 }), sC(47, 'sus', { w: 67 })],
  ],
  final: sC(40, 'M'),
};

export const DRAFTS = { study: Study, court: Court, vigil: Vigil };
// What the game's reports become, for the drafts. (In the PR a Score's own `way` does this.)
export const WAY = {
  deal: o => ['deal', o], chess: o => ['place', o], select: o => ['flip', { ...o, pick: true, tapped: false }],
  hint: o => ['flip', { ...o, hint: true }], undo: o => ['undo', o], invalid: o => ['invalid', o], win: o => ['win', o], over: o => ['over', o],
};
