// More prototype voices, for the Score auditions (scores.mjs): game-chip voices, a music
// box, banjo, mandolin, bronze bars and gongs, and brushes. Built in code like the rest;
// the instruments that only sound real from recordings are in sampler.mjs.
import { SR } from './synth.mjs';
import { strung, modes, knock, ease } from './synth2.mjs';

const TAU = 2 * Math.PI;
let seed = 777;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

// ---------- game-chip voices (kept soft: nothing above 4.5 kHz) ----------
// A pulse wave, the lead voice of 1980s game machines. duty 0.5 is hollow, 0.125 thin.
export function chip(f, vel = 0.5, dur = 0.5, { duty = 0.25, vib = 0, tau = 0.5 } = {}) {
  const n = Math.floor(dur * SR), out = new Float32Array(n), K = Math.max(1, Math.floor(4500 / f));
  for (let k = 1; k <= K; k++) {
    const a = 2 / (k * Math.PI) * Math.sin(k * Math.PI * duty) * (1 - 0.6 * k / (K + 1));
    if (Math.abs(a) < 1e-3) continue;
    let ph = 0;
    for (let i = 0; i < n; i++) {
      const t = i / SR, wob = vib ? 1 + 0.006 * vib * Math.sin(TAU * 6 * t) * Math.min(1, t / 0.15) : 1;
      ph += TAU * k * f * wob / SR;
      out[i] += a * Math.sin(ph);
    }
  }
  for (let i = 0; i < n; i++) { const t = i / SR; out[i] *= vel * 0.5 * (0.55 + 0.45 * Math.exp(-t / 0.05)) * Math.exp(-t / tau); }
  return ease(out, 0.002, 0.03);
}
// A triangle wave: the bass voice.
export function chipBass(f, vel = 0.5, dur = 0.5) {
  const n = Math.floor(dur * SR), out = new Float32Array(n);
  for (let k = 1, sign = 1; k * f < 3000 && k <= 15; k += 2, sign = -sign) {
    const w = TAU * k * f / SR, a = sign * 8 / (Math.PI * Math.PI * k * k);
    for (let i = 0; i < n; i++) out[i] += a * Math.sin(w * i);
  }
  for (let i = 0; i < n; i++) out[i] *= vel * 0.9 * Math.exp(-i / (0.6 * SR));
  return ease(out, 0.004, 0.04);
}
// The noise channel: a short soft tick.
export function chipTick(vel = 0.5, dur = 0.06) {
  const n = Math.floor(dur * SR), out = new Float32Array(n);
  let low = 0, hold = 0;
  for (let i = 0; i < n; i++) {
    if (i % 5 === 0) hold = rnd() * 2 - 1;              // stepped noise, as the chips made it
    low += 0.35 * (hold - low);
    out[i] = vel * 0.5 * (hold - low) * Math.exp(-i / (0.018 * SR));
  }
  return ease(out, 0.001, 0.01);
}

// A soft thump. The game machines could make a drum from a falling tone as well as from
// hiss; this is the falling tone, which has none of the hiss's harshness.
export function chipThump(vel = 0.5) {
  const n = Math.floor(0.12 * SR), out = new Float32Array(n);
  let ph = 0;
  for (let i = 0; i < n; i++) { const t = i / SR; ph += TAU * (90 + 170 * Math.exp(-t / 0.025)) / SR; out[i] = vel * 0.8 * (Math.asin(Math.sin(ph)) * 2 / Math.PI) * Math.exp(-t / 0.05); }
  return ease(out, 0.002, 0.02);
}
// A held chord voice: two hollow waves a hair apart, fading in and out.
export function chipPad(f, vel = 0.5, dur = 3) {
  const n = Math.floor(dur * SR), out = new Float32Array(n);
  for (const cents of [-6, 6]) for (let k = 1; k * f < 2200 && k <= 9; k += 2) {
    const w = TAU * k * f * Math.pow(2, cents / 1200) / SR, a = 1 / (k * k);
    for (let i = 0; i < n; i++) out[i] += a * Math.sin(w * i);
  }
  for (let i = 0; i < n; i++) out[i] *= vel * 0.3;
  return ease(out, 0.35, 0.8);
}

// ---------- music box ----------
// A steel tooth plucked by a pin, on a small wooden box: a clear high note that rings.
export function musicbox(f, vel = 0.5, dur = 2.5) {
  const k = Math.pow(880 / f, 0.35);
  const out = modes(f, vel, dur, [[1, 1, 1.5 * k, 0.15], [2.0, 0.07, 0.8 * k], [3.0, 0.03, 0.5 * k], [6.27, 0.09 * Math.min(1, 1300 / f), 0.1]]);
  knock(out, vel * 0.03, 2500, 2);
  return ease(out, 0.0015, 0.08);
}
// A small steel bar struck with a hard mallet (glockenspiel).
export function glock(f, vel = 0.5, dur = 3) {
  const k = Math.pow(1000 / f, 0.3);
  return ease(modes(f, vel, dur, [[1, 1, 2.2 * k, 0.1], [2.76, 0.22, 0.7 * k], [5.4, 0.06, 0.2]]), 0.001, 0.1);
}

// ---------- bluegrass strings ----------
// Banjo: a steel string picked near the bridge over a drum skin. Bright, quick to die.
export function banjo(f, vel = 0.5, dur = 1.2) {
  const out = strung(f, vel, dur, { pick: 0.09, roll: 0.95, cut: 13, tau: 0.5, damp: 0.5, top: 5200, fast: 0.45, glide: 0.004, glideT: 0.02 });
  const thump = Math.min(out.length, Math.floor(0.05 * SR));       // the skin
  for (let i = 0; i < thump; i++) out[i] += vel * 0.12 * Math.sin(TAU * 310 * i / SR) * Math.exp(-i / (0.012 * SR));
  return ease(out, 0.001, 0.05);
}
// Mandolin: pairs of steel strings a hair apart, picked. tremolo() below repeats it fast.
export function mandolin(f, vel = 0.5, dur = 1.2) {
  return ease(strung(f, vel, dur, { pick: 0.13, roll: 1.05, cut: 10, tau: 0.75, damp: 0.42, top: 5200, cents: [-4, 4], fast: 0.3 }), 0.001, 0.05);
}
// The mandolin's off-beat "chop": the strings struck and stopped at once.
export function chop(f, vel = 0.5) {
  return ease(strung(f, vel, 0.12, { pick: 0.13, roll: 1.0, cut: 9, tau: 0.045, damp: 0.6, top: 4500, cents: [-4, 4] }), 0.001, 0.03);
}

// ---------- bronze: bars, kettles and gongs ----------
// A bronze bar over a trough (saron). Tuned in pairs a little apart, so it shimmers.
export function bar(f, vel = 0.5, dur = 3) {
  const k = Math.pow(400 / f, 0.3);
  return ease(modes(f, vel, dur, [[1, 1, 2.0 * k, 0.12], [2.71, 0.2, 0.8 * k], [5.2, 0.07, 0.3]], { beat: 0.9 }), 0.002, 0.1);
}
// A small bronze kettle (bonang): rounder, with a strong octave.
export function kettle(f, vel = 0.5, dur = 2) {
  const k = Math.pow(500 / f, 0.3);
  return ease(modes(f, vel, dur, [[1, 1, 1.3 * k, 0.2], [1.5, 0.12, 0.4 * k], [2.0, 0.3, 0.8 * k], [3.0, 0.08, 0.3]], { beat: 1.2 }), 0.002, 0.08);
}
// A hanging gong: a deep note that blooms after the stroke and beats slowly.
export function gong(f, vel = 0.5, dur = 7) {
  const out = modes(f, vel, dur, [[1, 1, 4.5], [2.0, 0.55, 3.2], [2.98, 0.3, 2.2], [4.05, 0.14, 1.4], [5.4, 0.06, 0.8]], { beat: f < 90 ? 1.1 : 1.6, settle: 0.01, settleT: 0.2 });
  return ease(out, 0.03, 0.5);
}

// ---------- brushes on a drum ----------
// swish: the brush drawn across the skin. tap: the brush laid down.
// NOT IN USE. Jack found the Trio Score harsh (2026-12-06) and the swish was the cause:
// 83% of its sound is above 2 kHz. Kept only as a record; do not use as it stands.
function hiss(n, lowHz, highHz) {
  const out = new Float32Array(n), kl = 1 - Math.exp(-TAU * highHz / SR), kh = 1 - Math.exp(-TAU * lowHz / SR);
  let a = 0, b = 0;
  for (let i = 0; i < n; i++) { a += kl * ((rnd() * 2 - 1) - a); b += kh * (a - b); out[i] = a - b; }
  return out;
}
export function swish(vel = 0.5, dur = 0.3) {
  const n = Math.floor(dur * SR), out = hiss(n, 900, 4200);
  for (let i = 0; i < n; i++) { const t = i / n; out[i] *= vel * 0.5 * Math.sin(Math.PI * Math.min(1, t * 1.15)) ** 1.5; }
  return out;
}
export function tap(vel = 0.5) {
  const n = Math.floor(0.09 * SR), out = hiss(n, 700, 5000);
  for (let i = 0; i < n; i++) out[i] = vel * (0.7 * out[i] * Math.exp(-i / (0.014 * SR)) + 0.25 * Math.sin(TAU * 190 * i / SR) * Math.exp(-i / (0.02 * SR)));
  return ease(out, 0.0005, 0.02);
}

// ---------- soft synthesizers ----------
// A pad: three voices a hair apart with a soft top, swelling in slowly and breathing a little.
export function synthPad(f, vel = 0.5, dur = 6) {
  const n = Math.floor(dur * SR), out = new Float32Array(n);
  for (const cents of [-9, 0, 8]) for (let k = 1; k * f < 1800 && k <= 10; k++) {
    const w = TAU * k * f * Math.pow(2, cents / 1200) / SR, a = Math.pow(k, -1.7), ph = rnd() * TAU;
    for (let i = 0; i < n; i++) out[i] += a * Math.sin(w * i + ph);
  }
  for (let i = 0; i < n; i++) out[i] *= vel * 0.12 * (1 + 0.15 * Math.sin(TAU * 0.23 * i / SR));
  return ease(out, 0.7, 1.6);
}
// A lead that holds: nearly a pure tone, with a slow vibrato once it has settled.
export function synthLead(f, vel = 0.5, dur = 2) {
  const n = Math.floor(dur * SR), out = new Float32Array(n);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR; ph += TAU * f * (1 + 0.004 * Math.sin(TAU * 5 * t) * Math.min(1, t / 0.4)) / SR;
    out[i] = vel * 0.5 * (Math.sin(ph) + 0.22 * Math.sin(2 * ph) + 0.08 * Math.sin(3 * ph));
  }
  return ease(out, 0.07, 0.35);
}
// A short soft pluck, for arpeggios.
export function synthPluck(f, vel = 0.5, dur = 0.6) {
  const n = Math.floor(dur * SR), out = new Float32Array(n);
  for (let k = 1; k * f < 3000 && k <= 8; k++) {
    const w = TAU * k * f / SR, d = Math.exp(-1 / (0.22 / k * SR));
    let e = 1 / (k * k);
    for (let i = 0; i < n; i++) { out[i] += e * Math.sin(w * i); e *= d; }
  }
  for (let i = 0; i < n; i++) out[i] *= vel * 0.6;
  return ease(out, 0.003, 0.05);
}
// A plain low tone.
export function synthSub(f, vel = 0.5, dur = 1.5) {
  const n = Math.floor(dur * SR), out = new Float32Array(n), w = TAU * f / SR;
  for (let i = 0; i < n; i++) out[i] = vel * 0.7 * (Math.sin(w * i) + 0.25 * Math.sin(2 * w * i)) * Math.exp(-i / (0.9 * SR));
  return ease(out, 0.02, 0.15);
}
