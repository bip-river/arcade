// Plays the audition "hand" through the app's own sound code and compares it with the
// recording that was auditioned: level, shape over time, and brightness.
import { launch, phone, BASE } from './lib.mjs';
import * as proto from '../audition/synth.mjs';

const hand = [];
const add = (t, idx, vel, dur, pan = 0) => hand.push([t, idx, vel, dur, pan]);
[2, 5, 7, 9].forEach((i, k) => add(0.3 + k * 0.085, i, 0.34, 2.6, -0.3 + k * 0.2));
add(2.4, 4, 0.42, 2.4, -0.15); add(3.2, 5, 0.42, 2.4, 0.1); add(4.0, 0, 0.26, 2.0, -0.3); add(4.7, 3, 0.42, 2.4, 0.15);
add(5.5, 5, 0.24, 1.6, 0.25); add(5.57, 7, 0.26, 1.8, 0.25);
add(6.4, 5, 0.42, 2.4, -0.1); add(7.2, 1, 0.26, 2.0, -0.3); add(7.9, 7, 0.42, 2.4, 0.1); add(8.7, 6, 0.42, 2.4, -0.1);
add(10.0, 1, 0.3, 1.3, 0); add(10.15, 0, 0.3, 1.5, 0);
add(11.3, 4, 0.24, 1.6, 0.2); add(11.38, 3, 0.24, 1.8, 0.2);
for (let r = 0; r < 6; r++) add(12.6 + r * 0.55, r, 0.48, 2.8, -0.25 + r * 0.1);
[2, 5, 7, 9, 10, 12].forEach((i, k) => add(16.6 + k * 0.19, i, 0.42, 4.2, -0.3 + k * 0.12));
for (const i of [2, 5, 7, 9]) add(18.2, i, 0.3, 6, 0);

const SETS = {
  piano: [proto.piano, { vel: 1, len: 1 }, { room: 0.84, damp: 0.5, wet: 0.26 }, 0.73],
  bowls: [proto.bowl, { vel: 0.9, len: 1.6 }, { room: 0.9, damp: 0.4, wet: 0.32 }, 0.48],
  epiano: [proto.epiano, { vel: 1, len: 1 }, { room: 0.84, damp: 0.5, wet: 0.26 }, 0.75],
  flute: [proto.flute, { vel: 0.8, len: 0.34 }, { room: 0.88, damp: 0.4, wet: 0.34 }, 0.52],
};
const SECONDS = 27, SR = 44100, WIN = 2205;   // 50 ms windows

function summarise(L, R) {
  let peak = 0, sum = 0; const env = [];
  for (let w = 0; w + WIN <= L.length; w += WIN) { let e = 0; for (let i = w; i < w + WIN; i++) e += L[i] * L[i] + R[i] * R[i]; env.push(Math.sqrt(e / (2 * WIN))); }
  for (let i = 0; i < L.length; i++) { peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i])); sum += L[i] * L[i] + R[i] * R[i]; }
  // share of energy in bands, by a bank of crude one-pole splits is too vague: use an FFT of the mono mix
  const N = 1 << 20, re = new Float64Array(N), im = new Float64Array(N);
  for (let i = 0; i < Math.min(N, L.length); i++) re[i] = 0.5 * (L[i] + R[i]);
  for (let i = 1, j = 0; i < N; i++) { let bit = N >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { const t = re[i]; re[i] = re[j]; re[j] = t; } }
  for (let len = 2; len <= N; len <<= 1) { const ang = -2 * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < N; i += len) { let cr = 1, ci = 0; for (let k = 0; k < len / 2; k++) { const a = i + k, b = a + len / 2; const xr = re[b] * cr - im[b] * ci, xi = re[b] * ci + im[b] * cr; re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi; const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t; } } }
  const edges = [0, 250, 500, 1000, 2000, 4000, 22050], bands = new Array(edges.length - 1).fill(0); let total = 0;
  for (let k = 1; k < N / 2; k++) { const p = re[k] * re[k] + im[k] * im[k], f = k * 44100 / N; total += p; for (let b = 0; b < bands.length; b++) if (f >= edges[b] && f < edges[b + 1]) { bands[b] += p; break; } }
  return { peak, rms: Math.sqrt(sum / (2 * L.length)), env, bands: bands.map(b => b / total) };
}
const summariseSrc = summarise.toString();

const browser = await launch();
const { page, errors } = await phone(browser);
await page.goto(BASE);
let worst = 0;
for (const [id, [inst, o, verb, gain]] of Object.entries(SETS)) {
  // the auditioned recording, rebuilt
  const mix = proto.mixdown(SECONDS, hand.map(([t, idx, vel, dur, pan]) => ({ t, data: inst(proto.SCALE[idx], vel * o.vel, dur * o.len), pan })), verb);
  for (let i = 0; i < mix.L.length; i++) { mix.L[i] *= gain; mix.R[i] *= gain; }
  const a = summarise(mix.L, mix.R);
  // the app
  const b = await page.evaluate(async ({ hand, id, SECONDS, src }) => {
    const WIN = 2205;
    const summarise = new Function('WIN', 'return ' + src)(WIN);
    const m = await import('/js/core/sound.js');
    const t = performance.now();
    const [L, R] = await m.renderNotes(hand, SECONDS, 44100, id);
    const s = summarise(L, R); s.ms = Math.round(performance.now() - t); return s;
  }, { hand, id, SECONDS, src: summariseSrc });
  // shape over time: correlation of the two loudness curves, and the largest gap between them where it matters
  const n = Math.min(a.env.length, b.env.length);
  let sa = 0, sb = 0, saa = 0, sbb = 0, sab = 0, gap = 0;
  for (let i = 0; i < n; i++) { const x = a.env[i], y = b.env[i]; sa += x; sb += y; saa += x * x; sbb += y * y; sab += x * y; if (x > 0.01) gap = Math.max(gap, Math.abs(20 * Math.log10(y / x))); }
  const corr = (n * sab - sa * sb) / Math.sqrt((n * saa - sa * sa) * (n * sbb - sb * sb));
  const db = v => (20 * Math.log10(v)).toFixed(2);
  console.log(`${id.padEnd(7)} level ${db(b.rms / a.rms)} dB  peak ${a.peak.toFixed(3)} -> ${b.peak.toFixed(3)}  shape match ${corr.toFixed(4)}  largest gap ${gap.toFixed(2)} dB  (${b.ms} ms to render)`);
  console.log('        bands  <250   -500   -1k    -2k    -4k    4k+');
  console.log('        audition', a.bands.map(v => (v * 100).toFixed(2).padStart(6)).join(' '));
  console.log('        app     ', b.bands.map(v => (v * 100).toFixed(2).padStart(6)).join(' '));
  worst = Math.max(worst, Math.abs(20 * Math.log10(b.rms / a.rms)));
}
if (errors.length) console.log(errors.join('\n'));
await browser.close();
