// The instruments, as plain arithmetic. Each function works out the samples of
// one note; nothing here touches the browser, so the same sums run in the tests.
//
// Four instruments were chosen by ear from recorded samples. This is the code
// that made those samples, changed only to take the sample rate as an argument.

// D major pentatonic from A3 to D6: thirteen steps, one per card rank.
export const SCALE = [220.0, 246.94, 293.66, 329.63, 369.99, 440.0, 493.88, 587.33, 659.25, 739.99, 880.0, 987.77, 1174.66];

const TAU = 2 * Math.PI;

// Eases the start in, and the end out if asked, so nothing clicks.
function ease(out, rate, attack, release = 0) {
  const a = Math.floor(attack * rate), r = Math.floor(release * rate), n = out.length;
  for (let i = 0; i < a && i < n; i++) out[i] *= 0.5 - 0.5 * Math.cos(Math.PI * i / a);
  for (let i = 0; i < r && i < n; i++) out[n - 1 - i] *= i / r;
  return out;
}

// Soft piano: a felt-hammer tone. Harmonics fall away quickly, each string is
// doubled a hair out of tune, and the note has a quick bloom then a long tail.
export function piano(f, vel, dur, rate = 44100, rnd = Math.random, release = 0) {
  const n = Math.floor(dur * rate), out = new Float32Array(n);
  const stiff = 0.0003, top = Math.min(9, Math.floor(2800 / f));
  for (let k = 1; k <= top; k++) {
    const fk = k * f * Math.sqrt(1 + stiff * k * k);
    const amp = 0.5 * vel * Math.pow(k, -1.9) * Math.exp(-(k - 1) / (2.2 + 2.5 * vel));
    const tLong = 1.5 * Math.pow(220 / f, 0.4) / (1 + 0.4 * (k - 1)), tFast = tLong * 0.16;
    const dF = Math.exp(-1 / (tFast * rate)), dL = Math.exp(-1 / (tLong * rate));
    for (const cents of [-0.5, 0.6]) {
      const w = TAU * fk * Math.pow(2, cents / 1200) / rate, ph = rnd() * 0.5;
      // The sine is kept as a point turning round a circle: no sin() per sample.
      const cw = Math.cos(w), sw = Math.sin(w);
      let s = Math.sin(ph), c = Math.cos(ph), eF = 0.55 * amp, eL = 0.45 * amp;
      for (let i = 0; i < n; i++) {
        out[i] += (eF + eL) * s;
        const s2 = s * cw + c * sw; c = c * cw - s * sw; s = s2;
        eF *= dF; eL *= dL;
      }
    }
  }
  return ease(out, rate, 0.012, release);
}

// Electric piano: a struck tine. Bright for an instant, then round and bell-like.
export function epiano(f, vel, dur, rate = 44100, rnd = Math.random, release = 0) {
  const n = Math.floor(dur * rate), out = new Float32Array(n);
  const soft = Math.min(1, 440 / f), level = 0.5 * 0.9 * vel;
  const dI = Math.exp(-1 / (0.2 * rate)), dF = Math.exp(-1 / (0.35 * rate));
  const dL = Math.exp(-1 / (1.9 * Math.pow(220 / f, 0.3) * rate));
  for (const cents of [-1.2, 1.2]) {
    const w = TAU * f * Math.pow(2, cents / 1200) / rate;
    const cw = Math.cos(w), sw = Math.sin(w);
    let s = 0, c = 1, I = (0.3 + 1.3 * vel) * soft, eF = 0.5, eL = 0.5;
    for (let i = 0; i < n; i++) {
      out[i] += level * (eF + eL) * Math.sin(w * i + I * s);
      const s2 = s * cw + c * sw; c = c * cw - s * sw; s = s2;
      I *= dI; eF *= dF; eL *= dL;
    }
  }
  return ease(out, rate, 0.007, release);
}

// Singing bowl: a few slowly beating partials, struck softly, ringing long.
// Each part is a pure tone: its pitch, its strength, and how fast it dies away.
// The parts come in pairs a fraction of a hertz apart, and each pair beats slowly.
// A pair always starts nearly in step (within BOWL_STEP of a cycle), as a struck
// bowl does: started out of step it would cancel itself, and a short note would
// come out almost silent.
export function bowlParts(f, dur) {
  const base = 2.6 * Math.pow(330 / f, 0.3) * (dur / 6), parts = [];
  for (const [ratio, amp, life] of [[1, 1, 1], [2.71, 0.2, 0.4], [5.15, 0.04, 0.2]]) {
    const fk = f * ratio;
    if (fk > 3000) continue;
    for (const beat of [-0.33, 0.33]) parts.push({ hz: fk + beat * (0.6 + ratio * 0.4), amp: 0.5 * amp, tau: base * life });
  }
  return parts;
}
export const BOWL_ATTACK = 0.03, BOWL_RELEASE = 0.2, BOWL_STEP = 1 / 6;

// The app plays the bowl's parts live (see sound.js); this is the same note as samples.
export function bowl(f, vel, dur, rate = 44100, rnd = Math.random) {
  const n = Math.floor(dur * rate), out = new Float32Array(n);
  let ph = 0;
  bowlParts(f, dur).forEach((p, k) => {
    ph = k % 2 ? ph + (rnd() * 2 - 1) * BOWL_STEP * TAU : rnd() * TAU;
    const w = TAU * p.hz / rate, d = Math.exp(-1 / (p.tau * rate));
    const cw = Math.cos(w), sw = Math.sin(w);
    let s = Math.sin(ph), c = Math.cos(ph), e = p.amp * vel;
    for (let i = 0; i < n; i++) {
      out[i] += e * s;
      const s2 = s * cw + c * sw; c = c * cw - s * sw; s = s2;
      e *= d;
    }
  });
  return ease(out, rate, BOWL_ATTACK, BOWL_RELEASE);
}

// Flute: a soft breath of tone that swells in and fades, with a little vibrato.
export function flute(f, vel, dur, rate = 44100, rnd = Math.random) {
  const n = Math.floor(dur * rate), out = new Float32Array(n);
  const rel = Math.min(0.35, dur * 0.45), att = Math.min(0.07, dur * 0.25);
  // the breath: hiss with its top taken off, kept the same whatever the sample rate
  const smooth = 1 - Math.exp(-TAU * 585 / rate), hiss = Math.sqrt(rate / 44100);
  let ph = 0, air = 0;
  for (let i = 0; i < n; i++) {
    const t = i / rate;
    const vib = 1 + 0.0035 * Math.min(1, Math.max(0, (t - 0.2) / 0.3)) * Math.sin(TAU * 5 * t);
    ph += TAU * f * vib / rate;
    air += smooth * ((rnd() * 2 - 1) * hiss - air);
    let env = t < att ? 0.5 - 0.5 * Math.cos(Math.PI * t / att) : 1;
    const left = dur - t;
    if (left < rel) env *= 0.5 - 0.5 * Math.cos(Math.PI * left / rel);
    const s = Math.sin(ph), c = Math.cos(ph);
    // the note, its octave and the fifth above that
    out[i] = vel * 0.8 * env * (s + 0.16 * 2 * s * c + 0.05 * (3 * s - 4 * s * s * s) + 0.05 * air);
  }
  return out;
}

// A small hall (the Freeverb design): eight echoes that feed back and four that
// smear, on each side. This returns what the hall does to a single click, which
// the browser then applies to everything played. The delay lengths are written
// for 44,100 samples a second and stretched for other rates.
const ECHOES = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617], SMEARS = [556, 441, 341, 225];

export function hallImpulse({ room, damp, wet }, rate = 44100, longest = 4) {
  const k = rate / 44100, max = Math.floor(longest * rate), block = 4096;
  const d = Math.pow(damp, 1 / k), dark = 1 - Math.pow(0.7, 1 / k);
  const sides = [0, 23].map(spread => ({
    out: new Float32Array(max), low: 0,
    combs: ECHOES.map(len => new Float32Array(Math.round((len + spread) * k))),
    passes: SMEARS.map(len => new Float32Array(Math.round((len + spread) * k))),
    ci: new Int32Array(ECHOES.length), cs: new Float64Array(ECHOES.length), pi: new Int32Array(SMEARS.length),
  }));
  let n = 0;
  while (n < max) {
    const end = Math.min(max, n + block);
    let peak = 0;
    for (const S of sides) {
      const { out, combs, passes, ci, cs, pi } = S;
      let low = S.low;
      for (let i = n; i < end; i++) {
        const x = i === 0 ? 1 : 0;
        let y = 0;
        for (let c = 0; c < combs.length; c++) {
          const b = combs[c], j = ci[c], v = b[j];
          const s = cs[c] = v * (1 - d) + cs[c] * d;
          b[j] = x + s * room;
          ci[c] = j + 1 === b.length ? 0 : j + 1;
          y += v;
        }
        for (let a = 0; a < passes.length; a++) {
          const b = passes[a], j = pi[a], v = b[j];
          b[j] = y + v * 0.5;
          pi[a] = j + 1 === b.length ? 0 : j + 1;
          y = v - y;
        }
        low += dark * (y - low);               // a darker tail
        const o = out[i] = wet * 3 * low;
        if (o > peak) peak = o; else if (-o > peak) peak = -o;
      }
      S.low = low;
    }
    n = end;
    if (n > rate * 0.5 && peak < 2e-5) break;  // the tail has died away
  }
  return sides.map(S => S.out.subarray(0, n));
}
// How much of each note is sent into the hall.
export const HALL_SEND = 0.015;

// The four instruments on offer.
//   vel, len  how hard and how long this instrument plays a written note
//   gain      level, matched by measurement so all four are equally loud
//   hall      the room it is heard in
//   make      works out a note as samples; layers are the strengths it is worked
//             out at (a note's strength changes its tone a little, as well as its level)
//   shaped    the note's length changes its shape, so each length is worked out separately
//   parts     the note is a handful of pure tones, played live
export const INSTRUMENTS = {
  piano: {
    name: 'Soft piano', hint: 'Felt hammers', vel: 1, len: 1, gain: 0.73,
    hall: { room: 0.84, damp: 0.5, wet: 0.26 }, make: piano, layers: [0.4], fade: 0.05,
  },
  bowls: {
    name: 'Singing bowls', hint: 'A long, slow ring', vel: 0.9, len: 1.6, gain: 0.48,
    hall: { room: 0.9, damp: 0.4, wet: 0.32 }, parts: bowlParts,
  },
  epiano: {
    name: 'Electric piano', hint: 'Round and bell-like', vel: 1, len: 1, gain: 0.75,
    hall: { room: 0.84, damp: 0.5, wet: 0.26 }, make: epiano, layers: [0.28, 0.44], fade: 0.05,
  },
  flute: {
    name: 'Flute', hint: 'A soft breath', vel: 0.8, len: 0.34, gain: 0.52,
    hall: { room: 0.88, damp: 0.4, wet: 0.34 }, make: flute, shaped: true,
  },
};
export const DEFAULT_INSTRUMENT = 'piano';
