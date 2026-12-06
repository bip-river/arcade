// Third audition: three ways the same stretch of play could sound, all on the soft piano.
// The play is a made-up but ordinary Klondike session: a deal, cards placed, the stock
// turned, cards turned over, a refused move, an undo, cards to the foundations, the win.
//   Music 1  As now: each action has its own fixed figure.
//   Music 2  A tune: each move plays the next note of a written melody.
//   Music 3  Moving harmony: the stock turns the chord; every other action plays its part in it.
import { piano, SR, mixdown, stats, writeWav } from './synth.mjs';
import { execSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
const OUT = process.env.OUT || '/tmp/audition';
mkdirSync(OUT, { recursive: true });

// D major pentatonic from D3 to D6. The app's present scale is steps 3 to 15 of this.
const P = [146.83, 164.81, 185.0, 220.0, 246.94, 293.66, 329.63, 369.99, 440.0, 493.88, 587.33, 659.25, 739.99, 880.0, 987.77, 1174.66];

// ---- the session: [seconds, action, rank] ----
const play = [];
let t = 0.4;
const at = (gap, what, rank) => { t += gap; play.push([t, what, rank]); };
at(0, 'deal');
for (const [gap, what, rank] of [
  [2.2, 'place'], [0.9, 'place'], [0.15, 'flip'], [1.0, 'draw'], [0.7, 'draw'], [0.9, 'place'], [0.9, 'home', 1], [1.0, 'place'], [0.15, 'flip'],
  [1.0, 'draw'], [0.8, 'place'], [0.8, 'home', 2], [1.0, 'place'], [1.1, 'invalid'], [1.2, 'place'], [1.0, 'undo'], [1.0, 'place'], [0.15, 'flip'],
  [0.9, 'home', 1], [0.9, 'draw'], [0.6, 'draw'], [0.6, 'draw'], [0.9, 'place'], [0.8, 'home', 2], [0.7, 'home', 3], [1.0, 'place'], [0.15, 'flip'],
  [0.9, 'place'], [0.8, 'place'], [1.0, 'draw'], [0.8, 'place'], [0.8, 'home', 3], [0.9, 'place'], [0.8, 'home', 4],
  [0.9, 'home', 5], [0.4, 'home', 6], [0.4, 'home', 7], [0.4, 'home', 8], [0.4, 'home', 9], [1.0, 'win'],
]) at(gap, what, rank);
const LENGTH = t + 9;

// A system turns the session into notes: [seconds, step of P, strength, length, left-right]
// ---- Music 1: as the app sounds now ----
function asNow() {
  const out = [], n = (when, i, v, d, pan = 0) => out.push([when, i + 3, v, d, pan]);
  let card = 5, draws = 0;
  const walk = [1, -2, 2, 2, -1, -2, 1, 2, -1, -2, 1, 1, -2, 2, -1];
  let w = 0;
  for (const [s, what, rank] of play) {
    if (what === 'deal') [2, 5, 7, 9].forEach((i, k) => n(s + k * 0.085, i, 0.34, 2.6, -0.3 + k * 0.2));
    else if (what === 'place') { card = Math.max(3, Math.min(7, card + walk[w++ % walk.length])); n(s, card, 0.42, 2.4); }
    else if (what === 'draw') n(s, draws++ % 2, 0.26, 2.0, -0.3);
    else if (what === 'flip') { n(s, 5, 0.24, 1.6, 0.25); n(s + 0.07, 7, 0.26, 1.8, 0.25); }
    else if (what === 'home') n(s, rank - 1, 0.48, 2.8);
    else if (what === 'invalid') { n(s, 1, 0.3, 1.3); n(s + 0.15, 0, 0.3, 1.5); }
    else if (what === 'undo') { n(s, 4, 0.24, 1.6, 0.2); n(s + 0.08, 3, 0.24, 1.8, 0.2); }
    else if (what === 'win') { [2, 5, 7, 9, 10, 12].forEach((i, k) => n(s + k * 0.19, i, 0.42, 4.2, -0.3 + k * 0.12)); for (const i of [2, 5, 7, 9]) n(s + 1.6, i, 0.3, 6); }
  }
  return out;
}

// ---- Music 2: a tune ----
// Four phrases of eight notes: a question, an answer, a climb, and the way home.
const TUNE = [
  [7, 8, 9, 8, 7, 6, 5, 6],
  [7, 8, 9, 10, 9, 8, 7, 5],
  [8, 9, 10, 11, 12, 11, 10, 9],
  [8, 10, 9, 8, 7, 6, 5, 5],
];
const BASS = [[0, 3], [4, 2], [3, 1], [0, 3]];       // under each phrase: its root, then its fifth
function tune() {
  const out = [], n = (when, i, v, d, pan = 0) => out.push([when, i, v, d, pan]);
  let k = 0, draws = 0;                                // k: how far through the tune
  const phrase = () => Math.floor(k / 8) % 4, note = j => TUNE[Math.floor(j / 8) % 4][j % 8];
  for (const [s, what] of play) {
    if (what === 'deal') [5, 8, 10, 12].forEach((i, j) => n(s + j * 0.085, i, 0.34, 2.6, -0.3 + j * 0.2));
    else if (what === 'place') { n(s, note(k), 0.42, 2.4, (k % 8 - 3.5) * 0.06); k++; }
    // a card home plays the tune's next note with its octave ringing above it
    else if (what === 'home') { n(s, note(k), 0.44, 2.8, -0.1); n(s + 0.03, Math.min(15, note(k) + 5), 0.26, 2.8, 0.2); k++; }
    // the stock is the left hand: the bass note under the phrase
    else if (what === 'draw') n(s, BASS[phrase()][draws++ % 2], 0.3, 2.4, -0.3);
    // a card turned over: a light pair from the phrase's chord, high up
    else if (what === 'flip') { const b = BASS[phrase()][0] + 10; n(s, b, 0.2, 1.4, 0.3); n(s + 0.07, Math.min(15, b + 2), 0.22, 1.6, 0.3); }
    // not allowed: two low, short, level notes. The tune does not move on.
    else if (what === 'invalid') { const b = BASS[phrase()][0]; n(s, b, 0.28, 0.5); n(s + 0.16, b, 0.22, 0.6); }
    // undo: the tune steps back a note, and you hear it again, softly
    else if (what === 'undo') { k = Math.max(0, k - 1); n(s, Math.min(15, note(k) + 1), 0.18, 1.2, 0.2); n(s + 0.09, note(k), 0.24, 1.8, 0.2); }
    else if (what === 'win') { [5, 7, 8, 10, 12, 13, 15].forEach((i, j) => n(s + j * 0.17, i, 0.4, 4.2, -0.3 + j * 0.1)); for (const i of [0, 5, 8, 10, 12]) n(s + 1.6, i, 0.3, 6); }
  }
  return out;
}

// ---- Music 3: moving harmony ----
// Four chords, all inside the one scale so nothing clashes as notes ring over. The stock
// moves the harmony on; a placed card is the melody, wandering among the chord's notes;
// a card home is a bell high in the chord over its root; a card turned over is a little run up it.
const CHORDS = [
  { root: 0, tones: [5, 7, 8, 10, 12, 13, 15] },      // D:   D F# A
  { root: 4, tones: [5, 7, 9, 10, 12, 14, 15] },      // B minor: B D F#
  { root: 1, tones: [6, 8, 9, 11, 13, 14] },          // E:   E A B
  { root: 3, tones: [5, 6, 8, 10, 11, 13, 15] },      // A:   A D E
];
function harmony() {
  const out = [], n = (when, i, v, d, pan = 0) => out.push([when, i, v, d, pan]);
  let c = 0, last = 8, moves = 0, seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const history = [];
  for (const [s, what, rank] of play) {
    const C = CHORDS[c];
    if (what === 'deal') [5, 8, 10, 12].forEach((i, j) => n(s + j * 0.085, i, 0.34, 2.6, -0.3 + j * 0.2));
    else if (what === 'place') {
      // the melody rises and falls slowly; it takes the chord note nearest where it is heading, never the one it just played
      const aim = 8.5 + 2.5 * Math.sin(moves * 0.55) + (rnd() - 0.5) * 1.5;
      const pool = C.tones.filter(i => i !== last && i >= 5 && i <= 12 && Math.abs(i - last) <= 3);
      const pick = (pool.length ? pool : C.tones).reduce((a, b) => (Math.abs(b - aim) < Math.abs(a - aim) ? b : a));
      history.push(last); last = pick; moves++;
      n(s, pick, 0.42, 2.4, (pick - 8.5) * 0.06);
    } else if (what === 'home') {
      const high = C.tones.filter(i => i >= 10);
      n(s, C.root, 0.3, 2.8, -0.25); n(s + 0.04, high[(rank - 1) % high.length], 0.44, 2.8, 0.2);
    } else if (what === 'draw') { c = (c + 1) % CHORDS.length; n(s, CHORDS[c].root, 0.32, 2.6, -0.3); }
    else if (what === 'flip') { const up = C.tones.filter(i => i >= 9); n(s, up[0], 0.2, 1.4, 0.3); n(s + 0.07, up[1], 0.22, 1.6, 0.3); }
    else if (what === 'invalid') { n(s, C.root, 0.28, 0.5); n(s + 0.16, C.root, 0.22, 0.6); }
    else if (what === 'undo') { n(s, Math.min(15, last + 1), 0.18, 1.2, 0.2); n(s + 0.09, last, 0.24, 1.8, 0.2); if (history.length) last = history.pop(); }
    else if (what === 'win') {
      [[1, [6, 8, 9, 11]], [3, [8, 10, 11, 13]]].forEach(([root, up], j) => { n(s + j * 0.7, root, 0.3, 3, -0.3); up.forEach((i, q) => n(s + j * 0.7 + 0.1 + q * 0.12, i, 0.36, 3, -0.2 + q * 0.13)); });
      for (const i of [0, 5, 8, 10, 12, 15]) n(s + 1.6, i, 0.32, 6);
    }
  }
  return out;
}

for (const [name, notes] of [['1 As now', asNow()], ['2 A tune', tune()], ['3 Moving harmony', harmony()]]) {
  const ev = notes.map(([when, i, v, d, pan]) => ({ t: when, data: piano(P[i], v, d), pan }));
  const mix = mixdown(LENGTH, ev, { room: 0.84, damp: 0.5, wet: 0.26 });
  const s = stats(mix), gain = Math.min(0.89 / s.peak, 0.07 / s.rms);
  console.log(('Music ' + name).padEnd(24), notes.length, 'notes,', LENGTH.toFixed(0), 's, peak', s.peak.toFixed(2), 'gain', gain.toFixed(2));
  writeWav(`${OUT}/Music ${name}.wav`, mix, gain);
  execSync(`ffmpeg -y -loglevel error -i "${OUT}/Music ${name}.wav" -c:a aac -b:a 160k "${OUT}/Music ${name}.m4a"`);
}
