// Bell carousel: the toy's own instruments (the family's Q7a), made here as plain arithmetic,
// and the band. Each bell note is worked out once and kept; the band is played live.
// Everything goes through one gain and a small room into the app's mixer (sound.toyOut()).

import { modes, knock, bowl, harp } from '../../core/instruments.js';

// The instruments a ring can play (an option; the bells keep their look).
//   handbell  a tuned handbell: a round note with its bright twelfth above, a long ring
//   musicbox  a music box's steel tine: a tick, then a sweet, short note
//   bowl      a struck bowl: soft, slow beating, a very long ring
//   celesta   felt hammers on steel bars: round and close, like a toy piano's cousin
export const INSTS = {
  handbell: { name: 'Handbell' },
  musicbox: { name: 'Music box' },
  bowl: { name: 'Bowl' },
  celesta: { name: 'Celesta' },
};
export const INST_IDS = Object.keys(INSTS);
// Loudness matched to the handbell: RMS over each note's first half second, C5 to C6.
const GAIN = { handbell: 1, musicbox: 1, bowl: 1.5, celesta: 0.92 };

export function note(inst, f, vel, dur, rate, ring = 1) {
  const k = Math.pow(523 / f, 0.35) * ring;
  let out;
  if (inst === 'musicbox') {
    out = modes(f, vel, dur, rate, [[1, 1, 1.25 * k, 0.25], [3.9, 0.16 * Math.min(1, 1200 / f), 0.22], [9.6, 0.04, 0.05]]);
    knock(out, vel * 0.07, 5200, 1.2, rate, Math.random);
  } else if (inst === 'bowl') {
    out = bowl(f, vel * 0.9, dur, rate);
  } else if (inst === 'celesta') {
    out = modes(f, vel, dur, rate, [[1, 1, 1.4 * k, 0.2], [2, 0.22, 0.5 * k], [3, 0.07, 0.22], [4.02, 0.035, 0.1]]);
    knock(out, vel * 0.05, 1800, 3, rate, Math.random);
  } else {
    // handbell: the hum is gone (a handbell's founder is its note), the twelfth sings over it
    out = modes(f, vel, dur, rate, [[1, 1, 2.3 * k, 0.12], [3.01, 0.3, 0.95 * k, 0.2], [2.0, 0.06, 1.2 * k], [4.2, 0.05, 0.3], [5.4, 0.035, 0.2]], { beat: 0.45 });
    knock(out, vel * 0.04, 2400, 2.5, rate, Math.random);
  }
  const fade = Math.min(out.length, Math.floor(0.15 * rate));          // the end eases out: no click
  for (let i = 0; i < fade; i++) out[out.length - 1 - i] *= i / fade;
  return out;
}

export class Voices {
  constructor(ac, out) {
    this.ac = ac;
    this.bus = ac.createGain(); this.bus.gain.value = 0.85; this.bus.connect(out);
    const n = Math.floor(ac.sampleRate * 3), ir = ac.createBuffer(2, n, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let seed = 17 + c; for (let i = 0; i < n; i++) { seed = (seed * 16807) % 2147483647; d[i] = (seed / 1073741823.5 - 1) * Math.pow(1 - i / n, 2.8); } }
    this.room = ac.createConvolver(); this.room.buffer = ir;
    this.wet = ac.createGain(); this.wet.gain.value = 0.3;
    this.wet.connect(this.room); this.room.connect(this.bus);
    this.notes = new Map();
  }
  buffer(midi, inst, ring) {
    const key = `${inst}:${midi}:${ring}`;
    let b = this.notes.get(key);
    if (!b) {
      if (this.notes.size > 80) this.notes.clear();
      const rate = this.ac.sampleRate, f = 440 * Math.pow(2, (midi - 69) / 12);
      const data = note(inst, f, 0.7, (inst === 'bowl' ? 5 : 3.6) * Math.max(1, ring), rate, ring);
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
  // A bell: `t` in the audio's time. A bell rung again while it still sounds is eased down
  // first, as a hand would damp it, so repeats never stack into a harsh pile.
  ring(midi, t, vel, { inst = 'handbell', ring = 1, room = 0.3, pan = 0 } = {}) {
    this.wet.gain.value = room;
    t = Math.max(t, this.ac.currentTime);
    const key = inst + midi, prev = this.live && this.live.get(key);
    if (prev) { try { prev.gain.cancelScheduledValues(t); prev.gain.setTargetAtTime(0, t, 0.06); } catch { /* gone already */ } }
    const src = this.ac.createBufferSource(); src.buffer = this.buffer(midi, inst, ring);
    const g = this.out(pan, 0.7); g.gain.value = vel * 1.4 * (GAIN[inst] || 1);
    src.connect(g); src.start(t);
    (this.live || (this.live = new Map())).set(key, g);
    src.onended = () => { if (this.live.get(key) === g) this.live.delete(key); };
  }
  // A marble dropping through an empty slot: a soft wooden tick, no note.
  tick(t, vel) {
    let b = this.notes.get('tick');
    if (!b) {
      const rate = this.ac.sampleRate, data = modes(1300, 0.6, 0.18, rate, [[1, 1, 0.025], [2.7, 0.4, 0.012]]);
      knock(data, 0.1, 3600, 1.5, rate, Math.random);
      const fade = Math.floor(0.02 * rate); for (let i = 0; i < fade; i++) data[data.length - 1 - i] *= i / fade;
      b = this.ac.createBuffer(1, data.length, rate); b.getChannelData(0).set(data); this.notes.set('tick', b);
    }
    const src = this.ac.createBufferSource(); src.buffer = b;
    const g = this.out(0, 0.2); g.gain.value = vel * 0.5;
    src.connect(g); src.start(Math.max(t, this.ac.currentTime));
  }
  // The band: a soft pad or bass held for `hold` seconds.
  tone(part, midi, t, vel, hold, level = 1) {
    const ac = this.ac, f = 440 * Math.pow(2, (midi - 69) / 12), pad = part === 'pad';
    t = Math.max(t, ac.currentTime);
    const a = pad ? 0.45 : 0.02, rel = pad ? 1.2 : 0.5, end = t + a + hold + rel * 4;
    const g = this.out(0, pad ? 0.9 : 0.25), lp = ac.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = Math.min(8000, f * (pad ? 3 : 4)); lp.Q.value = 0.3; lp.connect(g);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vel * 0.3 * level, t + a); g.gain.setTargetAtTime(0, t + a + hold, rel);
    for (const [r, amp, type] of pad ? [[1, 0.55, 'triangle'], [1.004, 0.45, 'triangle'], [2, 0.1, 'sine']] : [[1, 1, 'sine'], [2, 0.22, 'sine']]) {
      const o = ac.createOscillator(), og = ac.createGain();
      o.type = type; o.frequency.value = f * r; og.gain.value = amp;
      o.connect(og); og.connect(lp); o.start(t); o.stop(end);
    }
  }
  // The band's other voice: a soft harp, low, picking the chord.
  pluck(midi, t, vel, level = 1) {
    const key = 'harp' + midi;
    let b = this.notes.get(key);
    if (!b) {
      const rate = this.ac.sampleRate, data = harp(440 * Math.pow(2, (midi - 69) / 12), 0.6, 2.4, rate);
      b = this.ac.createBuffer(1, data.length, rate); b.getChannelData(0).set(data); this.notes.set(key, b);
    }
    const src = this.ac.createBufferSource(); src.buffer = b;
    const g = this.out(0, 0.5); g.gain.value = vel * 0.9 * level;
    src.connect(g); src.start(Math.max(t, this.ac.currentTime));
  }
}
