// Cuts a VocalSet "long tone" recording (one singer holding three notes in turn, with
// breaths between) into one file per held note, named by the note sung, for fetch-samples.sh.
//   node tools/audition/split-tones.mjs in.wav out-folder C4 C5 F5
// A note is a run of at least 1.2 s whose pitch stays within half a semitone. Each file
// starts 80 ms before the run, so the singer's own onset is kept.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const [, , input, out, ...names] = process.argv;
const b = readFileSync(input);
let at = 12, fmt, data;
while (at + 8 <= b.length) {
  const id = b.toString('ascii', at, at + 4), size = b.readUInt32LE(at + 4);
  if (id === 'fmt ') fmt = { ch: b.readUInt16LE(at + 10), rate: b.readUInt32LE(at + 12), bits: b.readUInt16LE(at + 22) };
  if (id === 'data') { data = b.subarray(at + 8, at + 8 + size); break; }
  at += 8 + size + (size & 1);
}
if (!fmt || fmt.bits !== 16) throw new Error('expected 16-bit PCM: ' + input);
const n = Math.floor(data.length / (2 * fmt.ch)), x = new Float32Array(n), sr = fmt.rate;
for (let i = 0; i < n; i++) { let v = 0; for (let c = 0; c < fmt.ch; c++) v += data.readInt16LE((i * fmt.ch + c) * 2) / 32768; x[i] = v / fmt.ch; }
const W = 4096, hop = Math.round(0.05 * sr), lo = Math.floor(sr / 1100), hi = Math.floor(sr / 70);
const semis = [];
for (let a = 0; a + W + hi < n; a += hop) {
  let e = 0; for (let i = 0; i < W; i++) e += x[a + i] * x[a + i];
  if (Math.sqrt(e / W) < 0.01) { semis.push(NaN); continue; }
  let best = -1, lag = 0;
  for (let k = lo; k < hi; k++) { let s = 0; for (let i = 0; i < W - k; i += 2) s += x[a + i] * x[a + i + k]; if (s > best) { best = s; lag = k; } }   // within the window only, so shorter delays are favoured over their multiples
  semis.push(69 + 12 * Math.log2(sr / lag / 440));
}
const runs = [];
for (let i = 0; i < semis.length;) {
  if (Number.isNaN(semis[i])) { i++; continue; }
  let j = i; while (j + 1 < semis.length && !Number.isNaN(semis[j + 1]) && Math.abs(semis[j + 1] - semis[Math.min(i + 3, j)]) < 0.6) j++;
  if ((j - i) * 0.05 >= 1.2) runs.push([Math.max(0, i * hop - Math.round(0.08 * sr)), Math.min(n, j * hop + W)]);
  i = j + 1;
}
if (runs.length < names.length) throw new Error(`${input}: found ${runs.length} held notes, wanted ${names.length}`);
mkdirSync(out, { recursive: true });
names.forEach((name, k) => {
  const [a, z] = runs[k], len = z - a, w = Buffer.alloc(44 + len * 2);
  w.write('RIFF', 0); w.writeUInt32LE(36 + len * 2, 4); w.write('WAVEfmt ', 8); w.writeUInt32LE(16, 16); w.writeUInt16LE(1, 20); w.writeUInt16LE(1, 22);
  w.writeUInt32LE(sr, 24); w.writeUInt32LE(sr * 2, 28); w.writeUInt16LE(2, 32); w.writeUInt16LE(16, 34); w.write('data', 36); w.writeUInt32LE(len * 2, 40);
  for (let i = 0; i < len; i++) w.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(x[a + i] * 32767))), 44 + i * 2);
  writeFileSync(`${out}/${name}.wav`, w);
});
