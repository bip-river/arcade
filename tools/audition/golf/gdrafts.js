// Three drafts of Golf's own Score (round 1, 2026-12-13). Golf is not a conductor game: quick runs
// of cards with pauses to look for the next one. What every draft shares:
//   - the cards sing themselves: a card's note is its rank on a ladder of 13 notes, ace lowest,
//     king highest (`pitchBy: 'rank'`). A card always plays one rank up or down, so a run walks
//     up and down the ladder, step by step, and every run is a little tune of its own
//   - a run grows: from its third card a second voice joins under it, from its sixth a high
//     double over it, and after a long run (five or more) the band answers once when you pause
//   - turning the stock is a breath: the harmony moves on, and the new card sounds its own note,
//     softly, low (the note your next run starts from)
//   - a column cleared is a landmark, a little bigger for each column clear
//   - the last three stock cards lean: a held note that doesn't resolve until your next card plays
//   - between moves only the held chord, with a pulse joining later; no tune of the band's own
//   - out of cards: close (three or fewer left) is a warm half close, far is a gentle fall; no noise
// What the game reports (golf.js): chain { n, rank, from, pan, cleared, left, stock },
// draw { rank, stock }, invalid { rank, pan }, undo, win / over { left, stock }, progress (cards cleared / 35).
import { roll, still, pad, THIRDS } from '../../../js/core/score.js';
import { rec, hit, at, fall } from '../../../js/scores/shared.js';

const K = (root, bed, high, ladder) => ({ root, bed, high, ladder, phrases: [ladder.slice(3, 11), ladder.slice(2, 10).reverse()] });
const rank = x => Math.max(1, Math.min(13, (x.o && x.o.rank) || 7));
// 13 notes from `lo` up, taken from a set of pitch classes
function ladder(lo, pcs) { const out = []; for (let m = lo; out.length < 13; m++) if (pcs.includes(((m % 12) + 12) % 12)) out.push(m); return out; }
const pc = (...names) => names.map(n => ({ C: 0, Db: 1, D: 2, Eb: 3, E: 4, F: 5, Gb: 6, G: 7, Ab: 8, A: 9, Bb: 10, B: 11 })[n]);
// What a card's pitch follows: 'rank' (its rank on the ladder), 'run' (each card of a run one step
// higher, as Golf plays now) or 'tune' (the next note of the Score's phrase). Every draft: rank.
function pick(S, x, note) {
  const L = x.C.ladder;
  if (S.pitchBy === 'rank') return L[rank(x) - 1];
  if (S.pitchBy === 'run') return L[Math.min(12, 2 + ((x.o && x.o.n) || 1))];
  return note;
}
const step = (x, m, d) => { const L = x.C.ladder, i = L.indexOf(m); return i < 0 ? m + (d < 0 ? -5 : 5) : i + d >= 0 ? L[i + d] : L[i + d + 5] - 12; };

// The shared run logic. A Score names its parts: lead, second (from the 3rd card), top (from the 6th),
// and writes its own hooks for landmark, address (the stock), lean (the last stock cards), answer.
const runs = {
  lead(x, note) {
    const n = (x.o && x.o.n) || 1, m = pick(this, x, note), o = x.o || {};
    this.run = n; this.last = m; this.ranks.push(o.rank || 0);
    if (this.leanNotes.length) this.unlean(x);
    x.add('lead', x.t, m, (this.leadVel ?? 0.3) + Math.min(0.06, 0.01 * n), this.leadLen ?? 2);
    if (n >= 3 && this.secondOn !== false) x.add('second', x.t + (this.secondLag ?? 0.02), step(x, m, -(this.secondStep ?? 2)), (this.secondVel ?? 0.14) + Math.min(0.06, 0.01 * (n - 3)), this.secondLen ?? 1.6);
    if (n >= 6 && this.topOn !== false && m + 12 <= (this.top ?? 96)) x.add('top', x.t + 0.03, m + 12, (this.topVel ?? 0.09) + Math.min(0.05, 0.01 * (n - 6)), this.topLen ?? 1.6);
    if (o.cleared && o.cleared < 7) this.landmark(x, o.cleared, m);
    return m;
  },
  // the stock turned: the harmony has moved; the new card's own note, softly, low
  stock(x) {
    const o = x.o || {};
    this.ranks.push(o.rank || 0); this.run = 0;
    if (o.rank) x.add(this.addressPart || 'lead', x.t + 0.06, x.C.ladder[o.rank - 1] - (this.addressDown ?? 12), this.addressVel ?? 0.14, 2);
    this.address?.(x);
    if (o.stock != null && o.stock <= 2 && this.leanOn !== false) this.lean(x, o.stock);
  },
  unlean(x) { for (const b of this.leanNotes) b.dur = Math.min(b.dur, x.t - b.t + 0.8); this.leanNotes = []; this.resolve?.(x); },
  undo(x) {
    this.ranks.pop();
    const r = this.ranks[this.ranks.length - 1], m = r ? x.C.ladder[r - 1] : x.C.ladder[6];
    x.add('lead', x.t, m + 12 <= 96 ? m : m - 12, 0.12, 0.6);
  },
  // a card that doesn't play: its own note, damped and short
  invalid(x) { const m = x.C.ladder[rank(x) - 1]; x.add('damp', x.t, m, 0.14, 0.18); },
  flip(x) { x.add('touchp', x.t, x.C.high[0] + 12, 0.08, 0.6); },          // Hint
  home(x, tone) { x.add('lead', x.t, tone, 0.2, 2); },
  change(x) { this.pads?.(x); },
};

// ---------- A  Fairway: a kalimba in the morning ----------
// B major pentatonic, the Kenyan kalimba's own tuning: each rank is one of its keys, so whatever
// rings together stays in tune. Plucked violins join under a run, a glockenspiel doubles a long one
// and sings like a bird when a column clears. Soft cellos and violas hold the chord.
const KAL = rec('kalimba', { release: 0.6, level: 1 });
const VPIZZ = rec('violinpizz', { release: 0.2, level: 1.1 });
const CPIZ = rec('cellopizz', { release: 0.3, level: 1.1 });
const GLOCK = rec('glock', { attack: 0.003, release: 1.2, level: 0.5 });
const CELLO = rec('cellos', { attack: 0.9, release: 2.2, level: 0.24, soften: 1800 });
const VIOLA = rec('violas', { attack: 1.0, release: 2.2, level: 0.18, soften: 2200 });
const BP = pc('B', 'Db', 'Eb', 'Gb', 'Ab'), LA = ladder(54, BP);       // F#3 .. B5
const Fairway = {
  id: 'fairway', game: 'golf', pitchBy: 'rank', bpm: 112, spread: 0.45,
  name: 'Fairway', collection: 'Golf', players: 'kalimba, plucked strings, glockenspiel', leadName: 'Kalimba', leadIcon: 'kalimba', leads: ['kalimba', 'harp'],
  touch: { part: 'touchp', vel: 0.06, len: 0.3 },
  amb: { level: 1, hold: 'bed', notes: 'bed', bars: 3, low: 'bass', lowVel: 0.12, arp: 'pizz', arpNotes: 'high', arpDown: 0, arpVel: 0.06 },
  loud: 0.1, gain: 1.8, sectionAt: THIRDS, hall: { room: 0.82, damp: 0.5, wet: 0.24 }, most: 10,
  leadVel: 0.3, leadLen: 2.4, secondVel: 0.13, secondStep: 3, topVel: 0.07, top: 98, addressPart: 'lead', addressDown: 0, addressVel: 0.12,
  parts: {
    lead: { ...KAL, len: 2.4, ring: true, most: 8 }, touchp: { ...KAL, vel: 0.5, len: 0.6 }, damp: { ...KAL, vel: 0.6, len: 0.18, fade: 0.08 },
    second: { ...VPIZZ, len: 1.2, most: 6, pan: -0.2 }, pizz: { ...VPIZZ, len: 1, most: 6, pan: 0.2 },
    top: { ...GLOCK, len: 2, most: 6, pan: 0.15 }, bird: { ...GLOCK, len: 2.2, most: 8, pan: 0.3 },
    bass: { ...CPIZ, len: 2.4, most: 3, pan: -0.1 },
    bed: { ...CELLO, len: 9, most: 4 }, viola: { ...VIOLA, len: 9, most: 3, pan: 0.15 },
  },
  sections: [
    // morning: B, G#m, E, F#
    [K(47, [47, 54, 59], [66, 71, 75], LA), K(44, [44, 51, 56], [63, 68, 71], LA), K(40, [40, 47, 56], [64, 68, 71], LA), K(42, [42, 49, 54], [66, 70, 73], LA)],
    // a little wistful: G#m, E, B, C#m7
    [K(44, [44, 51, 59], [63, 68, 71], LA), K(40, [40, 47, 56, 59], [64, 68, 71], LA), K(47, [47, 54, 63], [66, 71, 75], LA), K(49, [49, 56, 59, 64], [64, 68, 71], LA)],
    // opening out, toward B: E, F#, G#m, B
    [K(40, [40, 47, 52, 56], [68, 71, 76], LA), K(42, [42, 49, 54, 58], [66, 70, 73], LA), K(44, [44, 51, 56, 59], [68, 71, 75], LA), K(47, [47, 54, 59, 63], [71, 75, 78], LA)],
  ],
  state: () => ({ mid: still(), run: 0, last: 66, ranks: [], leanNotes: [] }),
  ...runs,
  pads(x) { if (x.sec >= 1) pad(x, this.mid, 'viola', x.C.bed.slice(-2).map(m => m + 12), 0.14, 9); },
  intro(x) {
    const t = x.t;
    x.add('bed', t, 47, 0.18, 7); x.add('bed', t + 0.4, 54, 0.14, 7);
    roll(x, 'lead', t + 0.3, [59, 63, 66, 71], 0.16, 0.18, 2.4);
  },
  // a column cleared: the glockenspiel sings like a bird, longer for each column clear
  landmark(x, k, m) {
    const H = x.C.high.map(v => v + 12), song = [H[2], H[1], H[2], H[0] + 12, H[2], H[1] + 12, H[2] + 12];
    for (let j = 0; j < Math.min(song.length, 2 + k); j++) x.add('bird', x.t + 0.12 + j * (j % 2 ? 0.07 : 0.11), song[j] > 98 ? song[j] - 12 : song[j], 0.1 + 0.006 * j, 1.6);
    x.add('pizz', x.t + 0.1, x.C.bed[x.C.bed.length - 1] + 12, 0.12, 1);
  },
  address(x) { roll(x, 'pizz', x.t + 0.12, x.C.high.slice(0, 2), 0.09, 0.06, 1); },
  // the last stock cards: the violas hold the fourth over the bass (a sus), until the next card plays
  lean(x, left) { this.leanNotes = [x.add('viola', x.t + 0.1, x.C.root + 29, 0.12 + (2 - left) * 0.02, 8)]; },
  resolve(x) { x.add('viola', x.t + 0.05, x.C.root + 28, 0.1, 3); },
  // after a long run (five cards or more), one glint of the kalimba and the strings when you pause
  answer(x, kind) {
    this.pads(x);
    if (kind === 'place' && this.run >= 5) at(x, 1, w => { x.add('lead', w, x.C.high[2] + 12, 0.1, 2); x.add('pizz', w + 0.01, x.C.high[0], 0.08, 1); });
  },
  win(x) {
    const t = x.t, home = t + 1.3;
    for (const b of this.mid.notes) b.dur = Math.min(b.dur, t - b.t + 1.6);
    roll(x, 'lead', t, LA, 0.075, j => 0.14 + 0.01 * j, 2.6);
    x.add('bass', home, 47, 0.24, 3);
    for (const m of [47, 54, 59, 63]) x.add('bed', home, m, 0.22, 8);
    for (const m of [66, 71, 75]) x.add('viola', home + 0.3, m, 0.16, 7);
    [83, 87, 90, 95, 90, 95].forEach((m, j) => x.add('bird', home + 0.2 + j * 0.13, m, 0.11, 2));
    x.add('lead', home + 1.6, 71, 0.2, 3); x.add('lead', home + 1.9, 75, 0.16, 3); x.add('lead', home + 2.3, 78, 0.22, 4);
  },
  // out of cards. Close (three or fewer left): a warm half close on E, with the fourth left hanging.
  // Farther: the kalimba walks down and settles on G#m, quietly.
  over(x) {
    const t = x.t, left = (x.o && x.o.left) ?? 9;
    this.mid = still();
    if (left <= 3) {
      x.add('bass', t + 0.1, 40, 0.2, 3); for (const m of [40, 47, 56]) x.add('bed', t + 0.1, m, 0.2, 7);
      [71, 73, 75, 73].forEach((m, j) => x.add('lead', t + 0.25 + j * 0.32, m, 0.18, 2.4));
      x.add('viola', t + 1.4, 66, 0.12, 6); x.add('lead', t + 1.8, 76 - 12, 0.12, 3);
    } else {
      x.add('bass', t + 0.1, 44, 0.2, 3); for (const m of [44, 51, 56]) x.add('bed', t + 0.2, m, 0.2, 7);
      const end = fall(x, 'lead', [75, 71, 68, 66, 63], { from: 0.3, gap: 0.38, vel: 0.2, len: 2.4 });
      x.add('pizz', end + 0.5, 68, 0.06, 1);
    }
  },
};

// ---------- B  Clubhouse: a xylophone and a trio, after the round ----------
// F major, swung. Each card is a step of the scale its chord is built on, so a run walks like a
// jazz line. From its third card the xylophone plays in thirds (two mallets); a long run brings the
// hi-hat, and a muted trumpet answers when you pause. An upright bass walks, a soft piano comps.
const XYL = rec('xylophone', { release: 0.3, level: 0.9, soften: 5000 });
const UP = rec('bass', { release: 0.12, level: 1.5 });
const PNO = rec('grand', { release: 0.4, level: 0.5, soften: 2600 });
const MUTE = rec('harmontrumpet', { attack: 0.05, release: 0.35, level: 0.7, soften: 3000 });
const HAT = hit('hat', { level: 0.35, release: 0.08 });
const F_ = pc('F', 'G', 'A', 'Bb', 'C', 'D', 'E');
const L = (...ns) => ladder(69, pc(...ns));
const Clubhouse = {
  id: 'clubhouse', game: 'golf', pitchBy: 'rank', bpm: 126, swing: 0.62, spread: 0.4,
  name: 'Clubhouse', collection: 'Golf', players: 'xylophone, upright bass, piano, muted trumpet', leadName: 'Xylophone', leadIcon: 'marimba', leads: ['marimba', 'piano'],
  touch: { part: 'touchp', vel: 0.05, len: 0.25 },
  amb: { level: 1, hold: null, low: null, arp: null },
  loud: 0.1, gain: 1.7, sectionAt: THIRDS, hall: { room: 0.7, damp: 0.55, wet: 0.16 }, most: 10,
  leadVel: 0.26, leadLen: 1.4, secondVel: 0.12, secondStep: 2, secondLag: 0, topVel: 0.05, top: 100, addressPart: 'lead', addressDown: 0, addressVel: 0.1,
  parts: {
    lead: { ...XYL, len: 1.4, ring: true, most: 8 }, touchp: { ...XYL, vel: 0.5, len: 0.3 }, damp: { ...XYL, vel: 0.6, len: 0.12, fade: 0.06 },
    second: { ...XYL, vel: 0.9, len: 1.2, most: 6, pan: -0.15 }, top: { ...XYL, vel: 0.7, len: 1, most: 4, pan: 0.2 },
    bass: { ...UP, len: 1.6, most: 3, pan: -0.1 }, walk: { ...UP, len: 0.9, most: 3, pan: -0.1 },
    comp: { ...PNO, len: 1.2, most: 8, pan: 0.15 }, horn: { ...MUTE, len: 1, most: 3, pan: 0.25 },
    hat: { ...HAT, len: 0.4, most: 3, pan: 0.3 },
  },
  sections: [
    // Fmaj7, Dm7, Gm7, C7
    [K(41, [53, 57, 60, 64], [69, 72, 76], L('F', 'G', 'A', 'Bb', 'C', 'D', 'E')), K(38, [50, 53, 57, 60], [69, 72, 74], L('F', 'G', 'A', 'Bb', 'C', 'D', 'E')),
      K(43, [55, 58, 62, 65], [70, 74, 77], L('F', 'G', 'A', 'Bb', 'C', 'D', 'E')), K(36, [52, 55, 58, 62], [70, 72, 76], L('F', 'G', 'A', 'Bb', 'C', 'D', 'E'))],
    // Am7, D7, Gm7, C7
    [K(45, [52, 55, 57, 60], [67, 72, 76], L('F', 'G', 'A', 'Bb', 'C', 'D', 'E')), K(38, [54, 57, 60, 62], [66, 69, 72], L('D', 'E', 'Gb', 'G', 'A', 'B', 'C')),
      K(43, [55, 58, 62, 65], [70, 74, 77], L('F', 'G', 'A', 'Bb', 'C', 'D', 'E')), K(36, [52, 55, 58, 62], [70, 72, 76], L('F', 'G', 'A', 'Bb', 'C', 'D', 'E'))],
    // Bbmaj7, A7, Dm7, G7 (then round to C7 and F)
    [K(46, [53, 57, 58, 62], [69, 74, 77], L('F', 'G', 'A', 'Bb', 'C', 'D', 'E')), K(45, [55, 57, 61, 64], [67, 69, 73], L('A', 'B', 'Db', 'D', 'E', 'F', 'G')),
      K(38, [53, 57, 60, 62], [69, 72, 74], L('F', 'G', 'A', 'Bb', 'C', 'D', 'E')), K(43, [53, 55, 59, 62], [71, 74, 77], L('G', 'A', 'B', 'C', 'D', 'E', 'F'))],
  ],
  state: () => ({ run: 0, last: 72, ranks: [], leanNotes: [], wk: 0 }),
  ...runs,
  // the trio between moves, a bar at a time: the bass in two, then walking; the piano comps on 2 and 4
  // (a Charleston later); the hi-hat on 2 and 4 from the middle of the game
  groove({ add, t0, E, s, n, C, ended, idle }) {
    if (ended) return;
    const r = C.root, sw = k => t0 + (k - k % 2) * E + (k % 2 ? 2 * E * 0.62 : 0);
    if (s < 2) { add('walk', sw(0), r, 0.16, 1.6); add('walk', sw(4), r + 7, 0.12, 1.4); }
    else { const w = [r, r + 4, r + 7, r + (n % 2 ? 9 : 5)]; w.forEach((m, j) => add('walk', sw(2 * j), m, 0.15 - 0.01 * j, 0.9)); }
    if (idle < 12) { add('comp', sw(2), C.bed.slice(1), 0.08, 0.9); if (s >= 3) add('comp', sw(5), C.bed.slice(1), 0.07, 0.5); else add('comp', sw(6), C.bed.slice(1), 0.06, 0.8); }
    if (s >= 2 && idle < 20) { add('hat', sw(2), { which: 0 }, 0.12, 0.3); add('hat', sw(6), { which: 1 }, 0.1, 0.3); }
  },
  intro(x) {
    const t = x.t;
    x.add('bass', t, 41, 0.2, 1.6); x.add('comp', t + 0.05, [57, 60, 64], 0.1, 1.4);
    roll(x, 'lead', t + 0.3, [69, 72, 76, 79], 0.12, 0.16, 1.4);
  },
  // a column cleared: the muted trumpet's two notes, up a fifth, and a piano chord
  landmark(x, k, m) {
    const a = x.C.high[0] - 12, b = a + 7;
    x.add('horn', x.t + 0.15, a, 0.14 + 0.01 * k, 0.4); x.add('horn', x.t + 0.15 + x.E * 1.2, b > 74 ? b - 12 : b, 0.16 + 0.01 * k, 0.9);
    x.add('comp', x.t + 0.12, x.C.bed.slice(1), 0.1, 1);
  },
  address(x) { x.add('comp', x.t + 0.1, x.C.bed.slice(1), 0.07, 0.8); },
  // the last stock cards: the piano leaves a ninth hanging over the chord, until the next card
  lean(x, left) { this.leanNotes = [x.add('comp', x.t + 0.15, [x.C.root + 26], 0.09 + (2 - left) * 0.02, 6)]; },
  resolve() {},
  // a long run (five or more): when you pause, the trumpet answers with a short lick
  answer(x, kind) {
    if (kind === 'place' && this.run >= 5) at(x, 1, w => { const h = x.C.high; [h[0] - 12, h[1] - 12, h[2] - 12].forEach((m, j) => x.add('horn', w + j * x.E, m, 0.11, j === 2 ? 0.9 : 0.3)); });
  },
  win(x) {
    const t = x.t, home = t + 1.1;
    roll(x, 'lead', t, [65, 69, 72, 74, 77, 81, 84, 86, 89], 0.07, j => 0.13 + 0.01 * j, 1.4);
    x.add('bass', home, 41, 0.24, 2); x.add('comp', home, [57, 62, 64, 67], 0.14, 2.4);
    [72, 74, 77].forEach((m, j) => x.add('horn', home + 0.2 + j * 0.2, m - 12, 0.15, j === 2 ? 1.6 : 0.3));
    x.add('hat', home, { which: 1 }, 0.14, 0.4);
    x.add('lead', home + 1.4, 81, 0.18, 1.4); x.add('lead', home + 1.4, 86, 0.14, 1.4);
  },
  // out of cards. Close: the piano and trumpet ask a question on C7sus and leave it. Far: the
  // xylophone steps down slowly, the bass lands on D, softly.
  over(x) {
    const t = x.t, left = (x.o && x.o.left) ?? 9;
    if (left <= 3) {
      x.add('bass', t + 0.1, 36, 0.18, 2); x.add('comp', t + 0.1, [53, 58, 62, 65], 0.11, 3);
      x.add('horn', t + 0.5, 65, 0.12, 0.4); x.add('horn', t + 0.85, 67, 0.12, 1.4);
    } else {
      fall(x, 'lead', [81, 77, 74, 72, 69], { from: 0.2, gap: 0.3, vel: 0.18, len: 1.4 });
      x.add('bass', t + 1.6, 38, 0.18, 2.4); x.add('comp', t + 1.6, [53, 57, 60], 0.08, 2.4);
    }
  },
};

// ---------- C  Golden Hour: a vibraphone at the end of the day ----------
// E flat, slow. Each card is a note of its chord with the ninth (1, 3, 5, 7, 9 up the ladder), so a
// run spreads the chord out like light. A harp joins under a run; a long run swells the violas.
// Soft cellos and violas hold the chord. A calm Score under a quick game.
const VIB = rec('vibraphone', { release: 0.8, level: 0.9 });
const HARP = rec('harp', { release: 0.4, level: 1.3 });
const CELLO2 = rec('cellos', { attack: 1.0, release: 2.4, level: 0.26, soften: 1700 });
const VIOLA2 = rec('violas', { attack: 1.1, release: 2.4, level: 0.18, soften: 2200 });
const T = (lo, ...ns) => ladder(lo, pc(...ns));
const GoldenHour = {
  id: 'goldenhour', game: 'golf', pitchBy: 'rank', bpm: 84, spread: 0.4,
  name: 'Golden Hour', collection: 'Golf', players: 'vibraphone, harp, strings', leadName: 'Vibraphone', leadIcon: 'vibraphone', leads: ['vibraphone', 'harp'],
  touch: { part: 'touchp', vel: 0.05, len: 0.4 },
  amb: { level: 1, hold: 'bed', notes: 'bed', bars: 2, low: 'bass', lowVel: 0.12, arp: 'harpa', arpNotes: 'high', arpDown: 0, arpVel: 0.05 },
  loud: 0.1, gain: 1.8, sectionAt: THIRDS, hall: { room: 0.88, damp: 0.45, wet: 0.3 }, most: 10,
  leadVel: 0.26, leadLen: 2.8, secondVel: 0.12, secondStep: 2, topVel: 0.05, top: 90, addressPart: 'lead', addressDown: 0, addressVel: 0.1,
  parts: {
    lead: { ...VIB, len: 2.8, ring: true, most: 7 }, touchp: { ...VIB, vel: 0.5, len: 0.5 }, damp: { ...VIB, vel: 0.6, len: 0.2, fade: 0.1 },
    second: { ...HARP, vel: 0.9, len: 2, most: 6, pan: -0.2 }, harpa: { ...HARP, vel: 0.8, len: 2.4, most: 6, pan: 0.2 },
    top: { ...VIOLA2, ring: false, len: 3, most: 2, pan: 0.15 },
    bass: { ...HARP, vel: 1, len: 3, most: 3, pan: -0.1 },
    bed: { ...CELLO2, len: 8, most: 4 }, viola: { ...VIOLA2, len: 8, most: 3, pan: 0.15 },
  },
  sections: [
    // Ebmaj9, Cm9, Abmaj9, Bb (6/9)
    [K(39, [39, 46, 55], [62, 67, 70], T(55, 'Eb', 'G', 'Bb', 'D', 'F')), K(36, [36, 43, 51], [58, 63, 67], T(55, 'C', 'Eb', 'G', 'Bb', 'D')),
      K(44, [44, 51, 55], [60, 63, 67], T(55, 'Ab', 'C', 'Eb', 'G', 'Bb')), K(46, [46, 53, 58], [62, 65, 67], T(55, 'Bb', 'D', 'F', 'G', 'C'))],
    // Gm7, Abmaj7, Fm9, Bb9sus
    [K(43, [43, 50, 58], [62, 65, 70], T(55, 'G', 'Bb', 'D', 'F', 'A')), K(44, [44, 51, 55], [60, 63, 67], T(55, 'Ab', 'C', 'Eb', 'G', 'Bb')),
      K(41, [41, 48, 56], [60, 63, 67], T(55, 'F', 'Ab', 'C', 'Eb', 'G')), K(46, [46, 53, 56], [63, 65, 68], T(55, 'Bb', 'Eb', 'F', 'Ab', 'C'))],
    // Abmaj7, Bb, Cm9, Ebmaj9: toward home
    [K(44, [44, 51, 55, 60], [63, 67, 72], T(56, 'Ab', 'C', 'Eb', 'G', 'Bb')), K(46, [46, 53, 58, 62], [65, 70, 74], T(56, 'Bb', 'D', 'F', 'G', 'C')),
      K(36, [36, 43, 51, 58], [63, 67, 70], T(56, 'C', 'Eb', 'G', 'Bb', 'D')), K(39, [39, 46, 55, 62], [65, 70, 74], T(56, 'Eb', 'G', 'Bb', 'D', 'F'))],
  ],
  state: () => ({ mid: still(), run: 0, last: 67, ranks: [], leanNotes: [] }),
  ...runs,
  pads(x) { if (x.sec >= 1) pad(x, this.mid, 'viola', x.C.bed.slice(-2).map(m => m + 12), 0.13, 8); },
  intro(x) {
    const t = x.t;
    x.add('bass', t, 39, 0.18, 3); x.add('bed', t + 0.1, 46, 0.16, 7); x.add('bed', t + 0.5, 55, 0.12, 7);
    roll(x, 'lead', t + 0.4, [62, 65, 67, 70], 0.2, 0.16, 2.8);
  },
  // a column cleared: the vibraphone rolls up its chord, the violas bloom under it
  landmark(x, k, m) {
    const L = x.C.ladder, from = Math.max(0, Math.min(7, L.indexOf(m)));
    roll(x, 'lead', x.t + 0.12, L.slice(from, from + 3 + Math.min(3, k)), 0.09, j => 0.12 + 0.01 * j, 2.6);
    x.add('viola', x.t + 0.1, x.C.high[0], 0.12, 5);
  },
  address(x) { x.add('harpa', x.t + 0.1, x.C.high[1], 0.08, 2); },
  // the last stock cards: the violas hold the fourth over the bass, until the next card
  lean(x, left) { this.leanNotes = [x.add('viola', x.t + 0.1, x.C.root + 29, 0.11 + (2 - left) * 0.02, 7)]; },
  resolve(x) { x.add('viola', x.t + 0.05, x.C.root + 28, 0.09, 3); },
  answer(x, kind) {
    this.pads(x);
    if (kind === 'place' && this.run >= 5) at(x, 1, w => { x.add('harpa', w, x.C.high[2], 0.1, 2.4); x.add('lead', w + x.E, x.C.high[2] + 12 <= 90 ? x.C.high[2] + 12 : x.C.high[1], 0.08, 2.8); });
  },
  win(x) {
    const t = x.t, home = t + 1.6;
    for (const b of this.mid.notes) b.dur = Math.min(b.dur, t - b.t + 1.6);
    roll(x, 'lead', t, [55, 58, 62, 65, 67, 70, 74, 77, 79, 82, 86], 0.1, j => 0.12 + 0.008 * j, 3);
    x.add('bass', home, 39, 0.22, 4);
    for (const m of [39, 46, 55, 62]) x.add('bed', home, m, 0.22, 9);
    for (const m of [65, 70, 74]) x.add('viola', home + 0.3, m, 0.14, 8);
    roll(x, 'harpa', home + 0.2, [70, 74, 77, 82], 0.16, 0.1, 3);
  },
  // out of cards. Close: it settles on A flat (the home chord's neighbour), the ninth unresolved.
  // Far: the vibraphone falls through C minor and rests.
  over(x) {
    const t = x.t, left = (x.o && x.o.left) ?? 9;
    this.mid = still();
    if (left <= 3) {
      x.add('bass', t + 0.1, 44, 0.18, 4); for (const m of [44, 51, 55]) x.add('bed', t + 0.1, m, 0.2, 8);
      [67, 70, 72, 70].forEach((m, j) => x.add('lead', t + 0.3 + j * 0.42, m, 0.16, 3));
      x.add('viola', t + 1.6, 70, 0.11, 6);
    } else {
      x.add('bass', t + 0.1, 36, 0.18, 4); for (const m of [36, 43, 51]) x.add('bed', t + 0.2, m, 0.2, 8);
      fall(x, 'lead', [74, 70, 67, 63, 62], { from: 0.3, gap: 0.45, vel: 0.18, len: 2.8 });
    }
  },
};

export const DRAFTS = { fairway: Fairway, clubhouse: Clubhouse, goldenhour: GoldenHour };
