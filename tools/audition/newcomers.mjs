// Instruments the app does not have yet, each played alone for Jack's ear before any Score
// uses one (his rule: a new instrument is auditioned first, and measured by itself, since
// a harsh one hides inside a whole Score's figures). Each plays the same short piece: a
// tune, the tune an octave down, and a chord, in a small room, at matched loudness.
//   SAMPLES=/tmp/arcade-samples OUT=/tmp/newcomers node tools/audition/newcomers.mjs
// Six are recordings from the two public-domain libraries (fetch-samples.sh). Neither has
// an accordion or a steel pan, so those two are worked out in code here; if one is chosen
// it moves to js/core/voices.js.
import { SR, mixdown, stats } from './synth.mjs';
import { recorded } from './sampler.mjs';
import { above, save } from './scores.mjs';
import { modes } from '../../js/core/instruments.js';

const TAU = 2 * Math.PI, hz = m => 440 * Math.pow(2, (m - 69) / 12);
const ease = (out, attack, release) => {
  const a = Math.floor(attack * SR), r = Math.min(out.length, Math.floor(release * SR));
  for (let i = 0; i < a && i < out.length; i++) out[i] *= 0.5 - 0.5 * Math.cos(Math.PI * i / a);
  for (let i = 0; i < r; i++) out[out.length - 1 - i] *= i / r;
  return out;
};
// Two reeds a few cents apart (the slow beating is the accordion's shimmer) and a quieter
// one an octave up; a reed's buzz is every harmonic, falling away, with the top taken off.
export function accordion(f, vel, dur) {
  const n = Math.floor(dur * SR), out = new Float32Array(n);
  for (const [mult, cents, level] of [[1, -5, 1], [1, 6, 0.9], [2, 0, 0.3]]) {
    const f0 = f * mult * Math.pow(2, cents / 1200);
    for (let k = 1; k * f0 < 3600 && k <= 14; k++) {
      const w = TAU * k * f0 / SR, a = level * Math.pow(k, -1.25) * Math.exp(-k * f0 / 2600);
      for (let i = 0; i < n; i++) out[i] += a * Math.sin(w * i + k);
    }
  }
  for (let i = 0; i < n; i++) out[i] *= vel * 0.22 * (1 + 0.05 * Math.sin(TAU * 0.7 * i / SR));       // the bellows
  return ease(out, 0.05, 0.14);
}
// A struck steel note: the note, its octave and a twelfth ringing together, the pitch
// settling as the dent springs back.
export function steelpan(f, vel, dur) {
  const k = Math.pow(440 / f, 0.3);
  return ease(modes(f, vel * 0.7, dur, SR, [[1, 1, 0.9 * k], [2, 0.6, 0.55 * k], [3, 0.22, 0.3 * k], [4, 0.1, 0.16 * k]], { settle: 0.006, beat: 0.6 }), 0.002, 0.08);
}

const rec = (bank, opt) => recorded(bank, opt);
const THEM = [
  ['Harpsichord', rec('harpsichord', { release: 0.25, soften: 4200 }), 1.6, 'recording'],
  ['Marimba', rec('marimba', { release: 0.2 }), 1.4, 'recording'],
  ['Vibraphone', rec('vibraphone', { release: 0.6, soften: 3000 }), 2.6, 'recording'],
  ['Muted trumpet (straight mute)', rec('mutedtrumpet', { attack: 0.04, release: 0.25, soften: 3200 }), 0, 'recording'],
  ['Muted trumpet (harmon mute)', rec('harmontrumpet', { attack: 0.04, release: 0.25, soften: 3200 }), 0, 'recording'],
  ['Harmonica', rec('harmonica', { attack: 0.03, release: 0.2, soften: 3200 }), 0, 'recording (the nearest to an accordion in the libraries)'],
  ['Accordion', accordion, 0, 'built in code'],
  ['Steel pan', steelpan, 1.6, 'built in code'],
];
// D major: a tune, the same an octave lower, a rolled chord. `len` 0 = held until the next note.
const TUNE = [[0, 66], [0.5, 69], [1, 74], [1.5, 73], [2, 69], [2.5, 71], [3, 69], [3.5, 66], [4.25, 62]];
const piece = () => {
  const notes = [];
  TUNE.forEach(([t, m], j) => notes.push({ t, m, hold: (TUNE[j + 1] ? TUNE[j + 1][0] : t + 1.2) - t }));
  TUNE.forEach(([t, m], j) => notes.push({ t: t + 6, m: m - 12, hold: (TUNE[j + 1] ? TUNE[j + 1][0] : t + 1.2) - t }));
  [50, 57, 62, 66, 69].forEach((m, j) => notes.push({ t: 12 + j * 0.09, m, hold: 2.2, vel: 0.3 }));
  return notes;
};
const SECONDS = 16;
THEM.forEach(([name, play, len, how], j) => {
  const ev = piece().map(n => ({ t: 0.2 + n.t, data: play(hz(n.m), n.vel || 0.42, len || n.hold + 0.05), pan: 0 }));
  const out = mixdown(SECONDS, ev, { room: 0.84, damp: 0.5, wet: 0.24 }), s = stats(out);
  const dry = new Float32Array(Math.floor(SECONDS * SR));
  for (const { t, data } of ev) { const at = Math.floor(t * SR); for (let i = 0; i < data.length && at + i < dry.length; i++) dry[at + i] += data[i]; }
  const a2 = above(dry, 2000), a4 = above(dry, 4000), low = above(dry, 200);
  const gain = Math.min(0.89 / s.peak, 0.07 / (s.rms * Math.sqrt(low.hi / low.all)));
  save(out, gain, `New ${j + 1} ${name}`);
  console.log(`${name} (${how}): ${(100 * a2.hi / a2.all).toFixed(1)}% above 2 kHz, ${(100 * a4.hi / a4.all).toFixed(2)}% above 4 kHz, ${(100 * (1 - low.hi / low.all)).toFixed(0)}% below 200 Hz`);
});
