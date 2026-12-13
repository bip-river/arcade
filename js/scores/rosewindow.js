// Rose Window: Walls' own Score (2026-12-13; round 1 draft A, Jack's pick, with all his answers:
// each ball its own soft note of the chord, at most one an eighth note; a wall is a held note,
// with a second joining as it nears the far side; a broken end lets the wall's note go, with one
// soft low note; the music rests only once the balls have stopped, 40 s after; one tempo all run;
// on the last life the chord thins out, so it feels exposed).
//
// Walls is not a conductor game: the music sits under the play. The window plays. A wall is a
// rubbed wine glass that sounds while it grows; a second glass, a fifth up, joins as it nears the
// far side, so the danger is heard as a widening interval. An end that sets is a touch of the bell
// tree. A part fenced off is light pouring in: a mark-tree shimmer and the bell tree climbing, a
// bell for about every four parts in a hundred, and its colour stays: every pane adds a note to the
// window's chord (the strings), so the board's music fills as the glass does. A ball glints off a
// wall: each ball its own soft note of the chord on the glockenspiel, at most one an eighth note,
// so more balls ring a fuller chord. A board cleared is the window finished: the shimmer, the bell
// tree through the chord twice, the chord full and the glass over it.
// The run is the journey: E major with a Lydian brightness, open fifths on the first board, fuller
// on the second, radiant from the third (sections follow how far the run is). A lost run is a
// finished window, not a failure: the glass comes down through the chord and rests.
// What the game reports (games/walls.js, through core/sound.js): grow { secs: [end 0, end 1], pan,
// lives }, set { end, pan, both }, fence { n: parts in a hundred, pan, both }, crack { pan, lives },
// cleared { board }, board { n, balls, lives }, bounce { ball, pan }, deal { lives }, win, over.
// Recordings: wine glasses, bell tree, mark trees (VCSL, CC0); VSCO 2 violas, cellos, glockenspiel (CC0).
import { roll, still, pad } from '../core/score.js';
import { rec, hit, fall } from './shared.js';

const K = (root, bed, high, a, b) => ({ root, bed, high, phrases: [a, b] });
// sections by boards: board 1 is the first, board 2 the second, board 3 and on the third
const BOARDS = (homes, p) => (p >= 0.4 ? 2 : p >= 0.2 ? 1 : 0);
const opts = x => x.o || {};
// let go of notes a wall started (as it sets, or breaks): one not yet begun never sounds
function letGo(x, notes, fade = 0.25) {
  for (const n of notes) { if (!n || n.gone) continue; if (n.t >= x.t - 0.005) n.dur = 0.012; else n.dur = Math.max(0.05, x.t - n.t + fade); }
  notes.length = 0;
}
// How long the window's chord is held: about nine seconds, ending just after a bar line, so the
// band's own held chord takes over on that bar and the strings never stop between moves.
const padLen = x => { if (!x.down) return 9; const L = x.per * x.E; let end = x.down(); while (end + L - x.t <= 9) end += L; return end + 0.8 - x.t; };
// a ball's own note: each ball takes a note of the chord, so more balls ring a fuller chord
export const ballNote = (x, i, lo = 76, hi = 91) => { const h = x.C.high; let m = h[i % h.length] + 12 * (Math.floor(i / h.length) % 2); while (m < lo) m += 12; while (m > hi) m -= 12; return m; };

const GLASS = rec('wineglass', { attack: 0.08, release: 0.5, level: 0.95, soften: 3600 });
const VIOLA = rec('violas', { attack: 1.2, release: 2.6, level: 0.2, soften: 2400 });
const CELLO = rec('cellos', { attack: 1, release: 2.4, level: 0.22, soften: 1600 });
const BELL = rec('belltree', { release: 1.2, level: 0.3, soften: 4500 });
const GLOCK = rec('glock', { release: 0.5, level: 0.5, soften: 4200 });

export const RoseWindow = {
  id: 'rosewindow', game: 'walls', name: 'Rose Window', collection: 'Walls', players: 'wine glasses, bell tree, glockenspiel, strings', leadName: 'Wine glass', leadIcon: 'glass', leads: ['glass', 'kalimba'],
  bpm: 84, spread: 0.5, loud: 0.1, gain: 2.2, sectionAt: BOARDS, hall: { room: 0.9, damp: 0.35, wet: 0.32 }, most: 12, rest: 40,
  touch: { part: 'glint', vel: 0.05, len: 0.4 },
  // (`bars: 3`: the strings' recorded notes last about ten seconds, less than four bars)
  amb: { level: 1, hold: 'window', notes: 'bed', bars: 3, low: 'bass', lowVel: 0.1, arp: null },
  crown: { part: 'orn', vel: 0.08, top: 88 },
  // the four endings every Score shares (endings.js), on this band: all in E
  cast: { keys: [52, 52, 52], chord: [['window']], bass: [['bass', -12]], sing: [['lead']], ring: [['bells']], hold: [['lead', 7, 0.5]], top: 88 },
  parts: {
    lead: { ...GLASS, len: 2.4, most: 4, ring: true }, fifth: { ...GLASS, vel: 0.7, len: 2, most: 3, pan: 0.2 },
    window: { ...VIOLA, len: 9, most: 7 }, bass: { ...CELLO, len: 8, most: 2, pan: -0.1 },
    bells: { ...BELL, len: 3, most: 10, pan: 0.15 }, orn: { ...BELL, vel: 0.6, len: 1.6, most: 6 },
    glint: { ...GLOCK, len: 1.4, most: 6, pan: 0 },
    shimmer: { ...hit('marktrees', { level: 0.11, release: 1.2 }), len: 4, most: 2, pan: 0.25 },
  },
  sections: [
    [K(40, [52, 59, 66], [71, 76, 78], [71, 76, 78, 76], [73, 71, 68, 71]),
      K(45, [57, 64, 71], [69, 73, 76], [73, 76, 81, 80], [76, 73, 71, 69]),
      K(37, [49, 56, 63], [68, 71, 75], [68, 71, 75, 73], [71, 68, 66, 68]),
      K(47, [59, 66, 71], [71, 75, 78], [75, 78, 80, 78], [78, 75, 71, 73])],
    [K(40, [52, 59, 64, 68], [71, 76, 80], [76, 80, 83, 80], [78, 76, 73, 76]),
      K(44, [56, 63, 66, 71], [68, 71, 75], [71, 75, 78, 75], [73, 71, 68, 70]),
      K(45, [57, 64, 68, 73], [69, 73, 76], [73, 76, 80, 78], [76, 73, 69, 71]),
      K(47, [59, 66, 68, 75], [71, 75, 78], [75, 78, 83, 80], [78, 75, 73, 75])],
    [K(40, [52, 59, 63, 70], [71, 75, 82], [75, 78, 82, 80], [83, 80, 78, 75]),
      K(40, [54, 61, 66, 70], [70, 73, 78], [78, 82, 85, 82], [80, 78, 75, 73]),
      K(37, [49, 56, 63, 64], [68, 71, 75], [75, 80, 83, 80], [78, 75, 71, 73]),
      K(47, [59, 63, 66, 71], [71, 75, 78], [75, 78, 83, 80], [82, 78, 75, 78])],
  ],
  state: () => ({ glow: still(), wall: [], panes: 0, lastBounce: -9, lives: 9 }),
  // the last life: the window's chord thins to two notes, softer, so the board feels exposed
  bare() { return this.lives <= 1; },
  feel(x) { const L = opts(x).lives; if (L == null) return; const was = this.bare(); this.lives = L; if (was !== this.bare()) this.glow.chord = null; },
  // the window's chord: two notes on a new board, a note more for each pane, five at most. On the
  // same chord a pane adds its note to those sounding (and the last life takes notes away);
  // a new chord starts again.
  pads(x) {
    const B = x.C.bed, G = this.glow;
    let list, vel;
    if (this.bare()) { list = B.slice(0, 2); vel = 0.13; }
    else {
      const n = Math.min(B.length + 1, 2 + this.panes);
      list = B.slice(0, Math.min(B.length, n)); if (n > B.length) list.push(B[1] + 12);
      vel = 0.16 + 0.012 * this.panes;
    }
    if (G.chord === x.C && G.list && x.t < G.until - 2.5) {
      for (let i = G.list.length - 1; i >= 0; i--) if (!list.includes(G.list[i])) { const b = G.notes[i]; if (b) b.dur = Math.min(b.dur, x.t - b.t + 1.5); G.list.splice(i, 1); G.notes.splice(i, 1); }
      for (const m of list) if (!G.list.includes(m)) { G.list.push(m); G.notes.push(x.add('window', x.t, m, vel, G.until - x.t)); }
      return;
    }
    pad(x, G, 'window', list, vel, padLen(x));
    G.list = list;
  },
  intro(x) { this.panes = 0; this.glow = still(); this.lives = opts(x).lives ?? 9; this.pads(x); roll(x, 'bells', x.t + 0.4, [64, 71, 76], 0.22, 0.14, 3); },
  // a wall: the glass held while it grows; nearing the far side, the second glass, a fifth up
  // (a fourth down if that is too high)
  lead(x, note) {
    const O = opts(x), s = O.secs || [0.8, 0.8], far = Math.max(...s), near = Math.min(...s);
    this.feel(x);
    letGo(x, this.wall);
    this.wall.push(x.add('lead', x.t, note, 0.3, far + 0.6));
    if (far > 0.45) this.wall.push(x.add('fifth', x.t + Math.max(0.25, Math.min(near, far * 0.55)), note + 7 > 84 ? note - 5 : note + 7, 0.22, Math.max(0.6, far * 0.6) + 0.5));
  },
  change(x) { this.pads(x); },
  // after a quick run of walls, one soft touch of the bell tree, and the window's chord
  answer(x) { x.add('orn', x.t + 0.12, x.C.high[1] + 12 > 88 ? x.C.high[1] : x.C.high[1] + 12, 0.07, 1.6); this.pads(x); },
  // the next board: the chord starts again from two notes, and a soft fall of the mark trees
  stock(x) { this.panes = 0; this.feel(x); this.pads(x); x.add('bass', x.t, x.C.root + 12, 0.18, 8); x.add('shimmer', x.t + 0.1, { which: 1 }, 0.08, 4); },
  flip(x, tone) {
    const O = opts(x);
    // a ball off a wall: its own glint, one an eighth note at most
    if (O.bounce) {
      if (x.t - this.lastBounce < x.E * 0.95) return;
      this.lastBounce = x.t;
      x.add('glint', x.t, ballNote(x, O.ball || 0), 0.05 + 0.006 * Math.min(6, O.ball || 0), 1.2);
      return;
    }
    // an end set: a touch of the bell tree, on the chord; the wall's glass rings on a moment
    x.add('orn', x.t, tone + 12 > 88 ? tone : tone + 12, 0.14, 1.6);
    if (O.both) letGo(x, this.wall, 0.8);
  },
  // a small part fenced off: its note, and it joins the window
  home(x, tone) { if (opts(x).both) letGo(x, this.wall, 0.8); this.panes++; x.add('bells', x.t, tone + 12 > 88 ? tone : tone + 12, 0.2, 3); this.pads(x); },
  // a larger part: the shimmer and the bell tree climbing, k bells
  peal(x, k) {
    const O = opts(x), h = x.C.high;
    if (O.both || O.cleared) letGo(x, this.wall, 0.8);
    if (O.cleared) { this.clear(x); return; }
    this.panes++;
    x.add('shimmer', x.t, { which: k >= 5 ? 0 : 1 }, 0.1 + 0.02 * k, 4);
    for (let i = 0; i < k; i++) { let m = h[i % 3] + 12 * Math.floor(i / 3); if (m > 88) m -= 12; x.add('bells', x.t + 0.12 + i * 0.11, m, 0.14 + 0.012 * i, 3); }
    this.pads(x);
  },
  // the window finished: a slow shimmer up, the bell tree through the chord twice, the window
  // chord full and an octave of glass over it
  clear(x) {
    const t = x.t, h = x.C.high, B = x.C.bed;
    for (const b of this.glow.notes) b.dur = Math.min(b.dur, t - b.t + 2);
    x.add('shimmer', t, { which: 0 }, 0.22, 6);
    roll(x, 'bells', t + 0.3, [h[0], h[1], h[2], h[0] + 12, h[1] + 12, h[2] + 12].map(m => (m > 88 ? m - 12 : m)), 0.16, j => 0.16 + 0.01 * j, 4);
    this.glow.list = [...B, B[1] + 12]; this.glow.notes = this.glow.list.map(m => x.add('window', t + 0.2, m, 0.2, 9)); this.glow.chord = x.C; this.glow.until = t + 9; this.glow.at = t;
    x.add('lead', t + 1.4, h[0], 0.16, 3); x.add('fifth', t + 1.7, h[1], 0.12, 3);
  },
  // a broken end: the wall's glass lets go, and one soft low note a step under the chord
  invalid(x) {
    this.feel(x);
    letGo(x, this.wall, 0.12);
    x.add('bass', x.t, x.C.root + 11, 0.16, 2.6);
    if (this.bare()) this.pads(x);
  },
  // a new best: the bell tree up through E major, the window full, the glass rising over it
  win(x) {
    const t = x.t, home = t + 1.3;
    letGo(x, this.wall, 0.3);
    for (const b of this.glow.notes) b.dur = Math.min(b.dur, t - b.t + 1.6);
    roll(x, 'bells', t, [64, 68, 71, 76, 80, 83, 88], 0.11, j => 0.16 + 0.012 * j, 4);
    x.add('shimmer', t + 0.2, { which: 0 }, 0.24, 6);
    x.add('bass', home, 40, 0.2, 8);
    for (const m of [52, 59, 64, 68, 71]) x.add('window', home, m, 0.2, 9);
    x.add('lead', home + 0.6, 76, 0.2, 3); x.add('fifth', home + 1.1, 83, 0.14, 3); x.add('lead', home + 2, 80, 0.18, 3);
  },
  // the last life gone: the window is finished. The glass comes down through the chord and rests
  // on the fourth, the window chord held under it; nothing bangs.
  over(x) {
    const t = x.t;
    for (const b of this.glow.notes) b.dur = Math.min(b.dur, t - b.t + 1.2);
    this.glow = still();
    letGo(x, this.wall, 0.3);
    for (const m of [57, 64, 69]) x.add('window', t + 0.2, m, 0.17, 8);
    const end = fall(x, 'lead', [76, 73, 71, 69], { from: 0.4, gap: 0.6, vel: 0.22, len: 2.4 });
    x.add('bells', end + 0.7, 76, 0.08, 4);
  },
};
