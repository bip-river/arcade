// Bell carousel, a music toy (the Music toys family). A ring of bells turns slowly under one
// spout; a marble drops on every beat and rings the bell under it, so the ring plays its tune
// round and round. An empty slot is a rest. The player puts bells in the slots from the tray
// below, moves them, takes them out: the tune changes as it turns.
//
// Jack's picks (2026-12-12, from the Bell drops thread): this is its own toy, not a mode of
// Bell drops. Easiest of the music toys, for a child; phrases of 8 to 16 notes. A new player
// first plays a ready-made tune (public domain only), then changes it; tracing a tune and
// starting from an empty ring come later. The family's picks still hold: no score, gentle
// ideas to try, a band that follows (switch, on at first), every note fits the mood, keep and
// name favorites, the toy's own instruments, moods switched at any time.
//
// The ring is a clock: the spout is at twelve, the ring turns so the slots pass under it in
// clockwise order. Read clockwise from the spout and you read what comes next.

import { el, clamp } from '../../core/util.js';
import { store } from '../../core/store.js';
import { sound } from '../../core/sound.js';
import { haptics } from '../../core/haptics.js';
import { guideHint } from '../../guides/index.js';
import { BELLS, SIZES, MOODS, MOOD_IDS, SPEEDS, SPEED_IDS, TUNES, LABELS, pitchOf, chordsFor, ringSave, validRing, tuneRing, resized } from './tunes.js';
import { Voices } from './voices.js';

export { TUNES, MOODS, SPEEDS } from './tunes.js';
export { INSTS, INST_IDS } from './voices.js';

// The feel, in one place so it can be tuned (the options page sets these live).
//   look       'brass' (a music box: walnut, brass, velvet), 'night' (the family's teal room), 'fair' (painted fairground)
//   tilt       degrees the ring leans back: 0 is straight down from above
//   labels     what's written on the bells: 'none', 'numbers', 'letters', 'solfa'
//   place      'both': drag a bell from the tray, or tap one and tap slots; 'drag': drag only
//   remove     'off': drop a bell anywhere off the ring; 'tray': only back on the tray
//   turn       'glide': the ring turns smoothly; 'tick': it steps slot to slot, like a clock
//   rest       'silent', or 'tick': a soft wooden tick as a marble drops through an empty slot
//   center     'mandala': each ring paints a petal under its slot; 'dish': marbles gather; 'plain'
//   inst       the bells' sound: 'handbell', 'musicbox', 'bowl', 'celesta'
//   base       do's pitch (MIDI): 72 is C5
//   band       'pad' (soft chords and bass), 'harp' (a low harp picks the chord, and bass), 'off'
//   chords     the band changes chord every 2 beats, or every 4 (a bar)
//   bandLevel, ring, room   band loudness, bell ring length (x today), room echo
//   size       bells smaller as they go up (true), or all one size
//   fall       seconds a marble takes to fall from the spout
//   spouts     1, or 2: a second spout halfway round plays the ring as a round
//   sizes      the menu offers ring sizes 8, 12 and 16
//   hold       'turn': the ring keeps turning while a bell is carried; 'wait': it waits (the music too)
export const TUNE = {
  look: 'brass', tilt: 30, labels: 'none', place: 'both', remove: 'off', turn: 'glide', rest: 'silent', center: 'mandala',
  inst: 'handbell', base: 72, band: 'pad', chords: 2, bandLevel: 1, ring: 1, room: 0.3, size: true, fall: 0.42, spouts: 1, sizes: false, hold: 'turn',
  first: 'twinkle',
};
export const TODAY = { ...TUNE };

// Each bell's color by its note, round the rainbow; the high do is the low do's color, paler,
// so octaves read as the same note.
export const HUES = [4, 28, 48, 112, 172, 212, 270, 4];
export const LOOKS = {
  brass: { name: 'Music box', bg: ['#2a1c13', '#160f0a'], deck: '#4a3222', deck2: '#36241a', rim: '#c9a55b', rim2: '#8a6a32', cup: '#1d130d', center: '#5b1f26', center2: '#3a1218', ink: '#f2e6cf', mute: 'rgba(242,230,207,.55)', tray: '#3a281c', trayEdge: '#c9a55b', sat: 62, lit: 52 },
  night: { name: 'Night', bg: ['#0f2a33', '#183f3c'], deck: '#16343b', deck2: '#10272d', rim: '#c9a55b', rim2: '#6f5a2e', cup: '#0a1c21', center: '#0d2328', center2: '#0a1a1e', ink: '#efe8da', mute: 'rgba(239,232,218,.5)', tray: '#122e35', trayEdge: 'rgba(201,165,91,.6)', sat: 66, lit: 58 },
  fair: { name: 'Fairground', bg: ['#f7eedc', '#ecdcbc'], deck: '#fbf4e6', deck2: '#e9d9b8', rim: '#c23a2e', rim2: '#d9a441', cup: '#d6c39c', center: '#2f5d8a', center2: '#244a70', ink: '#2a211a', mute: 'rgba(42,33,26,.55)', tray: '#f1e3c4', trayEdge: '#c23a2e', sat: 72, lit: 54 },
};
export const bellColor = (d, light = 0, look = LOOKS[TUNE.look]) => `hsl(${HUES[d]},${look.sat}%,${Math.min(92, look.lit + (d === 7 ? 16 : 0) + light)}%)`;

// Ideas to try (the family's gentle prompts, no score). Each is checked as things happen:
//   e   { kind: 'beats' | 'place' | 'swap' | 'remove' | 'keep' | 'open', ... }; g, the toy
export const IDEAS = [
  { text: 'Tap Play and listen to the tune go round.', met: (e, g) => e.kind === 'beats' && g.played >= g.slots.length },
  { text: 'Drag a bell to another slot and hear the tune change.', met: e => e.kind === 'swap' || e.kind === 'move' },
  { text: 'Drag a bell off the ring to make a rest.', met: e => e.kind === 'remove' },
  { text: 'Drag a bell from the tray into a gap.', met: e => e.kind === 'place' && e.into === 'gap' },
  { text: 'Try the Wistful mood: the same bells, a new feeling.', met: (e, g) => e.kind === 'beats' && g.mood === 'wistful' && g.moodBeats >= 8 },
  { text: 'Change the tune your way, and end it on a red bell.', met: (e, g) => e.kind === 'beats' && g.endsHome() && g.changes >= 3 },
  { text: 'Keep your tune and give it a name.', met: e => e.kind === 'keep' },
  { text: 'Tap Tunes and start from another one.', met: e => e.kind === 'open' },
];

const clock = () => performance.now() / 1000;
const TAU = Math.PI * 2;
const ease = f => f * f * (3 - 2 * f);
const FADE_EVERY = 4, FADE = 0.08;

// Style for the toy's two bits of page (the canvas and the idea under it); kept here so the
// toy's folder is all it needs.
const STYLE = `.bc{position:absolute;inset:0}.bc-cv{display:block;touch-action:none}
.bc-idea{position:absolute;left:50%;bottom:10px;transform:translateX(-50%);width:max-content;max-width:calc(100% - 32px);
font:italic 15px/1.35 "Libre Caslon Text",Georgia,serif;border-radius:18px;padding:8px 16px;min-height:36px;text-align:center;cursor:pointer;transition:background .4s,color .4s}
.bc-idea.met{font-style:normal}`;
function addStyle() {
  if (typeof document === 'undefined' || document.getElementById('bc-style')) return;
  document.head.append(el('style', { id: 'bc-style' }, STYLE));
}

export default class BellCarousel {
  constructor({ stage, shell }) {
    addStyle();
    this.stage = stage; this.shell = shell; this.dead = false;
    this.wrap = el('div', { class: 'bc' });
    this.cv = el('canvas', { class: 'bc-cv', 'aria-label': 'The bell carousel. A ring of bells turns under a spout; drag bells from the tray into the slots to make a tune.' });
    this.idea = el('button', { class: 'bc-idea', type: 'button', hidden: true });
    this.idea.addEventListener('click', () => this.nextIdea(true));
    this.wrap.append(this.cv, this.idea);
    stage.append(this.wrap);
    // the mandala the bells paint, in the ring's own frame (it turns with the ring)
    this.paint = document.createElement('canvas'); this.paint.width = this.paint.height = 512;
    this.pc = this.paint.getContext('2d'); this.fadeAt = 0;
    this.marbles = []; this.dish = []; this.glow = new Map(); this.hist = [];
    this.playing = false; this.s = 0; this.parked = { k: 0, played: false };
    this.held = null; this.drag = null; this.played = 0; this.moodBeats = 0; this.changes = 0;
    this.cv.addEventListener('pointerdown', e => this.down(e));
    this.cv.addEventListener('pointermove', e => this.move(e));
    this.cv.addEventListener('pointerup', e => this.up(e));
    this.cv.addEventListener('pointercancel', () => { this.cancelDrag(); });
    this.wrap.addEventListener('touchstart', e => haptics.hold(e), { passive: false });
    this.ro = new ResizeObserver(() => this.draw());
    this.ro.observe(this.stage);
    this.onHide = () => { if (document.hidden) this.stop(); };
    document.addEventListener('visibilitychange', this.onHide);
  }

  get rules() {
    return 'The ring: It turns slowly under the spout. On every beat a marble drops and rings the bell under the spout, so the ring plays its tune round and round. An empty slot is a rest. Read the ring clockwise from the spout to see what comes next; the gold star marks the start.\nBells: A bigger bell rings lower. Drag a bell from the tray into a slot; a bell already there goes back. Or tap a bell in the tray, then tap slots to fill them; tap it again to stop. Drag a bell on the ring to move it; drop it on another bell and the two swap. Drag it off the ring to take it out. Tap a bell to hear it.\nTunes: Tap Tunes to start from a tune everyone knows, or from one you kept. Then change it: swap two bells, take one out, add one.\nMood and speed: In the menu. Every bell fits every mood, so nothing sounds wrong.\nBand: A quiet band follows your bells. Turn it off in the menu.\n\nThere is nothing to win. Ideas at the foot suggest things to try; tap one to see another. Keep saves your tune under a name you give it.';
  }

  start() {
    this.shell.tools([
      { id: 'play', label: 'Play', primary: true, onTap: () => this.toggle() },
      { id: 'undo', label: 'Undo', onTap: () => this.undo() },
      { id: 'keep', label: 'Keep', onTap: () => this.keep() },
      { id: 'tunes', label: 'Tunes', onTap: () => this.tunes() },
    ]);
    this.band = store.get('carousel:band', true) !== false;
    this.ideasOn = store.get('carousel:ideas', true) !== false;
    this.ideaAt = clamp(store.get('carousel:idea', 0) | 0, 0, IDEAS.length);
    const saved = store.get('save:carousel');
    this.open(validRing(saved) ? saved : tuneRing(TUNES.find(t => t.id === TUNE.first) || TUNES[0]), true);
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

  // ---- the ring ----
  open(r, quiet = false) {
    const was = this.playing;
    if (was) this.halt();
    this.slots = r.slots.slice(); this.mood = r.mood; this.speed = r.speed; this.name = r.name || '';
    this.hist = []; this.glow.clear(); this.dish = []; this.marbles = []; this.wipe();
    this.s = 0; this.parked = { k: 0, played: false }; this.played = 0; this.changes = 0;
    this.refresh(); this.save(); this.draw();
    if (!quiet) this.event({ kind: 'open' });
    if (was) this.play();
  }
  current() { return ringSave(this.slots, this.mood, this.speed, this.name); }
  save() { if (this.slots) store.set('save:carousel', this.current()); }
  pause() { this.save(); }
  get N() { return this.slots.length; }
  endsHome() { const last = [...this.slots].reverse().find(d => d >= 0); return last === 0 || last === 7; }

  refresh() {
    const tune = TUNES.find(t => JSON.stringify(t.slots) === JSON.stringify(this.slots));
    this.shell.status([['Tune', this.name || (tune ? tune.name : 'Your own')], ['Mood', MOODS[this.mood].name], ['Speed', SPEEDS[this.speed].name]]);
    this.shell.tool('play', { label: this.playing ? 'Stop' : 'Play' });
    this.shell.tool('undo', { disabled: !this.hist.length });
    const k = this.keptIndex() >= 0;
    this.shell.tool('keep', { label: k ? 'Unkeep' : 'Keep', disabled: !this.slots.some(d => d >= 0) && !k });
  }
  remember() { this.hist.push(this.slots.slice()); if (this.hist.length > 100) this.hist.shift(); }
  changed() { this.changes++; if (this.keptIndex() < 0) this.name = ''; this.chords = null; this.refresh(); this.save(); }
  undo() {
    const last = this.hist.pop();
    if (!last) return;
    this.slots = last; this.chords = null;
    if (this.keptIndex() < 0) this.name = '';
    this.refresh(); this.save();
  }
  clear() { if (this.slots.some(d => d >= 0)) this.remember(); this.slots = this.slots.map(() => -1); this.wipe(); this.changed(); }
  setMood(m) { this.mood = m; this.moodBeats = 0; this.refresh(); this.save(); }
  setSpeed(sp) {
    if (this.playing) {             // the ring carries on from where it is, at the new pace
      const now = clock(), s = this.sAt(now), step = 60 / SPEEDS[sp].bpm;
      this.speed = sp; this.t0 = now - s * step; this.hold0 = null;
    } else this.speed = sp;
    this.refresh(); this.save();
  }
  setSize(n) { if (n === this.N) return; this.remember(); this.slots = resized(this.slots, n); this.s = 0; this.parked = { k: 0, played: false }; this.wipe(); this.changed(); }
  setBand(on) { this.band = on; store.set('carousel:band', on); }

  // ---- sound and time ----
  out() {
    const o = sound.toyOut();
    if (!o) return null;
    if (!this.v || this.v.ac !== o.ac) this.v = new Voices(o.ac, o.out);
    return o;
  }
  step() { return 60 / SPEEDS[this.speed].bpm; }
  at(t, o) { return o.ac.currentTime + Math.max(0, t - clock()) + 0.005; }
  ringBell(d, t, vel = 0.7, pan = 0) {
    const o = this.out();
    if (!o) return;
    this.v.ring(pitchOf(d, this.mood, TUNE.base), this.at(t, o), vel, { inst: TUNE.inst, ring: TUNE.ring, room: TUNE.room, pan });
  }
  toggle() { if (this.playing) this.stop(); else this.play(); }
  // Play: from the slot under the spout if it hasn't rung yet (the ring waits for the first
  // marble to land), or else on from the next slot, the ring moving at once.
  play() {
    sound.unlock();
    if (!this.out() && !sound.volume) this.shell.toast('The volume is off. Turn it up in the menu.');
    const now = clock(), step = this.step(), k = this.parked.k;
    if (this.parked.played) { this.t0 = now - k * step; this.nextK = k + 1; this.hold0 = null; }
    else { const tk = now + TUNE.fall + 0.08; this.t0 = tk - k * step; this.nextK = k; this.hold0 = k; }
    this.schedK = this.nextK; this.stopAt = null;
    this.playing = true;
    if (this.v) for (let d = 0; d < BELLS; d++) this.v.buffer(pitchOf(d, this.mood, TUNE.base), TUNE.inst, TUNE.ring);
    this.refresh();
  }
  // Stop: no more marbles; the ring turns on to the last slot a marble is falling to, and rests there.
  stop() {
    if (!this.playing) return;
    this.halt();
    if (!this.dead) { this.refresh(); this.save(); }
  }
  halt() {
    const now = clock(), s = this.sAt(now), last = this.nextK - 1;
    this.playing = false;
    const k = Math.max(Math.ceil(s - 1e-6), last);
    this.stopAt = { k, from: s, t: now, tEnd: this.t0 + k * this.step() };
    this.parked = { k, played: last >= k };
  }
  // Where the ring is: the slot under the spout, counting on past the end (`s` mod N), at time t.
  sAt(t) {
    if (this.playing) {
      const raw = (t - this.t0) / this.step();
      return this.hold0 != null ? Math.max(this.hold0, raw) : raw;
    }
    if (this.stopAt) {
      const { k, from, t: t1, tEnd } = this.stopAt;
      if (t >= tEnd || tEnd <= t1) return k;
      return from + (k - from) * ((t - t1) / (tEnd - t1));
    }
    return this.parked.k;
  }
  // The ring as drawn: smooth, or stepping just before each beat like a clock's hand.
  shown(t) {
    const s = this.sAt(t);
    if (TUNE.turn !== 'tick') return s;
    const k = Math.floor(s), f = s - k;
    return k + ease(clamp((f - 0.62) / 0.38, 0, 1));
  }

  loop() {
    if (this.dead) return;
    const now = clock(), dt = Math.min(0.05, now - (this.last || now));
    this.last = now;
    if (this.playing && TUNE.hold === 'wait' && this.drag && this.drag.moved) this.t0 += dt;   // the ring waits while a bell is carried
    if (this.playing || this.schedK < this.nextK) this.tickBeats(now);
    if (this.stopAt && now >= this.stopAt.tEnd) this.stopAt = null;
    for (const m of this.marbles) if (!m.done && m.bell !== undefined && now >= m.tLand) this.landed(m, now);
    this.marbles = this.marbles.filter(m => now - m.tLand < 1.2);
    this.dish = this.dish.filter(d => now - d.t < 14);
    if (now - this.fadeAt > FADE_EVERY) { this.fadeAt = now; this.fadePaint(); }
    for (const [i, g] of this.glow) { const left = g - dt * 2; if (left <= 0) this.glow.delete(i); else this.glow.set(i, left); }
    if (this.marbles.length || this.playing) sound.toyOut();
    this.draw();
    requestAnimationFrame(() => this.loop());
  }
  // Marbles leave the spout `fall` seconds before their beat; each beat's bell is read just
  // before it lands, so a bell put in at the last moment still rings.
  tickBeats(now) {
    const step = this.step(), N = this.N;
    while (this.playing && now >= this.t0 + this.nextK * step - TUNE.fall) {
      const k = this.nextK++;
      for (let sp = 0; sp < TUNE.spouts; sp++) this.marbles.push({ k, sp, slot: ((k + sp * N / 2) % N + N) % N, tLand: this.t0 + k * step, bell: undefined });
    }
    while (now >= this.t0 + this.schedK * step - 0.12 && this.schedK < this.nextK) {
      const k = this.schedK++, t = this.t0 + k * step, o = this.out();
      for (const m of this.marbles) if (m.k === k && m.bell === undefined) {
        m.bell = this.slots[m.slot] ?? -1;
        if (m.bell >= 0) this.ringBell(m.bell, t, m.sp ? 0.5 : 0.7, m.sp ? 0.25 : -0.1);
        else if (TUNE.rest === 'tick' && o) this.v.tick(this.at(t, o), 0.5);
      }
      if (o && this.playing && this.band && TUNE.band !== 'off') this.bandBeat(k, t, o);
    }
  }
  // The band (Jack's conductor rule): it follows the bells. A chord a bar, chosen to fit the
  // bells in that bar; nothing when the ring is empty.
  bandBeat(k, t, o) {
    const G = TUNE.chords;
    if (!this.chords) this.chords = chordsFor(this.slots, G);
    const N = this.N, slot = ((k % N) + N) % N, c = this.chords[Math.floor(slot / G)], beat = slot % 4, first = slot % G === 0;
    if (!c) return;
    const sc = d => pitchOf(d, this.mood, TUNE.base - 24), L = TUNE.bandLevel, step = this.step(), at = this.at(t, o);
    if (TUNE.band === 'pad') {
      const g = Math.floor(slot / G), n = this.chords.length, same = j => this.chords[(j + n) % n] === c;
      if (first && (beat === 0 || !same(g - 1))) {
        // one pad for a chord held through the bar, not one each time it comes round
        let run = 1; while (run < 4 / G && (slot + run * G) % 4 !== 0 && same(g + run)) run++;
        for (const [d, vel] of [[c.tones[0], 0.2], [c.tones[1], 0.16], [c.tones[2], 0.14]]) this.v.tone('pad', sc(d) + 12, at, vel, step * (G * run - 0.4), L);
        this.v.tone('bass', sc(c.root), at, beat === 0 ? 0.42 : 0.3, 0.1, L);
      } else if (beat === 2 || first) this.v.tone('bass', sc(c.root), at, 0.26, 0.1, L);
    } else {
      // a low harp picks the chord: root, fifth, third, fifth; a bass as each chord comes in
      const pick = [c.tones[0], c.tones[2], c.tones[1] + 7, c.tones[2]][beat];
      this.v.pluck(sc(pick) + 12, at, beat === 0 ? 0.42 : 0.3, L);
      if (first) this.v.tone('bass', sc(c.root), at, beat === 0 ? 0.36 : 0.26, 0.1, L);
    }
  }
  landed(m, now) {
    m.done = true;
    this.played++; this.moodBeats++;
    if (m.bell >= 0) {
      this.glow.set(m.slot, 1);
      if (TUNE.center === 'mandala') this.petal(m.slot, m.bell);
      if (TUNE.center === 'dish') { const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * 0.55; this.dish.push({ a, r, t: now + 0.55, hue: HUES[m.bell] }); if (this.dish.length > 24) this.dish.shift(); }
    }
    if (m.sp === 0) this.event({ kind: 'beats' });
  }

  // ---- the mandala: each ring paints a petal under its slot, longer for a higher bell ----
  petal(slot, d) {
    const c = this.pc, R = 256, a = -Math.PI / 2 + slot * TAU / this.N, r0 = R * 0.16, r1 = R * (0.5 + d * 0.06), w = TAU / this.N * 0.42;
    c.save(); c.translate(R, R); c.rotate(a);
    c.fillStyle = `hsla(${HUES[d]},85%,${d === 7 ? 78 : 64}%,.16)`;
    c.beginPath(); c.moveTo(r0, 0);
    c.quadraticCurveTo((r0 + r1) / 2, -Math.tan(w) * (r0 + r1) / 2, r1, 0);
    c.quadraticCurveTo((r0 + r1) / 2, Math.tan(w) * (r0 + r1) / 2, r0, 0);
    c.fill();
    c.fillStyle = `hsla(${HUES[d]},90%,80%,.22)`; c.beginPath(); c.arc(r1, 0, 3 + d * 0.3, 0, TAU); c.fill();
    c.restore();
  }
  wipe() { if (this.pc) this.pc.clearRect(0, 0, 512, 512); }
  fadePaint() {
    const c = this.pc;
    c.save(); c.globalCompositeOperation = 'destination-out'; c.fillStyle = `rgba(0,0,0,${FADE})`; c.fillRect(0, 0, 512, 512); c.restore();
  }

  // ---- ideas ----
  showIdea() {
    const on = this.ideasOn && this.ideaAt < IDEAS.length, L = LOOKS[TUNE.look];
    this.idea.hidden = !on;
    Object.assign(this.idea.style, this.met
      ? { background: L.rim, color: TUNE.look === 'fair' ? '#fff' : '#1c1917', border: '1px solid transparent' }
      : { background: TUNE.look === 'fair' ? 'rgba(255,250,240,.85)' : 'rgba(10,8,6,.55)', color: L.ink, border: `1px solid ${L.trayEdge}` });
    if (on && !this.met) { this.idea.textContent = IDEAS[this.ideaAt].text; this.idea.classList.remove('met'); this.idea.setAttribute('aria-label', `Idea: ${IDEAS[this.ideaAt].text} Tap for another.`); }
  }
  event(e) {
    if (!this.ideasOn || this.ideaAt >= IDEAS.length || this.met) return;
    if (!IDEAS[this.ideaAt].met(e, this)) return;
    this.met = true;
    this.idea.textContent = 'Lovely!';
    this.idea.classList.add('met');
    this.showIdea();
    this.ideaTimer = setTimeout(() => { this.met = false; this.nextIdea(); }, 2600);
  }
  nextIdea(skip = false) {
    clearTimeout(this.ideaTimer); this.met = false;
    this.ideaAt++;
    if (skip && this.ideaAt >= IDEAS.length) this.ideaAt = 0;
    store.set('carousel:idea', this.ideaAt);
    this.showIdea();
  }
  setIdeas(on) {
    this.ideasOn = on; store.set('carousel:ideas', on);
    if (on && this.ideaAt >= IDEAS.length) { this.ideaAt = 0; store.set('carousel:idea', 0); }
    this.showIdea();
  }

  // ---- where things are on the screen ----
  geo() {
    const Wp = this.stage.clientWidth, Hp = this.stage.clientHeight, k = Math.cos(TUNE.tilt * Math.PI / 180), lift = Math.sin(TUNE.tilt * Math.PI / 180);
    const foot = this.idea.hidden ? 10 : (this.idea.offsetHeight || 40) + 18, trayH = clamp(Wp / 8.6, 40, 62) + 18, spout = 52, gap = 16;
    const bm = R => Math.min(TAU * R / this.N * 0.42, 27), thick = Math.max(10, 18 * lift);
    // as big as the width allows, and the height: spout, ring, tray, idea
    let R = Wp / 2 - 18 - bm(Wp / 2);
    const room = Hp - foot - trayH - gap - spout - thick - 8;
    for (let i = 0; i < 3; i++) R = Math.min(R, room / (2 * k) - bm(R) - 12);
    R = Math.max(60, R);
    const bmax = bm(R), half = (R + bmax + 12) * k, block = spout + half * 2 + thick + gap + trayH;
    const y0 = Math.max(4, (Hp - foot - block) / 2), cy = y0 + spout + half, cx = Wp / 2;
    const trayY = cy + half + thick + gap + trayH / 2;
    return { Wp, Hp, k, cx, cy, R, slotW: TAU * R / this.N, bmax, lift, trayY, trayH, foot, thick };
  }
  bellR(d, bmax) { return bmax * (TUNE.size ? 1 - d * 0.045 : 0.86); }
  // A slot's place on the screen with the ring turned to `s`.
  slotXY(i, s, G = this.g) {
    const a = -Math.PI / 2 + (i - s) * TAU / this.N;
    return [G.cx + G.R * Math.cos(a), G.cy + G.R * Math.sin(a) * G.k, a];
  }
  trayXY(d, G = this.g) {
    const gap = G.Wp / (BELLS + 0.6);
    return [G.Wp / 2 + (d - (BELLS - 1) / 2) * gap, G.trayY];
  }
  pt(e) { const b = this.cv.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; }
  slotAt(x, y) {
    const G = this.g; if (!G) return -1;
    const dx = x - G.cx, dy = (y - G.cy) / G.k, r = Math.hypot(dx, dy);
    if (Math.abs(r - G.R) > Math.max(G.slotW * 0.62, 30)) return -1;
    const a = Math.atan2(dy, dx), s = this.shown(clock());
    const i = Math.round((a + Math.PI / 2) / (TAU / this.N) + s);
    return ((i % this.N) + this.N) % this.N;
  }
  trayAt(x, y) {
    const G = this.g; if (!G) return -1;
    if (Math.abs(y - G.trayY) > G.trayH / 2 + 6) return -1;
    const gap = G.Wp / (BELLS + 0.6), d = Math.round((x - G.Wp / 2) / gap + (BELLS - 1) / 2);
    return d >= 0 && d < BELLS ? d : -1;
  }
  onTray(x, y) { const G = this.g; return !!G && Math.abs(y - G.trayY) < G.trayH / 2 + 10; }

  // ---- touch ----
  down(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    sound.unlock();
    try { this.cv.setPointerCapture(e.pointerId); } catch { /* fine without */ }
    const p = this.pt(e), t = this.trayAt(p.x, p.y);
    const lift = e.pointerType === 'touch' ? 30 : 0;      // a carried bell rides above the finger, where it can be seen
    if (t >= 0) { this.drag = { from: 'tray', d: t, x0: p.x, y0: p.y, x: p.x, y: p.y, lift, moved: false }; this.ringBell(t, clock(), 0.55); return; }
    const i = this.slotAt(p.x, p.y);
    if (i >= 0) this.drag = { from: this.slots[i] >= 0 ? 'ring' : 'gap', i, d: this.slots[i], x0: p.x, y0: p.y, x: p.x, y: p.y, lift, moved: false };
  }
  move(e) {
    const D = this.drag; if (!D) return;
    const p = this.pt(e); D.x = p.x; D.y = p.y;
    if (!D.moved && Math.hypot(p.x - D.x0, p.y - D.y0) > 9) {
      if (D.from === 'gap') { this.drag = null; return; }
      D.moved = true;
      if (D.from === 'ring') { this.remember(); this.slots[D.i] = -1; this.chords = null; }
    }
    if (D.moved) {
      const over = this.slotAt(D.x, D.y - D.lift);
      if (over !== D.over) { D.over = over; if (over >= 0) haptics.tick(); }
    }
  }
  up(e) {
    const D = this.drag; this.drag = null;
    if (!D) return;
    const p = this.pt(e), now = clock();
    if (!D.moved) {                         // a tap
      if (D.from === 'tray') {
        if (TUNE.place === 'both') { this.held = this.held === D.d ? null : D.d; if (this.held != null) this.shell.toast('Now tap slots on the ring to put this bell in.'); }
        return;
      }
      if (this.held != null) { this.put(D.i, this.held); return; }
      if (D.from === 'ring') { this.glow.set(D.i, 1); this.ringBell(D.d, now, 0.6); }
      return;
    }
    const to = this.slotAt(p.x, p.y - D.lift);
    if (D.from === 'tray') { if (to >= 0) this.put(to, D.d); return; }
    // a bell carried from the ring
    if (to === D.i) { this.slots[to] = D.d; this.hist.pop(); this.glow.set(to, 1); this.ringBell(D.d, now, 0.6); this.refresh(); return; }
    if (to >= 0) {
      const there = this.slots[to];
      this.slots[to] = D.d; if (there >= 0 && to !== D.i) this.slots[D.i] = there;
      this.glow.set(to, 1); this.ringBell(D.d, now, 0.6); haptics.tick();
      this.changed(); this.event({ kind: there >= 0 ? 'swap' : 'move' });
    } else if (TUNE.remove === 'off' || this.onTray(p.x, p.y)) {
      haptics.tick(); this.changed(); this.event({ kind: 'remove' });
    } else { this.slots[D.i] = D.d; this.hist.pop(); this.refresh(); }
  }
  // A bell put into a slot (from the tray): what was there goes back.
  put(i, d) {
    const into = this.slots[i] >= 0 ? 'bell' : 'gap';
    if (this.slots[i] === d) { this.glow.set(i, 1); this.ringBell(d, clock(), 0.6); return; }
    this.remember(); this.slots[i] = d;
    this.glow.set(i, 1); this.ringBell(d, clock(), 0.6); haptics.tick();
    this.changed(); this.event({ kind: 'place', into });
  }
  cancelDrag() {
    const D = this.drag; this.drag = null;
    if (D && D.from === 'ring' && D.moved) { this.slots[D.i] = D.d; this.hist.pop(); }
  }

  // ---- keeping ----
  kept() { const k = store.get('carousel:kept', []); return Array.isArray(k) ? k.filter(validRing) : []; }
  keptIndex() { const c = JSON.stringify([this.slots, this.mood]); return this.kept().findIndex(m => JSON.stringify([m.slots, m.mood]) === c); }
  keep() {
    const list = this.kept(), i = this.keptIndex();
    if (i >= 0) {
      const gone = list.splice(i, 1)[0];
      store.set('carousel:kept', list);
      this.shell.toast(`${gone.name} is no longer kept.`);
      this.refresh(); this.save();
      return;
    }
    if (!this.slots.some(d => d >= 0)) return;
    const used = new Set(list.map(m => m.name.toLowerCase()));
    this.shell.dialog({
      title: 'Name this tune',
      input: { placeholder: 'A name', max: 30, label: 'Tune name', check: w => (used.has(w.toLowerCase()) ? 'A kept tune already has that name.' : '') },
      actions: [{ label: 'Cancel' }, { label: 'Keep', primary: true, onTap: w => this.keepAs(w) }],
    });
  }
  keepAs(name) {
    name = String(name || '').trim().slice(0, 30);
    if (!name) return;
    const list = this.kept();
    this.name = name;
    list.push(this.current());
    while (list.length > 30) list.shift();
    store.set('carousel:kept', list);
    this.shell.toast(`Kept as ${name}.`);
    this.refresh(); this.save();
    this.event({ kind: 'keep' });
  }
  tunes() {
    const list = this.kept();
    let close = null;
    const go = r => { close(); this.open(r); };
    close = this.shell.dialog({
      title: 'Tunes',
      text: list.length ? 'Open a tune you kept, or start from one everyone knows.' : 'Start from a tune everyone knows, then make it your own. Tunes you keep show here too.',
      center: true,
      buttons: [
        ...list.slice().reverse().map(m => ({ label: `${m.name} · ${MOODS[m.mood].name}`, onTap: () => go(m) })),
        ...TUNES.map(t => ({ label: t.name, onTap: () => go({ ...tuneRing(t), mood: this.mood, speed: this.speed, name: '' }) })),
      ],
      actions: [{ label: 'Close', primary: true }],
    });
  }

  menu() {
    return [
      { label: 'Clear the ring', onTap: () => this.clear() },
      { label: 'Turn to the start', onTap: () => { this.stop(); this.stopAt = null; this.parked = { k: 0, played: false }; } },
      { label: 'Mood', seg: MOOD_IDS.map(m => ({ label: MOODS[m].name, checked: () => this.mood === m, onTap: () => this.setMood(m) })) },
      { label: 'Speed', seg: SPEED_IDS.map(s => ({ label: SPEEDS[s].name, checked: () => this.speed === s, onTap: () => this.setSpeed(s) })) },
      ...(TUNE.sizes ? [{ label: 'Slots', seg: SIZES.map(n => ({ label: String(n), checked: () => this.N === n, onTap: () => this.setSize(n) })) }] : []),
      { label: 'Band follows', checked: () => this.band, hint: 'On', stay: true, onTap: () => this.setBand(!this.band) },
      { label: 'Ideas to try', checked: () => this.ideasOn, hint: 'On', stay: true, onTap: () => this.setIdeas(!this.ideasOn) },
      { label: 'How to play', onTap: () => this.shell.howto('carousel', 'Bell carousel', this.rules) },
      { label: 'Strategy', hint: guideHint('carousel'), onTap: () => this.shell.guide('carousel') },
    ];
  }

  onKey(e) {
    const k = e.key.toLowerCase();
    if (k === ' ') { e.preventDefault(); this.toggle(); }
    else if ((k === 'z' && (e.ctrlKey || e.metaKey)) || k === 'u') { e.preventDefault(); this.undo(); }
  }

  // ---- drawing ----
  draw() {
    if (this.dead || !this.slots) return;
    const G = this.g = this.geo(), { Wp, Hp, k, cx, cy, R, bmax, lift } = G, L = LOOKS[TUNE.look];
    if (Wp <= 0 || Hp <= 0) return;
    const dpr = Math.min(3, window.devicePixelRatio || 1), cv = this.cv, w = Math.round(Wp * dpr), h = Math.round(Hp * dpr);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; cv.style.width = Wp + 'px'; cv.style.height = Hp + 'px'; }
    const x = cv.getContext('2d'), now = clock(), s = this.shown(now), N = this.N;
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    const bg = x.createLinearGradient(0, 0, 0, Hp); bg.addColorStop(0, L.bg[0]); bg.addColorStop(1, L.bg[1]);
    x.fillStyle = bg; x.fillRect(0, 0, Wp, Hp);
    if (TUNE.look === 'fair') {          // a fairground: soft stripes behind, like a tent
      x.fillStyle = 'rgba(194,58,46,.06)';
      for (let i = 0; i < Wp; i += 44) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 22, 0); x.lineTo(i + 22 + Hp * 0.1, Hp); x.lineTo(i + Hp * 0.1, Hp); x.fill(); }
    }
    const thick = G.thick;          // the deck's edge, seen when tilted
    // the deck: its edge, its top, its rim
    x.fillStyle = L.deck2;
    x.beginPath(); x.ellipse(cx, cy + thick, R + bmax + 12, (R + bmax + 12) * k, 0, 0, TAU); x.fill();
    x.fillStyle = L.deck;
    x.beginPath(); x.ellipse(cx, cy, R + bmax + 12, (R + bmax + 12) * k, 0, 0, TAU); x.fill();
    if (TUNE.look === 'fair') {          // painted panels round the rim, turning with the ring
      for (let i = 0; i < N; i++) {
        const a0 = -Math.PI / 2 + (i - s - 0.5) * TAU / N, a1 = a0 + TAU / N;
        x.fillStyle = i % 2 ? 'rgba(194,58,46,.85)' : 'rgba(251,244,230,.95)';
        x.beginPath(); x.ellipse(cx, cy, R + bmax + 12, (R + bmax + 12) * k, 0, a0, a1); x.ellipse(cx, cy, R + bmax + 3, (R + bmax + 3) * k, 0, a1, a0, true); x.closePath(); x.fill();
      }
    }
    x.strokeStyle = L.rim; x.lineWidth = 2.2;
    x.beginPath(); x.ellipse(cx, cy, R + bmax + 12, (R + bmax + 12) * k, 0, 0, TAU); x.stroke();
    x.strokeStyle = L.rim2; x.lineWidth = 1;
    x.beginPath(); x.ellipse(cx, cy, R - bmax - 8, (R - bmax - 8) * k, 0, 0, TAU); x.stroke();
    // the center: velvet, painted by the bells
    const Rc = R - bmax - 10;
    const cg = x.createRadialGradient(cx, cy - Rc * k * 0.3, Rc * 0.1, cx, cy, Rc);
    cg.addColorStop(0, L.center); cg.addColorStop(1, L.center2);
    x.fillStyle = cg; x.beginPath(); x.ellipse(cx, cy, Rc, Rc * k, 0, 0, TAU); x.fill();
    x.save(); x.beginPath(); x.ellipse(cx, cy, Rc, Rc * k, 0, 0, TAU); x.clip();
    x.translate(cx, cy); x.scale(1, k); x.rotate(-s * TAU / N);
    if (TUNE.center === 'mandala') { x.globalCompositeOperation = TUNE.look === 'fair' ? 'source-over' : 'lighter'; x.drawImage(this.paint, -Rc, -Rc, Rc * 2, Rc * 2); x.globalCompositeOperation = 'source-over'; }
    if (TUNE.center === 'dish') for (const d of this.dish) {
      const age = now - d.t; if (age < 0) continue;
      const a = Math.min(1, (14 - age) / 3), px = Math.cos(d.a) * d.r * Rc, py = Math.sin(d.a) * d.r * Rc;
      x.globalAlpha = a; x.fillStyle = `hsl(${d.hue},40%,82%)`; x.beginPath(); x.arc(px, py, 5, 0, TAU); x.fill();
      x.fillStyle = 'rgba(255,255,255,.8)'; x.beginPath(); x.arc(px - 1.5, py - 1.5, 1.6, 0, TAU); x.fill(); x.globalAlpha = 1;
    }
    x.restore();
    // the start: a gold star on the rim by slot 0, turning with it
    {
      const a = -Math.PI / 2 - s * TAU / N, rr = R + bmax + 7, px = cx + rr * Math.cos(a), py = cy + rr * Math.sin(a) * k;
      x.fillStyle = TUNE.look === 'fair' ? '#d9a441' : '#e8c46a'; x.beginPath();
      for (let j = 0; j < 10; j++) { const r2 = j % 2 ? 2.4 : 5.6, b2 = -Math.PI / 2 + j * Math.PI / 5; x.lineTo(px + r2 * Math.cos(b2), py + r2 * Math.sin(b2)); }
      x.closePath(); x.fill();
    }
    // slots and bells, the far side first
    const order = [...Array(N).keys()].map(i => [i, this.slotXY(i, s, G)]).sort((a, b) => a[1][1] - b[1][1]);
    for (const [i, [px, py]] of order) {
      const D = this.drag, over = D && D.moved && D.over === i;
      // the slot: a little cup
      x.fillStyle = L.cup; x.beginPath(); x.ellipse(px, py, bmax * 0.62, bmax * 0.62 * k, 0, 0, TAU); x.fill();
      x.strokeStyle = L.rim2; x.lineWidth = 1; x.stroke();
      const d = this.slots[i];
      if (d >= 0) this.drawBell(x, px, py, d, this.bellR(d, bmax), k, lift, this.glow.get(i) || 0, L);
      if (over) { x.strokeStyle = L.ink; x.lineWidth = 2; x.setLineDash([4, 4]); x.beginPath(); x.ellipse(px, py, bmax + 4, (bmax + 4) * k, 0, 0, TAU); x.stroke(); x.setLineDash([]); }
    }
    // the spouts and the marbles
    for (let sp = 0; sp < TUNE.spouts; sp++) this.drawSpout(x, sp, G, L);
    for (const m of this.marbles) this.drawMarble(x, m, now, s, G);
    // the tray
    this.drawTray(x, G, L);
    // a carried bell
    const D = this.drag;
    if (D && D.moved) this.drawBell(x, D.x, D.y - D.lift, D.d, this.bellR(D.d, bmax) * 1.1, k, lift, 0.4, L, true);
    if (!this.slots.some(v => v >= 0) && !D) {
      x.fillStyle = L.mute; x.font = '15px "Libre Caslon Text", Georgia, serif'; x.textAlign = 'center';
      x.fillText('Drag bells from the tray', cx, cy - 6); x.fillText('into the ring', cx, cy + 14);
    }
  }
  drawBell(x, px, py, d, r, k, lift, g, L, carried = false) {
    const h = r * 0.5 * lift + 2;                 // the dome's height on screen
    if (carried) { x.fillStyle = 'rgba(0,0,0,.25)'; x.beginPath(); x.ellipse(px, py + 14, r, r * k, 0, 0, TAU); x.fill(); }
    if (g > 0) { x.fillStyle = `hsla(${HUES[d]},95%,70%,${g * 0.45})`; x.beginPath(); x.ellipse(px, py - h / 2, r + 9 * g + 3, (r + 9 * g + 3) * k, 0, 0, TAU); x.fill(); }
    const dip = g * 1.5;
    // the bell's skirt, then its dome, lit from the top left
    x.fillStyle = bellColor(d, -16, L);
    x.beginPath(); x.ellipse(px, py + dip, r, r * k, 0, 0, TAU); x.fill();
    const top = py - h + dip, gr = x.createRadialGradient(px - r * 0.35, top - r * k * 0.35, r * 0.08, px, top, r);
    gr.addColorStop(0, bellColor(d, 30 + g * 10, L)); gr.addColorStop(0.55, bellColor(d, g * 12, L)); gr.addColorStop(1, bellColor(d, -8, L));
    x.fillStyle = gr; x.beginPath(); x.ellipse(px, top, r * 0.94, r * 0.94 * k, 0, 0, TAU); x.fill();
    // the handle's knob
    x.fillStyle = TUNE.look === 'fair' ? '#7a4a2a' : '#2a1c13';
    x.beginPath(); x.ellipse(px, top - h * 0.5, r * 0.2, r * 0.2 * (0.6 + 0.4 * k), 0, 0, TAU); x.fill();
    x.fillStyle = 'rgba(255,255,255,.35)'; x.beginPath(); x.ellipse(px - r * 0.06, top - h * 0.5 - r * 0.06, r * 0.08, r * 0.06, 0, 0, TAU); x.fill();
    const label = LABELS[TUNE.labels](d);
    if (label) {
      x.font = `600 ${Math.max(9, r * (label.length > 2 ? 0.48 : 0.62))}px Figtree, system-ui, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillStyle = 'rgba(0,0,0,.35)'; x.fillText(label, px + 0.8, top + r * k * 0.42 + 0.8);
      x.fillStyle = '#fff'; x.fillText(label, px, top + r * k * 0.42);
      x.textBaseline = 'alphabetic';
    }
  }
  drawSpout(x, sp, G, L) {
    const a = sp ? Math.PI / 2 : -Math.PI / 2, px = G.cx + G.R * Math.cos(a), py = G.cy + G.R * Math.sin(a) * G.k, mouth = py - 46;
    x.fillStyle = L.rim;
    x.fillRect(px - 4, sp ? mouth - 30 : 0, 8, sp ? 30 : mouth);
    x.beginPath(); x.moveTo(px - 11, mouth - 8); x.lineTo(px + 11, mouth - 8); x.lineTo(px + 5, mouth); x.lineTo(px - 5, mouth); x.closePath(); x.fill();
    x.fillStyle = 'rgba(255,255,255,.3)'; x.fillRect(px - 2.5, sp ? mouth - 30 : 0, 1.6, sp ? 22 : mouth - 8);
  }
  // A marble: falls from the spout, lands on its beat; off a bell it hops in toward the
  // middle, through an empty slot it drops away.
  drawMarble(x, m, now, s, G) {
    const a = m.sp ? Math.PI / 2 : -Math.PI / 2, sx = G.cx + G.R * Math.cos(a), sy = G.cy + G.R * Math.sin(a) * G.k, mouth = sy - 46;
    const t0 = m.tLand - TUNE.fall, f = (now - t0) / TUNE.fall;
    let px, py, r = 5.2, alpha = 1, shadow = null;
    if (f < 0) return;
    if (f < 1) { px = sx; py = mouth + (sy - 8 - mouth) * f * f; r = 5.2 + (1 - f) * 0.8; shadow = [sx, sy, f]; }
    else {
      const age = now - m.tLand, [qx, qy] = this.slotXY(m.slot, s, G);
      if (m.bell >= 0) {
        const p = Math.min(1, age / 0.55), tx = G.cx + (qx - G.cx) * 0.55, ty = G.cy + (qy - G.cy) * 0.55;
        px = qx + (tx - qx) * p; py = qy - 8 + (ty - qy + 8) * p - Math.sin(p * Math.PI) * 26;
        alpha = p < 0.75 ? 1 : 1 - (p - 0.75) / 0.25;
        if (age > 0.55) return;
      } else {
        const p = Math.min(1, age / 0.3); px = qx; py = qy - 8 + p * 10; r = 5.2 * (1 - p * 0.6); alpha = 1 - p;
        if (age > 0.3) return;
      }
    }
    if (shadow) { x.fillStyle = `rgba(0,0,0,${0.12 + 0.2 * shadow[2]})`; x.beginPath(); x.ellipse(shadow[0], shadow[1], 4 + 2 * shadow[2], (4 + 2 * shadow[2]) * G.k, 0, 0, TAU); x.fill(); }
    x.globalAlpha = alpha;
    const gr = x.createRadialGradient(px - r / 3, py - r / 3, 0.6, px, py, r); gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, TUNE.look === 'fair' ? '#8fa9b8' : '#b9cdd2');
    x.fillStyle = gr; x.beginPath(); x.arc(px, py, r, 0, TAU); x.fill();
    x.globalAlpha = 1;
  }
  drawTray(x, G, L) {
    const { Wp, trayY, trayH, bmax, k, lift } = G, w = Wp - 16, top = trayY - trayH / 2;
    x.fillStyle = L.tray; x.strokeStyle = L.trayEdge; x.lineWidth = 1.2;
    x.beginPath(); x.roundRect ? x.roundRect(8, top, w, trayH, 14) : x.rect(8, top, w, trayH); x.fill(); x.stroke();
    const gap = Wp / (BELLS + 0.6), tb = Math.min(gap * 0.42, bmax);
    for (let d = 0; d < BELLS; d++) {
      const [px, py] = this.trayXY(d, G), held = this.held === d;
      if (held) { x.strokeStyle = L.ink; x.lineWidth = 2; x.beginPath(); x.ellipse(px, py, tb + 6, (tb + 6) * k, 0, 0, TAU); x.stroke(); }
      const carrying = this.drag && this.drag.moved && this.drag.from === 'tray' && this.drag.d === d;
      x.globalAlpha = carrying ? 0.45 : 1;
      this.drawBell(x, px, py + (held ? -3 : 3), d, this.bellR(d, tb), k, lift, 0, L);
      x.globalAlpha = 1;
    }
  }
}
