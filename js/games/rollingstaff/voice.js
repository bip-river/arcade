// Rolling staff, the sound: the toy's own bells and three more instruments, and a soft band.
// Every note is worked out once (core/instruments.js arithmetic) and kept. All of it goes
// through one bus and a small room into the app's mixer (sound.toyOut()).
//
// Jack's rule: notes that overlap must blend, with no clicks or cut-offs. So every note's end
// eases out, and a bell struck again while it still rings is damped gently first, as a hand
// would, instead of piling up.

import { modes, knock, harp } from '../../core/instruments.js';

export const INSTS = {
  bell: { name: 'Bell', reg: 0 },
  harp: { name: 'Harp', reg: 0 },
  marimba: { name: 'Marimba', reg: -12 },
  glass: { name: 'Glass', reg: 12 },
};
export const INST_IDS = Object.keys(INSTS);
const GAIN = { bell: 1, harp: 1.05, marimba: 1.1, glass: 1.2 };

export function bellBar(f, vel, dur, rate, ring = 1) {
  const k = Math.pow(440 / f, 0.35) * ring;
  return modes(f, vel, dur, rate, [[1, 1, 2.4 * k, 0.15], [2.76, 0.22 * Math.min(1, 900 / f), 0.5 * k], [5.4, 0.06, 0.18 * ring]], { beat: 0.35 });
}
export function noteSamples(inst, f, vel, dur, rate, ring = 1) {
  let out;
  if (inst === 'marimba') {
    const k = Math.pow(220 / f, 0.3);
    out = modes(f, vel, dur, rate, [[1, 1, 0.55 * k * ring], [3.93, 0.22 * Math.min(1, 700 / f), 0.11 * k], [9.2, 0.04, 0.035]]);
    knock(out, vel * 0.06, 1400, 4, rate, Math.random);
  } else if (inst === 'harp') out = harp(f, vel, dur, rate);
  else if (inst === 'glass') out = modes(f, vel * 0.8, dur, rate, [[1, 1, 1.9 * ring, 0.1], [2.0, 0.07, 0.9], [3.0, 0.025, 0.4]], { beat: 0.6 });
  else { out = bellBar(f, vel, dur, rate, ring); knock(out, vel * 0.05, 2600, 3, rate, Math.random); }
  const fade = Math.min(out.length, Math.floor(0.12 * rate));        // the end eases out: no click
  for (let i = 0; i < fade; i++) out[out.length - 1 - i] *= i / fade;
  return out;
}

export class Voices {
  constructor(ac, out) {
    this.ac = ac;
    this.bus = ac.createGain(); this.bus.gain.value = 0.9; this.bus.connect(out);
    const n = Math.floor(ac.sampleRate * 2.6), ir = ac.createBuffer(2, n, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let seed = 7 + c; for (let i = 0; i < n; i++) { seed = (seed * 16807) % 2147483647; d[i] = (seed / 1073741823.5 - 1) * Math.pow(1 - i / n, 2.8); } }
    this.room = ac.createConvolver(); this.room.buffer = ir;
    this.wet = ac.createGain(); this.wet.gain.value = 0.24;
    this.wet.connect(this.room); this.room.connect(this.bus);
    this.notes = new Map(); this.ringing = new Map();
  }
  buffer(midi, inst, ring) {
    const key = `${inst}:${midi}:${ring}`;
    let b = this.notes.get(key);
    if (!b) {
      if (this.notes.size > 120) this.notes.clear();
      const rate = this.ac.sampleRate, f = 440 * Math.pow(2, (midi - 69) / 12);
      const data = noteSamples(inst, f, 0.7, 3.2 * Math.max(1, ring), rate, ring);
      b = this.ac.createBuffer(1, data.length, rate); b.getChannelData(0).set(data);
      this.notes.set(key, b);
    }
    return b;
  }
  warm(midis, inst, ring) { for (const m of midis) this.buffer(m, inst, ring); }
  // A note at audio time t. pan -1..1.
  ring(midi, t, vel, pan, inst = 'bell', o = {}) {
    const ac = this.ac, ring = o.ring || 1;
    t = Math.max(t, ac.currentTime);
    this.wet.gain.value = o.room == null ? 0.24 : o.room;
    const src = ac.createBufferSource(); src.buffer = this.buffer(midi, inst, ring);
    const g = ac.createGain(), level = vel * 1.4 * (GAIN[inst] || 1);
    g.gain.setValueAtTime(level, t);
    let head = g;
    if (ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = pan; g.connect(p); head = p; }
    head.connect(this.bus);
    const s = ac.createGain(); s.gain.value = inst === 'marimba' ? 0.45 : 0.7; head.connect(s); s.connect(this.wet);
    src.connect(g); src.start(t);
    // the same bell, still ringing, is damped to a murmur as it's struck again
    const key = inst + midi, prev = this.ringing.get(key);
    if (prev && prev.end > t) { try { prev.g.gain.setTargetAtTime(prev.level * 0.25, t, 0.04); } catch { /* gone */ } }
    this.ringing.set(key, { g, level, end: t + src.buffer.duration });
  }
  // The band: a pad held through a chord, or a round bass note.
  tone(part, midi, t, vel, hold, level = 1) {
    const ac = this.ac, f = 440 * Math.pow(2, (midi - 69) / 12), pad = part === 'pad';
    t = Math.max(t, ac.currentTime);
    const a = pad ? 0.35 : 0.02, rel = pad ? 0.9 : 0.5, end = t + a + hold + rel * 4;
    const g = ac.createGain(), lp = ac.createBiquadFilter();
    g.connect(this.bus);
    if (pad) { const s = ac.createGain(); s.gain.value = 0.9; g.connect(s); s.connect(this.wet); }
    lp.type = 'lowpass'; lp.frequency.value = Math.min(6000, f * (pad ? 2.6 : 4)); lp.Q.value = 0.3; lp.connect(g);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vel * 0.28 * level, t + a); g.gain.setTargetAtTime(0, t + a + hold, rel);
    for (const [r, amp, type] of pad ? [[1, 0.55, 'triangle'], [1.004, 0.45, 'triangle'], [2, 0.08, 'sine']] : [[1, 1, 'sine'], [2, 0.2, 'sine']]) {
      const osc = ac.createOscillator(), og = ac.createGain();
      osc.type = type; osc.frequency.value = f * r; og.gain.value = amp;
      osc.connect(og); og.connect(lp); osc.start(t); osc.stop(end);
    }
  }
}
