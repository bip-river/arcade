// Three drafts of Go's own Score (round 1, 2026-12-13). Go is not a conductor game: long,
// deep thinking, so the music never plays a tune of its own between stones. What every draft shares:
//   - a stone is one note. Its pitch follows where it stands (`pitchBy: 'line'`): a stone on the
//     edge is low and grounded, a stone toward the middle higher and more open, as Go players
//     think of the board (the edge for safety, the middle for influence). Heard from its column.
//   - Black and White are two voices of the band (`voiceBy: 'color'`), so a game is a duet.
//   - stones captured leave as notes falling away, one a stone (`takeBy: 'fall'`)
//   - a stone that leaves a group one move from capture (atari) asks a question: a soft held note
//     outside the chord, which stays until the next stone. Saving the group answers it (`askBy: 'hold'`).
//   - a pass is a breath, one low note; the second pass settles the board into a held chord
//     while the dead stones are marked (each tap a soft muted note)
//   - the journey is the board filling: open and spacious in the opening, more color in the
//     middle game, a lift toward a brighter key in the endgame, a resolution at the win
//   - a loss to the computer is a quiet bow: the music comes to rest, no failure sound
// What the game reports (in the PR, go.js; see play.mjs heard()): stone { color, who, line, lines,
// pan, captured, atari, saved }, pass { color, end }, select { mark, un } / { hint }, undo, invalid,
// deal, win, over, and how full the board is.
import { roll, still, pad, below, THIRDS } from '../../../js/core/score.js';
import { rec, fall } from '../../../js/scores/shared.js';

// A chord: root, bed (held, low), high (bells), lad (12 notes of the section's pentatonic, low to high),
// ask (the question note over this chord, when a group is in atari).
const K = (root, bed, high, lad, ask) => ({ root, bed, high, lad, ask, ladder: lad.slice(0, 8), phrases: [[lad[4], lad[5], lad[3], lad[4]], [lad[5], lad[3], lad[2], lad[3]]] });
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const cap = (m, top = 96) => { while (m > top) m -= 12; return m; };

// Which voice a stone is: 0 (Black's) or 1 (White's). `voiceBy`: 'color', 'player' (you are always
// the first voice, the computer the second), or 'one' (both play the first).
function voiceOf(S, o) {
  if (S.voiceBy === 'one') return 0;
  if (S.voiceBy === 'player' && o.who && o.who !== 'friend') return o.who === 'cpu' ? 1 : 0;
  return o.color === 2 ? 1 : 0;
}
// The rung of the voice's ladder (0 low to 7 high) a stone plays. `pitchBy`: 'line' (edge low,
// middle high), 'column' (left low, right high), 'tune' (the next note of a slow line).
function rungOf(S, o) {
  if (S.pitchBy === 'column') return Math.round(((o.pan || 0) + 1) / 2 * 7);
  const lines = Math.max(2, o.lines || 5);
  return Math.round(((clamp(o.line || 1, 1, lines) - 1) / (lines - 1)) * 7);
}
// The note a stone plays: its rung on its voice's ladder (the second voice's ladder starts `up` rungs higher).
function noteOf(S, x, note, v) {
  const o = x.o || {}, L = x.C.lad, up = v ? S.up : 0;
  if (S.pitchBy === 'tune') return v ? L[clamp(L.indexOf(note) + up, 0, L.length - 1)] ?? note : note;
  return L[clamp(rungOf(S, o) + up, 0, L.length - 1)];
}
// Stones captured: one note a stone, falling away from where the taken stones sounded.
function fallAway(S, x, k, v, part, gap) {
  const L = x.C.lad, top = clamp(5 + (v ? S.up : 0), 0, L.length - 1), n = Math.min(6, k);
  for (let j = 0; j < n; j++) x.add(part, x.t + 0.16 + j * gap, L[Math.max(0, top - j)], 0.13 * (1 - 0.08 * j), 1.6);
  return x.t + 0.16 + n * gap;
}

// What every draft does with a stone; `voices` names its two parts, `take` its captured-stones part.
function stone(S, x, note, { voices, take, gap = 0.085, vel = 0.3, len = 2.4, big }) {
  const o = x.o || {}, v = voiceOf(S, o), m = noteOf(S, x, note, v);
  // the question asked by the last stone is answered now: by saving the group, or by anything else
  if (S.ask && S.ask.notes.length) {
    for (const b of S.ask.notes) b.dur = Math.min(b.dur, x.t - b.t + (o.saved ? 0.4 : 1.2));
    if (o.saved && S.askBy === 'hold') x.add('ask', x.t + 0.05, below(S.ask.m, x.C.bed.concat(x.C.high)), 0.12, 3);
    S.ask.notes = [];
  }
  x.add(voices[v], x.t, m, vel + 0.03 * x.sec, len);
  if (o.captured && S.takeBy !== 'none') {
    if (S.takeBy === 'bell') x.add('chime', x.t + 0.12, cap(x.C.high[Math.min(2, o.captured - 1)] + (o.captured >= 4 ? 12 : 0)), 0.14 + 0.02 * Math.min(4, o.captured), 3);
    else { const end = fallAway(S, x, o.captured, 1 - v, take, gap); if (o.captured >= 4 && big) big(x, end); }
  }
  if (o.atari && S.askBy === 'hold') {
    const a = x.C.ask;
    S.ask.m = a; S.ask.notes = [x.add('ask', x.t + 0.25, a, 0.1 + 0.01 * Math.min(4, o.atari), 9)];
  }
  return m;
}
// A pass: a breath, one low note. The second pass (end): the board settles into a held chord.
function pass(S, x, part, settle) {
  const o = x.o || {};
  if (o.end) { settle(x); return; }
  x.add(part, x.t, x.C.root + 12, 0.12, 3);
}
// Taps while counting (a group marked dead, or back alive), a Hint, anything else: soft and short.
function flip(S, x, mute, part) {
  const o = x.o || {};
  if (o.pass) return S.passed(x);
  if (o.mark) { x.add(mute, x.t, o.un ? x.C.lad[3] : x.C.lad[5], 0.14, 0.3); return; }
  if (o.hint) { x.add(part, x.t, x.C.lad[6], 0.12, 2); return; }
  x.add(mute, x.t, x.C.lad[6], 0.1, 0.3);
}
const common = { pitchBy: 'line', voiceBy: 'color', takeBy: 'fall', askBy: 'hold', spread: 0.5, sectionAt: THIRDS, loud: 0.1 };
const amb = (o = {}) => ({ level: 1, hold: 'bed', notes: 'bed', bars: 2, low: 'low', lowVel: 0.09, arp: null, ...o });

// ---------- A  Kaya: a kalimba on the board ----------
// Go boards are made of kaya wood, honey colored like the app's. A kalimba is a wooden box with
// metal tines, played by two thumbs taking turns: Black is the left thumb, White the right, and
// their tines interleave (White's ladder starts two rungs higher), so the two players weave one
// melody. Cellos hold the chord far below; violas ask the question of atari. G major pentatonic,
// unhurried; the middle game leans to E minor (same notes, darker chords); the endgame lifts to
// D major. Feeling: warm, intimate, absorbed.
const KAL = rec('kalimbatz', { attack: 0.006, release: 0.4, level: 1.0, soften: 4200 });
const CELLO = rec('cellos', { attack: 1.0, release: 2.4, level: 0.24, soften: 1700 });
const VIOLA = rec('violas', { attack: 0.9, release: 2.4, level: 0.2, soften: 2300 });
const G = [62, 64, 67, 69, 71, 74, 76, 79, 81, 83, 86, 88], D = [62, 64, 66, 69, 71, 74, 76, 78, 81, 83, 86, 88];
export const Kaya = {
  id: 'kaya', ...common, up: 2, bpm: 72, name: 'Kaya', players: 'kalimba, cellos, violas', leadName: 'Kalimba', gain: 2.5,
  touch: { part: 'orn', vel: 0.05, len: 0.25 }, amb: amb(),
  cast: { keys: [50, 50, 50], chord: [['bed']], bass: [['low', -12]], sing: [['lead']], ring: [['chime']], hold: [['viola', 7, 0.6]], top: 88, rolled: 0.06 },
  hall: { room: 0.86, damp: 0.5, wet: 0.27 }, most: 10,
  parts: {
    lead: { ...KAL, len: 2.4, ring: true, most: 8, pan: -0.12 }, lead2: { ...KAL, len: 2.4, ring: true, most: 8, pan: 0.12 },
    orn: { ...KAL, vel: 0.5, len: 0.4 }, mute: { ...rec('kalimbatz', { release: 0.07, level: 1.0, soften: 2200 }), len: 0.3 },
    take: { ...KAL, vel: 0.8, len: 1.6, most: 8 }, chime: { ...KAL, vel: 0.8, len: 2.4, most: 8 },
    bed: { ...CELLO, len: 9, most: 4 }, low: { ...CELLO, len: 6, most: 2 }, bass: { ...CELLO, vel: 1.2, len: 4, most: 2 },
    viola: { ...VIOLA, len: 8, most: 3, pan: 0.15 }, ask: { ...VIOLA, len: 9, most: 2, pan: 0.2 },
  },
  sections: [
    [K(43, [43, 50, 57], [74, 79, 83], G, 72), K(40, [40, 47, 54], [71, 76, 79], G, 69), K(36, [36, 43, 50], [74, 76, 79], G, 65), K(38, [38, 45, 52], [69, 74, 76], G, 67)],
    [K(40, [40, 47, 55, 62], [71, 74, 79], G, 72), K(36, [36, 43, 52, 59], [72, 76, 79], G, 66), K(45, [45, 52, 55, 60], [72, 76, 81], G, 74), K(47, [47, 54, 57, 62], [71, 74, 78], G, 76)],
    [K(38, [38, 45, 54, 57], [69, 74, 78], D, 67), K(47, [47, 54, 57, 62], [71, 74, 78], D, 76), K(43, [43, 50, 54, 59], [71, 74, 78], D, 72), K(45, [45, 52, 57, 61], [69, 73, 76], D, 74)],
  ],
  state: () => ({ mid: still(), ask: { m: 0, notes: [] } }),
  pads(x) { if (x.sec >= 1) pad(x, this.mid, 'viola', x.C.bed.slice(-2).map(m => m + 12), 0.12, 8); },
  intro(x) { const t = x.t; x.add('bed', t, 43, 0.18, 8); x.add('bed', t + 0.4, 50, 0.14, 8); roll(x, 'lead', t + 0.3, [55, 62, 67], 0.3, 0.2, 2.4); },
  lead(x, note) { this.pads(x); return stone(this, x, note, { voices: ['lead', 'lead2'], take: 'take', big: (x, end) => x.add('viola', end, x.C.high[0], 0.12, 5) }); },
  change(x) { this.pads(x); },
  // a new section: one soft note high on the band, nothing more (the engine's own lift is a run of bells)
  arrive(x) { x.add('chime', x.t + 0.1, x.C.high[1], 0.1, 3); },
  home(x, tone) { x.add('chime', x.t, tone, 0.2, 2.4); },
  passed(x) { pass(this, x, 'low', x => { roll(x, 'chime', x.t, [...x.C.bed.slice(1).map(m => m + 24), x.C.high[2]], 0.18, 0.1, 3); x.add('viola', x.t + 0.3, x.C.high[0] - 12, 0.1, 8); }); },
  flip(x) { flip(this, x, 'mute', 'chime'); },
  invalid(x) { x.add('mute', x.t, x.C.root + 24, 0.14, 0.25); },
  undo(x) { x.add('mute', x.t, x.C.lad[4], 0.13, 0.3); },
  win(x) {
    const t = x.t, home = t + 1.4;
    for (const b of this.mid.notes) b.dur = Math.min(b.dur, t - b.t + 1.6);
    // two thumbs climbing together: the D major pentatonic, left and right in turn
    roll(x, 'chime', t, [50, 57, 62, 66, 69, 74, 78, 81, 86], 0.11, j => 0.14 + 0.012 * j, 2.4);
    x.add('low', home, 38, 0.22, 7);
    for (const m of [38, 45, 54]) x.add('bed', home, m, 0.22, 8);
    for (const m of [62, 66, 69]) x.add('viola', home + 0.3, m, 0.16, 7);
    x.add('lead', home + 1.9, 78, 0.24, 2.4); x.add('lead2', home + 2.3, 76, 0.2, 2.4); x.add('lead', home + 2.7, 74, 0.2, 2.4); x.add('lead2', home + 3.3, 81, 0.24, 3);
  },
  // a quiet bow: the kalimba walks down to rest on E, cellos under it
  over(x) {
    const t = x.t; this.mid = still();
    x.add('bed', t + 0.2, 40, 0.2, 7); x.add('bed', t + 0.2, 47, 0.16, 7);
    const end = fall(x, 'lead', [71, 69, 67, 64], { from: 0.5, gap: 0.6, vel: 0.22, len: 2.6 });
    x.add('viola', end + 0.4, 66, 0.08, 5); x.add('lead2', end + 1.2, 76, 0.1, 3);
  },
};

// ---------- B  Ma: a soft grand piano and space ----------
// Ma is the Japanese word for the space between things. A grand piano (Kawai, a Japanese maker),
// played very softly with the pedal down, and nothing between stones but strings far away.
// Black is the left hand, White the right (its ladder five rungs higher, about an octave), so a game
// sounds like one pianist thinking aloud. E flat major pentatonic with Lydian color; the middle game
// turns to C minor; the endgame opens into A flat. Feeling: stillness, reverence, a little wistful.
const PNO = rec('kawai', { release: 0.6, level: 0.9, soften: 3600 });
const CELLO_B = rec('cellos', { attack: 1.2, release: 2.8, level: 0.2, soften: 1500 });
const VIOLA_B = rec('violas', { attack: 1.2, release: 2.8, level: 0.16, soften: 2000 });
const EB = [58, 60, 63, 65, 67, 70, 72, 75, 77, 79, 82, 84, 87], AB = [56, 58, 60, 63, 65, 68, 70, 72, 75, 77, 80, 82, 84];
export const Ma = {
  id: 'ma', ...common, up: 5, bpm: 60, name: 'Ma', players: 'grand piano, cellos, violas', leadName: 'Piano', gain: 2.7,
  touch: { part: 'orn', vel: 0.04, len: 0.3 }, amb: amb({ holdVel: 0.16 }),
  cast: { keys: [56, 56, 56], chord: [['bed']], bass: [['low', -12]], sing: [['lead2']], ring: [['chime']], hold: [['viola', 7, 0.5]], top: 88, rolled: 0.08 },
  hall: { room: 0.9, damp: 0.42, wet: 0.32 }, most: 10,
  parts: {
    lead: { ...PNO, len: 4, ring: true, most: 8, pan: -0.15 }, lead2: { ...PNO, len: 4, ring: true, most: 8, pan: 0.15 },
    orn: { ...PNO, vel: 0.5, len: 0.6 }, mute: { ...rec('kawai', { release: 0.08, level: 0.9, soften: 1800 }), len: 0.3 },
    take: { ...PNO, vel: 0.7, len: 2, most: 8 }, chime: { ...PNO, vel: 0.8, len: 4, most: 8 },
    bed: { ...CELLO_B, len: 9, most: 4 }, low: { ...CELLO_B, len: 6, most: 2 }, bass: { ...PNO, vel: 1.1, len: 4, most: 2 },
    viola: { ...VIOLA_B, len: 8, most: 3, pan: 0.15 }, ask: { ...VIOLA_B, len: 9, most: 2, pan: 0.2 },
  },
  sections: [
    [K(39, [39, 46, 53], [70, 75, 79], EB, 68), K(44, [44, 51, 55], [72, 75, 79], EB, 62), K(36, [36, 43, 51], [70, 75, 77], EB, 65), K(34, [34, 41, 48], [70, 74, 77], EB, 63)],
    [K(36, [36, 43, 51, 58], [72, 75, 79], EB, 68), K(44, [44, 51, 55, 60], [72, 75, 79], EB, 62), K(41, [41, 48, 56, 60], [72, 75, 77], EB, 70), K(43, [43, 50, 53, 60], [70, 74, 77], EB, 59)],
    [K(44, [44, 51, 55, 58], [72, 75, 80], AB, 61), K(41, [41, 48, 51, 56], [72, 75, 80], AB, 70), K(37, [37, 44, 48, 53], [72, 77, 80], AB, 67), K(39, [39, 46, 51, 56], [70, 75, 79], AB, 68)],
  ],
  state: () => ({ mid: still(), ask: { m: 0, notes: [] } }),
  pads(x) { if (x.sec >= 1) pad(x, this.mid, 'viola', x.C.bed.slice(-2).map(m => m + 12), 0.1, 8); },
  intro(x) { const t = x.t; x.add('bed', t, 39, 0.16, 8); x.add('bed', t + 0.5, 46, 0.12, 8); x.add('lead', t + 0.4, 51, 0.18, 4); x.add('lead2', t + 1.0, 70, 0.16, 4); },
  lead(x, note) { this.pads(x); return stone(this, x, note, { voices: ['lead', 'lead2'], take: 'take', gap: 0.12, vel: 0.26, len: 4, big: (x, end) => x.add('viola', end, x.C.high[0], 0.1, 6) }); },
  change(x) { this.pads(x); },
  // a new section: one soft note high on the band, nothing more (the engine's own lift is a run of bells)
  arrive(x) { x.add('chime', x.t + 0.1, x.C.high[1], 0.1, 3); },
  home(x, tone) { x.add('chime', x.t, tone, 0.18, 4); },
  passed(x) { pass(this, x, 'bass', x => { roll(x, 'chime', x.t, [x.C.bed[0] + 12, ...x.C.high], 0.22, 0.09, 5); x.add('viola', x.t + 0.4, x.C.high[0] - 12, 0.09, 8); }); },
  flip(x) { flip(this, x, 'mute', 'chime'); },
  invalid(x) { x.add('mute', x.t, x.C.root + 24, 0.13, 0.25); },
  undo(x) { x.add('mute', x.t, x.C.lad[4], 0.12, 0.3); },
  win(x) {
    const t = x.t, home = t + 1.6;
    for (const b of this.mid.notes) b.dur = Math.min(b.dur, t - b.t + 1.6);
    roll(x, 'chime', t, [44, 51, 56, 60, 63, 67, 70, 75], 0.13, j => 0.12 + 0.012 * j, 5);
    x.add('low', home, 44, 0.2, 8);
    for (const m of [44, 51, 60]) x.add('bed', home, m, 0.2, 9);
    for (const m of [63, 67, 72]) x.add('viola', home + 0.4, m, 0.14, 8);
    x.add('lead2', home + 2.2, 72, 0.22, 4); x.add('lead2', home + 2.8, 75, 0.18, 4); x.add('lead2', home + 3.4, 77, 0.2, 4); x.add('lead2', home + 4.4, 80, 0.22, 5);
  },
  over(x) {
    const t = x.t; this.mid = still();
    x.add('bed', t + 0.2, 41, 0.18, 8); x.add('bed', t + 0.2, 48, 0.14, 8);
    const end = fall(x, 'lead2', [77, 75, 72, 68], { from: 0.5, gap: 0.7, vel: 0.2, len: 4 });
    x.add('lead', end + 0.6, 53, 0.12, 5); x.add('viola', end + 0.6, 63, 0.07, 6);
  },
};

// ---------- C  Two Voices: clarinet and flute ----------
// A conversation. Black is a clarinet, White a flute: each stone a held, breathed note, and each
// voice gives way to the other as it answers. A harp carries the captured stones away, cellos
// hold the chord. F major pentatonic, the middle game in D Dorian, the endgame lifting to B flat;
// at the win the two voices finally play together, in thirds. Feeling: tender, talkative, pastoral.
// (Powder's draft A, Bluebird, also leads on flute: if both are picked, one of them changes.)
const CLAR = rec('clarinet', { attack: 0.08, release: 0.7, level: 0.8, soften: 3200 });
const FLUTE = rec('flute', { attack: 0.09, release: 0.7, level: 0.7, soften: 3800 });
const HARP_C = rec('harp', { release: 0.5, level: 1.3 });
const CELLO_C = rec('cellos', { attack: 1.0, release: 2.4, level: 0.22, soften: 1700 });
const VIOLA_C = rec('violas', { attack: 0.9, release: 2.4, level: 0.17, soften: 2300 });
const F = [60, 62, 65, 67, 69, 72, 74, 77, 79, 81, 84, 86], BB = [58, 60, 62, 65, 67, 70, 72, 74, 77, 79, 82, 84];
export const TwoVoices = {
  id: 'twovoices', ...common, up: 3, bpm: 76, name: 'Two Voices', players: 'clarinet, flute, harp, cellos', leadName: 'Clarinet', gain: 2.7,
  touch: { part: 'orn', vel: 0.05, len: 0.25 }, amb: amb(),
  cast: { keys: [53, 53, 53], chord: [['bed']], bass: [['low', -12]], sing: [['lead2']], ring: [['chime']], hold: [['viola', 7, 0.6]], top: 88, rolled: 0.06 },
  hall: { room: 0.86, damp: 0.5, wet: 0.26 }, most: 10,
  parts: {
    lead: { ...CLAR, len: 2.6, ring: false, most: 3, pan: -0.15, linger: 0.2 }, lead2: { ...FLUTE, len: 2.6, ring: false, most: 3, pan: 0.15, linger: 0.2 },
    orn: { ...HARP_C, vel: 0.5, len: 0.4 }, mute: { ...rec('harp', { release: 0.07, level: 1.3, soften: 1800 }), len: 0.3 },
    take: { ...HARP_C, vel: 0.8, len: 1.6, most: 8 }, chime: { ...HARP_C, vel: 0.9, len: 2.4, most: 8 },
    bed: { ...CELLO_C, len: 9, most: 4 }, low: { ...CELLO_C, len: 6, most: 2 }, bass: { ...HARP_C, vel: 1.2, len: 3, most: 2 },
    viola: { ...VIOLA_C, len: 8, most: 3, pan: 0.15 }, ask: { ...VIOLA_C, len: 9, most: 2, pan: 0.2 },
  },
  sections: [
    [K(41, [41, 48, 57], [72, 77, 81], F, 70), K(38, [38, 45, 53], [69, 74, 77], F, 67), K(34, [34, 41, 50], [70, 74, 77], F, 64), K(36, [36, 43, 50], [67, 72, 74], F, 65)],
    [K(38, [38, 45, 53, 60], [69, 74, 77], F, 70), K(34, [34, 41, 50, 57], [70, 74, 77], F, 64), K(43, [43, 50, 53, 58], [70, 74, 79], F, 72), K(45, [45, 52, 55, 62], [69, 74, 76], F, 73)],
    [K(34, [34, 41, 50, 57], [70, 74, 77], BB, 63), K(43, [43, 50, 57, 58], [70, 74, 79], BB, 72), K(39, [39, 46, 50, 55], [70, 74, 79], BB, 69), K(41, [41, 48, 55, 58], [69, 72, 77], BB, 70)],
  ],
  state: () => ({ mid: still(), ask: { m: 0, notes: [] } }),
  pads(x) { if (x.sec >= 1) pad(x, this.mid, 'viola', x.C.bed.slice(-2).map(m => m + 12), 0.11, 8); },
  intro(x) { const t = x.t; x.add('bed', t, 41, 0.18, 8); x.add('bed', t + 0.4, 48, 0.14, 8); roll(x, 'chime', t + 0.3, [53, 60, 65, 69], 0.2, 0.14, 2.4); },
  lead(x, note) { this.pads(x); return stone(this, x, note, { voices: ['lead', 'lead2'], take: 'take', gap: 0.07, vel: 0.28, len: 2.6, big: (x, end) => x.add('viola', end, x.C.high[0], 0.12, 5) }); },
  change(x) { this.pads(x); },
  // a new section: one soft note high on the band, nothing more (the engine's own lift is a run of bells)
  arrive(x) { x.add('chime', x.t + 0.1, x.C.high[1], 0.1, 3); },
  home(x, tone) { x.add('chime', x.t, tone, 0.2, 2.4); },
  passed(x) { pass(this, x, 'low', x => { roll(x, 'chime', x.t, [x.C.bed[0] + 12, ...x.C.bed.slice(1).map(m => m + 12), ...x.C.high], 0.12, 0.1, 3); x.add('viola', x.t + 0.3, x.C.high[0] - 12, 0.1, 8); }); },
  flip(x) { flip(this, x, 'mute', 'chime'); },
  invalid(x) { x.add('mute', x.t, x.C.root + 24, 0.14, 0.25); },
  undo(x) { x.add('mute', x.t, x.C.lad[4], 0.13, 0.3); },
  win(x) {
    const t = x.t, home = t + 1.2;
    for (const b of this.mid.notes) b.dur = Math.min(b.dur, t - b.t + 1.6);
    roll(x, 'chime', t, [46, 53, 58, 62, 65, 70, 74, 77], 0.09, j => 0.14 + 0.012 * j, 2.4);
    x.add('low', home, 46, 0.2, 7);
    for (const m of [46, 53, 62]) x.add('bed', home, m, 0.2, 8);
    // together at last: clarinet and flute in thirds, rising
    [[70, 74], [72, 77], [74, 79]].forEach(([a, b], j) => { x.add('lead', home + 1.4 + j * 0.75, a, 0.22, j === 2 ? 4 : 0.9); x.add('lead2', home + 1.4 + j * 0.75, b, 0.2, j === 2 ? 4 : 0.9); });
  },
  over(x) {
    const t = x.t; this.mid = still();
    x.add('bed', t + 0.2, 38, 0.18, 7); x.add('bed', t + 0.2, 45, 0.14, 7);
    const end = fall(x, 'lead', [69, 67, 65, 62], { from: 0.5, gap: 0.65, vel: 0.2, len: 1.6 });
    x.add('lead2', end + 1.0, 74, 0.1, 2.4); x.add('chime', end + 1.0, 50, 0.1, 3);
  },
};

export const DRAFTS = { kaya: Kaya, ma: Ma, twovoices: TwoVoices };
// How the game's reports reach the music in the drafts (the PR moves these into core/sound.js).
// A computer's stone is not a touch: no touch sound before it.
export const WAY = {
  deal: o => ['deal', o],
  stone: o => ['place', o.who === 'cpu' ? { ...o, tapped: false } : o],
  pass: o => ['flip', { ...o, pass: true, tapped: o.who === 'cpu' ? false : undefined }],
  select: o => ['flip', o],
  undo: o => ['undo', o],
  invalid: o => ['invalid', o],
  win: o => ['win', o],
  over: o => ['over', o],
};
