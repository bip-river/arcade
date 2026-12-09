// The pond's own sounds that are not notes (Klondike, Jack's picks 2026-12-09): a drop of
// water for each tap, a soft swish under a swipe, the whirlpool's swell, a knock on a lily
// pad, a dragonfly's wings, a frog. All made here from pure tones and filtered noise, so
// nothing is recorded or bought. The notes that go with them are the music's own (sound.js,
// sound.water).
//
// Each takes the audio context, the water's bus (waterBus) and a time on the audio clock.
// Every sound starts from silence and dies away by itself, so two of them overlapping only
// blend, never click or cut each other off (Jack's rule for anything a touch plays).

const noises = new WeakMap();
function noise(ac) {
  let b = noises.get(ac);
  if (!b) {
    const n = Math.floor(ac.sampleRate * 2);
    b = ac.createBuffer(1, n, ac.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    noises.set(ac, b);
  }
  return b;
}
// From silence up to `peak` in `att` seconds, then dying away (a third of the way every `tau`).
function env(g, t, peak, att, tau) {
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(peak, t + att);
  g.gain.setTargetAtTime(0, t + att, tau);
}
function tone(ac, type, f, t, end, dest) {
  const o = ac.createOscillator();
  o.type = type; o.frequency.value = f;
  o.connect(dest); o.start(t); o.stop(end);
  return o;
}
function hiss(ac, t, len, type, f, q, dest, loop = false) {
  const s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noise(ac); s.loop = loop;
  fl.type = type; fl.frequency.value = f; fl.Q.value = q;
  g.gain.value = 0;
  s.connect(fl); fl.connect(g); g.connect(dest);
  s.start(t, Math.random()); if (!loop) s.stop(t + len + 0.05);
  return { s, f: fl, g };
}
// A short open-air space: water outdoors rings a little, not like a hall.
function space(ac, secs = 1.6) {
  const n = Math.floor(ac.sampleRate * secs), b = ac.createBuffer(2, n, ac.sampleRate);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 4); }
  return b;
}

// The water's own volume (the Water slider), and a little space around it.
export function waterBus(ac, dest) {
  const gain = ac.createGain(), dry = ac.createGain(), room = ac.createConvolver(), wet = ac.createGain();
  room.buffer = space(ac); wet.gain.value = 0.25;
  gain.connect(dry); dry.connect(dest);
  gain.connect(room); room.connect(wet); wet.connect(dest);
  return { ac, gain, in: gain };
}

// A drop: the tiny bubble a drop leaves rings upward in pitch (that rising "plink" is what
// makes it sound like water), with a little splash on top. `depth` 0 (shallow: by the bank
// or a pad, a light high drop) to 1 (the open middle: deeper and rounder).
export function drop(ac, bus, t, depth = 0.5, vel = 1) {
  const f0 = 1500 - depth * 1000 + Math.random() * 150, tau = 0.03 + depth * 0.03;
  const g = ac.createGain(); g.connect(bus.in); env(g, t, 0.5 * vel, 0.002, tau);
  const o = tone(ac, 'sine', f0, t, t + tau * 8 + 0.02, g);
  o.frequency.exponentialRampToValueAtTime(f0 * 1.9, t + tau * 2.5);
  const sp = hiss(ac, t, 0.06, 'highpass', 2400, 0.7, bus.in);
  env(sp.g, t, 0.07 * vel, 0.001, 0.012);
  // now and then a second, smaller bubble just after
  if (Math.random() < 0.5) {
    const t2 = t + 0.04 + Math.random() * 0.05, g2 = ac.createGain(); g2.connect(bus.in);
    env(g2, t2, 0.18 * vel, 0.002, tau * 0.7);
    const o2 = tone(ac, 'sine', f0 * 1.4, t2, t2 + tau * 6 + 0.02, g2);
    o2.frequency.exponentialRampToValueAtTime(f0 * 2.4, t2 + tau * 2);
  }
}

// A soft wooden knock: a finger on a lily pad.
export function knock(ac, bus, t, vel = 1) {
  const n = hiss(ac, t, 0.12, 'bandpass', 380, 3, bus.in);
  env(n.g, t, 0.5 * vel, 0.002, 0.03);
}

// The swish of a finger drawn through the water: louder and brighter the faster it goes.
export function swish(ac, bus) {
  const n = hiss(ac, ac.currentTime, 0, 'bandpass', 900, 0.8, bus.in, true);
  return {
    set(speed) {
      const t = ac.currentTime;
      n.g.gain.setTargetAtTime(Math.min(0.12, speed * 0.0001), t, 0.05);
      n.f.frequency.setTargetAtTime(600 + Math.min(1800, speed * 1.2), t, 0.08);
    },
    end() {
      n.g.gain.setTargetAtTime(0, ac.currentTime, 0.12);
      setTimeout(() => { try { n.s.stop(); } catch { /* stopped already */ } }, 1200);
    },
  };
}

// The whirlpool: a rush of water that rises with each loop, and under it soft tones of the
// chord, one more each loop (`add(hz)`). When the finger lifts it all settles away slowly.
export function whirl(ac, bus) {
  const t0 = ac.currentTime, n = hiss(ac, t0, 0, 'lowpass', 300, 6, bus.in, true);
  const pg = ac.createGain(); pg.gain.value = 0; pg.connect(bus.in);
  const oscs = [];
  return {
    set(loops) {
      const t = ac.currentTime, l = Math.min(5, loops);
      n.g.gain.setTargetAtTime(Math.min(0.12, 0.04 * l), t, 0.4);
      n.f.frequency.setTargetAtTime(300 + 260 * l, t, 0.6);
      pg.gain.setTargetAtTime(Math.min(0.05, 0.016 * l), t, 0.8);
    },
    add(hz) { if (oscs.length < 5) oscs.push(tone(ac, 'sine', hz, ac.currentTime, ac.currentTime + 120, pg)); },
    end() {
      const t = ac.currentTime;
      n.g.gain.setTargetAtTime(0, t, 1.6); n.f.frequency.setTargetAtTime(250, t, 1.6); pg.gain.setTargetAtTime(0, t + 0.3, 1.8);
      setTimeout(() => { try { n.s.stop(); for (const o of oscs) o.stop(); } catch { /* stopped already */ } }, 10000);
    },
  };
}

// A dragonfly's wings as it settles.
export function wings(ac, bus, t, vel = 1) {
  const n = hiss(ac, t, 0.6, 'bandpass', 220, 2, bus.in);
  for (let i = 0; i < 18; i++) {
    const a = t + i * 0.033;
    n.g.gain.setValueAtTime(0, a); n.g.gain.linearRampToValueAtTime(0.18 * vel * (1 - i / 18), a + 0.008); n.g.gain.linearRampToValueAtTime(0, a + 0.02);
  }
}

// A small frog, twice.
export function croak(ac, bus, t, vel = 1) {
  for (const d of [0, 0.32]) {
    const g = ac.createGain(), lp = ac.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 700; lp.connect(g); g.connect(bus.in);
    g.gain.setValueAtTime(0, t + d);
    for (let i = 0; i < 6; i++) { const a = t + d + i * 0.04; g.gain.linearRampToValueAtTime(0.2 * vel, a + 0.006); g.gain.linearRampToValueAtTime(0.02 * vel, a + 0.026); }
    g.gain.linearRampToValueAtTime(0, t + d + 0.27);
    tone(ac, 'sawtooth', 118 - d * 30, t + d, t + d + 0.3, lp);
  }
}
