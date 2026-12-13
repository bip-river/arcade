// Plays recordings of real instruments at any pitch, for the Score auditions.
// The recordings come from two public-domain (CC0) libraries; fetch-samples.sh gets them
// into $SAMPLES/<instrument>/<note>.wav. Each file's real pitch is measured here, so the
// libraries' differing ways of numbering octaves do not matter.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { SR } from './synth.mjs';

export const SAMPLES = process.env.SAMPLES || '/tmp/arcade-samples';
const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const hz = midi => 440 * Math.pow(2, (midi - 69) / 12);

function readWav(path) {
  const b = readFileSync(path);
  let at = 12, fmt = null, data = null;
  while (at + 8 <= b.length) {
    const id = b.toString('ascii', at, at + 4), size = b.readUInt32LE(at + 4);
    if (id === 'fmt ') fmt = { ch: b.readUInt16LE(at + 10), rate: b.readUInt32LE(at + 12), bits: b.readUInt16LE(at + 22) };
    if (id === 'data') { data = b.subarray(at + 8, Math.min(b.length, at + 8 + size)); break; }
    at += 8 + size + (size & 1);
  }
  if (!fmt || !data) throw new Error('not a PCM wav: ' + path);
  const bytes = fmt.bits / 8, frames = Math.floor(data.length / (bytes * fmt.ch)), out = new Float32Array(frames);
  for (let i = 0; i < frames; i++) {
    let v = 0;
    for (let c = 0; c < fmt.ch; c++) {
      const o = (i * fmt.ch + c) * bytes;
      v += bytes === 2 ? data.readInt16LE(o) / 32768 : bytes === 3 ? data.readIntLE(o, 3) / 8388608 : data.readInt32LE(o) / 2147483648;
    }
    out[i] = v / fmt.ch;
  }
  if (fmt.rate === SR) return out;
  const step = fmt.rate / SR, n = Math.floor((frames - 1) / step), same = new Float32Array(n);       // some files are at 48,000 a second
  for (let i = 0; i < n; i++) { const p = i * step, k = p | 0; same[i] = out[k] + (p - k) * (out[k + 1] - out[k]); }
  return same;
}

// The pitch, by finding the delay at which the sound best matches itself. The file's
// name gives the note; every octave of it is tried. A sound always matches itself at
// very short delays, so only delays past the first point of clear mismatch count, and
// of those the shortest that matches about as well as the best is the period.
function pitch(x, pc) {
  const start = Math.min(x.length >> 2, Math.floor(0.25 * SR)), N = Math.min(16384, x.length - start - 2800);
  const match = (lag, n = N) => { let s = 0, a = 0, b = 0; for (let i = 0; i < n; i++) { const u = x[start + i], v = x[start + i + lag]; s += u * v; a += u * u; b += v * v; } return s / Math.sqrt(a * b + 1e-12); };
  let dip = 8;
  while (dip < 1400 && match(dip, 4096) > 0.3) dip++;
  const found = [];
  if (pc == null) {                                  // no note in the file's name: every delay is tried
    let prev = -2, cur = match(dip);
    for (let lag = dip + 1; lag < 1650; lag++) { const next = match(lag); if (cur > prev && cur >= next && cur > 0.5) found.push({ m: cur, lag: lag - 1 }); prev = cur; cur = next; }
  } else for (let oct = 0; oct <= 7; oct++) {
    const lag0 = SR / hz(12 * (oct + 1) + pc);
    if (lag0 < dip || lag0 > 1650) continue;
    let top = -2, lagTop = 0;
    for (let lag = Math.floor(lag0 * 0.96); lag <= Math.ceil(lag0 * 1.04); lag++) { const m = match(lag); if (m > top) { top = m; lagTop = lag; } }
    found.push({ m: top, lag: lagTop });
  }
  if (!found.length) throw new Error('no pitch found');
  const most = Math.max(...found.map(c => c.m));
  const best = found.filter(c => c.m >= most - 0.1).reduce((a, c) => (c.lag < a.lag ? c : a));
  const a = match(best.lag - 1), c = match(best.lag + 1), d = (a - c) / (2 * (a - 2 * best.m + c) || 1);
  return SR / (best.lag + Math.max(-1, Math.min(1, d)));
}

// Tubular bells have no simple pitch to measure (their overtones are not in a series), so
// for them the note in the file's name is trusted: it sounds an octave above what is written
// (as do nearly all the files in these libraries).
const TRUST_NAME = { chimes: 12, sax: 12, marimba: 12, belltree: 12, xylo: 12, kalimba: 0 };      // the marimba's files are written an octave low too, and the bell tree's (whose hits, like crotales, are mostly overtones); the xylophone sounds an octave over its written note; the kalimba's low notes mis-measure     // the saxophone too: one of its files measured an octave out
const banks = new Map();
export function bank(name) {
  if (banks.has(name)) return banks.get(name);
  const dir = `${SAMPLES}/${name}`;
  if (!existsSync(dir)) throw new Error(`no recordings for "${name}" in ${SAMPLES}: run tools/audition/fetch-samples.sh`);
  const notes = [];
  for (const file of readdirSync(dir).filter(f => f.endsWith('.wav'))) {
    let x = readWav(`${dir}/${file}`);
    let peak = 0; for (const v of x) peak = Math.max(peak, Math.abs(v));
    let first = 0; while (first < x.length && Math.abs(x[first]) < peak * 0.02) first++;
    const skip = Math.max(0, first - 64);
    x = x.subarray(skip);
    // A kettledrum's overtones sit a fifth and an octave above its note, so it matches
    // itself best an octave too low: the measured pitch of a "drum" file is doubled.
    const m = /^([A-G])(#?)(\d)?/.exec(file);
    const f = name in TRUST_NAME ? hz(12 * (+m[3] + 1) + NOTE[m[1]] + (m[2] ? 1 : 0) + TRUST_NAME[name]) : m ? pitch(x, NOTE[m[1]] + (m[2] ? 1 : 0)) : (() => { try { return 2 * pitch(x, null); } catch { return 100; } })();   // (a cymbal or shaker has no pitch)
    let sum = 0; const n = Math.min(x.length, SR); for (let i = 0; i < n; i++) sum += x[i] * x[i];
    notes.push({ file, f, x, rms: Math.sqrt(sum / n), seconds: x.length / SR, skip: skip / SR, used: 0 });
  }
  notes.sort((a, b) => a.f - b.f);
  banks.set(name, notes);
  return notes;
}

// An instrument made from a bank of recordings: instrument(f, strength, seconds).
//   attack, release  fades at the two ends, in seconds
//   level            every note is first brought to the same loudness, then scaled by this
//   soften           takes the edge off: frequencies above this (Hz) are turned down, as a
//                    mute or a seat further back in the hall would
//   vibrato          [times a second, cents either way, seconds before it begins], as js/core/scoresound.js
export function recorded(name, { attack = 0.002, release = 0.12, level = 1, soften = 0, vibrato = null } = {}) {
  return (f, vel = 0.5, dur = 2) => {
    const notes = bank(name);
    const src = notes.reduce((a, b) => (Math.abs(Math.log(b.f / f)) < Math.abs(Math.log(a.f / f)) ? b : a));
    const step = f / src.f, wide = vibrato ? Math.pow(2, vibrato[1] / 1200) : 1, n = Math.min(Math.floor(dur * SR), Math.floor((src.x.length - 2) / (step * wide)));
    const out = new Float32Array(n), g = level * vel * 0.1 / src.rms;
    let p = 0;
    for (let i = 0; i < n; i++) {
      const k = p | 0, fr = p - k; out[i] = g * (src.x[k] + fr * (src.x[k + 1] - src.x[k]));
      let s = step;
      if (vibrato) { const t = i / SR, d = Math.max(0, Math.min(1, (t - vibrato[2]) / 0.6)); s *= Math.pow(2, d * vibrato[1] * Math.sin(2 * Math.PI * vibrato[0] * t) / 1200); }
      p += s;
    }
    src.used = Math.max(src.used, (p + 2) / SR);          // how much of this recording has ever been needed (for tools/audio/pack.mjs)
    if (soften) { const kf = 1 - Math.exp(-2 * Math.PI * soften / SR); let a = 0, b = 0; for (let i = 0; i < n; i++) { a += kf * (out[i] - a); b += kf * (a - b); out[i] = b; } }
    const a = Math.floor(attack * SR), r = Math.min(n, Math.floor(release * SR));
    for (let i = 0; i < a && i < n; i++) out[i] *= 0.5 - 0.5 * Math.cos(Math.PI * i / a);
    for (let i = 0; i < r; i++) out[n - 1 - i] *= i / r;
    return out;
  };
}

// A drum or other struck thing played as it was recorded, with no change of pitch:
// instrument(which, strength), where `which` counts through the bank's files in name order.
export function struck(name, { level = 1, release = 0.2 } = {}) {
  return (which, vel = 0.5, dur = 3) => {
    const files = [...bank(name)].sort((a, b) => (a.file < b.file ? -1 : 1)), src = files[Math.round(which) % files.length];
    const n = Math.min(src.x.length, Math.floor(dur * SR)), out = new Float32Array(n), g = level * vel * 0.1 / src.rms, r = Math.min(n, Math.floor(release * SR));
    src.used = Math.max(src.used, n / SR);
    for (let i = 0; i < n; i++) out[i] = g * src.x[i];
    for (let i = 0; i < r; i++) out[n - 1 - i] *= i / r;
    return out;
  };
}

// Every recording that has been played since the program started, with how much of it was needed.
export const usage = () => [...banks].flatMap(([name, notes]) => notes.filter(n => n.used > 0).map(n => ({ bank: name, file: n.file, hz: n.f, rms: n.rms, skip: n.skip, used: Math.min(n.used, n.seconds) })));
