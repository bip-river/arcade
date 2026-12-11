// Bell drops, the first music toy (the Music toys family; Jack's pick, 2026-12-11). Lay
// bell bars across the room; marbles fall from the spout on the beat and ring every bar
// they hit. A shorter bar rings higher, as a real one does. The player builds the machine,
// and the marbles play it: a little different each time round.
//
// Jack's picks for the family (2026-12-11): no win and no score, only gentle ideas to try
// ("make a lullaby"); a band that follows, with a switch, on at first (his conductor rule:
// the player leads, the band covers); every note fits the mood; the last machine is kept as
// it was left, and favorites are kept with Keep; the toy has its own instrument (a struck
// bell bar, made here); a few moods, switched at any time. His sketch settings: Wistful, 72
// beats a minute, hits landing on the beat.
//
// The rules (geometry, physics, notes, ideas) come first, with nothing that touches the
// screen, so Node can test them; the sound and the screen are at the end.

import { el, clamp } from '../core/util.js';
import { store } from '../core/store.js';
import { sound } from '../core/sound.js';
import { haptics } from '../core/haptics.js';
import { modes, knock } from '../core/instruments.js';
import { guideHint } from '../guides/index.js';

// ---- the room: 400 wide, as tall as the screen allows; y counts down from the top ----
export const W = 400, TOP = 34, R = 5.5, G = 620, BOUNCE = 0.55, DEGREES = 10, BARS_MAX = 24, BALLS_MAX = 24;
export const MOODS = {
  bright: { name: 'Bright', scale: [0, 2, 4, 7, 9] },
  wistful: { name: 'Wistful', scale: [0, 3, 5, 7, 10] },
  celtic: { name: 'Celtic', scale: [0, 2, 5, 7, 9] },
};
export const MOOD_IDS = Object.keys(MOODS);
// Beats a minute; a marble falls each beat.
export const SPEEDS = { slow: { name: 'Slow', bpm: 56 }, walk: { name: 'Walk', bpm: 72 }, lively: { name: 'Lively', bpm: 96 } };
export const SPEED_IDS = Object.keys(SPEEDS);

// Step `i` of a mood's five-note scale, carrying on into the octaves, from D4.
export function pitchOf(i, mood, base = 62) {
  const s = MOODS[mood].scale, n = s.length, o = Math.floor(i / n);
  return base + 12 * o + s[((i % n) + n) % n];
}
// A bar's length by its note: 0 the lowest and longest, 9 the highest and shortest.
export const barLen = d => 170 - d * 13;
export const degreeFor = len => clamp(Math.round((170 - len) / 13), 0, DEGREES - 1);
// A bar from its middle, slant (radians) and note.
export function mkBar(cx, cy, ang, d) {
  const h = barLen(d) / 2, dx = Math.cos(ang) * h, dy = Math.sin(ang) * h;
  return { x1: cx - dx, y1: cy - dy, x2: cx + dx, y2: cy + dy, d };
}
// A bar laid by a drag from (x1, y1) toward (x2, y2): its length snaps to the nearest note.
export function laid(x1, y1, x2, y2) {
  const d = degreeFor(Math.hypot(x2 - x1, y2 - y1)), a = Math.atan2(y2 - y1, x2 - x1), L = barLen(d);
  return { x1, y1, x2: x1 + Math.cos(a) * L, y2: y1 + Math.sin(a) * L, d };
}
// The nearest point of a bar to (x, y), and how far it is.
export function near(b, x, y) {
  const vx = b.x2 - b.x1, vy = b.y2 - b.y1, l2 = vx * vx + vy * vy || 1;
  const t = clamp(((x - b.x1) * vx + (y - b.y1) * vy) / l2, 0, 1), qx = b.x1 + t * vx, qy = b.y1 + t * vy;
  return { d: Math.hypot(x - qx, y - qy), qx, qy };
}

// One frame of the marbles: they fall, bounce off the bars and leave the room. `hit(bar, ball,
// strength)` is told of each ring: strength 0 to 1, by how hard the marble struck. A marble
// sliding along a bar doesn't ring it again, nor one that struck it a moment ago.
export function step(world, dt, H, hit, clock = 0) {
  const n = 4, h = Math.min(dt, 0.05) / n;
  for (let s = 0; s < n; s++) for (const b of world.balls) {
    b.vy += G * h; b.x += b.vx * h; b.y += b.vy * h;
    world.bars.forEach((bar, i) => {
      const { d, qx, qy } = near(bar, b.x, b.y);
      if (d >= R || d === 0) return;
      const nx = (b.x - qx) / d, ny = (b.y - qy) / d, vn = b.vx * nx + b.vy * ny;
      if (vn < 0) {
        b.vx -= (1 + BOUNCE) * vn * nx; b.vy -= (1 + BOUNCE) * vn * ny;
        const last = b.hit[i] ?? -1;
        if (-vn > 45 && clock - last > 0.12) { b.hit[i] = clock; b.seq.push(i); hit(i, b, clamp(-vn / 420, 0.18, 1)); }
      }
      b.x = qx + nx * R; b.y = qy + ny * R;
    });
  }
  world.balls = world.balls.filter(b => b.y < H + 30 && b.x > -30 && b.x < W + 30);
}
export const drop = (x, rnd = Math.random) => ({ x: x + (rnd() - 0.5) * 2, y: TOP - 8, vx: (rnd() - 0.5) * 8, vy: 0, hit: {}, seq: [] });

// The band (Jack's conductor rule): it follows the bells. On each beat, if bells rang in the
// last two beats, a soft bass on the lowest of them; every other beat a soft chord on it.
// Silence when nothing rings: there is nothing to follow.
export function bandAt(recent, beat, mood) {
  if (!recent.length) return [];
  const root = Math.min(...recent) % 5;
  const out = [{ part: 'bass', midi: pitchOf(root, mood, 38), vel: beat % 2 ? 0.28 : 0.4 }];
  if (beat % 2 === 0) out.push({ part: 'pad', midi: pitchOf(root, mood, 50), vel: 0.2 }, { part: 'pad', midi: pitchOf(root + 2, mood, 50), vel: 0.15 });
  return out;
}

// Gentle ideas to try (Jack's "b": prompts, never a score). Each is checked as bells ring:
//   log   the rings of the last 10 seconds, [{ bar, d, t }]; ball, the marble that just rang
//   play  { mood, speed, moved: the spout has been moved, bars }
export const IDEAS = [
  { text: 'Lay a bar under the spout and let a marble ring it.', met: ({ log }) => log.length > 0 },
  { text: 'Make one marble ring three different bells.', met: ({ ball }) => !!ball && new Set(ball.seq).size >= 3 },
  { text: 'Ring a high bell and a low bell together.', met: ({ log, now }) => { const r = log.filter(e => now - e.t < 2); return r.some(e => e.d >= 7) && r.some(e => e.d <= 2); } },
  { text: 'Make a falling tune: three bells in a row, each lower than the last.', met: ({ ball, bars }) => !!ball && falling(ball.seq.map(i => bars[i] && bars[i].d)) },
  { text: 'Drag the spout along the top to start a new path.', met: ({ moved, log }) => moved && log.length > 0 },
  { text: 'Make a lullaby: Slow speed, Bright mood, four bells.', met: ({ log, now, speed, mood }) => speed === 'slow' && mood === 'bright' && new Set(log.filter(e => now - e.t < 8).map(e => e.bar)).size >= 4 },
  { text: 'Fill the room: six bells ringing.', met: ({ log, now }) => new Set(log.filter(e => now - e.t < 8).map(e => e.bar)).size >= 6 },
];
export function falling(ds) {
  let run = 1;
  for (let i = 1; i < ds.length; i++) { if (ds[i] != null && ds[i - 1] != null && ds[i] < ds[i - 1]) { if (++run >= 3) return true; } else run = 1; }
  return false;
}

// Machines to start from.
export const MACHINES = [
  { name: 'First cascade', mood: 'wistful', speed: 'walk', spout: 200,
    bars: [[205, 82, 0.3, 7], [265, 142, -0.35, 5], [190, 197, 0.3, 3], [270, 247, -0.3, 1], [110, 152, -0.2, 8]] },
  { name: 'Zigzag', mood: 'celtic', speed: 'walk', spout: 200,
    bars: [[228, 110, 0.35, 9], [170, 190, -0.35, 7], [230, 270, 0.35, 5], [168, 350, -0.35, 3], [232, 430, 0.35, 1]] },
  { name: 'Wide steps', mood: 'bright', speed: 'slow', spout: 200,
    bars: [[200, 110, 0.1, 9], [125, 200, -0.3, 6], [280, 200, 0.3, 6], [90, 300, -0.2, 3], [312, 300, 0.2, 3], [200, 395, 0, 0]] },
];
export const machineBars = m => m.bars.map(a => mkBar(...a));

// A machine as saved (the one on screen, and each kept one).
export function machine(bars, spout, mood, speed, name = '') {
  return { v: 1, bars: bars.map(b => [b.x1, b.y1, b.x2, b.y2, b.d].map(n => Math.round(n * 10) / 10)), spout: Math.round(spout), mood, speed, name };
}
export const validMachine = m => !!m && m.v === 1 && Array.isArray(m.bars) && m.bars.every(b => Array.isArray(b) && b.length === 5 && b.every(Number.isFinite)) && MOODS[m.mood] && SPEEDS[m.speed] && Number.isFinite(m.spout);
export const barsOf = m => m.bars.map(([x1, y1, x2, y2, d]) => ({ x1, y1, x2, y2, d: clamp(Math.round(d), 0, DEGREES - 1) }));
const same = (a, b) => JSON.stringify(a.bars) === JSON.stringify(b.bars) && a.mood === b.mood;

// ---- the sound: the toy's own instrument ------------------------------------------
// A bell bar struck by a marble: a round main tone that shimmers a little, a high partial
// that fades fast, and the marble's small tick. Worked out once per note. The band is a
// soft pad and a round bass made here. All of it goes through one gain and a small room,
// into the app's mixer (sound.toyOut()).
export function bellBar(f, vel, dur, rate) {
  const k = Math.pow(440 / f, 0.35);
  const out = modes(f, vel, dur, rate, [[1, 1, 2.4 * k, 0.15], [2.76, 0.22 * Math.min(1, 900 / f), 0.5 * k], [5.4, 0.06, 0.18]], { beat: 0.35 });
  knock(out, vel * 0.05, 2600, 3, rate, Math.random);
  const fade = Math.min(out.length, Math.floor(0.12 * rate));          // the last of the ring eases out: no click
  for (let i = 0; i < fade; i++) out[out.length - 1 - i] *= i / fade;
  return out;
}
class Voices {
  constructor(ac, out) {
    this.ac = ac;
    this.bus = ac.createGain(); this.bus.gain.value = 0.9; this.bus.connect(out);
    const n = Math.floor(ac.sampleRate * 2.8), ir = ac.createBuffer(2, n, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let seed = 11 + c; for (let i = 0; i < n; i++) { seed = (seed * 16807) % 2147483647; d[i] = (seed / 1073741823.5 - 1) * Math.pow(1 - i / n, 2.6); } }
    this.room = ac.createConvolver(); this.room.buffer = ir;
    this.wet = ac.createGain(); this.wet.gain.value = 0.26;
    this.wet.connect(this.room); this.room.connect(this.bus);
    this.notes = new Map();
  }
  buffer(midi) {
    let b = this.notes.get(midi);
    if (!b) {
      const rate = this.ac.sampleRate, data = bellBar(440 * Math.pow(2, (midi - 69) / 12), 0.7, 3.4, rate);
      b = this.ac.createBuffer(1, data.length, rate); b.getChannelData(0).set(data);
      this.notes.set(midi, b);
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
  ring(midi, t, vel, pan = 0) {
    const src = this.ac.createBufferSource(); src.buffer = this.buffer(midi);
    const g = this.out(pan, 0.75); g.gain.value = vel * 1.5;
    src.connect(g); src.start(Math.max(t, this.ac.currentTime));
  }
  tone(part, midi, t, vel, hold) {
    const ac = this.ac, f = 440 * Math.pow(2, (midi - 69) / 12), pad = part === 'pad';
    t = Math.max(t, ac.currentTime);
    const a = pad ? 0.5 : 0.02, rel = pad ? 1.4 : 0.6, end = t + a + hold + rel * 4;
    const g = this.out(0, pad ? 1 : 0.3), lp = ac.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = Math.min(8000, f * (pad ? 3 : 4)); lp.Q.value = 0.3; lp.connect(g);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vel * 0.3, t + a); g.gain.setTargetAtTime(0, t + a + hold, rel);
    for (const [r, amp, type] of pad ? [[1, 0.55, 'triangle'], [1.004, 0.45, 'triangle'], [2, 0.1, 'sine']] : [[1, 1, 'sine'], [2, 0.22, 'sine']]) {
      const o = ac.createOscillator(), og = ac.createGain();
      o.type = type; o.frequency.value = f * r; og.gain.value = amp;
      o.connect(og); og.connect(lp); o.start(t); o.stop(end);
    }
  }
}

// ---- the screen ---------------------------------------------------------------------
const clock = () => performance.now() / 1000;
const SLOT_MAX = 4;          // at most this many bells to a sixteenth note; past that a ring is let go

export default class BellDrops {
  constructor({ stage, shell }) {
    this.stage = stage; this.shell = shell; this.dead = false;
    this.wrap = el('div', { class: 'bd' });
    this.cv = el('canvas', { class: 'bd-cv', 'aria-label': 'The bell room. Drag to lay a bell bar; marbles fall from the spout and ring the bars they hit.' });
    this.idea = el('button', { class: 'bd-idea', type: 'button', hidden: true });
    this.idea.addEventListener('click', () => this.nextIdea(true));
    this.wrap.append(this.cv, this.idea);
    stage.append(this.wrap);
    this.balls = []; this.hist = []; this.log = []; this.glow = new Map(); this.slots = new Map();
    this.playing = false; this.moved = false;
    this.cv.addEventListener('pointerdown', e => this.down(e));
    this.cv.addEventListener('pointermove', e => this.move(e));
    this.cv.addEventListener('pointerup', e => this.up(e));
    this.cv.addEventListener('pointercancel', () => { this.drag = null; this.draw(); });
    this.wrap.addEventListener('touchstart', e => haptics.hold(e), { passive: false });
    this.ro = new ResizeObserver(() => this.draw());
    this.ro.observe(this.stage);
    this.onHide = () => { if (document.hidden) this.stop(); };
    document.addEventListener('visibilitychange', this.onHide);
  }

  get rules() {
    return 'Bells: Drag anywhere to lay a bell bar. A shorter bar rings higher; you hear its note as you drag. Tap a bar to take it away.\nMarbles: Tap Play and a marble falls from the spout on every beat. Each bar it strikes rings, on the beat.\nSpout: Drag the spout along the top to start a new path.\nBand: A quiet band follows the bells you ring. Turn it off in the menu.\n\nThere is nothing to win. Ideas at the top suggest things to try; tap one to see another. Keep saves a machine you like, and Machines opens it again, or one to start from.';
  }

  start() {
    this.shell.tools([
      { id: 'play', label: 'Play', primary: true, onTap: () => this.toggle() },
      { id: 'undo', label: 'Undo', onTap: () => this.undo() },
      { id: 'keep', label: 'Keep', onTap: () => this.keep() },
      { id: 'machines', label: 'Machines', onTap: () => this.machines() },
    ]);
    this.band = store.get('belldrops:band', true) !== false;
    this.ideasOn = store.get('belldrops:ideas', true) !== false;
    this.ideaAt = clamp(store.get('belldrops:idea', 0) | 0, 0, IDEAS.length);
    const saved = store.get('save:belldrops');
    this.open(validMachine(saved) ? saved : this.starter(MACHINES[0]));
    this.showIdea();
    this.loop();
  }

  destroy() {
    this.dead = true;
    this.stop();
    this.save();
    this.ro.disconnect();
    document.removeEventListener('visibilitychange', this.onHide);
    clearTimeout(this.ideaTimer);
    this.wrap.remove();
  }

  starter(m) { return machine(machineBars(m), m.spout, m.mood, m.speed, m.name); }
  open(m) {
    this.bars = barsOf(m); this.spout = clamp(m.spout, 14, W - 14); this.mood = m.mood; this.speed = m.speed; this.name = m.name || '';
    this.balls = []; this.hist = []; this.glow.clear();
    this.refresh(); this.draw(); this.save();
  }
  current() { return machine(this.bars, this.spout, this.mood, this.speed, this.name); }
  save() { store.set('save:belldrops', this.current()); }
  pause() { this.save(); }

  refresh() {
    this.shell.status([['Mood', MOODS[this.mood].name], ['Speed', SPEEDS[this.speed].name], ['Bells', String(this.bars.length)]]);
    this.shell.tool('play', { label: this.playing ? 'Stop' : 'Play' });
    this.shell.tool('undo', { disabled: !this.hist.length });
    const k = this.keptIndex() >= 0;
    this.shell.tool('keep', { label: k ? 'Unkeep' : 'Keep', disabled: !this.bars.length && !k });
  }

  // ---- sound and time ----
  out() {
    const o = sound.toyOut();
    if (!o) return null;
    if (!this.v || this.v.ac !== o.ac) this.v = new Voices(o.ac, o.out);
    return o;
  }
  beat() { return 60 / SPEEDS[this.speed].bpm; }
  // Plays bell `d` at clock time `t` (this page's clock), turned into the audio's time.
  ring(d, t, vel, x) {
    const o = this.out();
    if (!o) return;
    this.v.ring(pitchOf(d, this.mood), o.ac.currentTime + Math.max(0, t - clock()) + 0.005, vel, (x / W - 0.5) * 0.8);
  }
  toggle() { if (this.playing) this.stop(); else this.play(); }
  play() {
    sound.unlock();
    if (!this.out() && !sound.volume) this.shell.toast('The volume is off. Turn it up in the menu.');
    this.playing = true; this.t0 = clock() + 0.1; this.nextDrop = this.t0; this.nextBeat = this.t0; this.beatN = 0;
    if (this.v) for (let d = 0; d < DEGREES; d++) this.v.buffer(pitchOf(d, this.mood));
    this.refresh();
  }
  stop() {
    if (!this.playing) return;
    this.playing = false;
    if (!this.dead) { this.refresh(); this.save(); }
  }
  // When a ring sounds: on the next sixteenth note (Jack's "hits on the beat"), at most
  // SLOT_MAX to a sixteenth. Null when that one is full.
  slot(now) {
    const s16 = this.beat() / 4, k = Math.ceil((now - this.t0) / s16 - 0.02), n = this.slots.get(k) || 0;
    if (n >= SLOT_MAX) return null;
    this.slots.set(k, n + 1);
    if (this.slots.size > 64) this.slots.delete(this.slots.keys().next().value);
    return this.t0 + k * s16;
  }

  loop() {
    if (this.dead) return;
    const now = clock(), dt = Math.min(0.05, now - (this.last || now));
    this.last = now;
    if (this.playing) {
      if (now >= this.nextDrop) {
        if (this.balls.length < BALLS_MAX) this.balls.push(drop(this.spout));
        this.nextDrop += this.beat(); if (this.nextDrop < now) this.nextDrop = now + this.beat();
      }
      // the band, a little ahead of each beat
      if (now >= this.nextBeat - 0.1) {
        const t = this.nextBeat, recent = this.log.filter(e => t - e.t < this.beat() * 2).map(e => e.d), o = this.band ? this.out() : null;
        if (o) for (const b of bandAt(recent, this.beatN, this.mood)) this.v.tone(b.part, b.midi, o.ac.currentTime + Math.max(0, t - now), b.vel, b.part === 'pad' ? this.beat() * 1.6 : 0.1);
        this.beatN++; this.nextBeat += this.beat(); if (this.nextBeat < now) this.nextBeat = now + this.beat();
      }
      if (this.balls.length) sound.toyOut();         // keeps the audio awake while marbles fall
    }
    if (this.balls.length) step(this, dt, this.H || 600, (i, ball, v) => this.struck(i, ball, v, now), now);
    for (const [i, g] of this.glow) { const left = g - dt * 2.2; if (left <= 0) this.glow.delete(i); else this.glow.set(i, left); }
    this.draw();
    requestAnimationFrame(() => this.loop());
  }
  struck(i, ball, vel, now) {
    const bar = this.bars[i];
    if (!bar) return;
    const t = this.playing ? this.slot(now) : now;
    if (t == null) return;
    this.ring(bar.d, t, vel, (bar.x1 + bar.x2) / 2);
    setTimeout(() => { if (!this.dead) this.glow.set(i, 1); }, Math.max(0, (t - now) * 1000));
    this.log.push({ bar: i, d: bar.d, t });
    this.log = this.log.filter(e => now - e.t < 10);
    this.checkIdea(ball, now);
  }

  // ---- ideas ----
  showIdea() {
    const on = this.ideasOn && this.ideaAt < IDEAS.length;
    this.idea.hidden = !on;
    if (on) { this.idea.textContent = IDEAS[this.ideaAt].text; this.idea.classList.remove('met'); this.idea.setAttribute('aria-label', `Idea: ${IDEAS[this.ideaAt].text} Tap for another.`); }
  }
  checkIdea(ball, now) {
    if (!this.ideasOn || this.ideaAt >= IDEAS.length || this.met) return;
    const I = IDEAS[this.ideaAt];
    if (!I.met({ log: this.log, now, ball, bars: this.bars, moved: this.moved, mood: this.mood, speed: this.speed })) return;
    this.met = true;
    this.idea.textContent = 'Lovely!';
    this.idea.classList.add('met');
    this.ideaTimer = setTimeout(() => { this.met = false; this.nextIdea(); }, 2600);
  }
  nextIdea(skip = false) {
    clearTimeout(this.ideaTimer); this.met = false;
    this.ideaAt++;
    if (skip && this.ideaAt >= IDEAS.length) this.ideaAt = 0;     // skipping goes round
    store.set('belldrops:idea', this.ideaAt);
    this.showIdea();
  }
  setIdeas(on) {
    this.ideasOn = on; store.set('belldrops:ideas', on);
    if (on && this.ideaAt >= IDEAS.length) { this.ideaAt = 0; store.set('belldrops:idea', 0); }
    this.showIdea();
  }

  // ---- laying bars ----
  geo() {
    const Wp = this.stage.clientWidth, Hp = this.stage.clientHeight, k = Wp / W;
    this.H = Hp / k;
    return { Wp, Hp, k, H: this.H };
  }
  at(e) { const b = this.cv.getBoundingClientRect(), k = b.width / W; return { x: (e.clientX - b.left) / k, y: (e.clientY - b.top) / k }; }
  down(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    sound.unlock();
    try { this.cv.setPointerCapture(e.pointerId); } catch { /* fine without */ }
    const p = this.at(e);
    if (p.y < TOP) { this.drag = { spout: true }; this.moveSpout(p.x); return; }
    this.drag = { x: p.x, y: p.y, bar: null, d: -1 };
  }
  move(e) {
    const D = this.drag;
    if (!D) return;
    const p = this.at(e);
    if (D.spout) { this.moveSpout(p.x); return; }
    if (!D.bar && Math.hypot(p.x - D.x, p.y - D.y) < 10) return;
    D.bar = laid(D.x, D.y, p.x, p.y);
    if (D.bar.d !== D.d) {                   // hear the bar's note as it grows or shrinks
      D.d = D.bar.d;
      this.ring(D.d, clock(), 0.35, D.x);
    }
  }
  up(e) {
    const D = this.drag;
    this.drag = null;
    if (!D || D.spout) { this.save(); return; }
    const p = this.at(e);
    if (!D.bar) {                            // a tap: take away the bar under it
      const i = this.bars.findIndex(b => near(b, p.x, p.y).d < 14);
      if (i >= 0) { this.remember(); this.bars.splice(i, 1); this.forget(i); this.changed(); }
      return;
    }
    if (this.bars.length >= BARS_MAX) { this.shell.toast(`That’s ${BARS_MAX} bells, the most the room holds.`); return; }
    this.remember();
    this.bars.push(D.bar);
    haptics.tick();
    this.ring(D.bar.d, clock(), 0.6, D.x);
    this.glow.set(this.bars.length - 1, 1);
    this.changed();
  }
  moveSpout(x) {
    const nx = clamp(x, 14, W - 14);
    if (Math.abs(nx - this.spout) > 4) this.moved = true;
    this.spout = nx;
  }
  forget(i) {                                  // bar i is gone: the marbles' memory of bars shifts down
    for (const b of this.balls) { const h = {}; for (const [k, v] of Object.entries(b.hit)) { const n = +k; if (n !== i) h[n > i ? n - 1 : n] = v; } b.hit = h; b.seq = b.seq.filter(n => n !== i).map(n => (n > i ? n - 1 : n)); }
    this.glow.clear();
  }
  remember() { this.hist.push(JSON.stringify(this.current().bars)); if (this.hist.length > 100) this.hist.shift(); }
  changed() { this.name = this.keptIndex() >= 0 ? this.name : ''; this.refresh(); this.save(); }
  undo() {
    const last = this.hist.pop();
    if (last == null) return;
    this.bars = barsOf({ bars: JSON.parse(last) });
    this.balls.forEach(b => { b.hit = {}; b.seq = []; });
    this.glow.clear();
    this.refresh(); this.save();
  }
  fresh() {
    if (this.bars.length) this.remember();
    this.bars = []; this.balls = []; this.name = ''; this.glow.clear();
    this.refresh(); this.save();
  }
  setMood(m) { this.mood = m; this.refresh(); this.save(); }
  setSpeed(s) { this.speed = s; if (this.playing) { this.t0 = clock(); this.nextDrop = this.t0 + 0.05; this.nextBeat = this.t0; this.slots.clear(); } this.refresh(); this.save(); }
  setBand(on) { this.band = on; store.set('belldrops:band', on); }

  // ---- keeping ----
  kept() { const k = store.get('belldrops:kept', []); return Array.isArray(k) ? k.filter(validMachine) : []; }
  keptIndex() { const c = this.current(); return this.kept().findIndex(m => same(m, c)); }
  keep() {
    const list = this.kept(), i = this.keptIndex();
    if (i >= 0) {
      const gone = list.splice(i, 1)[0];
      store.set('belldrops:kept', list);
      this.shell.toast(`${gone.name} is no longer kept.`);
    } else {
      if (!this.bars.length) return;
      const used = new Set(list.map(m => m.name));
      let n = list.length + 1; while (used.has(`Machine ${n}`)) n++;
      this.name = `Machine ${n}`;
      list.push(this.current());
      while (list.length > 30) list.shift();
      store.set('belldrops:kept', list);
      this.shell.toast(`Kept as ${this.name}.`);
    }
    this.refresh(); this.save();
  }
  machines() {
    const list = this.kept();
    let close = null;
    const go = m => { close(); this.open(m); };
    close = this.shell.dialog({
      title: 'Machines',
      text: list.length ? 'Open a machine you kept, or start from one of these.' : 'Machines you keep show here. Start from one of these:',
      center: true,
      buttons: [
        ...list.slice().reverse().map(m => ({ label: `${m.name} · ${MOODS[m.mood].name}`, onTap: () => go(m) })),
        ...MACHINES.map(m => ({ label: `Start from: ${m.name}`, onTap: () => go(this.starter(m)) })),
      ],
      actions: [{ label: 'Close', primary: true }],
    });
  }

  menu() {
    return [
      { label: 'New machine', onTap: () => this.fresh() },
      { label: 'Mood', seg: MOOD_IDS.map(m => ({ label: MOODS[m].name, checked: () => this.mood === m, onTap: () => this.setMood(m) })) },
      { label: 'Speed', seg: SPEED_IDS.map(s => ({ label: SPEEDS[s].name, checked: () => this.speed === s, onTap: () => this.setSpeed(s) })) },
      // two switches (an On/Off hint keeps the menu from reading them as one choice)
      { label: 'Band follows', checked: () => this.band, hint: 'On', stay: true, onTap: () => this.setBand(!this.band) },
      { label: 'Ideas to try', checked: () => this.ideasOn, hint: 'On', stay: true, onTap: () => this.setIdeas(!this.ideasOn) },
      { label: 'How to play', onTap: () => this.shell.howto('belldrops', 'Bell drops', this.rules) },
      { label: 'Strategy', hint: guideHint('belldrops'), onTap: () => this.shell.guide('belldrops') },
    ];
  }

  onKey(e) {
    const k = e.key.toLowerCase();
    if (k === ' ') { e.preventDefault(); this.toggle(); }
    else if ((k === 'z' && (e.ctrlKey || e.metaKey)) || k === 'u') { e.preventDefault(); this.undo(); }
  }

  // ---- drawing ----
  draw() {
    if (this.dead || !this.bars) return;
    const { Wp, Hp, k, H } = this.geo(), dpr = Math.min(3, window.devicePixelRatio || 1), cv = this.cv;
    if (Wp <= 0 || Hp <= 0) return;
    const w = Math.round(Wp * dpr), h = Math.round(Hp * dpr);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; cv.style.width = Wp + 'px'; cv.style.height = Hp + 'px'; }
    const x = cv.getContext('2d');
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    const bg = x.createLinearGradient(0, 0, 0, Hp); bg.addColorStop(0, '#0f2a33'); bg.addColorStop(1, '#183f3c');
    x.fillStyle = bg; x.fillRect(0, 0, Wp, Hp);
    x.save(); x.scale(k, k);
    // the rail along the top, and the spout on it
    x.fillStyle = 'rgba(255,255,255,.05)'; x.fillRect(0, 0, W, TOP - 6);
    x.strokeStyle = 'rgba(201,165,91,.5)'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(8, TOP - 6); x.lineTo(W - 8, TOP - 6); x.stroke();
    const s = this.spout;
    x.fillStyle = '#c9a55b'; x.beginPath(); x.moveTo(s - 14, 6); x.lineTo(s + 14, 6); x.lineTo(s + 5, TOP - 10); x.lineTo(s - 5, TOP - 10); x.closePath(); x.fill();
    x.fillStyle = 'rgba(255,255,255,.3)'; x.fillRect(s - 12, 7, 24, 2.5);
    // the bars
    const all = this.drag && this.drag.bar ? [...this.bars, this.drag.bar] : this.bars;
    all.forEach((b, i) => {
      const g = this.glow.get(i) || 0, ghost = this.drag && b === this.drag.bar;
      x.lineCap = 'round';
      if (g > 0) { x.strokeStyle = `rgba(255,220,140,${g * 0.45})`; x.lineWidth = 18; x.beginPath(); x.moveTo(b.x1, b.y1); x.lineTo(b.x2, b.y2); x.stroke(); }
      x.strokeStyle = ghost ? 'rgba(233,203,130,.6)' : `hsl(${38 + b.d * 4},${52 + g * 30}%,${50 + b.d * 1.5 + g * 20}%)`; x.lineWidth = 8;
      x.beginPath(); x.moveTo(b.x1, b.y1); x.lineTo(b.x2, b.y2); x.stroke();
      x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = 1.6; x.beginPath(); x.moveTo(b.x1, b.y1 - 2); x.lineTo(b.x2, b.y2 - 2); x.stroke();
      // the two pins a bell bar hangs on, a fifth of the way in from each end
      x.fillStyle = 'rgba(20,30,30,.7)';
      for (const f of [0.22, 0.78]) { x.beginPath(); x.arc(b.x1 + (b.x2 - b.x1) * f, b.y1 + (b.y2 - b.y1) * f, 1.6, 0, 7); x.fill(); }
    });
    // the marbles
    for (const b of this.balls) {
      const gr = x.createRadialGradient(b.x - 1.8, b.y - 1.8, 0.6, b.x, b.y, R); gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, '#9fbcc4');
      x.fillStyle = gr; x.beginPath(); x.arc(b.x, b.y, R, 0, 7); x.fill();
    }
    if (!this.bars.length && !(this.drag && this.drag.bar)) {
      x.fillStyle = 'rgba(240,232,214,.55)'; x.font = '15px "Libre Caslon Text", Georgia, serif'; x.textAlign = 'center';
      x.fillText('Drag anywhere to lay a bell bar', W / 2, Math.min(H * 0.45, 260));
    }
    x.restore();
  }
}
