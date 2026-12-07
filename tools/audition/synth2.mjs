// Nine more prototype instruments, for the second audition (December 2026):
// Native American-style flute, shakuhachi, harp played delicately, handpan (second
// version), mountain dulcimer, kalimba, koto, classical guitar, glass armonica.
//
// Plain arithmetic again, so whichever are chosen can run unchanged inside the app.
// These are sketches of each instrument's character built from first principles,
// not recordings of real instruments.
import { SR } from './synth.mjs';

const TAU = 2 * Math.PI;
let seed = 4242;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

export function ease(out, attack, release = 0.05) {
  const a = Math.floor(attack * SR), r = Math.floor(release * SR), n = out.length;
  for (let i = 0; i < a && i < n; i++) out[i] *= 0.5 - 0.5 * Math.cos(Math.PI * i / a);
  for (let i = 0; i < r && i < n; i++) out[n - 1 - i] *= i / r;
  return out;
}

// A short soft knock: hiss with its top taken off, dying away in a few thousandths of a second.
export function knock(out, level, hz, ms) {
  const k = 1 - Math.exp(-TAU * hz / SR), n = Math.min(out.length, Math.floor(ms * 6 * SR / 1000));
  let a = 0, b = 0;
  for (let i = 0; i < n; i++) {
    a += k * ((rnd() * 2 - 1) - a); b += k * (a - b);
    out[i] += level * 3 * b * Math.exp(-i / (ms * SR / 1000)) * Math.min(1, i / 30);
  }
}

// ---------- plucked strings ----------
// A string as the sum of its partials. Where it is plucked sets which partials sound
// (pick: 0.5 is the middle, mellow; near 0 is by the bridge, hollow and bright).
//   roll, cut  how quickly the partials fall away in strength
//   tau, damp  how long the note rings, and how much faster the high partials die
//   glide      the pitch starts this much sharp and settles (a hard-plucked or pressed string)
//   cents      more than one value makes a pair of strings a hair apart
//   fast       share of the sound that dies quickly, for a sharper "pluck then ring"
export function strung(f, vel, dur, o = {}) {
  const { pick = 0.2, roll = 1.2, cut = 8, tau = 2, damp = 0.35, stiff = 0.00004, top = 5000, glide = 0, glideT = 0.06, cents = [0], fast = 0, level = 1 } = o;
  const n = Math.floor(dur * SR), out = new Float32Array(n);
  const K = Math.max(1, Math.min(40, Math.floor(top / f)));
  const bright = cut * (0.55 + 0.9 * vel);
  const amps = [];
  let norm = 0;
  for (let k = 1; k <= K; k++) {
    const a = Math.sin(k * Math.PI * pick) / Math.pow(k, roll) * Math.exp(-(k - 1) / bright);
    amps.push(a); norm += Math.abs(a);
  }
  let g = null;
  if (glide) { g = new Float32Array(n); for (let i = 0; i < n; i++) g[i] = 1 + glide * Math.exp(-i / (glideT * SR)); }
  for (let k = 1; k <= K; k++) {
    const a = amps[k - 1] / norm;
    if (Math.abs(a) < 2e-4) continue;
    const fk = k * f * Math.sqrt(1 + stiff * k * k);
    const tk = tau * Math.pow(220 / f, 0.35) / (1 + damp * (k - 1));
    const dS = Math.exp(-1 / (tk * SR)), dF = Math.exp(-1 / (tk * 0.18 * SR));
    for (const c of cents) {
      const w = TAU * fk * Math.pow(2, c / 1200) / SR, amp = a * vel * level / cents.length;
      let eS = 1 - fast, eF = fast;
      if (g) {
        let ph = 0;
        for (let i = 0; i < n; i++) { ph += w * g[i]; out[i] += amp * (eS + eF) * Math.sin(ph); eS *= dS; eF *= dF; }
      } else {
        const cw = Math.cos(w), sw = Math.sin(w);
        let s = 0, co = 1;
        for (let i = 0; i < n; i++) { out[i] += amp * (eS + eF) * s; const s2 = s * cw + co * sw; co = co * cw - s * sw; s = s2; eS *= dS; eF *= dF; }
      }
    }
  }
  return out;
}

// Harp, played delicately: plucked near the middle of the string with the pad of the finger.
export function harp2(f, vel = 0.5, dur = 4) {
  return ease(strung(f, vel, dur, { pick: 0.42, roll: 1.7, cut: 4.5, tau: 3.4, damp: 0.3, top: 3600 }), 0.004, 0.08);
}

// Classical guitar: nylon string, a little "pluck then ring", and the body answering low down.
export function guitar(f, vel = 0.5, dur = 3) {
  const out = strung(f, vel, dur, { pick: 0.23, roll: 1.3, cut: 6.5, tau: 2.1, damp: 0.5, top: 4500, glide: 0.0012, glideT: 0.04, fast: 0.25 });
  const n = Math.min(out.length, Math.floor(0.6 * SR));
  for (const [hz, amp, t] of [[105, 0.10, 0.09], [208, 0.07, 0.07]]) {
    const w = TAU * hz / SR;
    for (let i = 0; i < n; i++) out[i] += vel * amp * Math.exp(-i / (t * SR)) * Math.sin(w * i);
  }
  return ease(out, 0.002, 0.06);
}

// Koto: plucked close to the bridge with a pick, so hollow and clear; the pitch starts
// a touch sharp and settles, and the first bite fades into a long quiet ring.
export function koto(f, vel = 0.5, dur = 3) {
  const out = strung(f, vel, dur, { pick: 0.11, roll: 1.3, cut: 5, tau: 2.0, damp: 0.33, top: 4500, glide: 0.007, glideT: 0.11, fast: 0.4 });
  knock(out, vel * 0.03, 1800, 4);
  return ease(out, 0.0015, 0.06);
}

// Mountain dulcimer: a pair of melody strings a hair apart, strummed across two quiet
// drone strings on D and A, which sound under every note.
export function dulcimer(f, vel = 0.5, dur = 3) {
  const n = Math.floor(dur * SR), out = new Float32Array(n);
  const lay = (data, at) => { const o = Math.floor(at * SR); for (let i = 0; i + o < n && i < data.length; i++) out[i + o] += data[i]; };
  const drone = { pick: 0.16, roll: 1.2, cut: 5, tau: 1.5, damp: 0.4, top: 3200 };
  lay(strung(146.83, vel, dur * 0.8, { ...drone, level: 0.2 }), 0);
  lay(strung(220.0, vel, dur * 0.8, { ...drone, level: 0.17 }), 0.012);
  lay(strung(f, vel, dur, { pick: 0.15, roll: 1.2, cut: 7, tau: 2.3, damp: 0.32, top: 4500, cents: [-3, 3], fast: 0.15 }), 0.024);
  return ease(out, 0.0015, 0.06);
}

// ---------- struck and plucked metal ----------
export function modes(f, vel, dur, parts, { settle = 0, settleT = 0.03, beat = 0 } = {}) {
  const n = Math.floor(dur * SR), out = new Float32Array(n);
  for (const [ratio, amp, life, quick = 0] of parts) {
    if (f * ratio > 5000) continue;
    for (const off of beat && ratio === 1 ? [-beat, beat] : [0]) {
      const d = Math.exp(-1 / (life * SR)), dq = Math.exp(-1 / (life * 0.15 * SR));
      let e = amp * vel * (1 - quick) / (off ? 2 : 1), eq = amp * vel * quick / (off ? 2 : 1), ph = 0;
      for (let i = 0; i < n; i++) {
        ph += TAU * (f * ratio + off) * (1 + settle * Math.exp(-i / (settleT * SR))) / SR;
        out[i] += (e + eq) * Math.sin(ph); e *= d; eq *= dq;
      }
    }
  }
  return out;
}

// Kalimba: a thumb-plucked steel tine on a small wooden box. A soft tick, then a warm round note.
export function kalimba(f, vel = 0.5, dur = 2) {
  const k = Math.pow(330 / f, 0.4);
  const out = modes(f, vel, dur, [[1, 1, 1.15 * k, 0.3], [2, 0.03, 0.4 * k], [6.27, 0.1 * Math.min(1, 660 / f), 0.06]]);
  knock(out, vel * 0.05, 900, 5);
  return ease(out, 0.003, 0.06);
}

// Handpan, second version: the note with its octave and twelfth, a slow breathing in
// the main tone, and the soft pat of the hand.
export function handpan2(f, vel = 0.5, dur = 3) {
  const k = Math.pow(330 / f, 0.3);
  const out = modes(f, vel * 0.75, dur, [[1, 1, 1.7 * k], [2, 0.5, 1.2 * k], [3, 0.28, 0.8 * k], [4.02, 0.05, 0.25 * k]], { settle: 0.004, beat: 0.25 });
  knock(out, vel * 0.05, 700, 9);
  return ease(out, 0.005, 0.08);
}

// ---------- breath ----------
// A blown pipe: a nearly pure tone with a few overtones, air noise around the pitch,
// a pitch that slides up into the note and droops at the end, and a slow vibrato.
function blown(f, vel, dur, o = {}) {
  const { parts = [1, 0.1, 0.07], breath = 0.12, puff = 0, scoop = -35, scoopT = 0.09, fall = -20, fallT = 0.12,
    vib = 4.3, depth = 0.005, vibAt = 0.25, vibGrow = 0.5, trem = 0.08, att = 0.08, rel = 0.4, swell = 0 } = o;
  const n = Math.floor(dur * SR), out = new Float32Array(n);
  const A = Math.min(att, dur * 0.3), R = Math.min(rel, dur * 0.45);
  // air: hiss kept to a band around the note
  const air = new Float32Array(n), lo = 1 - Math.exp(-TAU * f * 0.6 / SR), hi = 1 - Math.exp(-TAU * f * 2.6 / SR);
  let a = 0, b = 0, sum = 0;
  for (let i = 0; i < n; i++) { const x = rnd() * 2 - 1; a += hi * (x - a); b += lo * (a - b); air[i] = a - b; sum += air[i] * air[i]; }
  const airGain = 0.707 / Math.sqrt(sum / n || 1);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR, left = dur - t;
    const cents = scoop * Math.exp(-t / scoopT) + (left < fallT ? fall * (1 - left / fallT) ** 2 : 0);
    const v = t > vibAt ? Math.min(1, (t - vibAt) / vibGrow) : 0, lfo = Math.sin(TAU * vib * t);
    ph += TAU * f * Math.pow(2, cents / 1200) * (1 + depth * v * lfo) / SR;
    let env = t < A ? 0.5 - 0.5 * Math.cos(Math.PI * t / A) : 1;
    if (left < R) env *= 0.5 - 0.5 * Math.cos(Math.PI * left / R);
    if (swell) env *= 1 - swell + swell * Math.sin(Math.PI * Math.min(1, t / dur));
    let tone = 0;
    for (let k = 0; k < parts.length; k++) tone += parts[k] * Math.sin((k + 1) * ph);
    const wind = air[i] * airGain * (breath + puff * Math.exp(-t / 0.08));
    out[i] = vel * 0.8 * env * (1 - trem * v * (0.5 + 0.5 * lfo)) * (tone + wind);
  }
  return out;
}

// Native American-style flute: warm and breathy, sliding up into each note, with a slow vibrato.
export function naflute(f, vel = 0.5, dur = 1) {
  return blown(f, vel, dur, { parts: [1, 0.09, 0.07, 0.015], breath: 0.13, scoop: -35, scoopT: 0.09, fall: -22, fallT: 0.14, vib: 4.3, depth: 0.005, trem: 0.08, att: 0.085, rel: 0.4 });
}

// Shakuhachi: more air, a burst of breath at the start, a wider bend into the note,
// a swell through it and a slow, wide vibrato.
export function shakuhachi(f, vel = 0.5, dur = 1.1) {
  return blown(f, vel, dur, { parts: [1, 0.26, 0.13, 0.05], breath: 0.24, puff: 0.5, scoop: -70, scoopT: 0.14, fall: -45, fallT: 0.2, vib: 3.7, depth: 0.008, vibAt: 0.3, vibGrow: 0.6, trem: 0.14, att: 0.06, rel: 0.45, swell: 0.22 });
}

// Glass armonica: a wetted finger on a turning glass bowl. The note swells in slowly,
// shimmers a little while held, and rings on after the finger lifts.
export function glass(f, vel = 0.5, dur = 1.1) {
  const tail = 1.5, n = Math.floor((dur + tail) * SR), out = new Float32Array(n);
  const att = Math.min(0.22, dur * 0.45), slow = 1 - Math.exp(-TAU * 6 / SR);
  let wob = 0, p1 = 0, p2 = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const env = t < att ? 0.5 - 0.5 * Math.cos(Math.PI * t / att) : t < dur ? 1 : Math.exp(-(t - dur) / 0.42);
    wob += slow * ((rnd() * 2 - 1) - wob);
    p1 += TAU * (f - 0.35) / SR; p2 += TAU * (f + 0.35) / SR;
    let tone = 0.5 * Math.sin(p1) + 0.5 * Math.sin(p2);
    if (f * 2.32 < 4000) tone += 0.05 * Math.sin(2.32 * p1);
    if (f * 4.25 < 4000) tone += 0.012 * Math.sin(4.25 * p2);
    out[i] = vel * 0.8 * env * (1 + (t < dur ? 6 * wob : 0)) * tone;
  }
  return ease(out, 0.001, 0.25);
}
