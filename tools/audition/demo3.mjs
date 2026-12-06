// Second audition: the same 25-second "hand" as before, on nine more instruments, at
// matched loudness. Writes "Sound 9 ..." to "Sound 17 ..." as .m4a into $OUT.
import { SCALE, SR, mixdown, stats, writeWav } from './synth.mjs';
import { naflute, shakuhachi, harp2, handpan2, dulcimer, kalimba, koto, guitar, glass } from './synth2.mjs';
import { execSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
const OUT = process.env.OUT || '/tmp/audition';
mkdirSync(OUT, { recursive: true });

// deal, cards placed and stock turned, a refused move, an undo, six cards home, the win
function hand(inst, o) {
  const ev = [];
  const add = (t, idx, vel, dur, pan = 0) => ev.push({ t, data: inst(SCALE[idx], vel * o.vel, dur * o.len), pan });
  [2, 5, 7, 9].forEach((i, k) => add(0.3 + k * 0.085, i, 0.34, 2.6, -0.3 + k * 0.2));
  add(2.4, 4, 0.42, 2.4, -0.15); add(3.2, 5, 0.42, 2.4, 0.1); add(4.0, 0, 0.26, 2.0, -0.3); add(4.7, 3, 0.42, 2.4, 0.15);
  add(5.5, 5, 0.24, 1.6, 0.25); add(5.57, 7, 0.26, 1.8, 0.25);
  add(6.4, 5, 0.42, 2.4, -0.1); add(7.2, 1, 0.26, 2.0, -0.3); add(7.9, 7, 0.42, 2.4, 0.1); add(8.7, 6, 0.42, 2.4, -0.1);
  add(10.0, 1, 0.3, 1.3, 0); add(10.15, 0, 0.3, 1.5, 0);
  add(11.3, 4, 0.24, 1.6, 0.2); add(11.38, 3, 0.24, 1.8, 0.2);
  for (let r = 0; r < 6; r++) add(12.6 + r * 0.55, r, 0.48, 2.8, -0.25 + r * 0.1);
  [2, 5, 7, 9, 10, 12].forEach((i, k) => add(16.6 + k * 0.19, i, 0.42, 4.2, -0.3 + k * 0.12));
  for (const i of [2, 5, 7, 9]) add(18.2, i, 0.3, 6, 0);
  return ev;
}

function bright({ L }) {
  const N = 1 << 20, re = new Float64Array(N), im = new Float64Array(N);
  for (let i = 0; i < Math.min(N, L.length); i++) re[i] = L[i];
  for (let i = 1, j = 0; i < N; i++) { let bit = N >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { const t = re[i]; re[i] = re[j]; re[j] = t; } }
  for (let len = 2; len <= N; len <<= 1) {
    const ang = -2 * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < N; i += len) { let cr = 1, ci = 0; for (let k = 0; k < len / 2; k++) { const a = i + k, b = a + len / 2; const xr = re[b] * cr - im[b] * ci, xi = re[b] * ci + im[b] * cr; re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi; const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t; } }
  }
  let total = 0, hi = 0, acc = 0, centre = 0; const p = new Float64Array(N / 2);
  for (let k = 1; k < N / 2; k++) { p[k] = re[k] * re[k] + im[k] * im[k]; total += p[k]; if (k * SR / N > 2000) hi += p[k]; }
  for (let k = 1; k < N / 2; k++) { acc += p[k]; if (acc >= total / 2) { centre = k * SR / N; break; } }
  return { centre: Math.round(centre), hi: (hi / total * 100).toFixed(2) + '%' };
}

// name, instrument, how hard and how long it plays a written note, the room it is heard in
export const SETS = [
  ['9 Native American-style flute', naflute, { vel: 0.8, len: 0.45 }, { room: 0.9, damp: 0.4, wet: 0.36 }],
  ['10 Shakuhachi', shakuhachi, { vel: 0.8, len: 0.5 }, { room: 0.9, damp: 0.38, wet: 0.36 }],
  ['11 Harp delicate', harp2, { vel: 0.95, len: 1.2 }, { room: 0.88, damp: 0.42, wet: 0.32 }],
  ['12 Handpan second version', handpan2, { vel: 1, len: 1 }, { room: 0.86, damp: 0.45, wet: 0.3 }],
  ['13 Mountain dulcimer', dulcimer, { vel: 0.9, len: 0.9 }, { room: 0.84, damp: 0.5, wet: 0.26 }],
  ['14 Kalimba', kalimba, { vel: 1.05, len: 0.7 }, { room: 0.86, damp: 0.45, wet: 0.3 }],
  ['15 Koto', koto, { vel: 0.9, len: 1 }, { room: 0.86, damp: 0.45, wet: 0.28 }],
  ['16 Classical guitar', guitar, { vel: 0.95, len: 0.9 }, { room: 0.84, damp: 0.5, wet: 0.26 }],
  ['17 Glass armonica', glass, { vel: 0.75, len: 0.45 }, { room: 0.9, damp: 0.38, wet: 0.36 }],
];

const only = process.argv[2];
for (const [name, inst, o, verb] of SETS) {
  if (only && !name.startsWith(only + ' ')) continue;
  const mix = mixdown(29, hand(inst, o), verb);
  const s = stats(mix);
  let bad = 0; for (let i = 0; i < mix.L.length; i++) if (!Number.isFinite(mix.L[i])) bad++;
  const gain = Math.min(0.89 / s.peak, 0.07 / s.rms);          // same loudness for each, never clipping
  const b = bright(mix);
  console.log(name.padEnd(31), 'peak', s.peak.toFixed(3), 'rms', s.rms.toFixed(4), 'gain', gain.toFixed(2), '| centre', String(b.centre).padStart(4), 'Hz, above 2 kHz', b.hi, bad ? `| ${bad} BAD SAMPLES` : '');
  writeWav(`${OUT}/${name}.wav`, mix, gain);
  execSync(`ffmpeg -y -loglevel error -i "${OUT}/${name}.wav" -c:a aac -b:a 160k "${OUT}/Sound ${name}.m4a"`);
}
