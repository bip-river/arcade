// Bead tube's sound: its own bells (each toy has its own instruments; Jack, 2026-12-11), a
// marble's small tick as it strikes, and a soft band (a pad and a round bass) that follows the
// beads. All of it goes through one gain and a small room into the app's mixer (sound.toyOut()).
// Every note eases out at its end, and notes overlap by ringing on, never by cutting each
// other off (Jack's rule for overlapping notes).

import { modes, knock } from '../../core/instruments.js';
import { TUNE } from './rules.js';

// The bells. Each is a struck tone worked out once per note.
//   glass    a struck crystal glass: a pure, sweet ring that shimmers a little (an octave up)
//   celesta  felt hammer on a steel plate over a wooden box: clear, quick, never smears
//   chimes   tubular chimes: a church-tower ring, bright overtones, long tail
export const INSTS = {
  glass: { name: 'Glass bells', reg: 12, gain: 1.15, send: 0.8,
    parts: k => [[1, 1, 1.9 * k, 0.12], [2.32, 0.07, 0.8 * k], [4.25, 0.025, 0.35]], beat: 0.45, tick: [5200, 0.035] },
  celesta: { name: 'Celesta', reg: 12, gain: 1.15, send: 0.6,
    parts: k => [[1, 1, 1.0 * k, 0.3], [2, 0.06, 0.5 * k], [4, 0.13, 0.22], [10, 0.025, 0.05]], beat: 0, tick: [2600, 0.05] },
  chimes: { name: 'Chimes', reg: 0, gain: 1.1, send: 0.9,
    parts: k => [[1, 0.55, 2.4 * k], [2.76, 0.55, 1.5 * k, 0.2], [5.40, 0.3, 0.7 * k, 0.3], [8.93, 0.12, 0.3]], beat: 0.3, tick: [3600, 0.06] },
};
export function bellNote(inst, f, vel, dur, rate, ring = 1, bright = 1) {
  const I = INSTS[inst] || INSTS.glass, k = Math.pow(440 / f, 0.3) * ring;
  const parts = I.parts(k).map(([r, a, life, q], i) => [r, i ? a * bright : a, life, q || 0]);
  const out = modes(f, vel, dur, rate, parts, { beat: I.beat });
  knock(out, vel * I.tick[1], I.tick[0], 3, rate, Math.random);
  const fade = Math.min(out.length, Math.floor(0.15 * rate));          // the last of the ring eases out
  for (let i = 0; i < fade; i++) out[out.length - 1 - i] *= i / fade;
  return out;
}

export class Voices {
  constructor(ac, out) {
    this.ac = ac;
    this.bus = ac.createGain(); this.bus.gain.value = 0.9; this.bus.connect(out);
    const n = Math.floor(ac.sampleRate * 2.6), ir = ac.createBuffer(2, n, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let seed = 23 + c; for (let i = 0; i < n; i++) { seed = (seed * 16807) % 2147483647; d[i] = (seed / 1073741823.5 - 1) * Math.pow(1 - i / n, 2.8); } }
    this.room = ac.createConvolver(); this.room.buffer = ir;
    this.wet = ac.createGain(); this.wet.gain.value = TUNE.room;
    this.wet.connect(this.room); this.room.connect(this.bus);
    this.notes = new Map();
  }
  buffer(midi, inst) {
    const key = `${inst}:${midi}:${TUNE.ring}:${TUNE.bright}`;
    let b = this.notes.get(key);
    if (!b) {
      if (this.notes.size > 80) this.notes.clear();
      const rate = this.ac.sampleRate, f = 440 * Math.pow(2, (midi - 69) / 12);
      const data = bellNote(inst, f, 0.7, 3.6 * Math.max(1, TUNE.ring), rate, TUNE.ring, TUNE.bright);
      b = this.ac.createBuffer(1, data.length, rate); b.getChannelData(0).set(data);
      this.notes.set(key, b);
    }
    return b;
  }
  out(pan, send) {
    let head = this.ac.createGain();
    const first = head;
    if (this.ac.createStereoPanner) { const p = this.ac.createStereoPanner(); p.pan.value = pan; head.connect(p); head = p; }
    head.connect(this.bus);
    const s = this.ac.createGain(); s.gain.value = send; head.connect(s); s.connect(this.wet);
    return first;
  }
  // A bell: `midi` before the instrument's own range is added.
  ring(midi, t, vel, pan, inst) {
    const I = INSTS[inst] || INSTS.glass;
    this.wet.gain.value = TUNE.room;
    const src = this.ac.createBufferSource(); src.buffer = this.buffer(midi + I.reg, inst);
    const g = this.out(pan, I.send); g.gain.value = vel * 1.4 * I.gain;
    src.connect(g); src.start(Math.max(t, this.ac.currentTime));
  }
  // The band: a soft pad, held, and a round bass, short.
  tone(part, midi, t, vel, hold) {
    const ac = this.ac, f = 440 * Math.pow(2, (midi - 69) / 12), pad = part === 'pad';
    t = Math.max(t, ac.currentTime);
    const a = pad ? 0.35 : 0.02, rel = pad ? 0.9 : 0.5, end = t + a + hold + rel * 5;
    const g = this.out(0, pad ? 0.9 : 0.25), lp = ac.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = Math.min(6000, f * (pad ? 2.6 : 4)); lp.Q.value = 0.3; lp.connect(g);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vel * 0.22 * TUNE.band, t + a); g.gain.setTargetAtTime(0, t + a + hold, rel);
    for (const [r, amp, type] of pad ? [[1, 0.55, 'triangle'], [1.003, 0.45, 'triangle'], [2, 0.08, 'sine']] : [[1, 1, 'sine'], [2, 0.18, 'sine']]) {
      const o = ac.createOscillator(), og = ac.createGain();
      o.type = type; o.frequency.value = f * r; og.gain.value = amp;
      o.connect(og); og.connect(lp); o.start(t); o.stop(end);
    }
  }
}
