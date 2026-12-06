import { epiano, vibes, handpan, marimba, flute, SCALE, SR, mixdown, stats, writeWav } from './synth.mjs';
import { execSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
const OUT = process.env.OUT || '/tmp/audition';
mkdirSync(OUT, { recursive: true });

// One short "hand" played on each instrument:
// deal, cards placed and stock turned, a refused move, an undo, six cards home, the win.
function hand(inst, o) {
  const ev = [];
  const add = (t, idx, vel, dur, pan = 0) => ev.push({ t, data: inst(SCALE[idx], vel * o.vel, dur * o.len), pan });
  // deal: a rolled chord
  [2, 5, 7, 9].forEach((i, k) => add(0.3 + k * 0.085, i, 0.34, 2.6, -0.3 + k * 0.2));
  // play
  add(2.4, 4, 0.42, 2.4, -0.15);          // card placed
  add(3.2, 5, 0.42, 2.4, 0.1);            // card placed
  add(4.0, 0, 0.26, 2.0, -0.3);           // stock turned
  add(4.7, 3, 0.42, 2.4, 0.15);           // card placed
  add(5.5, 5, 0.24, 1.6, 0.25); add(5.57, 7, 0.26, 1.8, 0.25);   // card turned over: two grace notes
  add(6.4, 5, 0.42, 2.4, -0.1);           // card placed
  add(7.2, 1, 0.26, 2.0, -0.3);           // stock turned
  add(7.9, 7, 0.42, 2.4, 0.1);            // card placed
  add(8.7, 6, 0.42, 2.4, -0.1);           // card placed
  add(10.0, 1, 0.3, 1.3, 0); add(10.15, 0, 0.3, 1.5, 0);         // move not allowed: a soft falling pair
  add(11.3, 4, 0.24, 1.6, 0.2); add(11.38, 3, 0.24, 1.8, 0.2);   // undo: a step back down
  // six cards to a foundation, ace upward
  for (let r = 0; r < 6; r++) add(12.6 + r * 0.55, r, 0.48, 2.8, -0.25 + r * 0.1);
  // the win
  [2, 5, 7, 9, 10, 12].forEach((i, k) => add(16.6 + k * 0.19, i, 0.42, 4.2, -0.3 + k * 0.12));
  for (const i of [2, 5, 7, 9]) add(18.2, i, 0.3, 6, 0);
  return ev;
}

function fftBright({ L }) {
  const N = 1 << 20, re = new Float64Array(N), im = new Float64Array(N);
  for (let i = 0; i < Math.min(N, L.length); i++) re[i] = L[i];
  for (let i = 1, j = 0; i < N; i++) { let bit = N >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { const t = re[i]; re[i] = re[j]; re[j] = t; } }
  for (let len = 2; len <= N; len <<= 1) { const ang = -2 * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < N; i += len) { let cr = 1, ci = 0; for (let k = 0; k < len / 2; k++) { const a = i + k, b = a + len / 2; const xr = re[b] * cr - im[b] * ci, xi = re[b] * ci + im[b] * cr; re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi; const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t; } } }
  let total = 0, hi = 0, acc = 0, centre = 0; const p = new Float64Array(N / 2);
  for (let k = 1; k < N / 2; k++) { p[k] = re[k] * re[k] + im[k] * im[k]; total += p[k]; if (k * SR / N > 2000) hi += p[k]; }
  for (let k = 1; k < N / 2; k++) { acc += p[k]; if (acc >= total / 2) { centre = k * SR / N; break; } }
  return { centre: Math.round(centre), hi: (hi / total * 100).toFixed(2) + '%' };
}

const sets = [
  ['4 Electric piano', epiano, { vel: 1, len: 1 }, { room: 0.84, damp: 0.5, wet: 0.26 }],
  ['5 Vibraphone', vibes, { vel: 0.9, len: 1.3 }, { room: 0.86, damp: 0.45, wet: 0.28 }],
  ['6 Handpan', handpan, { vel: 1, len: 1 }, { room: 0.86, damp: 0.45, wet: 0.3 }],
  ['7 Marimba', marimba, { vel: 1.1, len: 0.6 }, { room: 0.84, damp: 0.5, wet: 0.28 }],
  ['8 Flute', flute, { vel: 0.8, len: 0.34 }, { room: 0.88, damp: 0.4, wet: 0.34 }],
];
for (const [name, inst, o, verb] of sets) {
  const mix = mixdown(27, hand(inst, o), verb);
  const s = stats(mix);
  const gain = Math.min(0.89 / s.peak, 0.07 / s.rms);          // same loudness for each, never clipping
  const b = fftBright(mix);
  console.log(name.padEnd(18), 'peak', s.peak.toFixed(3), 'rms', s.rms.toFixed(4), 'gain', gain.toFixed(2), '| centre', b.centre, 'Hz, above 2 kHz', b.hi);
  const wav = `${OUT}/${name}.wav`;
  writeWav(wav, mix, gain);
  execSync(`ffmpeg -y -loglevel error -i "${wav}" -c:a aac -b:a 160k "${OUT}/Sound ${name}.m4a"`);
}
