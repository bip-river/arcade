// Sounds, generated in code: no audio files to download or license.
//
// The aim is a quiet card room. Three rules keep it soft:
//   1. Nothing bright. Card sounds are low, muffled pats, and notes keep their
//      energy under about 2 kHz, below the band where harshness is heard.
//   2. Nothing sudden. Every sound eases in over a few milliseconds, so there
//      are no clicks.
//   3. A little room. Everything passes through a short, dark reverb, the way
//      a real table sounds in a furnished room.
// Notes come from one five-note scale, so whatever overlaps is in tune.
//
// Nothing here runs at import time, so game-rule modules stay testable in Node.

import { store } from './store.js';

// G major pentatonic from G3 to C6: thirteen steps, one per card rank.
const SCALE = [196.0, 220.0, 261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
export const pitch = i => SCALE[Math.max(0, Math.min(SCALE.length - 1, Math.round(i)))];

// Two instruments for the notes. Each part is [harmonic, loudness, how long it rings].
export const VOICES = {
  warm: { name: 'Warm', attack: 0.007, ring: 1, parts: [[1, 1, 1], [2, 0.3, 0.6], [3, 0.1, 0.42], [4, 0.035, 0.3]] },
  clear: { name: 'Clear', attack: 0.014, ring: 1.4, parts: [[1, 1, 1], [2, 0.1, 0.7]] },
};

const buffers = new WeakMap();
function assets(ac) {
  let a = buffers.get(ac);
  if (a) return a;
  const rate = ac.sampleRate;
  // one second of noise for the felt sounds
  const noise = ac.createBuffer(1, rate, rate);
  const n = noise.getChannelData(0);
  for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1;
  // the room: noise that dies away over about a second and grows darker as it fades
  const len = Math.floor(rate * 1.3), room = ac.createBuffer(2, len, rate), start = Math.floor(rate * 0.012);
  for (let ch = 0; ch < 2; ch++) {
    const d = room.getChannelData(ch);
    let low = 0;
    for (let i = start; i < len; i++) {
      const t = (i - start) / rate;
      const k = 0.12 + 0.4 * Math.exp(-t / 0.12);
      low += k * ((Math.random() * 2 - 1) * Math.exp(-t / 0.2) - low);
      d[i] = low;
    }
  }
  a = { noise, room };
  buffers.set(ac, a);
  return a;
}

// Gain that rises smoothly from silence, then dies away naturally.
function swell(ac, t, peak, attack, fade) {
  const g = ac.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(peak, t + attack);
  g.gain.setTargetAtTime(0, t + attack, fade);
  return g;
}

// A note. `ring` is roughly how many seconds it sounds.
function note(ac, out, t, f, vel, ring, voice) {
  for (const [harmonic, amp, life] of voice.parts) {
    const hz = f * harmonic;
    if (hz > 2600) continue;
    const fade = (ring * voice.ring * life) / 6;
    const o = ac.createOscillator();
    o.frequency.value = hz;
    const g = swell(ac, t, vel * amp, voice.attack, fade);
    o.connect(g); g.connect(out);
    o.start(t); o.stop(t + voice.attack + fade * 9);
  }
}

// A card or tile meeting felt: muffled noise with a little weight under it.
function pat(ac, out, t, vel, { f = 650, len = 0.05, attack = 0.005 } = {}, rnd = Math.random) {
  const src = ac.createBufferSource();
  src.buffer = assets(ac).noise;
  const band = ac.createBiquadFilter();
  band.type = 'bandpass'; band.frequency.value = f * (0.88 + rnd() * 0.24); band.Q.value = 0.6;
  const top = ac.createBiquadFilter();
  top.type = 'lowpass'; top.frequency.value = Math.min(1500, f * 2.4); top.Q.value = 0.5;
  const g = swell(ac, t, vel * 4.5, attack, len / 3.5);
  src.connect(band); band.connect(top); top.connect(g); g.connect(out);
  src.start(t, rnd() * 0.5); src.stop(t + attack + len * 2.5);

  // The weight under it sits around 300 Hz: low enough to be warm, high
  // enough for a phone's small speaker to reproduce.
  const o = ac.createOscillator();
  o.frequency.setValueAtTime(Math.min(340, f * 0.5), t);
  o.frequency.exponentialRampToValueAtTime(Math.min(250, f * 0.38), t + 0.07);
  const og = swell(ac, t, vel * 0.22, 0.005, 0.016);
  o.connect(og); og.connect(out);
  o.start(t); o.stop(t + 0.22);
}

// A soft brush of air, for cards sliding.
function brush(ac, out, t, vel, { from = 600, to = 900, attack = 0.03, len = 0.08 } = {}, rnd = Math.random) {
  const src = ac.createBufferSource();
  src.buffer = assets(ac).noise;
  const band = ac.createBiquadFilter();
  band.type = 'bandpass'; band.Q.value = 0.7;
  band.frequency.setValueAtTime(from, t);
  band.frequency.exponentialRampToValueAtTime(to, t + attack + len);
  const top = ac.createBiquadFilter();
  top.type = 'lowpass'; top.frequency.value = 1300; top.Q.value = 0.5;
  const g = swell(ac, t, vel * 1.25, attack, len / 4);
  src.connect(band); band.connect(top); top.connect(g); g.connect(out);
  src.start(t, rnd() * 0.5); src.stop(t + attack + len * 2.5);
}

// A small wooden piece set down.
function tock(ac, out, t, f, vel) {
  for (const [ratio, amp] of [[1, 1], [2.6, 0.22]]) {
    const o = ac.createOscillator();
    o.frequency.value = f * ratio;
    const g = swell(ac, t, vel * amp, 0.003, 0.013);
    o.connect(g); g.connect(out);
    o.start(t); o.stop(t + 0.15);
  }
}

// name -> (audio context, output, start time, options, random source, voice)
export const SOUNDS = {
  tap(ac, out, t) { tock(ac, out, t, 440, 0.15); },
  select(ac, out, t) { tock(ac, out, t, 587, 0.2); },
  card(ac, out, t, o, rnd) { pat(ac, out, t, 0.3, { f: 650, len: 0.055 }, rnd); },
  draw(ac, out, t, o, rnd) { pat(ac, out, t, 0.22, { f: 800, len: 0.045 }, rnd); },
  flip(ac, out, t, o, rnd) {
    pat(ac, out, t, 0.16, { f: 900, len: 0.035 }, rnd);
    pat(ac, out, t + 0.05, 0.19, { f: 700, len: 0.045 }, rnd);
  },
  deal(ac, out, t, o, rnd) {
    const n = Math.min(o.n || 8, 10);
    for (let i = 0; i < n; i++) pat(ac, out, t + i * 0.062, 0.1 + rnd() * 0.04, { f: 700, len: 0.045 }, rnd);
  },
  // A card going home: the pat, then a note that climbs with the card's rank.
  home(ac, out, t, o, rnd, v) {
    pat(ac, out, t, 0.15, { f: 650, len: 0.05 }, rnd);
    note(ac, out, t + 0.015, pitch((o.rank || 1) - 1), 0.17, 1.0, v);
  },
  // "Not that": two low, dull pats.
  invalid(ac, out, t, o, rnd) {
    pat(ac, out, t, 0.24, { f: 420, len: 0.07 }, rnd);
    pat(ac, out, t + 0.1, 0.18, { f: 370, len: 0.07 }, rnd);
  },
  undo(ac, out, t, o, rnd) { brush(ac, out, t, 0.55, { from: 480, to: 950, attack: 0.045, len: 0.07 }, rnd); },
  pair(ac, out, t, o, rnd, v) {
    note(ac, out, t, pitch(5), 0.13, 0.9, v);
    note(ac, out, t + 0.09, pitch(8), 0.14, 1.1, v);
  },
  single(ac, out, t, o, rnd, v) { note(ac, out, t, pitch(7), 0.17, 1.0, v); },
  // A run of plays without turning the stock: each step up the scale.
  chain(ac, out, t, o, rnd, v) { note(ac, out, t + 0.02, pitch(o.n || 0), 0.12, 0.7, v); },
  win(ac, out, t, o, rnd, v) {
    [2, 4, 5, 7, 9, 10].forEach((i, k) => note(ac, out, t + k * 0.11, pitch(i), 0.15, 1.4, v));
    for (const i of [2, 5, 9]) note(ac, out, t + 0.78, pitch(i), 0.1, 2.4, v);
  },
  over(ac, out, t, o, rnd, v) {
    note(ac, out, t, pitch(6), 0.14, 1.2, v);
    note(ac, out, t + 0.24, pitch(4), 0.14, 1.6, v);
  },

  // Mines
  dig(ac, out, t, o, rnd) {
    tock(ac, out, t, 520 * (0.94 + rnd() * 0.12), 0.22);
    pat(ac, out, t, 0.1, { f: 520, len: 0.04 }, rnd);
  },
  clear(ac, out, t, o, rnd) {
    [620, 550, 490, 440].forEach((f, i) => tock(ac, out, t + i * 0.038, f, 0.15));
    brush(ac, out, t, 0.3, { from: 800, to: 500, attack: 0.02, len: 0.12 }, rnd);
  },
  flag(ac, out, t, o, rnd, v) { note(ac, out, t, pitch(9), 0.13, 0.5, v); },
  unflag(ac, out, t, o, rnd, v) { note(ac, out, t, pitch(7), 0.11, 0.4, v); },
  // A mine: a deep, muffled thud rather than a bang.
  boom(ac, out, t, o, rnd) {
    pat(ac, out, t, 0.36, { f: 320, len: 0.24, attack: 0.008 }, rnd);
    const osc = ac.createOscillator();
    osc.frequency.setValueAtTime(110, t);
    osc.frequency.exponentialRampToValueAtTime(58, t + 0.3);
    const g = swell(ac, t, 0.2, 0.008, 0.09);
    osc.connect(g); g.connect(out);
    osc.start(t); osc.stop(t + 0.9);
  },

  // 2048
  slide(ac, out, t, o, rnd) { brush(ac, out, t, 0.45, { from: 620, to: 420, attack: 0.015, len: 0.07 }, rnd); },
  // values: the tiles made by this move, e.g. [8, 64]
  merge(ac, out, t, o, rnd, v) {
    (o.values || []).slice(0, 4).forEach((n, k) => note(ac, out, t + 0.05 + k * 0.045, pitch(Math.log2(n)), 0.14, 0.9, v));
  },
};

// The sounds by plain name, for the "listen to each sound" list.
export const CATALOG = [
  ['Card placed', 'card'],
  ['Card to a foundation, ace to king', 'home', 'ranks'],
  ['Stock turned', 'draw'],
  ['Card turned over', 'flip'],
  ['New deal', 'deal'],
  ['Move not allowed', 'invalid'],
  ['Undo', 'undo'],
  ['Pyramid: card selected', 'select'],
  ['Pyramid: pair removed', 'pair'],
  ['Golf: a run of plays', 'chain', 'run'],
  ['Game won', 'win'],
  ['No moves left', 'over'],
  ['Mines: dig', 'dig'],
  ['Mines: area opens', 'clear'],
  ['Mines: flag', 'flag'],
  ['Mines: mine', 'boom'],
  ['2048: tiles slide', 'slide'],
  ['2048: tiles join', 'merge', 'joins'],
  ['Menu button', 'tap'],
];

const LEVELS = { off: 0, quiet: 0.32, on: 0.8 };
const ORDER = ['on', 'quiet', 'off'];
export const LEVEL_NAMES = { on: 'On', quiet: 'Quiet', off: 'Off' };
const ROOM = 0.3;      // how much of the room is mixed in

let ctx = null;        // the live AudioContext, made on the first touch
let bus = null;        // sounds are written here
let master = null;
let stale = false;     // set when the app goes to the background
let level = null;
let voice = null;

function readLevel() {
  if (level == null) { const v = store.get('opt:sound', 'on'); level = v in LEVELS ? v : 'on'; }
  return level;
}
function readVoice() {
  if (voice == null) { const v = store.get('opt:voice', 'warm'); voice = v in VOICES ? v : 'warm'; }
  return voice;
}

// bus -> (dry + room) -> volume -> gentle limiter -> speakers
function chain(ac, volume, roomLevel = ROOM) {
  const input = ac.createGain();
  const out = ac.createGain();
  out.gain.value = volume;
  const room = ac.createConvolver();
  room.buffer = assets(ac).room;
  const wet = ac.createGain();
  wet.gain.value = roomLevel;
  const soften = ac.createBiquadFilter();
  soften.type = 'lowpass'; soften.frequency.value = 5200; soften.Q.value = 0.5;
  const limit = ac.createDynamicsCompressor();
  limit.threshold.value = -14; limit.ratio.value = 4; limit.attack.value = 0.004; limit.release.value = 0.15;
  input.connect(out);
  input.connect(room); room.connect(wet); wet.connect(out);
  out.connect(soften); soften.connect(limit); limit.connect(ac.destination);
  return { input, out };
}

function build() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  // "ambient" mixes with whatever the person is already listening to and
  // obeys the iPhone's silent switch. Only Safari has this setting.
  try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch { /* not supported */ }
  try {
    ctx = new AC({ latencyHint: 'interactive' });
    const c = chain(ctx, LEVELS[readLevel()]);
    bus = c.input; master = c.out;
  } catch { ctx = null; bus = null; master = null; }
}

export const sound = {
  get level() { return readLevel(); },
  get voice() { return readVoice(); },

  setLevel(v) {
    level = v in LEVELS ? v : 'on';
    store.set('opt:sound', level);
    if (master) master.gain.value = LEVELS[level];
  },

  setVoice(v) {
    voice = v in VOICES ? v : 'warm';
    store.set('opt:voice', voice);
  },

  // Browsers only start audio from inside a touch, click or key press, so this is
  // called from those. iOS can also leave a context silent after the app has been
  // in the background, so a fresh one is made the first time it is touched again.
  unlock() {
    if (readLevel() === 'off') return;
    if (ctx && stale) { try { ctx.close(); } catch { /* already closed */ } ctx = null; bus = null; master = null; }
    stale = false;
    if (!ctx) build();
    if (ctx && ctx.state !== 'running') { try { const p = ctx.resume(); if (p && p.catch) p.catch(() => {}); } catch { /* try again on the next touch */ } }
  },

  background() { if (ctx) stale = true; },

  play(name, opts) {
    if (!ctx || !bus || readLevel() === 'off' || (typeof document !== 'undefined' && document.hidden)) return;
    const make = SOUNDS[name];
    if (!make) return;
    try {
      make(ctx, bus, ctx.currentTime + 0.004 + ((opts && opts.delay) || 0), opts || {}, Math.random, VOICES[readVoice()]);
    } catch { /* a missed sound is not worth an error */ }
  },

  // Plays one catalog entry, with a short demonstration where a sound varies.
  demo(name, kind) {
    if (kind === 'ranks') [1, 4, 7, 10, 13].forEach((rank, i) => this.play('home', { rank, delay: i * 0.3 }));
    else if (kind === 'run') [2, 3, 4, 5, 6].forEach((n, i) => { this.play('card', { delay: i * 0.28 }); this.play('chain', { n, delay: i * 0.28 }); });
    else if (kind === 'joins') [[4], [16], [64, 256], [1024]].forEach((values, i) => this.play('merge', { values, delay: i * 0.4 }));
    else this.play(name);
  },

  get state() { return ctx ? ctx.state : 'not started'; },
};

// Renders one sound to samples without playing it. Used by the sound checks.
export async function render(name, opts = {}, seconds = 3, rate = 44100, voiceName = 'warm', roomLevel = ROOM) {
  const ac = new OfflineAudioContext(1, Math.ceil(seconds * rate), rate);
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  SOUNDS[name](ac, chain(ac, 1, roomLevel).input, 0.01, opts, rnd, VOICES[voiceName]);
  const buf = await ac.startRendering();
  return buf.getChannelData(0);
}
