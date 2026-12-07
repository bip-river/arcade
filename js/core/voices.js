// Instruments built in code for the Scores (see core/score.js). Plain arithmetic: each
// takes a pitch in Hz, a strength, a length in seconds and the sample rate, and returns
// the note as samples. These are the voices Jack approved by ear in the Score auditions;
// the same arithmetic made those recordings (tools/audition/synth2.mjs and synth3.mjs).
import { epiano, piano, flute } from './instruments.js';

const TAU = 2 * Math.PI;

function ease(out, attack, release, rate) {
  const a = Math.floor(attack * rate), r = Math.floor(release * rate), n = out.length;
  for (let i = 0; i < a && i < n; i++) out[i] *= 0.5 - 0.5 * Math.cos(Math.PI * i / a);
  for (let i = 0; i < r && i < n; i++) out[n - 1 - i] *= i / r;
  return out;
}

// Struck metal: a few partials, each [ratio, strength, seconds it rings, share that dies quickly].
// `beat` splits the main tone into a pair a little apart, so it shimmers.
function modes(f, vel, dur, rate, parts, { settle = 0, settleT = 0.03, beat = 0 } = {}) {
  const n = Math.floor(dur * rate), out = new Float32Array(n);
  for (const [ratio, amp, life, quick = 0] of parts) {
    if (f * ratio > 5000) continue;
    for (const off of beat && ratio === 1 ? [-beat, beat] : [0]) {
      const d = Math.exp(-1 / (life * rate)), dq = Math.exp(-1 / (life * 0.15 * rate));
      let e = amp * vel * (1 - quick) / (off ? 2 : 1), eq = amp * vel * quick / (off ? 2 : 1), ph = 0;
      for (let i = 0; i < n; i++) {
        ph += TAU * (f * ratio + off) * (1 + settle * Math.exp(-i / (settleT * rate))) / rate;
        out[i] += (e + eq) * Math.sin(ph); e *= d; eq *= dq;
      }
    }
  }
  return out;
}

export const VOICES = {
  // ---- game-chip voices, kept soft ----
  chip(f, vel, dur, rate, rnd, { duty = 0.25, vib = 0, tau = 0.5 } = {}) {
    const n = Math.floor(dur * rate), out = new Float32Array(n), K = Math.max(1, Math.floor(4500 / f));
    for (let k = 1; k <= K; k++) {
      const a = 2 / (k * Math.PI) * Math.sin(k * Math.PI * duty) * (1 - 0.6 * k / (K + 1));
      if (Math.abs(a) < 1e-3) continue;
      let ph = 0;
      for (let i = 0; i < n; i++) {
        const t = i / rate, wob = vib ? 1 + 0.006 * vib * Math.sin(TAU * 6 * t) * Math.min(1, t / 0.15) : 1;
        ph += TAU * k * f * wob / rate;
        out[i] += a * Math.sin(ph);
      }
    }
    for (let i = 0; i < n; i++) { const t = i / rate; out[i] *= vel * 0.5 * (0.55 + 0.45 * Math.exp(-t / 0.05)) * Math.exp(-t / tau); }
    return ease(out, 0.002, 0.03, rate);
  },
  chipBass(f, vel, dur, rate) {
    const n = Math.floor(dur * rate), out = new Float32Array(n);
    for (let k = 1, sign = 1; k * f < 3000 && k <= 15; k += 2, sign = -sign) {
      const w = TAU * k * f / rate, a = sign * 8 / (Math.PI * Math.PI * k * k);
      for (let i = 0; i < n; i++) out[i] += a * Math.sin(w * i);
    }
    for (let i = 0; i < n; i++) out[i] *= vel * 0.9 * Math.exp(-i / (0.6 * rate));
    return ease(out, 0.004, 0.04, rate);
  },
  // A drum made from a falling tone, with no hiss in it.
  chipThump(f, vel, dur, rate) {
    const n = Math.floor(0.12 * rate), out = new Float32Array(n);
    let ph = 0;
    for (let i = 0; i < n; i++) { const t = i / rate; ph += TAU * (90 + 170 * Math.exp(-t / 0.025)) / rate; out[i] = vel * 0.8 * (Math.asin(Math.sin(ph)) * 2 / Math.PI) * Math.exp(-t / 0.05); }
    return ease(out, 0.002, 0.02, rate);
  },
  chipPad(f, vel, dur, rate) {
    const n = Math.floor(dur * rate), out = new Float32Array(n);
    for (const cents of [-6, 6]) for (let k = 1; k * f < 2200 && k <= 9; k += 2) {
      const w = TAU * k * f * Math.pow(2, cents / 1200) / rate, a = 1 / (k * k);
      for (let i = 0; i < n; i++) out[i] += a * Math.sin(w * i);
    }
    for (let i = 0; i < n; i++) out[i] *= vel * 0.3;
    return ease(out, 0.35, 0.8, rate);
  },

  // ---- bronze: bars, kettles and gongs ----
  bar(f, vel, dur, rate) {
    const k = Math.pow(400 / f, 0.3);
    return ease(modes(f, vel, dur, rate, [[1, 1, 2.0 * k, 0.12], [2.71, 0.2, 0.8 * k], [5.2, 0.07, 0.3]], { beat: 0.9 }), 0.002, 0.1, rate);
  },
  kettle(f, vel, dur, rate) {
    const k = Math.pow(500 / f, 0.3);
    return ease(modes(f, vel, dur, rate, [[1, 1, 1.3 * k, 0.2], [1.5, 0.12, 0.4 * k], [2.0, 0.3, 0.8 * k], [3.0, 0.08, 0.3]], { beat: 1.2 }), 0.002, 0.08, rate);
  },
  gong(f, vel, dur, rate) {
    return ease(modes(f, vel, dur, rate, [[1, 1, 4.5], [2.0, 0.55, 3.2], [2.98, 0.3, 2.2], [4.05, 0.14, 1.4], [5.4, 0.06, 0.8]], { beat: f < 90 ? 1.1 : 1.6, settle: 0.01, settleT: 0.2 }), 0.03, 0.5, rate);
  },

  // ---- a bamboo flute (shakuhachi): breath in the note, a scoop up to pitch, a slow vibrato ----
  shakuhachi(f, vel, dur, rate, rnd) {
    const parts = [1, 0.26, 0.13, 0.05], breath = 0.24, puff = 0.5, scoop = -70, scoopT = 0.14, fall = -45, fallT = 0.2, vib = 3.7, depth = 0.008, vibAt = 0.3, vibGrow = 0.6, trem = 0.14, swell = 0.22;
    const n = Math.floor(dur * rate), out = new Float32Array(n), A = Math.min(0.06, dur * 0.3), R = Math.min(0.45, dur * 0.45);
    const air = new Float32Array(n), lo = 1 - Math.exp(-TAU * f * 0.6 / rate), hi = 1 - Math.exp(-TAU * f * 2.6 / rate);
    let a = 0, b = 0, sum = 0;
    for (let i = 0; i < n; i++) { const x = rnd() * 2 - 1; a += hi * (x - a); b += lo * (a - b); air[i] = a - b; sum += air[i] * air[i]; }
    const airGain = 0.707 / Math.sqrt(sum / n || 1);
    let ph = 0;
    for (let i = 0; i < n; i++) {
      const t = i / rate, left = dur - t;
      const cents = scoop * Math.exp(-t / scoopT) + (left < fallT ? fall * (1 - left / fallT) ** 2 : 0);
      const v = t > vibAt ? Math.min(1, (t - vibAt) / vibGrow) : 0, lfo = Math.sin(TAU * vib * t);
      ph += TAU * f * Math.pow(2, cents / 1200) * (1 + depth * v * lfo) / rate;
      let env = t < A ? 0.5 - 0.5 * Math.cos(Math.PI * t / A) : 1;
      if (left < R) env *= 0.5 - 0.5 * Math.cos(Math.PI * left / R);
      env *= 1 - swell + swell * Math.sin(Math.PI * Math.min(1, t / dur));
      let tone = 0;
      for (let k = 0; k < parts.length; k++) tone += parts[k] * Math.sin((k + 1) * ph);
      out[i] = vel * 0.8 * env * (1 - trem * v * (0.5 + 0.5 * lfo)) * (tone + air[i] * airGain * (breath + puff * Math.exp(-t / 0.08)));
    }
    return out;
  },

  // ---- soft synthesizers ----
  synthPad(f, vel, dur, rate, rnd) {
    const n = Math.floor(dur * rate), out = new Float32Array(n);
    for (const cents of [-9, 0, 8]) for (let k = 1; k * f < 1800 && k <= 10; k++) {
      const w = TAU * k * f * Math.pow(2, cents / 1200) / rate, a = Math.pow(k, -1.7), ph = rnd() * TAU;
      for (let i = 0; i < n; i++) out[i] += a * Math.sin(w * i + ph);
    }
    for (let i = 0; i < n; i++) out[i] *= vel * 0.12 * (1 + 0.15 * Math.sin(TAU * 0.23 * i / rate));
    return ease(out, 0.7, 1.6, rate);
  },
  synthLead(f, vel, dur, rate) {
    const n = Math.floor(dur * rate), out = new Float32Array(n);
    let ph = 0;
    for (let i = 0; i < n; i++) {
      const t = i / rate; ph += TAU * f * (1 + 0.004 * Math.sin(TAU * 5 * t) * Math.min(1, t / 0.4)) / rate;
      out[i] = vel * 0.5 * (Math.sin(ph) + 0.22 * Math.sin(2 * ph) + 0.08 * Math.sin(3 * ph));
    }
    return ease(out, 0.07, 0.35, rate);
  },
  synthPluck(f, vel, dur, rate) {
    const n = Math.floor(dur * rate), out = new Float32Array(n);
    for (let k = 1; k * f < 3000 && k <= 8; k++) {
      const w = TAU * k * f / rate, d = Math.exp(-1 / (0.22 / k * rate));
      let e = 1 / (k * k);
      for (let i = 0; i < n; i++) { out[i] += e * Math.sin(w * i); e *= d; }
    }
    for (let i = 0; i < n; i++) out[i] *= vel * 0.6;
    return ease(out, 0.003, 0.05, rate);
  },
  synthSub(f, vel, dur, rate) {
    const n = Math.floor(dur * rate), out = new Float32Array(n), w = TAU * f / rate;
    for (let i = 0; i < n; i++) out[i] = vel * 0.7 * (Math.sin(w * i) + 0.25 * Math.sin(2 * w * i)) * Math.exp(-i / (0.9 * rate));
    return ease(out, 0.02, 0.15, rate);
  },

  // the app's own single instruments, for when a Score's lead is swapped for one of them
  epiano: (f, vel, dur, rate, rnd) => epiano(f, vel, dur, rate, rnd, 0.05),
  piano: (f, vel, dur, rate, rnd) => piano(f, vel, dur, rate, rnd, 0.05),
  flute: (f, vel, dur, rate, rnd) => flute(f, vel, dur, rate, rnd),
};

// Voices whose tone, and not only loudness, changes with strength. Every other voice is
// worked out once per pitch and length and turned up or down as it is played.
export const SHAPED = new Set(['epiano', 'piano', 'flute']);

// How loud each voice that can lead a Score is (the same notes at the same strength,
// measured over the first 0.6 seconds). Used to keep a swapped lead as loud as the
// one it replaces.
export const LOUD = { chip: 0.0355, bar: 0.1814, epiano: 0.1494, piano: 0.1571, flute: 0.2316, shakuhachi: 0.2315 };
