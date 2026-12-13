// Ivory: Dominoes' own Score (2026-12-13; round 1 draft A, Jack's pick, with all his answers:
// a tile plays both its numbers, the joining number softly, then the open one; the other side's
// tiles on their own voice, a little lower and to the left; no clack; the band leans in at one
// tile left; a hand ends on a short cadence, warmer when you won it; Dominoes rests like a
// thinking game, after a minute). Dominoes is not a conductor game: two players take turns, and
// the music keeps them company while they think.
//
// The tiles are ivory, and so are the keys: four hands at an upright piano in a front room, in
// waltz time. You play the right hand, the other side the left (between friends, Player 1 and
// Player 2), so a hand is a conversation. Cellos hold the harmony under it, violas join a third
// of the way to the target, violins for the last third. Tenderness and nostalgic happiness: a
// family game after dinner. E-flat major; the win is a waltz cadence.
// The spots are notes: each number, blank to six, is one of seven notes of the chord, low to high
// (`ladder`). A tile plays the number it joins on, softly (that note was heard when the end was
// left open, so the line links note to note, as the tiles do), then the number it leaves open.
// A double is its note with its octave. Drawing from the pile moves the harmony on; a pass is two
// soft notes falling. While a player holds one tile, violas hold a chord that has not resolved.
// The last tile of a hand runs up the keys; the hand's end resolves it.
// What the game reports (games/dominoes.js): domino { who, a, b, double, first, left, out, pan },
// draw { who }, pass { who }, hand { won, blocked }, deal, win, over, and how far the match is.
// Recordings: VCSL upright piano (Yamaha U1), VSCO 2 cellos, violas, violins (CC0).
import { roll, still, pad, THIRDS } from '../core/score.js';
import { rec, fall, at } from './shared.js';

// a chord: its root, the cellos' notes, three high notes, the seven notes the spots play, and the
// chord the violas lean on. (The tune Dominoes does not play is written from the ladder, for the
// few things the engine shares between Scores.)
const K = (root, bed, high, ladder, lean) => ({ root, bed, high, ladder, lean, phrases: [[ladder[2], ladder[3], ladder[4], ladder[3]], [ladder[4], ladder[3], ladder[2], ladder[3]]] });
const pip = v => Math.max(0, Math.min(6, v | 0));

const UP = rec('upright', { release: 0.5, level: 1.0 });
const CELLO = rec('cellos', { attack: 0.9, release: 2.2, level: 0.24, soften: 1800 });
const VIOLA = rec('violas', { attack: 0.9, release: 2.2, level: 0.18, soften: 2200 });
const VIOLIN = rec('violins', { attack: 1.0, release: 2.4, level: 0.13, soften: 2600 });

export const Ivory = {
  id: 'ivory', game: 'dominoes', bpm: 92, beats: 3, spread: 0.25,
  name: 'Ivory', collection: 'Dominoes', players: 'upright piano four hands, cellos, violas, violins', leadName: 'Upright piano', leadIcon: 'piano', leads: ['piano', 'harp'],
  touch: { part: 'touchp', vel: 0.05, len: 0.25 },
  amb: { level: 1, hold: 'bed', notes: 'bed', low: null, arp: 'comp', arpNotes: 'high', arpDown: 12, arpVel: 0.045 },
  // near the end of a match a violin doubles the line, faintly, far above
  crown: { part: 'violin', vel: 0.05, top: 84, len: 3 },
  // the four endings every Score shares, on this band: E-flat throughout
  cast: { keys: [51, 51, 51], chord: [['bed'], ['viola', 0.8]], bass: [['bass', -12]], sing: [['lead']], ring: [['roll']], hold: [['viola', 7, 0.6]], top: 87, rolled: 0.06 },
  loud: 0.1, gain: 1.9, sectionAt: THIRDS, hall: { room: 0.78, damp: 0.6, wet: 0.2 }, most: 12,
  // the two voices, by seat: you (or Player 1) the right hand, the other side the left, an octave down
  voices: [{ part: 'lead', shift: 0, vel: 0.32, len: 2.4 }, { part: 'left', shift: -12, vel: 0.28, len: 2.6 }],
  parts: {
    lead: { ...UP, len: 2.4, ring: true, most: 8, pan: 0.15 }, left: { ...UP, len: 2.6, ring: true, most: 8, pan: -0.2 },
    roll: { ...UP, vel: 0.9, len: 3, most: 12 }, comp: { ...UP, vel: 0.8, len: 0.9, most: 6, pan: -0.1 }, touchp: { ...UP, len: 0.3, pan: 0.15 },
    bells: { ...UP, vel: 0.7, len: 2, most: 6, pan: 0.2 },
    bass: { ...UP, vel: 1.1, len: 2.5, most: 3, pan: -0.25 },
    bed: { ...CELLO, len: 9, most: 4, pan: -0.1 }, viola: { ...VIOLA, len: 9, most: 6, pan: 0.1 }, violin: { ...VIOLIN, len: 9, most: 3, pan: 0.2 },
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
  // What the game reports becomes this Score's moves (core/sound.js asks a Score first): every
  // tile is a move, the last one too; drawing moves the harmony on; a pass and a hand's end are
  // Ivory's own, not the bells other Scores ring.
  way(name, o) {
    if (name === 'domino') return ['place', o];
    if (name === 'pass') return ['flip', { ...o, pass: true }];
    if (name === 'hand') return ['flip', { ...o, hand: true }];
    return null;
  },
  state: () => ({ mid: still(), hi: still(), leaning: null }),
  pads(x) {
    if (x.sec >= 1) pad(x, this.mid, 'viola', x.C.bed.slice(1, 3).map(m => m + 12), 0.14, 9);
    if (x.sec >= 2) pad(x, this.hi, 'violin', [x.C.high[0], x.C.high[1]], 0.12, 9);
  },
  intro(x) {
    const t = x.t;
    this.unlean(x, 0.3);
    x.add('bed', t, 39, 0.18, 7);
    roll(x, 'roll', t + 0.2, [51, 58, 63, 67], 0.09, 0.16, 3);
  },
  // A tile, in the voice of whoever played it: the number it joins on, softly, then the one it
  // leaves open, an eighth note later. The first tile of a hand has nothing to join: both alike.
  lead(x) {
    const o = x.o || {}, who = o.who ? 1 : 0, V = this.voices[who], L = x.C.ladder, t = x.t;
    const a = L[pip(o.a)] + V.shift, b = L[pip(o.b)] + V.shift;
    if (o.double) { x.add(V.part, t, a, V.vel, V.len); x.add(V.part, t + 0.02, a + 12, V.vel * 0.8, V.len); }
    else {
      if (o.first) x.add(V.part, t, a, V.vel * 0.8, V.len);
      else x.add(V.part, t, a, V.vel * 0.55, V.len * 0.6);
      x.add(V.part, t + Math.max(0.16, x.E || 0.3), b, o.first ? V.vel * 0.8 : V.vel, V.len);
    }
    // the last tile of the hand: both hands run up the chord, softly
    if (o.out) roll(x, 'roll', t + 0.7, [x.C.root + 12, ...L.slice(0, 5)], 0.08, j => 0.14 + 0.01 * j, 3);
  },
  unlean(x, after = 0.6) {
    if (!this.leaning) return;
    for (const n of this.leaning) if (n) n.dur = Math.min(n.dur, x.t - n.t + after);
    this.leaning = null;
  },
  change(x) { this.pads(x); if (x.stage >= 1) x.add('bass', x.t, x.C.root + 12, 0.16, 2.5); },
  // a new section: a soft rolled chord up the keys, not a peal
  arrive(x) { roll(x, 'bells', x.t + 0.1, [x.C.bed[1] + 12, ...x.C.high], 0.07, 0.11, 3); },
  answer(x, kind) {
    this.pads(x);
    // one tile left: the band leans in, a chord that does not resolve, held until the hand ends
    // (played as the band's answer, so the next tile does not let it go)
    const o = x.o || {};
    if (kind === 'place' && o.left === 1 && !o.out && !this.leaning) this.leaning = x.C.lean.map((m, j) => x.add('viola', x.t + 0.1 + j * 0.06, m, 0.11, 12));
    // later in the match, the left hand keeps the waltz between moves: one low note on the next bar
    if (x.stage >= 3 && !x.rush && x.down) x.add('bass', x.down(), x.C.root + 12, 0.12, 2);
    // after a quick run of tiles (a player laying out what they planned), one soft low chord tone: a breath out
    if (x.rush && kind === 'place') at(x, 1, w => x.add('comp', w, x.C.bed[1] + 12, 0.07, 2));
  },
  // drawing from the pile: the harmony has moved on (the engine turns the chord); a soft low note under it
  stock(x) { x.add('left', x.t + 0.05, x.C.bed[1] + 12, 0.1, 1.5); },
  // Ivory sends no tile home; the engine may still ask (a demonstration in the sound list)
  home(x, tone) { x.add('bells', x.t, tone, 0.16, 2); x.add('bed', x.t, x.C.root, 0.14, 4); },
  flip(x) {
    const o = x.o || {}, C = x.C;
    if (o.hand) {
      // the hand is over: a rolled chord. Yours: up, and home. Theirs: down, softer. Blocked: it hangs.
      const t = x.t + 0.5;
      this.unlean(x);
      if (o.blocked) { roll(x, 'roll', t, [C.root + 12, C.root + 17, C.root + 19, C.root + 24], 0.12, 0.13, 4); return; }
      if (o.won) { x.add('bass', t, 39, 0.24, 4); roll(x, 'roll', t, [51, 58, 63, 67, 70, 75], 0.08, j => 0.15 + 0.01 * j, 4); x.add('bed', t, 39, 0.2, 6); }
      else { x.add('bass', t, 44, 0.18, 4); roll(x, 'roll', t, [75, 72, 68, 63, 56], 0.1, 0.12, 4); x.add('bed', t, 44, 0.16, 6); }
      return;
    }
    // a pass: the player's own voice, two soft notes falling
    const V = this.voices[o.who ? 1 : 0], L = C.ladder;
    x.add(V.part, x.t, L[3] + V.shift, 0.14, 1.5); x.add(V.part, x.t + 0.35, L[2] + V.shift, 0.11, 2);
  },
  invalid(x) { x.add('left', x.t, x.C.root + 12, 0.12, 0.4); },
  win(x) {
    const t = x.t, home = t + 1.4;
    this.unlean(x, 0.3);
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
    this.unlean(x, 0.3);
    x.add('bed', t + 0.2, 44, 0.2, 7); x.add('bass', t + 0.2, 44, 0.18, 4);
    const end = fall(x, 'left', [67, 65, 63, 60], { from: 0.5, gap: 0.5, vel: 0.24, len: 3 });
    roll(x, 'roll', end + 0.8, [56, 60, 63, 68], 0.12, 0.1, 5);
  },
};
