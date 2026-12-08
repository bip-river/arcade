// json (MIX=1 stereo f32) -> wav files; then concatenates mid+late into one take per score
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
const [DIR, OUT, suffix] = process.argv.slice(2);
const by = {};
for (const f of readdirSync(DIR).filter(f => f.endsWith('.json'))) { const r = JSON.parse(readFileSync(DIR + '/' + f)); const b = Buffer.from(r.b64, 'base64'); (by[r.name] ||= []).push([r.p, new Float32Array(b.buffer, b.byteOffset, b.length / 4)]); }
for (const [name, list] of Object.entries(by)) {
  list.sort((a, b) => a[0] - b[0]);
  const gap = new Float32Array(2 * 44100 * 1.0), parts = [list[0][1], gap, list[1][1]];
  const total = parts.reduce((s, p) => s + p.length, 0), pcm = new Int16Array(total); let o = 0;
  for (const p of parts) for (let i = 0; i < p.length; i++) pcm[o++] = Math.max(-1, Math.min(1, p[i])) * 32767;
  const data = Buffer.from(pcm.buffer), head = Buffer.alloc(44);
  head.write('RIFF', 0); head.writeUInt32LE(36 + data.length, 4); head.write('WAVEfmt ', 8); head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(2, 22);
  head.writeUInt32LE(44100, 24); head.writeUInt32LE(44100 * 4, 28); head.writeUInt16LE(4, 32); head.writeUInt16LE(16, 34); head.write('data', 36); head.writeUInt32LE(data.length, 40);
  writeFileSync(`${OUT}/${name} - ${suffix}.wav`, Buffer.concat([head, data])); console.log(name, suffix);
}
