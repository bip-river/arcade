// Three drafts of Walls' own Score (round 1, 2026-12-13). Walls is not a conductor game: the
// music sits under the play. What every draft shares:
//   - a wall is the move: it starts a held note that lasts while the wall grows (the danger
//     moment), and each end that sets answers it. The swipe is heard at once (the touch sound).
//   - a part fenced off is the reward: a figure that grows with the size of the part
//   - a broken end is not a noise: the held note lets go and a low, soft note marks the life
//   - a board cleared is the window finished: its own figure, bigger than any fence
//   - the run is the journey: each board a little fuller (sections follow how far the run is)
//   - a lost run is a finished window, not a failure: it comes to rest, quietly
// What the game reports (tools/audition/walls/sim.mjs now; games/walls.js in the PR):
//   grow { secs: [end 0, end 1], pan, y }   a wall starts (place)
//   set { end, pan }                        an end reaches the side, nothing fenced (flip)
//   fence { n: % of the window, pan }       a part fenced off (home, a peal for a large one)
//   crack { pan, lives }                    a ball broke a growing end (invalid)
//   cleared { board }                       75% reached (home, peal 8)
//   board { n, balls }                      the next board begins (stock)
//   bounce { ball, pan, y }                 a ball came off a wall (flip, not a touch)
//   win (a new best), over (the last life), deal.
import { roll, still, pad } from '../../../js/core/score.js';
import { rec, hit, at, fall } from '../../../js/scores/shared.js';

const K = (root, bed, high, a, b) => ({ root, bed, high, phrases: [a, b] });
// sections by boards: board 1 is the first, board 2 the second, board 3 and on the third
const BOARDS = (homes, p) => (p >= 0.4 ? 2 : p >= 0.2 ? 1 : 0);
const o = x => x.o || {};
// let go of notes a wall started (when it sets, or breaks): one not yet begun never sounds
function letGo(x, notes, fade = 0.25) {
  for (const n of notes) { if (!n || n.gone) continue; if (n.t >= x.t - 0.005) n.dur = 0.012; else n.dur = Math.max(0.05, x.t - n.t + fade); }
  notes.length = 0;
}
// a ball's own note: each ball takes a note of the chord, so more balls ring a fuller chord
const ballNote = (x, i, lo = 76, hi = 91) => { const h = x.C.high; let m = h[i % h.length] + 12 * (Math.floor(i / h.length) % 2); while (m < lo) m += 12; while (m > hi) m -= 12; return m; };

// ---------- A  Rose Window: glass and light ----------
// The window plays. A wall is a rubbed wine glass that sounds while it grows; a second glass,
// a fifth up, joins as it nears the far side, so the danger is heard as a widening interval.
// An end that sets is a bell-tree touch. A part fenced off is light pouring in: a mark-tree
// shimmer and the bell tree climbing, and its colour stays: every pane adds a note to the
// window's chord (bowed vibraphone), so the board's music fills as the glass does. The balls
// glint: each its own soft note of the chord on the glockenspiel, at most one an eighth note.
// E major with a Lydian brightness; boards move from open fifths to full, radiant chords.
const GLASS = rec('wineglass', { attack: 0.08, release: 0.5, level: 0.95, soften: 3600 });
const BOWED = rec('vibesbow', { attack: 0.6, release: 2.4, level: 0.27, soften: 3000 });
const BELL = rec('belltree', { release: 1.2, level: 0.3, soften: 4500 });
const GLOCK = rec('glock', { release: 0.5, level: 0.5, soften: 4200 });
export const RoseWindow = {
  id: 'rosewindow', name: 'Rose Window', collection: 'Walls', players: 'wine glasses, bowed vibraphone, bell tree, glockenspiel', leadName: 'Wine glass',
  bpm: 84, spread: 0.5, gain: 2.2, sectionAt: BOARDS, hall: { room: 0.9, damp: 0.35, wet: 0.32 }, most: 12, rest: 40,
  touch: { part: 'glint', vel: 0.05, len: 0.4 },
  amb: { level: 1, hold: 'window', notes: 'bed', low: null, arp: null },
  cast: { keys: [52, 52, 52], chord: [['window']], bass: [['bass', -12]], sing: [['lead']], ring: [['bells']], hold: [['lead', 7, 0.5]], top: 88 },
  parts: {
    lead: { ...GLASS, len: 2.4, most: 4, ring: true }, fifth: { ...GLASS, vel: 0.7, len: 2, most: 3, pan: 0.2 },
    window: { ...BOWED, len: 9, most: 7 }, bass: { ...BOWED, vel: 1.1, len: 8, most: 2, pan: -0.1 },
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
      K(47, [59, 63, 66, 71], [71, 75, 78], [78, 83, 87, 83], [82, 78, 75, 78])],
  ],
  state: () => ({ glow: still(), wall: [], panes: 0, lastBounce: -9 }),
  // the window's chord: two notes on a new board, a note more for each pane, five at most
  pads(x) { const B = x.C.bed, n = Math.min(B.length + 1, 2 + this.panes), list = B.slice(0, Math.min(B.length, n)); if (n > B.length) list.push(B[1] + 12); pad(x, this.glow, 'window', list, 0.16 + 0.012 * this.panes, 9); },
  intro(x) { this.panes = 0; this.glow = still(); this.pads(x); roll(x, 'bells', x.t + 0.4, [64, 71, 76], 0.22, 0.14, 3); },
  lead(x, note) {
    const s = o(x).secs || [0.8, 0.8], far = Math.max(...s), near = Math.min(...s);
    letGo(x, this.wall);
    this.wall.push(x.add('lead', x.t, note, 0.3, far + 0.6));
    // nearing the far side: the second glass, a fifth up (a fourth down if that is too high)
    if (far > 0.45) this.wall.push(x.add('fifth', x.t + Math.max(0.25, Math.min(near, far * 0.55)), note + 7 > 84 ? note - 5 : note + 7, 0.22, Math.max(0.6, far * 0.6) + 0.5));
  },
  change(x) { this.pads(x); },
  answer(x) { this.pads(x); },
  stock(x) { this.panes = 0; this.pads(x); x.add('bass', x.t, x.C.root + 12, 0.18, 8); },
  flip(x, tone) {
    const O = o(x);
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
  // a pane fenced off (small): its note, and it joins the window
  home(x, tone) { if (o(x).both) letGo(x, this.wall, 0.8); this.panes++; x.add('bells', x.t, tone + 12 > 88 ? tone : tone + 12, 0.2, 3); this.pads(x); },
  peal(x, k) {
    const O = o(x), h = x.C.high;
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
    this.glow.notes = [...B, B[1] + 12].map(m => x.add('window', t + 0.2, m, 0.2, 9)); this.glow.chord = x.C; this.glow.until = t + 9; this.glow.at = t;
    x.add('lead', t + 1.4, h[0], 0.16, 3); x.add('fifth', t + 1.7, h[1], 0.12, 3);
  },
  invalid(x) {
    letGo(x, this.wall, 0.12);
    // a pane that did not take: a low bowed note a step under the chord, soft
    x.add('bass', x.t, x.C.root + 11, 0.16, 2.6);
    x.add('orn', x.t + 0.05, x.C.high[0] - 1, 0.07, 1);
  },
  win(x) {
    const t = x.t, home = t + 1.3;
    for (const b of this.glow.notes) b.dur = Math.min(b.dur, t - b.t + 1.6);
    roll(x, 'bells', t, [64, 68, 71, 76, 80, 83, 88], 0.11, j => 0.16 + 0.012 * j, 4);
    x.add('shimmer', t + 0.2, { which: 0 }, 0.24, 6);
    for (const m of [40 + 12, 59, 64, 68, 71]) x.add('window', home, m, 0.2, 9);
    x.add('lead', home + 0.6, 76, 0.2, 3); x.add('fifth', home + 1.1, 83, 0.14, 3); x.add('lead', home + 2, 80, 0.18, 3);
  },
  // the last life: the window is finished. The glass comes down through the chord and rests
  // on the fourth, the window chord held under it; nothing bangs.
  over(x) {
    const t = x.t;
    this.glow = still();
    letGo(x, this.wall, 0.3);
    for (const m of [57, 64, 69]) x.add('window', t + 0.2, m, 0.17, 8);
    const end = fall(x, 'lead', [76, 73, 71, 69], { from: 0.4, gap: 0.6, vel: 0.22, len: 2.4 });
    x.add('bells', end + 0.7, 76, 0.08, 4);
  },
};

// ---------- B  Leadlight: a chapel dance on psaltery ----------
// Older and earthier: the leaded window of a small chapel, a dance in three. The balls pluck
// the psaltery, each its own note of the mode, so the board itself plays a lilting pattern
// that thickens as balls are added. A wall is an alto recorder holding a note while it grows, with
// plucked steps climbing under it toward the far side; an end that sets lands on a plucked
// fifth. A part fenced off is a folk-harp sweep; a board cleared a dance cadence with the
// frame drum. A frame drum keeps the bar from the second board on, soft, so timing feels
// steady. D Dorian, turning to the bright side (D Mixolydian, G) as the run goes on.
const PLUCK = rec('pluckpsaltery', { release: 0.4, level: 0.5 });
const BREATH = rec('recorder', { attack: 0.06, release: 0.5, level: 0.5, soften: 3000 });
const FHARP = rec('folkharp', { release: 0.6, level: 0.62 });
const DRONE = rec('cellos', { attack: 1, release: 2, level: 0.22, soften: 1400 });
export const Leadlight = {
  id: 'leadlight', name: 'Leadlight', collection: 'Walls', players: 'psaltery, alto recorder, folk harp, frame drum, cellos', leadName: 'Recorder',
  bpm: 100, beats: 3, spread: 0.5, gain: 2.4, sectionAt: BOARDS, hall: { room: 0.8, damp: 0.5, wet: 0.24 }, most: 12, rest: 40,
  touch: { part: 'pluck', vel: 0.05, len: 0.4 },
  amb: { level: 1, hold: 'drone', notes: 'bed', low: null, arp: null },
  cast: { keys: [50, 50, 55], chord: [['harp', 0.8]], bass: [['bass', -12]], sing: [['lead']], ring: [['pluck']], hold: [['drone', 7, 0.6]], top: 86, rolled: 0.05 },
  parts: {
    lead: { ...BREATH, len: 2.4, most: 3 }, climb: { ...PLUCK, vel: 2.6, len: 1.4, most: 8 },
    pluck: { ...PLUCK, len: 2, most: 10 }, ball: { ...PLUCK, vel: 1.0, len: 1.2, most: 8 },
    harp: { ...FHARP, len: 3, most: 12, pan: -0.1 }, drone: { ...DRONE, len: 9, most: 4 }, bass: { ...DRONE, vel: 1.2, len: 6, most: 2 },
    drum: { ...hit('framedrum', { level: 0.36, release: 0.3 }), len: 1, most: 2 },
  },
  sections: [
    [K(38, [38, 45, 50], [62, 69, 74], [69, 72, 74, 72], [69, 67, 65, 67]),
      K(36, [36, 43, 48], [60, 67, 72], [67, 69, 72, 69], [67, 64, 62, 64]),
      K(38, [38, 45, 50], [62, 65, 69], [65, 69, 72, 74], [72, 69, 67, 69]),
      K(33, [33, 40, 45], [64, 69, 72], [72, 71, 69, 67], [69, 67, 64, 62])],
    [K(38, [38, 45, 50, 54], [62, 66, 69], [69, 74, 76, 74], [72, 69, 66, 69]),
      K(36, [36, 43, 48, 52], [64, 67, 72], [72, 74, 76, 72], [71, 67, 64, 67]),
      K(43, [43, 50, 55, 59], [62, 67, 71], [71, 74, 79, 76], [74, 71, 67, 69]),
      K(45, [45, 52, 57, 61], [64, 69, 73], [73, 76, 74, 73], [69, 66, 64, 66])],
    [K(43, [43, 50, 55, 59], [67, 71, 74], [74, 79, 81, 79], [76, 74, 71, 74]),
      K(41, [41, 48, 53, 57], [65, 69, 72], [72, 77, 76, 72], [74, 72, 69, 72]),
      K(36, [36, 43, 48, 52], [64, 67, 72], [76, 79, 84, 79], [76, 74, 72, 74]),
      K(38, [38, 45, 50, 54], [66, 69, 74], [74, 78, 81, 78], [74, 72, 69, 72])],
  ],
  state: () => ({ dr: still(), wall: [], lastBounce: -9 }),
  pads(x) { pad(x, this.dr, 'drone', x.C.bed.slice(0, 2), 0.18, 9); },
  groove({ add, t0, len, s, idle, ended }) {
    if (ended || idle > 30 || s < 2) return;
    add('drum', t0, { which: 0 }, 0.16, 1);
    if (s >= 4) add('drum', t0 + len * 2 / 3, { which: 1 }, 0.1, 1);
  },
  intro(x) { this.dr = still(); this.pads(x); roll(x, 'harp', x.t + 0.3, [50, 57, 62, 66, 69], 0.12, 0.2, 3); },
  // the scale the climb steps through: the chord's notes and the steps between them
  steps(x) { const pcs = new Set([...x.C.bed, ...x.C.high].map(m => ((m % 12) + 12) % 12)); for (const d of [0, 2, 5, 7, 9]) pcs.add((((x.C.root + d) % 12) + 12) % 12); return pcs; },
  lead(x, note) {
    const s = o(x).secs || [0.8, 0.8], far = Math.max(...s);
    letGo(x, this.wall);
    this.wall.push(x.add('lead', x.t, note, 0.28, far + 0.5));
    // plucked steps climbing under it, an eighth note apart, toward the far side
    const pcs = this.steps(x), n = Math.max(1, Math.min(6, Math.floor(far / x.E)));
    let m = note - 12; for (let i = 1; i <= n; i++) { do m++; while (!pcs.has(((m % 12) + 12) % 12)); this.wall.push(x.add('climb', x.t + i * x.E, m, 0.1 + 0.015 * i, 1.2)); }
  },
  change(x) { this.pads(x); },
  answer(x) { this.pads(x); },
  stock(x) { this.pads(x); x.add('drone', x.t, x.C.root, 0.2, 6); roll(x, 'harp', x.t, [x.C.root + 12, x.C.root + 19, x.C.root + 24], 0.1, 0.16, 2.5); },
  flip(x, tone) {
    const O = o(x);
    if (O.bounce) {
      if (x.t - this.lastBounce < x.E * 0.95) return;
      this.lastBounce = x.t;
      x.add('ball', x.t, ballNote(x, O.ball || 0, 64, 86), 0.08 + 0.006 * Math.min(6, O.ball || 0), 1.2);
      return;
    }
    // an end set: a plucked fifth lands
    letGo(x, this.wall.filter(n => n.part === 'climb'), 0.2);
    x.add('pluck', x.t, x.C.root + 24, 0.18, 2); x.add('pluck', x.t + 0.03, x.C.root + 31, 0.14, 2);
    if (O.both) letGo(x, this.wall, 0.6);
  },
  home(x, tone) { if (o(x).both) letGo(x, this.wall, 0.6); roll(x, 'harp', x.t, [tone - 12, tone - 5, tone], 0.07, 0.2, 2.5); },
  peal(x, k) {
    if (o(x).both || o(x).cleared) letGo(x, this.wall, 0.6);
    if (o(x).cleared) { this.clear(x); return; }
    const h = x.C.high, list = [];
    for (let i = 0; i < k + 2; i++) { let m = h[i % 3] - 12 + 12 * Math.floor(i / 3); if (m > 86) m -= 12; list.push(m); }
    roll(x, 'harp', x.t, list, 0.06, j => 0.16 + 0.012 * j, 3);
  },
  clear(x) {
    const t = x.t, r = x.C.root, E = x.E;
    add3(x, 'drum', t, 0.26); add3(x, 'drum', t + 3 * E, 0.18);
    roll(x, 'harp', t, [r + 12, r + 19, r + 24, r + 28, r + 31, r + 36].map(m => (m > 86 ? m - 12 : m)), 0.08, 0.22, 3);
    const top = x.C.high[0] + 7 > 86 ? x.C.high[0] - 12 : x.C.high[0];
    [0, 2, 4, 7].forEach((d, j) => x.add('pluck', t + (2 + j) * E, top + d, 0.2, 2));
    x.add('drone', t + 0.1, r, 0.22, 6); x.add('drone', t + 0.1, r + 7, 0.18, 6);
  },
  invalid(x) {
    letGo(x, this.wall, 0.1);
    x.add('drum', x.t, { which: 1 }, 0.14, 1);
    x.add('pluck', x.t, x.C.root + 13, 0.12, 1.4);
  },
  win(x) {
    const t = x.t, E = x.E, home = t + 6 * E;
    for (const b of this.dr.notes) b.dur = Math.min(b.dur, t - b.t + 1.6);
    add3(x, 'drum', t, 0.24); add3(x, 'drum', home, 0.28);
    [62, 64, 66, 67, 69, 71].forEach((m, j) => x.add('pluck', t + j * E, m + 12, 0.18 + 0.01 * j, 1.6));
    roll(x, 'harp', home, [43, 50, 55, 59, 62, 67, 71, 74], 0.06, 0.22, 5);
    x.add('drone', home, 43, 0.24, 7); x.add('drone', home, 50, 0.2, 7); x.add('lead', home + 0.4, 79, 0.2, 2.6);
  },
  over(x) {
    const t = x.t;
    this.dr = still();
    letGo(x, this.wall, 0.3);
    x.add('drone', t + 0.2, 38, 0.2, 7); x.add('drone', t + 0.2, 45, 0.16, 7);
    const end = fall(x, 'pluck', [74, 72, 69, 67, 65], { from: 0.3, gap: 0.42, vel: 0.2, len: 2.2 });
    x.add('harp', end + 0.5, 62, 0.14, 3); x.add('harp', end + 0.56, 69, 0.12, 3);
  },
};
const add3 = (x, part, t, vel) => x.add(part, t, { which: 0 }, vel, 1);

// ---------- C  Vespers: strings, calm under pressure ----------
// The opposite of the game's pace: a slow string chorale that stays calm however busy the
// board gets, to lower the stress. The balls make no sound. A wall is violins holding one note
// and swelling while it grows, violas a third under it as it nears the far side; an end that
// sets is a single harp note. A part fenced off moves the chorale on one chord, with a harp
// arpeggio, so the harmony only goes forward as you build. A broken end: the strings step
// back for a breath and a low cello note marks it. A board cleared is a cadence with the
// whole section. G major, slow (63), with a warm turn to E minor and C in later boards.
const VLN = rec('violins', { attack: 0.5, release: 1.2, level: 0.62, soften: 2600 });
const VLA = rec('violas', { attack: 0.6, release: 1.4, level: 0.26, soften: 2200 });
const VC = rec('cellos', { attack: 0.8, release: 1.8, level: 0.26, soften: 1800 });
const HARP2 = rec('harp', { release: 0.6, level: 0.85 });
export const Vespers = {
  id: 'vespers', name: 'Vespers', collection: 'Walls', players: 'violins, violas, cellos, harp', leadName: 'Violins',
  bpm: 63, spread: 0.35, gain: 2.0, sectionAt: BOARDS, hall: { room: 0.88, damp: 0.5, wet: 0.3 }, most: 10, rest: 40,
  touch: { part: 'harp', vel: 0.05, len: 0.6 },
  amb: { level: 1, hold: 'bed', notes: 'bed', low: 'bass', arp: null },
  cast: { keys: [55, 55, 55], chord: [['viola', 0.9]], bass: [['bass', -12]], sing: [['lead']], ring: [['harp']], hold: [['lead', 12, 0.5]], top: 86, rolled: 0.04 },
  parts: {
    lead: { ...VLN, len: 3, most: 3 }, viola: { ...VLA, vel: 2.6, len: 6, most: 6 }, bed: { ...VLA, vel: 0.8, len: 9, most: 4 },
    bass: { ...VC, len: 8, most: 3, pan: -0.1 }, harp: { ...HARP2, len: 3, most: 10, pan: 0.15 },
  },
  sections: [
    [K(43, [55, 59, 62], [67, 71, 74], [71, 74, 72, 71], [69, 67, 66, 67]),
      K(40, [52, 55, 59], [64, 67, 71], [67, 71, 72, 71], [69, 67, 64, 66]),
      K(36, [48, 55, 60, 64], [64, 67, 72], [72, 71, 69, 67], [64, 67, 69, 71]),
      K(38, [50, 54, 57, 60], [62, 66, 69], [69, 72, 71, 69], [66, 67, 69, 66])],
    [K(43, [55, 59, 62, 66], [67, 71, 74], [74, 76, 74, 71], [72, 71, 69, 71]),
      K(47, [54, 59, 62], [66, 71, 74], [71, 74, 78, 76], [74, 71, 69, 71]),
      K(40, [52, 55, 59, 62], [64, 67, 71], [71, 72, 74, 72], [71, 67, 64, 67]),
      K(36, [48, 52, 55, 59], [64, 67, 71], [72, 76, 74, 72], [71, 69, 67, 69])],
    [K(43, [55, 59, 62, 67], [71, 74, 79], [79, 76, 74, 76], [74, 71, 69, 71]),
      K(45, [57, 60, 64, 67], [64, 69, 72], [72, 76, 79, 76], [74, 72, 69, 72]),
      K(38, [50, 54, 57, 60], [66, 69, 74], [74, 78, 76, 74], [72, 69, 66, 69]),
      K(43, [55, 59, 62, 66], [67, 71, 74], [74, 79, 78, 74], [76, 74, 71, 74])],
  ],
  state: () => ({ ch: still(), wall: [] }),
  pads(x) { pad(x, this.ch, 'bed', x.C.bed.slice(0, 3), 0.16, 9); },
  intro(x) { this.ch = still(); this.pads(x); x.add('bass', x.t, 43, 0.18, 8); x.add('harp', x.t + 0.8, 67, 0.14, 3); },
  lead(x, note) {
    const s = o(x).secs || [0.8, 0.8], far = Math.max(...s), near = Math.min(...s);
    letGo(x, this.wall);
    this.wall.push(x.add('lead', x.t, note, 0.26, far + 0.8));
    if (far > 0.45) { const pcs = new Set([...x.C.bed, ...x.C.high].map(m => m % 12)); let m = note - 3; while (!pcs.has(m % 12)) m--; this.wall.push(x.add('viola', x.t + Math.max(0.25, Math.min(near, far * 0.5)), m, 0.18, Math.max(0.6, far * 0.6) + 0.6)); }
  },
  change(x) { this.pads(x); },
  answer(x) { this.pads(x); },
  stock(x) { this.pads(x); x.add('bass', x.t, x.C.root, 0.2, 7); },
  flip(x, tone) {
    const O = o(x);
    if (O.bounce) return;                // the balls make no sound in Vespers
    x.add('harp', x.t, tone, 0.16, 2.4);
    if (O.both) letGo(x, this.wall, 1);
  },
  // a part fenced off moves the chorale on: the next chord, and a harp arpeggio up it
  home(x, tone) { if (o(x).both) letGo(x, this.wall, 1); this.next(x, 2); },
  peal(x, k) { if (o(x).both || o(x).cleared) letGo(x, this.wall, 1); if (o(x).cleared) { this.clear(x); return; } this.next(x, k); },
  next(x, k) {
    const S = x.C;
    x.add('bass', x.t, S.root, 0.18, 6);
    const list = [...S.bed.slice(-2).map(m => m + 12), ...S.high].slice(0, Math.min(6, k + 2));
    roll(x, 'harp', x.t + 0.05, list, 0.11, j => 0.14 + 0.01 * j, 3);
    this.pads(x);
  },
  clear(x) {
    const t = x.t, B = x.C.bed, h = x.C.high;
    for (const b of this.ch.notes) b.dur = Math.min(b.dur, t - b.t + 2);
    x.add('bass', t, x.C.root, 0.24, 7);
    this.ch.notes = B.map(m => x.add('bed', t, m, 0.2, 8)); this.ch.chord = x.C; this.ch.until = t + 8; this.ch.at = t;
    x.add('lead', t + 0.2, h[1], 0.22, 4); x.add('lead', t + 1.6, h[2], 0.2, 4);
    roll(x, 'harp', t, [...B.map(m => m + 12), ...h], 0.1, 0.16, 3);
  },
  invalid(x) {
    letGo(x, this.wall, 0.15);
    x.duck(0.55, 0.9);
    x.add('bass', x.t, x.C.root - 1 + 12 * (x.C.root < 40 ? 1 : 0), 0.16, 2.4);
  },
  win(x) {
    const t = x.t, home = t + 2;
    for (const b of this.ch.notes) b.dur = Math.min(b.dur, t - b.t + 2);
    for (const m of [48, 55, 60, 64]) x.add('viola', t, m, 0.18, 2.2);
    x.add('bass', t, 36, 0.22, 2.2);
    for (const m of [55, 59, 62, 67]) x.add('bed', home, m, 0.2, 8);
    x.add('bass', home, 43, 0.24, 8);
    x.add('lead', t, 76, 0.22, 2); x.add('lead', home, 79, 0.24, 6);
    roll(x, 'harp', home + 0.2, [67, 71, 74, 79, 83], 0.14, 0.16, 4);
  },
  over(x) {
    const t = x.t;
    this.ch = still();
    letGo(x, this.wall, 0.4);
    for (const m of [48, 52, 55]) x.add('bed', t + 0.2, m, 0.16, 8);
    x.add('bass', t + 0.2, 36, 0.18, 8);
    const end = fall(x, 'lead', [76, 74, 72, 71], { from: 0.4, gap: 0.8, vel: 0.2, len: 3 });
    x.add('harp', end + 0.9, 67, 0.1, 3);
  },
};

export const DRAFTS = { rosewindow: RoseWindow, leadlight: Leadlight, vespers: Vespers };
