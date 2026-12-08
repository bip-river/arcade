// Cuts CHiAKi renders (tools/audition/chiaki.sh) into the files the Scores play.
//   node chiaki-cut.mjs held.wav held.render.json OUT_DIR       one file per held "ah", named by its note
//   node chiaki-cut.mjs line.wav line.render.json OUT_DIR NAME   the whole sung line, from its first consonant
// The render's JSON gives each phoneme's time; a note runs from its first phoneme to its
// last, plus 0.4 s for the voice to die away.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const [, , wav, json, out, name] = process.argv;
const b = readFileSync(wav);
let at = 12, fmt, data;
while (at + 8 <= b.length) {
  const id = b.toString('ascii', at, at + 4), size = b.readUInt32LE(at + 4);
  if (id === 'fmt ') fmt = { ch: b.readUInt16LE(at + 10), rate: b.readUInt32LE(at + 12), bits: b.readUInt16LE(at + 22) };
  if (id === 'data') { data = b.subarray(at + 8, at + 8 + size); break; }
  at += 8 + size + (size & 1);
}
if (!fmt || fmt.bits !== 16 || fmt.ch !== 1) throw new Error('expected 16-bit mono PCM: ' + wav);
const sr = fmt.rate, total = data.length / 2;
const write = (file, a, z) => {
  a = Math.max(0, a); z = Math.min(total, z); const len = z - a, w = Buffer.alloc(44 + len * 2);
  w.write('RIFF', 0); w.writeUInt32LE(36 + len * 2, 4); w.write('WAVEfmt ', 8); w.writeUInt32LE(16, 16); w.writeUInt16LE(1, 20); w.writeUInt16LE(1, 22);
  w.writeUInt32LE(sr, 24); w.writeUInt32LE(sr * 2, 28); w.writeUInt16LE(2, 32); w.writeUInt16LE(16, 34); w.write('data', 36); w.writeUInt32LE(len * 2, 40);
  data.copy(w, 44, a * 2, z * 2);
  const fade = Math.min(len, Math.round(0.05 * sr));          // to silence over the last twentieth of a second
  for (let i = 0; i < fade; i++) { const o = 44 + (len - 1 - i) * 2; w.writeInt16LE(Math.round(w.readInt16LE(o) * i / fade), o); }
  writeFileSync(`${out}/${file}`, w);
};
const R = JSON.parse(readFileSync(json, 'utf8')), ph = R.parts[0].phonemes, notes = R.parts[0].notes;
mkdirSync(out, { recursive: true });
const ms = t => Math.round(t / 1000 * sr);
if (name) write(`${name}.wav`, ms(ph[0].ms) - Math.round(0.03 * sr), ms(ph[ph.length - 1].end_ms) + Math.round(0.4 * sr));
else {
  const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'], by = new Map();
  for (const p of ph) { const n = by.get(p.note) || [p.ms, p.end_ms]; by.set(p.note, [Math.min(n[0], p.ms), Math.max(n[1], p.end_ms)]); }
  for (const [i, [a, z]] of by) {
    const tone = notes[i].tone ?? notes[i].note ?? notes[i].pitch;
    if (typeof tone !== 'number') throw new Error('no note number for note ' + i + ': ' + JSON.stringify(notes[i]));
    write(`${NAMES[tone % 12]}${Math.floor(tone / 12) - 1}.wav`, ms(a) - Math.round(0.03 * sr), ms(z) + Math.round(0.4 * sr));
  }
}
