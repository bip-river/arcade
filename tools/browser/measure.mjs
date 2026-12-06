// Measures every sound: level, length, how sharp the start is, and how bright it is.
// Brightness = the frequency that splits the sound's energy in half ("centre"), and the
// share of energy above 2 kHz, the band where harshness is heard most.
import { launch, phone, BASE, SHOTS } from './lib.mjs';
import { writeFileSync } from 'node:fs';
const label = process.argv[2] || 'run';
const browser = await launch();
const { page, errors } = await phone(browser);
await page.goto(BASE);
const rows = await page.evaluate(async () => {
  const m = await import('/js/core/sound.js?' + Date.now());
  const opts = { home: { rank: 7 }, chain: { n: 6 }, merge: { values: [8, 64, 512] }, deal: { n: 9 } };
  function fft(re, im) {
    const n = re.length;
    for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
    for (let len = 2; len <= n; len <<= 1) {
      const ang = -2 * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang);
      for (let i = 0; i < n; i += len) { let cr = 1, ci = 0; for (let k = 0; k < len / 2; k++) { const a = i + k, b = a + len / 2; const xr = re[b] * cr - im[b] * ci, xi = re[b] * ci + im[b] * cr; re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi; const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t; } }
    }
  }
  const out = [];
  for (const name of Object.keys(m.SOUNDS)) {
    const d = await m.render(name, opts[name] || {});
    const dry = await m.render(name, opts[name] || {}, 3, 44100, 'warm', 0);
    let eAll = 0, eDry = 0; for (let i = 0; i < d.length; i++) { eAll += d[i] * d[i]; eDry += dry[i] * dry[i]; }
    const roomDb = 10 * Math.log10(Math.max(1e-9, (eAll - eDry) / eDry));
    const rate = 44100;
    let peak = 0, peakAt = 0, first = -1, last = 0;
    for (let i = 0; i < d.length; i++) { const a = Math.abs(d[i]); if (a > peak) { peak = a; peakAt = i; } }
    const floor = Math.max(0.002, peak * 0.03);
    for (let i = 0; i < d.length; i++) if (Math.abs(d[i]) > floor) { if (first < 0) first = i; last = i; }
    // time from 10% to 90% of the first rise
    let t10 = -1, t90 = -1;
    for (let i = 0; i < d.length; i++) { const a = Math.abs(d[i]); if (t10 < 0 && a > peak * 0.1) t10 = i; if (a > peak * 0.9) { t90 = i; break; } }
    const N = 65536, re = new Float64Array(N), im = new Float64Array(N);
    for (let i = 0; i < Math.min(N, d.length); i++) re[i] = d[i];
    fft(re, im);
    let total = 0, hi = 0; const pow = new Float64Array(N / 2);
    for (let k = 1; k < N / 2; k++) { const p = re[k] * re[k] + im[k] * im[k]; pow[k] = p; total += p; if (k * rate / N > 2000) hi += p; }
    let acc = 0, centre = 0; for (let k = 1; k < N / 2; k++) { acc += pow[k]; if (acc >= total / 2) { centre = k * rate / N; break; } }
    out.push({ name, peak: +peak.toFixed(3), ms: Math.round((last - first) / rate * 1000), rise: +((t90 - t10) / rate * 1000).toFixed(1), centre: Math.round(centre), hi: +(hi / total * 100).toFixed(1), room: +roomDb.toFixed(1), energy: +(10 * Math.log10(eAll)).toFixed(1) });
  }
  return out;
});
console.log(label.padEnd(8), 'peak   length   rise(ms)  centre(Hz)  above 2 kHz  room(dB)  energy(dB)');
for (const r of rows) console.log(r.name.padEnd(8), String(r.peak).padEnd(6), (r.ms + ' ms').padEnd(8), String(r.rise).padEnd(9), String(r.centre).padEnd(11), (r.hi + '%').padEnd(12), String(r.room).padEnd(9), r.energy);
writeFileSync(`${SHOTS}/measure-${label}.json`, JSON.stringify(rows));
if (errors.length) console.log(errors.join('\n'));
await browser.close();
