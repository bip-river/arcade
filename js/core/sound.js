// Sounds, generated in code: no audio files to download or license.
// Two families: soft noise bursts for cards and felt, and a marimba-like
// note for anything that should feel like progress. Notes come from one
// five-note scale, so whatever plays together is in tune.
//
// Nothing here runs at import time, so game-rule modules stay testable in Node.

import { store } from './store.js';

// C major pentatonic, C4 to E6: thirteen steps, one per card rank.
const SCALE = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];
export const pitch = i => SCALE[Math.max(0, Math.min(SCALE.length - 1, Math.round(i)))];

const buffers = new WeakMap();
function noiseBuffer(ac) {
  let b = buffers.get(ac);
  if (!b) {
    b = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    buffers.set(ac, b);
  }
  return b;
}

function envelope(ac, t, peak, attack, decay) {
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  return g;
}

function tone(ac, out, t, { f, to = 0, type = 'sine', peak = 0.3, attack = 0.003, decay = 0.2 }) {
  const o = ac.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + attack + decay);
  const g = envelope(ac, t, peak, attack, decay);
  o.connect(g); g.connect(out);
  o.start(t); o.stop(t + attack + decay + 0.03);
}

function hiss(ac, out, t, { f = 2000, to = 0, q = 0.9, type = 'bandpass', peak = 0.3, attack = 0.002, decay = 0.05 }, rnd = Math.random) {
  const src = ac.createBufferSource();
  src.buffer = noiseBuffer(ac);
  const flt = ac.createBiquadFilter();
  flt.type = type;
  flt.frequency.setValueAtTime(f, t);
  if (to) flt.frequency.exponentialRampToValueAtTime(to, t + attack + decay);
  flt.Q.value = q;
  const g = envelope(ac, t, peak, attack, decay);
  src.connect(flt); flt.connect(g); g.connect(out);
  src.start(t, rnd() * 0.6);
  src.stop(t + attack + decay + 0.03);
}

// A struck wooden bar: the note, a quick overtone two octaves up, and the tap of the mallet.
function mallet(ac, out, t, f, vel = 0.34, ring = 0.5) {
  tone(ac, out, t, { f, peak: vel, decay: ring });
  tone(ac, out, t, { f: f * 4, peak: vel * 0.2, decay: ring * 0.2 });
  hiss(ac, out, t, { f: 2400, q: 0.7, peak: vel * 0.1, decay: 0.012 });
}

// A card landing on felt.
function cardTick(ac, out, t, vel, rnd) {
  const wobble = 0.9 + rnd() * 0.2;
  hiss(ac, out, t, { f: 2300 * wobble, to: 950, q: 0.8, peak: vel, decay: 0.07 }, rnd);
  tone(ac, out, t, { f: 150 * wobble, to: 90, peak: vel * 0.45, decay: 0.08 });
}

// name -> (audio context, output node, start time, options, random source)
export const SOUNDS = {
  tap(ac, out, t) {
    tone(ac, out, t, { f: 1050, peak: 0.1, decay: 0.022 });
    hiss(ac, out, t, { f: 3200, type: 'highpass', peak: 0.04, decay: 0.01 });
  },
  card(ac, out, t, o, rnd) { cardTick(ac, out, t, 0.42, rnd); },
  draw(ac, out, t, o, rnd) {
    hiss(ac, out, t, { f: 3100 * (0.92 + rnd() * 0.16), to: 1500, q: 0.9, peak: 0.4, decay: 0.05 }, rnd);
  },
  flip(ac, out, t, o, rnd) {
    hiss(ac, out, t, { f: 3000, type: 'highpass', peak: 0.2, decay: 0.014 }, rnd);
    hiss(ac, out, t + 0.03, { f: 2600, type: 'highpass', peak: 0.24, decay: 0.018 }, rnd);
  },
  deal(ac, out, t, o, rnd) {
    const n = o.n || 9;
    for (let i = 0; i < n; i++) cardTick(ac, out, t + i * 0.055, 0.2 + rnd() * 0.06, rnd);
  },
  // A card going home: the tick, then a note that climbs with the card's rank.
  home(ac, out, t, o, rnd) {
    cardTick(ac, out, t, 0.22, rnd);
    mallet(ac, out, t + 0.012, pitch((o.rank || 1) - 1), 0.28, 0.44);
  },
  invalid(ac, out, t) {
    tone(ac, out, t, { f: 132, to: 96, type: 'triangle', peak: 0.3, decay: 0.09 });
    hiss(ac, out, t, { f: 320, type: 'lowpass', peak: 0.14, decay: 0.04 });
  },
  undo(ac, out, t, o, rnd) {
    hiss(ac, out, t, { f: 1100, to: 2700, q: 1.1, peak: 0.46, attack: 0.05, decay: 0.05 }, rnd);
  },
  select(ac, out, t) { tone(ac, out, t, { f: 1240, peak: 0.14, decay: 0.03 }); },
  pair(ac, out, t) {
    mallet(ac, out, t, pitch(3), 0.26, 0.34);
    mallet(ac, out, t + 0.08, pitch(6), 0.28, 0.42);
  },
  single(ac, out, t) { mallet(ac, out, t, pitch(5), 0.3, 0.42); },
  // A run of plays without turning the stock: each step up the scale.
  chain(ac, out, t, o) { mallet(ac, out, t + 0.02, pitch(o.n || 0), 0.2, 0.32); },
  win(ac, out, t) {
    [5, 7, 8, 10, 12].forEach((i, k) => mallet(ac, out, t + k * 0.1, pitch(i), 0.22, 0.6));
    for (const i of [5, 8, 10]) mallet(ac, out, t + 0.62, pitch(i), 0.15, 1.3);
  },
  over(ac, out, t) {
    mallet(ac, out, t, pitch(2), 0.24, 0.5);
    mallet(ac, out, t + 0.19, pitch(0), 0.24, 0.8);
  },

  // Mines
  dig(ac, out, t, o, rnd) {
    hiss(ac, out, t, { f: 1800 * (0.9 + rnd() * 0.2), q: 1.2, peak: 0.6, decay: 0.035 }, rnd);
    tone(ac, out, t, { f: 220, to: 160, peak: 0.16, decay: 0.045 });
  },
  clear(ac, out, t, o, rnd) {
    for (let i = 0; i < 5; i++) hiss(ac, out, t + i * 0.026, { f: 2600 - i * 320, q: 1.2, peak: 0.5, decay: 0.03 }, rnd);
  },
  flag(ac, out, t) { mallet(ac, out, t, pitch(9), 0.24, 0.2); },
  unflag(ac, out, t) { mallet(ac, out, t, pitch(7), 0.2, 0.17); },
  boom(ac, out, t, o, rnd) {
    tone(ac, out, t, { f: 96, to: 42, peak: 0.46, attack: 0.004, decay: 0.42 });
    hiss(ac, out, t, { f: 420, type: 'lowpass', peak: 0.3, attack: 0.004, decay: 0.45 }, rnd);
  },

  // 2048
  slide(ac, out, t, o, rnd) {
    hiss(ac, out, t, { f: 900, to: 480, q: 0.8, peak: 0.55, attack: 0.012, decay: 0.09 }, rnd);
  },
  // values: the tiles made by this move, e.g. [8, 64]
  merge(ac, out, t, o) {
    (o.values || []).slice(0, 4).forEach((v, k) => mallet(ac, out, t + 0.05 + k * 0.035, pitch(Math.log2(v) - 2), 0.24, 0.42));
  },
};

const LEVELS = { off: 0, quiet: 0.32, on: 0.8 };
const ORDER = ['on', 'quiet', 'off'];
export const LEVEL_NAMES = { on: 'On', quiet: 'Quiet', off: 'Off' };

let ctx = null;        // the live AudioContext, made on the first touch
let master = null;
let stale = false;     // set when the app goes to the background
let level = null;

function readLevel() {
  if (level == null) { const v = store.get('opt:sound', 'on'); level = v in LEVELS ? v : 'on'; }
  return level;
}

function build() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  // "ambient" mixes with whatever the person is already listening to and
  // obeys the iPhone's silent switch. Only Safari has this setting.
  try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch { /* not supported */ }
  try {
    ctx = new AC({ latencyHint: 'interactive' });
    master = ctx.createGain();
    master.gain.value = LEVELS[readLevel()];
    const squash = ctx.createDynamicsCompressor();
    squash.threshold.value = -14; squash.ratio.value = 4; squash.attack.value = 0.003; squash.release.value = 0.12;
    master.connect(squash); squash.connect(ctx.destination);
  } catch { ctx = null; master = null; }
}

export const sound = {
  get level() { return readLevel(); },

  setLevel(v) {
    level = v in LEVELS ? v : 'on';
    store.set('opt:sound', level);
    if (master) master.gain.value = LEVELS[level];
  },

  // On -> Quiet -> Off -> On
  cycle() {
    this.setLevel(ORDER[(ORDER.indexOf(readLevel()) + 1) % ORDER.length]);
    return readLevel();
  },

  // Browsers only start audio from inside a touch, click or key press, so this is
  // called from those. iOS can also leave a context silent after the app has been
  // in the background, so a fresh one is made the first time it is touched again.
  unlock() {
    if (readLevel() === 'off') return;
    if (ctx && stale) { try { ctx.close(); } catch { /* already closed */ } ctx = null; master = null; }
    stale = false;
    if (!ctx) build();
    if (ctx && ctx.state !== 'running') { try { const p = ctx.resume(); if (p && p.catch) p.catch(() => {}); } catch { /* try again on the next touch */ } }
  },

  background() { if (ctx) stale = true; },

  play(name, opts) {
    if (!ctx || !master || readLevel() === 'off' || (typeof document !== 'undefined' && document.hidden)) return;
    const make = SOUNDS[name];
    if (!make) return;
    try { make(ctx, master, ctx.currentTime + 0.004 + ((opts && opts.delay) || 0), opts || {}, Math.random); } catch { /* a missed sound is not worth an error */ }
  },

  get state() { return ctx ? ctx.state : 'not started'; },
};

// Renders one sound to samples without playing it. Used by the sound checks.
export async function render(name, opts = {}, seconds = 2.2, rate = 44100) {
  const ac = new OfflineAudioContext(1, Math.ceil(seconds * rate), rate);
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  SOUNDS[name](ac, ac.destination, 0.01, opts, rnd);
  const buf = await ac.startRendering();
  return buf.getChannelData(0);
}
