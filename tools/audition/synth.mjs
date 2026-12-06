// Prototype instruments for the sound options. Plain JavaScript maths, so the
// same code can later run inside the app and produce exactly what is heard here.
import { writeFileSync } from 'node:fs';

export const SR = 44100;

// D major pentatonic from A3: thirteen steps, one per card rank.
export const SCALE = [220.0, 246.94, 293.66, 329.63, 369.99, 440.0, 493.88, 587.33, 659.25, 739.99, 880.0, 987.77, 1174.66];

let seed = 12345;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

function shape(out, attack, release = 0.05) {
  const a = Math.floor(attack * SR), r = Math.floor(release * SR), n = out.length;
  for (let i = 0; i < a && i < n; i++) out[i] *= 0.5 - 0.5 * Math.cos(Math.PI * i / a);
  for (let i = 0; i < r && i < n; i++) out[n - 1 - i] *= i / r;
  return out;
}

// Soft piano: a felt-hammer tone. Harmonics fall away quickly, each string is
// doubled a hair out of tune, and the note has a quick bloom then a long tail.
export function piano(f, vel = 0.5, dur = 3.4) {
  const n = Math.floor(dur * SR), out = new Float32Array(n);
  const B = 0.0003, top = Math.min(9, Math.floor(2800 / f));
  for (let k = 1; k <= top; k++) {
    const fk = k * f * Math.sqrt(1 + B * k * k);
    const amp = Math.pow(k, -1.9) * Math.exp(-(k - 1) / (2.2 + 2.5 * vel));
    const tLong = 1.5 * Math.pow(220 / f, 0.4) / (1 + 0.4 * (k - 1));
    const tFast = tLong * 0.16;
    for (const cents of [-0.5, 0.6]) {
      const w = 2 * Math.PI * fk * Math.pow(2, cents / 1200) / SR, ph = rnd() * 0.5;
      const dF = Math.exp(-1 / (tFast * SR)), dL = Math.exp(-1 / (tLong * SR));
      let eF = 0.55, eL = 0.45;
      for (let i = 0; i < n; i++) { out[i] += 0.5 * amp * (eF + eL) * Math.sin(w * i + ph); eF *= dF; eL *= dL; }
    }
  }
  for (let i = 0; i < n; i++) out[i] *= vel;
  return shape(out, 0.012);
}

// Harp: a plucked string (Karplus-Strong), with a soft pluck so it stays round.
export function harp(f, vel = 0.5, dur = 3.6) {
  const n = Math.floor(dur * SR), out = new Float32Array(n);
  const period = SR / f, N = Math.floor(period - 0.5), frac = period - 0.5 - N;
  const C = (1 - frac) / (1 + frac);
  const buf = new Float32Array(N);
  // the pluck: noise, smoothed twice, plucked a fifth of the way along the string
  let a = 0, b = 0, mean = 0;
  const soft = 0.78 - 0.12 * vel;
  const ex = new Float32Array(N);
  for (let i = 0; i < N; i++) { a += (1 - soft) * ((rnd() * 2 - 1) - a); b += (1 - soft) * (a - b); ex[i] = b; mean += b; }
  mean /= N;
  const pick = Math.max(1, Math.round(N * 0.2));
  let peak = 0;
  for (let i = 0; i < N; i++) { buf[i] = (ex[i] - mean) - (ex[(i + N - pick) % N] - mean); peak = Math.max(peak, Math.abs(buf[i])); }
  for (let i = 0; i < N; i++) buf[i] /= peak || 1;
  const t60 = 3.4 * Math.pow(330 / f, 0.25);
  const g = Math.pow(10, -3 / (f * t60));
  let idx = 0, prev = 0, apx = 0, apy = 0, lp = 0;
  for (let i = 0; i < n; i++) {
    const x = buf[idx];
    const v = g * (0.5 * x + 0.5 * prev); prev = x;
    const y = C * v + apx - C * apy; apx = v; apy = y;
    buf[idx] = y; idx = (idx + 1) % N;
    lp += 0.35 * (x - lp);                       // the instrument's body takes off the edge
    out[i] = (0.65 * lp + 0.35 * x) * vel * 0.9;
  }
  return shape(out, 0.004);
}

// Singing bowl: a few slowly beating partials, struck softly, ringing long.
export function bowl(f, vel = 0.5, dur = 6) {
  const n = Math.floor(dur * SR), out = new Float32Array(n);
  const modes = [[1, 1, 1], [2.71, 0.2, 0.4], [5.15, 0.04, 0.2]];
  const base = 2.6 * Math.pow(330 / f, 0.3) * (dur / 6);
  for (const [ratio, amp, life] of modes) {
    const fk = f * ratio;
    if (fk > 3000) continue;
    for (const beat of [-0.33, 0.33]) {
      const w = 2 * Math.PI * (fk + beat * (0.6 + ratio * 0.4)) / SR, ph = rnd() * 6.28;
      const d = Math.exp(-1 / (base * life * SR));
      let e = 0.5 * amp * vel;
      for (let i = 0; i < n; i++) { out[i] += e * Math.sin(w * i + ph); e *= d; }
    }
  }
  return shape(out, 0.03, 0.2);
}

// ---- a small hall (Freeverb design): eight combs and four all-passes a side ----
class Comb {
  constructor(len, fb, damp) { this.b = new Float32Array(len); this.i = 0; this.fb = fb; this.d = damp; this.s = 0; }
  run(x) { const y = this.b[this.i]; this.s = y * (1 - this.d) + this.s * this.d; this.b[this.i] = x + this.s * this.fb; if (++this.i >= this.b.length) this.i = 0; return y; }
}
class Allpass {
  constructor(len) { this.b = new Float32Array(len); this.i = 0; }
  run(x) { const b = this.b[this.i]; this.b[this.i] = x + b * 0.5; if (++this.i >= this.b.length) this.i = 0; return b - x; }
}
export function hall(L, R, { room = 0.86, damp = 0.45, wet = 0.3 } = {}) {
  const combs = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617], aps = [556, 441, 341, 225];
  const side = off => ({ c: combs.map(n => new Comb(n + off, room, damp)), a: aps.map(n => new Allpass(n + off)) });
  const l = side(0), r = side(23);
  let ll = 0, rl = 0;
  for (let i = 0; i < L.length; i++) {
    const x = (L[i] + R[i]) * 0.015;
    let yl = 0, yr = 0;
    for (const c of l.c) yl += c.run(x);
    for (const c of r.c) yr += c.run(x);
    for (const a of l.a) yl = a.run(yl);
    for (const a of r.a) yr = a.run(yr);
    ll += 0.3 * (yl - ll); rl += 0.3 * (yr - rl);      // a darker tail
    L[i] += wet * 3 * ll; R[i] += wet * 3 * rl;
  }
}

// ---- mixing and writing ----
export function mixdown(seconds, notes, verb) {
  const n = Math.floor(seconds * SR), L = new Float32Array(n), R = new Float32Array(n);
  for (const { t, data, pan = 0 } of notes) {
    const at = Math.floor(t * SR), gl = Math.cos((pan + 1) * Math.PI / 4), gr = Math.sin((pan + 1) * Math.PI / 4);
    for (let i = 0; i < data.length && at + i < n; i++) { L[at + i] += data[i] * gl; R[at + i] += data[i] * gr; }
  }
  hall(L, R, verb);
  return { L, R };
}

export function stats({ L, R }) {
  let peak = 0, sum = 0;
  for (let i = 0; i < L.length; i++) { peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i])); sum += L[i] * L[i] + R[i] * R[i]; }
  return { peak, rms: Math.sqrt(sum / (2 * L.length)) };
}

export function writeWav(path, { L, R }, gain = 1) {
  const n = L.length, buf = Buffer.alloc(44 + n * 4);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28);
  buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(n * 4, 40);
  const clip = v => Math.max(-1, Math.min(1, v * gain));
  for (let i = 0; i < n; i++) { buf.writeInt16LE(Math.round(clip(L[i]) * 32767), 44 + i * 4); buf.writeInt16LE(Math.round(clip(R[i]) * 32767), 46 + i * 4); }
  writeFileSync(path, buf);
}

// ---- five more instruments ----
const TAU = 2 * Math.PI;

// Electric piano: a struck tine. Bright for an instant, then round and bell-like.
export function epiano(f, vel = 0.5, dur = 3.2) {
  const n = Math.floor(dur * SR), out = new Float32Array(n);
  const soft = Math.min(1, 440 / f);
  for (const cents of [-1.2, 1.2]) {
    const w = TAU * f * Math.pow(2, cents / 1200) / SR;
    let I = (0.3 + 1.3 * vel) * soft; const dI = Math.exp(-1 / (0.2 * SR));
    let eF = 0.5, eL = 0.5; const dF = Math.exp(-1 / (0.35 * SR)), dL = Math.exp(-1 / (1.9 * Math.pow(220 / f, 0.3) * SR));
    for (let i = 0; i < n; i++) { out[i] += 0.5 * (eF + eL) * Math.sin(w * i + I * Math.sin(w * i)); I *= dI; eF *= dF; eL *= dL; }
  }
  for (let i = 0; i < n; i++) out[i] *= vel * 0.9;
  return shape(out, 0.007);
}

// Vibraphone: a metal bar under a soft mallet, with the slow pulse of its motor.
export function vibes(f, vel = 0.5, dur = 4) {
  const n = Math.floor(dur * SR), out = new Float32Array(n);
  const k = Math.pow(330 / f, 0.35);
  for (const [ratio, amp, life] of [[1, 1, 2.3], [4, 0.14, 0.55], [10, 0.02, 0.09]]) {
    if (f * ratio > 3000) continue;
    const w = TAU * f * ratio / SR, d = Math.exp(-1 / (life * k * SR));
    let e = amp * vel;
    for (let i = 0; i < n; i++) { out[i] += e * Math.sin(w * i); e *= d; }
  }
  for (let i = 0; i < n; i++) { const t = i / SR; out[i] *= 1 - 0.13 * Math.min(1, t / 0.4) * (0.5 - 0.5 * Math.cos(TAU * 4.3 * t)); }
  return shape(out, 0.009);
}

// Handpan: a steel note with its octave and fifth ringing inside it.
export function handpan(f, vel = 0.5, dur = 3) {
  const n = Math.floor(dur * SR), out = new Float32Array(n);
  const k = Math.pow(330 / f, 0.3);
  for (const [ratio, amp, life] of [[1, 1, 1.5], [2, 0.46, 1.05], [3, 0.24, 0.75], [5, 0.04, 0.05]]) {
    if (f * ratio > 3000) continue;
    const d = Math.exp(-1 / (life * k * SR));
    let e = amp * vel * 0.75, ph = 0;
    for (let i = 0; i < n; i++) {
      ph += TAU * f * ratio * (1 + 0.004 * Math.exp(-i / (0.03 * SR))) / SR;     // the note settles as it is struck
      out[i] += e * Math.sin(ph); e *= d;
    }
  }
  return shape(out, 0.006);
}

// Marimba: a wooden bar, soft mallets. Short, round and dry.
export function marimba(f, vel = 0.5, dur = 1.6) {
  const n = Math.floor(dur * SR), out = new Float32Array(n);
  for (const [ratio, amp, life] of [[1, 1, 0.5 * Math.pow(330 / f, 0.5)], [3.93, 0.09, 0.08]]) {
    if (f * ratio > 3000) continue;
    const w = TAU * f * ratio / SR, d = Math.exp(-1 / (life * SR));
    let e = amp * vel;
    for (let i = 0; i < n; i++) { out[i] += e * Math.sin(w * i); e *= d; }
  }
  return shape(out, 0.007);
}

// Flute: a soft breath of tone that swells in and fades, with a little vibrato.
export function flute(f, vel = 0.5, dur = 0.8) {
  const n = Math.floor(dur * SR), out = new Float32Array(n);
  const rel = Math.min(0.35, dur * 0.45), att = Math.min(0.07, dur * 0.25);
  let ph = 0, air = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const vib = 1 + 0.0035 * Math.min(1, Math.max(0, (t - 0.2) / 0.3)) * Math.sin(TAU * 5 * t);
    ph += TAU * f * vib / SR;
    air += 0.08 * ((rnd() * 2 - 1) - air);
    let env = t < att ? 0.5 - 0.5 * Math.cos(Math.PI * t / att) : 1;
    const left = dur - t; if (left < rel) env *= 0.5 - 0.5 * Math.cos(Math.PI * left / rel);
    out[i] = vel * 0.8 * env * (Math.sin(ph) + 0.16 * Math.sin(2 * ph) + 0.05 * Math.sin(3 * ph) + 0.05 * air);
  }
  return out;
}
