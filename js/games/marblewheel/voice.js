// Marble wheel's own sound (Jack's family pick: each toy has its own instruments): the bells
// the marbles strike, the tick of a marble set in a hole, and a quiet band that follows. The
// notes are worked out once each and kept; everything goes through one gain, a gentle
// compressor (so a full chord of marbles never turns harsh) and a small room, into the
// app's mixer (sound.toyOut()).

import { modes, knock, bowl } from '../../core/instruments.js';
import { TUNE } from './wheel.js';

const fadeEnd = (out, rate, s = 0.12) => { const n = Math.min(out.length, Math.floor(s * rate)); for (let i = 0; i < n; i++) out[out.length - 1 - i] *= i / n; return out; };

// The three bell sounds, all struck by a marble.
//   handbell   a bronze hand bell: a round note and its twelfth above, a slow shimmer
//   musicbox   a steel comb's tine: bright and short, like a music box
//   bowl       a bronze bowl: long, soft and warm, gently beating
export const BELLS = {
  handbell: { name: 'Hand bells' },
  musicbox: { name: 'Music box' },
  bowl: { name: 'Bowls' },
};
export function bellSound(inst, f, vel, dur, rate, ring = 1) {
  let out;
  if (inst === 'musicbox') {
    const k = Math.pow(523 / f, 0.4) * ring;
    out = modes(f, vel, dur, rate, [[1, 1, 1.25 * k, 0.1], [2.0, 0.12, 0.5 * k], [3.0, 0.05, 0.25], [5.4, 0.035 * Math.min(1, 900 / f), 0.08]]);
    knock(out, vel * 0.05, 4200, 1.6, rate, Math.random);
  } else if (inst === 'bowl') {
    out = bowl(f, vel * 1.2, dur, rate);
    knock(out, vel * 0.035, 2200, 2.5, rate, Math.random);
  } else {
    const k = Math.pow(440 / f, 0.3) * ring;
    out = modes(f, vel, dur, rate, [[1, 1, 2.6 * k, 0.08], [2.0, 0.05, 1.1 * k], [3.0, 0.24 * Math.min(1, 1300 / f), 0.75 * k], [4.2, 0.05, 0.3], [5.95, 0.025, 0.14]], { beat: 0.28 });
    knock(out, vel * 0.045, 3000, 2.4, rate, Math.random);
  }
  return fadeEnd(out, rate);
}
// How loud each sounds against the hand bells (matched by ear-weighted level over the first half second).
const LEVEL = { handbell: 1, musicbox: 1.15, bowl: 0.85 };

export class Voice {
  constructor(ac, out) {
    this.ac = ac;
    this.comp = ac.createDynamicsCompressor ? ac.createDynamicsCompressor() : null;
    if (this.comp) { this.comp.threshold.value = -16; this.comp.knee.value = 12; this.comp.ratio.value = 3; this.comp.attack.value = 0.01; this.comp.release.value = 0.25; this.comp.connect(out); }
    this.bus = ac.createGain(); this.bus.gain.value = 0.8; this.bus.connect(this.comp || out);
    const n = Math.floor(ac.sampleRate * 2.6), ir = ac.createBuffer(2, n, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let seed = 23 + c; for (let i = 0; i < n; i++) { seed = (seed * 16807) % 2147483647; d[i] = (seed / 1073741823.5 - 1) * Math.pow(1 - i / n, 2.8); } }
    this.room = ac.createConvolver(); this.room.buffer = ir;
    this.wet = ac.createGain(); this.wet.gain.value = TUNE.room;
    this.wet.connect(this.room); this.room.connect(this.bus);
    this.notes = new Map();
  }
  buffer(midi, inst) {
    const key = `${inst}:${midi}:${TUNE.ring}`;
    let b = this.notes.get(key);
    if (!b) {
      if (this.notes.size > 80) this.notes.clear();
      const rate = this.ac.sampleRate, f = 440 * Math.pow(2, (midi - 69) / 12), dur = (inst === 'musicbox' ? 2.4 : inst === 'bowl' ? 5 : 3.6) * Math.max(1, TUNE.ring);
      const data = bellSound(inst, f, 0.7, dur, rate, TUNE.ring);
      b = this.ac.createBuffer(1, data.length, rate); b.getChannelData(0).set(data);
      this.notes.set(key, b);
    }
    return b;
  }
  warm(midis, inst) { for (const m of midis) this.buffer(m, inst); }
  out(pan, send) {
    let head = this.ac.createGain();
    const first = head;
    if (this.ac.createStereoPanner) { const p = this.ac.createStereoPanner(); p.pan.value = pan; head.connect(p); head = p; }
    head.connect(this.bus);
    const s = this.ac.createGain(); s.gain.value = send; head.connect(s); s.connect(this.wet);
    return first;
  }
  // A bell at audio time t.
  ring(midi, t, vel, pan, inst) {
    this.wet.gain.value = TUNE.room;
    const src = this.ac.createBufferSource(); src.buffer = this.buffer(midi, inst);
    const g = this.out(pan, 0.8); g.gain.value = vel * 1.4 * (LEVEL[inst] || 1);
    src.connect(g); src.start(Math.max(t, this.ac.currentTime));
  }
  // The small click of a marble set into its hole (or lifted out: a touch higher).
  tick(t, up = false) {
    const key = up ? 'tickUp' : 'tick';
    let b = this.notes.get(key);
    if (!b) {
      const rate = this.ac.sampleRate, data = modes(up ? 2400 : 1900, 0.5, 0.12, rate, [[1, 1, 0.018], [2.3, 0.4, 0.008]]);
      knock(data, 0.25, 5000, 1.2, rate, Math.random); fadeEnd(data, rate, 0.02);
      b = this.ac.createBuffer(1, data.length, rate); b.getChannelData(0).set(data); this.notes.set(key, b);
    }
    const src = this.ac.createBufferSource(); src.buffer = b;
    const g = this.out(0, 0.1); g.gain.value = 0.35;
    src.connect(g); src.start(Math.max(t, this.ac.currentTime));
  }
  // The band: a soft pad held through a chord, and a round bass on its first beat.
  tone(part, midi, t, vel, hold) {
    const ac = this.ac, f = 440 * Math.pow(2, (midi - 69) / 12), pad = part === 'pad';
    t = Math.max(t, ac.currentTime);
    const a = pad ? 0.35 : 0.02, rel = pad ? 0.9 : 0.5, end = t + a + hold + rel * 5;
    const g = this.out(0, pad ? 0.9 : 0.25), lp = ac.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = Math.min(6000, f * (pad ? 2.6 : 4)); lp.Q.value = 0.3; lp.connect(g);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vel * 0.24 * TUNE.bandLvl, t + a); g.gain.setTargetAtTime(0, t + a + hold, rel);
    for (const [r, amp, type] of pad ? [[1, 0.55, 'triangle'], [1.003, 0.45, 'triangle'], [2, 0.08, 'sine']] : [[1, 1, 'sine'], [2, 0.2, 'sine']]) {
      const o = ac.createOscillator(), og = ac.createGain();
      o.type = type; o.frequency.value = f * r; og.gain.value = amp;
      o.connect(og); og.connect(lp); o.start(t); o.stop(end);
    }
  }
}
