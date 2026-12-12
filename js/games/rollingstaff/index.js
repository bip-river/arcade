// Rolling staff, a music toy (the Music toys family; Jack's pick, 2026-12-12). A marble rolls
// left to right across a music staff and rings each bell it reaches. Across is time, up is
// pitch, so the bells are the notes of a tune, written where a player can read them.
//
// A new player starts with a ready-made tune (all public domain), plays it, then changes it:
// drag a bell up or down to change its note, along to change when it rings, tap the staff to
// add one, carry one to the trash can to take it away. Tracing a tune and starting from an
// empty staff come later in the game; so does learning to read the staff, step by step.
//
// Family picks that hold here (2026-12-11): no win and no score, only gentle ideas to try; a
// band that follows, with a switch, on at first (the player leads, the band covers); every
// note fits; the last piece is kept as it was left, and favorites are kept by name; the toy
// has its own instruments; deleting is by the round trash can at the foot (Bell drops).
//
// rules.js holds what Node can test; voice.js the sound; this file the screen and touch.

import { el, clamp } from '../../core/util.js';
import { store } from '../../core/store.js';
import { sound } from '../../core/sound.js';
import { haptics } from '../../core/haptics.js';
import { guideHint } from '../../guides/index.js';
import * as R from './rules.js';
import { Voices, INSTS, INST_IDS } from './voice.js';

export { R, INSTS };

// The feel, in one place, so the options page can set it live.
//   motion   'hop' bell to bell, 'roll' along a track through the bells, 'sweep' a light over a rail
//   look     'paper', 'night', or 'auto' (night when the phone is in dark mode)
//   bell     'round' (a note-head bell), 'hand' (a little hand bell), 'bar' (a short bell bar)
//   color    'letter' (each note its own color, the same in every octave), 'height', 'brass'
//   names    'off', 'side' (letters down the left edge), 'bells' (on every bell)
//   snap     where a bell can sit along: every 4 (beat), 2 (half beat) or 1 (quarter beat) sixteenths
//   gap      the space between two lines, px (the staff's size); beat: px a beat takes across
//   tempo    times the tune's own speed; band: band level; ring: how long bells ring; arc: hop height
//   bandMode 'tune' (the tune's chords while a bar is as written, then it follows), 'follow', 'off'
//   inst     'own' (each tune its own instrument) or one for all
//   end      'stop' at the end, or 'again' from the top; chords: two bells may ring at once
//   guides   faint beat lines across the staff; ideas: the gentle cards at the foot
export const TUNE = {
  motion: 'hop', look: 'auto', bell: 'round', color: 'letter', names: 'side', snap: 2, gap: 40, beat: 96,
  tempo: 1, band: 1, ring: 1, arc: 1, bandMode: 'tune', inst: 'own', end: 'stop', chords: true, guides: true, ideas: true, room: 0.24,
};
export const TODAY = { ...TUNE };
// The tunes offered, in order; the first is the one a new player starts with.
export const TUNES_ON = R.TUNES.map(t => t.id);

const COLORS = { C: '#d9483b', D: '#ec8a2c', E: '#dcb12a', F: '#5fae45', G: '#2a9d94', A: '#4673c4', B: '#9257c0' };
const LOOKS = {
  paper: { bg0: '#f6efdd', bg1: '#ede2c8', ink: '#3a2f25', line: 'rgba(58,47,37,.62)', faint: 'rgba(58,47,37,.12)', strip: 'rgba(246,239,221,.94)', glow: 0.5, marble: ['#ffffff', '#b9c9d2', '#5b7180'], track: 'rgba(140,105,50,.55)' },
  night: { bg0: '#0f1a2c', bg1: '#18263f', ink: '#efe6d2', line: 'rgba(222,196,140,.6)', faint: 'rgba(222,196,140,.12)', strip: 'rgba(15,26,44,.94)', glow: 1, marble: ['#ffffff', '#cfe3ec', '#6f8fa0'], track: 'rgba(222,196,140,.5)' },
};
const look = () => LOOKS[TUNE.look === 'auto' ? (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'night' : 'paper') : TUNE.look] || LOOKS.paper;
const colorOf = s => (TUNE.color === 'brass' ? '#c49a4a' : TUNE.color === 'height' ? `hsl(${20 + (s - R.S_LO) * 21},62%,52%)` : COLORS[R.letterOf(s)]);

// Gentle cards at the foot of the staff, one at a time (family pick: prompts, no score).
export const IDEAS = [
  { id: 'listen', text: t => `Tap Play to hear ${t}.` },
  { id: 'change', text: () => 'Drag a bell up or down, then play it again.' },
  { id: 'add', text: () => 'Tap an empty spot on the staff to add a bell.' },
  { id: 'move', text: () => 'Drag a bell along to change when it rings.' },
  { id: 'tune', text: () => 'Tap Tunes to try another tune.' },
];

const clock = () => performance.now() / 1000;
const LEAD = 4;                 // the marble drops in a beat before the first bell
const KEPT_MAX = 30;
let styled = false;
function style() {
  if (styled) return; styled = true;
  document.head.append(el('style', { text: `
.rs { position: absolute; inset: 0; overflow: hidden; }
.rs-cv { display: block; touch-action: none; }
.rs-idea { position: absolute; left: 50%; bottom: 12px; transform: translateX(-50%); width: max-content; max-width: calc(100% - 32px);
  font: italic 15px/1.35 "Libre Caslon Text", Georgia, serif; color: #f3ead6; background: rgba(40,32,24,.82); border: 1px solid rgba(201,165,91,.5);
  border-radius: 18px; padding: 8px 16px; min-height: 36px; text-align: center; cursor: pointer; transition: background .4s, color .4s; }
.rs-idea.met { background: rgba(201,165,91,.95); color: #1c1917; font-style: normal; }
.rs.carry .rs-idea { visibility: hidden; }` }));
}

export default class RollingStaff {
  constructor({ stage, shell }) {
    style();
    this.stage = stage; this.shell = shell; this.dead = false;
    this.wrap = el('div', { class: 'rs' });
    this.cv = el('canvas', { class: 'rs-cv', 'aria-label': 'The staff. Bells on its lines and spaces are notes; a marble rolls across and rings them. Tap to add a bell, drag one to change it.' });
    this.idea = el('button', { class: 'rs-idea', type: 'button', hidden: true });
    this.idea.addEventListener('click', () => this.nextIdea(true));
    this.wrap.append(this.cv, this.idea);
    stage.append(this.wrap);
    this.notes = []; this.hist = []; this.swing = new Map(); this.ripples = [];
    this.cam = 0; this.playing = false; this.dirty = true;
    this.cv.addEventListener('pointerdown', e => this.down(e));
    this.cv.addEventListener('pointermove', e => this.move(e));
    this.cv.addEventListener('pointerup', e => this.up(e));
    this.cv.addEventListener('pointercancel', () => { this.drag = null; this.wrap.classList.remove('carry'); this.dirty = true; });
    this.cv.addEventListener('wheel', e => { e.preventDefault(); this.cam = this.clampCam(this.cam + (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY)); this.follow = false; this.dirty = true; }, { passive: false });
    this.wrap.addEventListener('touchstart', e => haptics.hold(e), { passive: false });
    this.ro = new ResizeObserver(() => { this.dirty = true; });
    this.ro.observe(this.stage);
    this.onHide = () => { if (document.hidden) this.stop(); };
    document.addEventListener('visibilitychange', this.onHide);
    this.dark = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : null;
    this.onDark = () => { this.dirty = true; };
    if (this.dark && this.dark.addEventListener) this.dark.addEventListener('change', this.onDark);
  }

  get rules() {
    return 'Play: Tap Play. A marble rolls across the staff and rings each bell it reaches. Across is time; higher on the staff is a higher note.\nChange the tune: Drag a bell up or down to change its note, or along to change when it rings. You hear its note as you drag. Tap the staff to add a bell; tap a bell to hear it. To take one away, carry it to the trash can at the foot.\nThe staff: Bells sit on the lines and in the spaces between them. Each line and space is one note, and every note fits the tune, so nothing sounds wrong. Drag the empty staff, or the strip along the top, to see the rest of it.\nBand: A quiet band plays chords under the bells, and changes them to fit what you write. Turn it off in the menu.\n\nThere is nothing to win. Ideas at the foot suggest things to try; tap one to see another. Keep saves a piece under a name you give it, and Tunes opens it again, or another tune.';
  }

  start() {
    this.shell.tools([
      { id: 'play', label: 'Play', primary: true, onTap: () => this.toggle() },
      { id: 'undo', label: 'Undo', onTap: () => this.undo() },
      { id: 'keep', label: 'Keep', onTap: () => this.keep() },
      { id: 'tunes', label: 'Tunes', onTap: () => this.tunes() },
    ]);
    this.band = store.get('rollingstaff:band', true) !== false;
    const nm = store.get('rollingstaff:names', null); if (['off', 'side', 'bells'].includes(nm)) TUNE.names = nm;
    this.ideasOn = store.get('rollingstaff:ideas', true) !== false;
    this.ideaAt = clamp(store.get('rollingstaff:idea', 0) | 0, 0, IDEAS.length);
    const saved = store.get('save:rollingstaff');
    if (R.validPiece(saved)) this.openPiece(saved); else this.openTune(TUNES_ON[0] || 'ode');
    this.showIdea();
    this.loop();
  }

  destroy() {
    this.dead = true;
    this.stop();
    this.save();
    this.ro.disconnect();
    document.removeEventListener('visibilitychange', this.onHide);
    if (this.dark && this.dark.removeEventListener) this.dark.removeEventListener('change', this.onDark);
    clearTimeout(this.ideaTimer);
    this.wrap.remove();
  }
  pause() { this.save(); }

  // ---- the piece ----
  openTune(id) {
    const tune = R.TUNE_BY[id] || R.TUNES[0];
    this.openPiece(R.pieceOf(tune.id, R.staffTune(tune).notes));
  }
  openPiece(p) {
    const was = this.playing;
    this.stop();
    this.tune = R.TUNE_BY[p.tune]; this.piece = R.staffTune(this.tune);
    this.notes = R.notesOf(p); this.name = p.name || ''; this.inst = INSTS[p.inst] ? p.inst : '';
    this.hist = []; this.swing.clear(); this.ripples = []; this.cam = 0; this.chordsAt = null;
    if (was) this.play();
    this.changed(false);
    this.showIdea();
  }
  current() { return R.pieceOf(this.tune.id, this.notes, { ...(this.name ? { name: this.name } : {}), ...(this.inst ? { inst: this.inst } : {}) }); }
  asWritten() { return R.sameNotes(this.notes, this.piece.notes); }
  save() { if (this.tune) store.set('save:rollingstaff', this.current()); }
  len() { return R.staffLen(this.notes, this.piece.len, this.piece.bar, this.piece.pick); }
  instOf() { return this.inst || (TUNE.inst === 'own' ? this.tune.inst : TUNE.inst) || 'bell'; }
  changed(saveIt = true) {
    this.chordsAt = null;
    if (saveIt && this.keptIndex() < 0) this.name = '';
    this.refresh(); if (saveIt) this.save();
    this.dirty = true;
  }
  refresh() {
    const title = this.name || (this.tune.short + (this.asWritten() ? '' : ', changed'));
    this.shell.status([['Tune', title], ['Bells', String(this.notes.length)]]);
    this.shell.tool('play', { label: this.playing ? 'Stop' : 'Play' });
    this.shell.tool('undo', { disabled: !this.hist.length });
    const k = this.keptIndex() >= 0;
    this.shell.tool('keep', { label: k ? 'Unkeep' : 'Keep', disabled: !this.notes.length && !k });
  }
  remember() { this.hist.push(JSON.stringify(this.notes)); if (this.hist.length > 100) this.hist.shift(); }
  undo() {
    const last = this.hist.pop();
    if (last == null) return;
    this.notes = JSON.parse(last);
    this.changed();
  }
  backToTune() {
    if (this.asWritten()) { this.shell.toast('It’s already as written.'); return; }
    this.remember(); this.notes = this.piece.notes.map(n => ({ ...n })); this.name = ''; this.changed();
  }

  // ---- geometry: screen px from the piece's time (sixteenths) and steps ----
  geo() {
    const Wp = this.stage.clientWidth, Hp = this.stage.clientHeight;
    const gap = clamp(TUNE.gap, 20, Math.max(20, (Hp - 150) / 10.5)), sp = gap / 2;
    const u = TUNE.beat / 4, L = (TUNE.names === 'side' ? 40 : 14) + Math.max(14, sp * 1.1);
    const cy = Math.round(Hp * 0.47 + gap * 0.6);
    return { Wp, Hp, gap, sp, u, L, cy, rx: Math.max(9, sp * 0.92), ry: Math.max(7, sp * 0.74) };
  }
  xOf(t, g = this.geo()) { return g.L + t * g.u - this.cam; }
  yOf(s, g = this.geo()) { return g.cy - (s - 6) * g.sp; }
  clampCam(c, g = this.geo()) { return clamp(c, 0, Math.max(0, g.L + this.len() * g.u + 60 - g.Wp)); }
  snapAt(px, py, g = this.geo()) {
    const raw = (px + this.cam - g.L) / g.u, k = TUNE.snap;
    return { t: clamp(Math.round(raw / k) * k, 0, this.len() - 1), s: clamp(Math.round((g.cy - py) / g.sp) + 6, R.S_LO, R.S_HI) };
  }
  hit(px, py, g = this.geo()) {
    let best = null, bd = Math.max(22, g.rx + 8);
    for (const n of this.notes) {
      const d = Math.hypot(this.xOf(n.t, g) - px, (this.yOf(n.s, g) - py) * 1.15);
      if (d < bd) { bd = d; best = n; }
    }
    return best;
  }
  bin(g = this.geo()) { return [g.Wp / 2, g.Hp - 46]; }
  binned(px, py, g = this.geo()) { const [bx, by] = this.bin(g); return Math.hypot(px - bx, py - by) < 44; }

  // ---- time and sound ----
  s16() { return 60 / (this.tune.bpm * TUNE.tempo) / 4; }
  tau(now = clock()) { return (now - this.p0) / this.s16() - LEAD; }
  out() {
    const o = sound.toyOut();
    if (!o) return null;
    if (!this.v || this.v.ac !== o.ac) this.v = new Voices(o.ac, o.out);
    return o;
  }
  toggle() { if (this.playing) this.stop(); else this.play(); }
  play() {
    sound.unlock();
    if (!this.out() && !sound.volume) this.shell.toast('The volume is off. Turn it up in the menu.');
    if (this.v) this.v.warm([...new Set(this.notes.map(n => this.midi(n.s)))], this.instOf(), TUNE.ring);
    this.playing = true; this.p0 = clock() + 0.12; this.sched = -LEAD; this.lastTau = -LEAD; this.follow = true; this.ended = false;
    this.refresh(); this.dirty = true;
  }
  stop() {
    if (!this.playing) return;
    this.playing = false;
    if (!this.dead) { this.refresh(); this.save(); this.dirty = true; }
  }
  midi(s) { return R.midiOfStep(s) + (INSTS[this.instOf()] || INSTS.bell).reg; }
  velOf(n) {
    const at = R.mod(n.t - this.piece.pick, this.piece.bar);
    return at === 0 ? 0.86 : at % 4 === 0 ? 0.74 : 0.64;
  }
  ringNote(n, when, vel) {
    const o = this.out();
    if (!o) return;
    const pan = clamp((n.s - 5) * 0.05, -0.4, 0.4);
    this.v.ring(this.midi(n.s), when, vel * (0.97 + Math.random() * 0.06), pan, this.instOf(), { ring: TUNE.ring, room: TUNE.room });
  }
  preview(s) {
    const o = this.out();
    if (!o) return;
    this.ringNote({ s, t: 0 }, o.ac.currentTime + 0.005, 0.6);
  }
  chords() {
    if (!this.chordsAt) this.chordsAt = R.bandChords(this.notes, { ...this.piece, len: this.len(), orig: TUNE.bandMode === 'tune' ? this.piece.notes : null, chords: TUNE.bandMode === 'tune' ? this.piece.chords : null });
    return this.chordsAt;
  }
  // Notes and chords from the last scheduled moment to a little ahead, timed on the audio clock.
  schedule(tau) {
    const ahead = tau + 0.2 / this.s16(), from = this.sched;
    if (ahead <= from) return;
    this.sched = ahead;
    const o = this.out();
    if (!o) return;
    const at = t => o.ac.currentTime + Math.max(0, (t - tau) * this.s16()) + 0.01;
    for (const n of this.notes) if (n.t >= from && n.t < ahead) {
      const top = R.leads(this.notes.filter(m => m.t === n.t))[0];
      this.ringNote(n, at(n.t), this.velOf(n) * (top && top.s !== n.s ? 0.8 : 1));
    }
    if (this.band && TUNE.bandMode !== 'off' && TUNE.band > 0) {
      for (const c of this.chords()) if (!c.rest && c.t >= from && c.t < ahead) {
        const v = R.voicing(c.c), hold = c.len * this.s16();
        for (const m of v.pad) this.v.tone('pad', m, at(c.t), 0.55, Math.max(0.2, hold - 0.25), TUNE.band);
        this.v.tone('bass', v.bass, at(c.t), 0.8, Math.min(0.6, hold * 0.5), TUNE.band);
      }
    }
  }

  loop() {
    if (this.dead) return;
    const now = clock(), dt = Math.min(0.05, now - (this.last || now)), g = this.geo();
    this.last = now;
    if (this.playing) {
      const tau = this.tau(now);
      this.schedule(tau);
      // the bells the marble has reached since the last frame swing and send out a ring
      for (const n of this.notes) if (n.t > this.lastTau && n.t <= tau) {
        this.swing.set(R.keyOf(n), now);
        this.ripples.push({ t: n.t, s: n.s, at: now, c: colorOf(n.s) });
        if (this.ripples.length > 24) this.ripples.shift();
      }
      this.lastTau = tau;
      const end = R.endOf(this.notes);
      if (this.follow) {
        const mx = g.L + tau * g.u, want = this.clampCam(mx - g.Wp * 0.34, g);
        this.cam += (want - this.cam) * Math.min(1, dt * 5);
      }
      if (tau > end + 4) {
        if (!this.ended) { this.ended = true; this.heardToEnd(); }
        if (TUNE.end === 'again' && this.playing) { this.p0 = clock() + 0.3; this.sched = -LEAD; this.lastTau = -LEAD; this.ended = false; }
        else this.stop();
      }
      if (this.notes.length) sound.toyOut();         // keeps the audio awake while it plays
      this.dirty = true;
    }
    if (this.swing.size || this.ripples.length) this.dirty = true;
    if (this.drag && this.drag.edge) { this.cam = this.clampCam(this.cam + this.drag.edge * dt * 420, g); this.dragTo(this.drag.px, this.drag.py, g); this.dirty = true; }
    if (this.dirty) { this.dirty = false; this.draw(g, now); }
    requestAnimationFrame(() => this.loop());
  }

  // ---- touch ----
  pt(e) { const b = this.cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; }
  down(e) {
    if (this.drag) return;
    sound.unlock();
    try { this.cv.setPointerCapture(e.pointerId); } catch { /* fine */ }
    const [px, py] = this.pt(e), g = this.geo();
    if (py < 30) { this.drag = { kind: 'map', px, py }; this.mapTo(px, g); return; }
    const n = this.hit(px, py, g);
    if (n) this.drag = { kind: 'bell', n, from: { t: n.t, s: n.s }, x0: px, y0: py, px, py, moved: false };
    else this.drag = { kind: 'staff', x0: px, y0: py, cam0: this.cam, moved: false };
  }
  move(e) {
    const D = this.drag;
    if (!D) return;
    const [px, py] = this.pt(e), g = this.geo();
    if (D.kind === 'map') { this.mapTo(px, g); return; }
    if (!D.moved && Math.hypot(px - D.x0, py - D.y0) > 7) {
      D.moved = true;
      if (D.kind === 'bell') { this.remember(); this.wrap.classList.add('carry'); }
    }
    if (!D.moved) return;
    if (D.kind === 'staff') { this.cam = this.clampCam(D.cam0 - (px - D.x0), g); this.follow = false; this.dirty = true; return; }
    D.px = px; D.py = py;
    D.edge = px < 30 ? -1 : px > g.Wp - 30 ? 1 : 0;
    this.dragTo(px, py, g);
  }
  dragTo(px, py, g) {
    const D = this.drag, at = this.snapAt(px, py, g);
    D.bin = this.binned(px, py, g);
    if (at.t !== D.n.t || at.s !== D.n.s) {
      const newNote = at.s !== D.n.s;
      D.n.t = at.t; D.n.s = at.s; this.chordsAt = null;
      if (newNote && !D.bin) { this.preview(at.s); haptics.tick(); }
    }
    this.dirty = true;
  }
  up() {
    const D = this.drag;
    if (!D) return;
    this.drag = null; this.wrap.classList.remove('carry'); this.dirty = true;
    if (D.kind === 'map') return;
    if (D.kind === 'staff') {
      if (D.moved) return;
      const at = this.snapAt(D.x0, D.y0);
      const there = this.notes.find(n => n.t === at.t && n.s === at.s);
      if (there) { this.preview(there.s); this.swing.set(R.keyOf(there), clock()); return; }
      if (this.notes.length >= 400) { this.shell.toast('That’s as many bells as the staff holds.'); return; }
      this.remember();
      if (!TUNE.chords) this.notes = this.notes.filter(n => n.t !== at.t);
      this.notes.push(at); this.notes = R.sortNotes(this.notes);
      this.preview(at.s); haptics.tick(); this.swing.set(R.keyOf(at), clock());
      this.met('add');
      this.changed();
      return;
    }
    // a bell
    if (!D.moved) { this.preview(D.n.s); this.swing.set(R.keyOf(D.n), clock()); return; }
    if (D.bin) { this.notes = this.notes.filter(n => n !== D.n); haptics.tick(); this.changed(); return; }
    // one bell to a line or space at a time; with chords off, one bell to a moment
    this.notes = this.notes.filter(n => n === D.n || !(n.t === D.n.t && (n.s === D.n.s || !TUNE.chords)));
    this.notes = R.sortNotes(this.notes);
    if (D.n.s !== D.from.s) this.movedPitch = true;
    if (D.n.t !== D.from.t) this.met('move');
    this.changed();
  }
  mapTo(px, g) {
    const full = g.L + this.len() * g.u + 60, k = full / g.Wp;
    this.cam = this.clampCam(px * k - g.Wp / 2, g); this.follow = false; this.dirty = true;
  }

  // ---- ideas ----
  idText() { const I = IDEAS[this.ideaAt]; return I ? I.text(this.tune ? this.tune.name : 'the tune') : ''; }
  showIdea() {
    const on = TUNE.ideas && this.ideasOn && this.ideaAt < IDEAS.length;
    this.idea.hidden = !on;
    if (on) { this.idea.textContent = this.idText(); this.idea.classList.remove('met'); this.idea.setAttribute('aria-label', `Idea: ${this.idText()} Tap for another.`); }
  }
  met(id) {
    if (!this.ideasOn || this.ideaAt >= IDEAS.length || this.metNow || IDEAS[this.ideaAt].id !== id) return;
    this.metNow = true;
    this.idea.textContent = 'Lovely!';
    this.idea.classList.add('met');
    this.ideaTimer = setTimeout(() => { this.metNow = false; this.nextIdea(); }, 2400);
  }
  nextIdea(skip = false) {
    clearTimeout(this.ideaTimer); this.metNow = false;
    this.ideaAt++;
    if (skip && this.ideaAt >= IDEAS.length) this.ideaAt = 0;
    store.set('rollingstaff:idea', this.ideaAt);
    this.showIdea();
  }
  heardToEnd() {
    if (this.asWritten()) this.met('listen');
    else if (this.movedPitch) this.met('change');
  }
  setIdeas(on) { this.ideasOn = on; store.set('rollingstaff:ideas', on); if (on && this.ideaAt >= IDEAS.length) this.ideaAt = 0; this.showIdea(); }
  setBand(on) { this.band = on; store.set('rollingstaff:band', on); }

  // ---- keeping ----
  kept() { const k = store.get('rollingstaff:kept', []); return Array.isArray(k) ? k.filter(R.validPiece) : []; }
  keptIndex() { return this.kept().findIndex(p => p.tune === this.tune.id && R.sameNotes(R.notesOf(p), this.notes)); }
  keep() {
    const list = this.kept(), i = this.keptIndex();
    if (i >= 0) {
      const gone = list.splice(i, 1)[0];
      store.set('rollingstaff:kept', list);
      this.shell.toast(`${gone.name} is no longer kept.`);
      this.name = ''; this.refresh(); this.save();
      return;
    }
    if (!this.notes.length) return;
    const used = new Set(list.map(p => (p.name || '').toLowerCase()));
    this.shell.dialog({
      title: 'Name this piece',
      input: { placeholder: 'A name', max: 30, label: 'Piece name', check: w => (used.has(w.toLowerCase()) ? 'A kept piece already has that name.' : '') },
      actions: [{ label: 'Cancel' }, { label: 'Keep', primary: true, onTap: w => this.keepAs(w) }],
    });
  }
  keepAs(name) {
    name = String(name || '').trim().slice(0, 30);
    if (!name || !this.notes.length) return;
    const list = this.kept();
    this.name = name;
    list.push(this.current());
    while (list.length > KEPT_MAX) list.shift();
    store.set('rollingstaff:kept', list);
    this.shell.toast(`Kept as ${name}.`);
    this.refresh(); this.save();
  }
  tunes() {
    const list = this.kept();
    let close = null;
    const go = f => { close(); f(); };
    close = this.shell.dialog({
      title: 'Tunes',
      text: list.length ? 'Open a piece you kept, or a tune as written.' : 'Pick a tune. Pieces you keep show here too.',
      center: true,
      buttons: [
        ...list.slice().reverse().map(p => ({ label: `${p.name} · ${R.TUNE_BY[p.tune].short}`, onTap: () => go(() => this.openPiece(p)) })),
        ...TUNES_ON.map(id => R.TUNE_BY[id]).filter(Boolean).map(t => ({ label: t.name, onTap: () => go(() => { this.openTune(t.id); if (t.id !== TUNES_ON[0]) this.met('tune'); }) })),
      ],
      actions: [{ label: 'Close', primary: true }],
    });
  }
  setInst(i) { this.inst = i === this.tune.inst ? '' : i; this.preview(5); this.save(); }
  setTempo(v) {
    if (this.playing) { const tau = this.tau(); TUNE.tempo = v; this.p0 = clock() - (tau + LEAD) * this.s16(); this.sched = tau; } else TUNE.tempo = v;
  }

  menu() {
    return [
      { label: 'Back to the tune as written', onTap: () => this.backToTune() },
      { label: 'Sound', seg: INST_IDS.map(i => ({ label: INSTS[i].name, checked: () => this.instOf() === i, onTap: () => this.setInst(i) })) },
      { label: 'Note names', seg: [['off', 'Off'], ['side', 'At the side'], ['bells', 'On bells']].map(([v, l]) => ({ label: l, checked: () => TUNE.names === v, onTap: () => { TUNE.names = v; store.set('rollingstaff:names', v); this.dirty = true; } })) },
      { label: 'Band', checked: () => this.band, hint: 'On', stay: true, onTap: () => this.setBand(!this.band) },
      { label: 'Ideas to try', checked: () => this.ideasOn, hint: 'On', stay: true, onTap: () => this.setIdeas(!this.ideasOn) },
      { label: 'How to play', onTap: () => this.shell.howto('rollingstaff', 'Rolling staff', this.rules) },
      { label: 'Strategy', hint: guideHint('rollingstaff'), onTap: () => this.shell.guide('rollingstaff') },
    ];
  }
  onKey(e) {
    const k = e.key.toLowerCase();
    if (k === ' ') { e.preventDefault(); this.toggle(); }
    else if ((k === 'z' && (e.ctrlKey || e.metaKey)) || k === 'u') { e.preventDefault(); this.undo(); }
  }

  // ---- drawing ----
  draw(g = this.geo(), now = clock()) {
    if (this.dead || !this.tune) return;
    const { Wp, Hp, sp, u, L, rx, ry } = g, dpr = Math.min(3, window.devicePixelRatio || 1), cv = this.cv;
    if (Wp <= 0 || Hp <= 0) return;
    const w = Math.round(Wp * dpr), h = Math.round(Hp * dpr);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; cv.style.width = Wp + 'px'; cv.style.height = Hp + 'px'; }
    const x = cv.getContext('2d'), P = look(), len = this.len();
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    const bg = x.createLinearGradient(0, 0, 0, Hp); bg.addColorStop(0, P.bg0); bg.addColorStop(1, P.bg1);
    x.fillStyle = bg; x.fillRect(0, 0, Wp, Hp);
    const X = t => this.xOf(t, g), Y = s => this.yOf(s, g), x0 = X(0) - Math.max(14, sp * 1.1), x1 = X(len);
    const tVis0 = (this.cam - L) / u - 4, tVis1 = (this.cam - L + Wp) / u + 4;
    // beat guides, then bar lines, then the five lines
    if (TUNE.guides) {
      x.strokeStyle = P.faint; x.lineWidth = 1; x.setLineDash([2, 5]);
      for (let t = Math.ceil(Math.max(0, tVis0) / 4) * 4; t <= Math.min(len, tVis1); t += 4) { const xx = X(t); x.beginPath(); x.moveTo(xx, Y(11)); x.lineTo(xx, Y(1)); x.stroke(); }
      x.setLineDash([]);
    }
    x.strokeStyle = P.line; x.lineWidth = 1.3;
    for (const s of R.LINES) { x.beginPath(); x.moveTo(Math.max(0, x0), Y(s)); x.lineTo(Math.min(Wp, x1), Y(s)); x.stroke(); }
    const { bar, pick } = this.piece;
    for (let t = pick; t <= len; t += bar) {
      if (t === 0) continue;
      const xx = X(t);
      if (xx < -4 || xx > Wp + 4) continue;
      x.lineWidth = t >= len ? 3 : 1.3; x.beginPath(); x.moveTo(xx, Y(10)); x.lineTo(xx, Y(2)); x.stroke();
    }
    x.lineWidth = 1.3; x.beginPath(); x.moveTo(x0, Y(10)); x.lineTo(x0, Y(2)); x.stroke();
    // the end of the tune as written: a soft double bar, then room to write on
    const endW = this.piece.len;
    if (endW < len) { const xx = X(endW); x.strokeStyle = P.faint; x.lineWidth = 4; x.beginPath(); x.moveTo(xx, Y(10)); x.lineTo(xx, Y(2)); x.stroke(); }
    // the track the marble rolls along, or the rail under the staff
    const ls = R.leads(this.notes);
    if (TUNE.motion === 'roll' && ls.length) {
      x.strokeStyle = P.track; x.lineWidth = 2.5; x.lineCap = 'round'; x.beginPath();
      const ta = Math.max(ls[0].t - 1.5, tVis0), tb = Math.min(ls[ls.length - 1].t + 2, tVis1);
      for (let t = ta, first = true; t <= tb; t += 0.25) {
        const m = R.marbleAt(ls, t, 'roll'), yy = Y(m.s) - ry - 1.5;
        if (first) { x.moveTo(X(t), yy); first = false; } else x.lineTo(X(t), yy);
      }
      x.stroke();
    } else if (TUNE.motion === 'sweep') {
      const yy = Y(R.S_LO - 2.2) + sp * 0.62 + 1.5;
      x.strokeStyle = P.track; x.lineWidth = 3; x.beginPath(); x.moveTo(Math.max(0, x0), yy); x.lineTo(Math.min(Wp, x1), yy); x.stroke();
    }
    // ripples where bells were struck
    this.ripples = this.ripples.filter(r => now - r.at < 0.9);
    for (const r of this.ripples) {
      const k = (now - r.at) / 0.9;
      x.strokeStyle = r.c; x.globalAlpha = (1 - k) * 0.55 * P.glow + 0.1 * (1 - k); x.lineWidth = 2;
      x.beginPath(); x.ellipse(X(r.t), Y(r.s), rx + k * sp * 2.2, ry + k * sp * 1.7, 0, 0, 7); x.stroke();
    }
    x.globalAlpha = 1;
    // the bells
    const D = this.drag && this.drag.kind === 'bell' && this.drag.moved ? this.drag : null;
    for (const n of this.notes) {
      if (n.t < tVis0 || n.t > tVis1) continue;
      const k = R.keyOf(n), at = this.swing.get(k);
      let sw = 0;
      if (at != null) { const e = now - at; if (e > 1.4) this.swing.delete(k); else sw = Math.sin(e * 22) * Math.exp(-e * 3.2) * 0.32; }
      const glow = at != null ? Math.max(0, 1 - (now - at) / 0.6) : 0;
      x.globalAlpha = D && D.n === n && D.bin ? 0.3 : 1;
      this.drawBell(x, g, P, n, X(n.t), Y(n.s), sw, glow, D && D.n === n);
    }
    x.globalAlpha = 1;
    // the letters down the left edge, over a strip the staff slides under
    if (TUNE.names === 'side') {
      const sw0 = 34;
      x.fillStyle = P.strip; x.fillRect(0, Y(R.S_HI) - sp, sw0, Y(R.S_LO) - Y(R.S_HI) + 2 * sp);
      x.font = `600 ${Math.round(clamp(sp * 0.8, 10, 14))}px system-ui, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
      for (let s = R.S_LO; s <= R.S_HI; s++) { x.fillStyle = TUNE.color === 'letter' ? COLORS[R.letterOf(s)] : P.ink; x.globalAlpha = R.onLine(s) && s >= 2 && s <= 10 ? 1 : 0.7; x.fillText(R.letterOf(s), sw0 / 2, Y(s)); }
      x.globalAlpha = 1;
    }
    // the marble
    if (this.playing || TUNE.motion !== 'sweep') {
      const tau = this.playing ? this.tau(now) : (ls.length ? ls[0].t - (TUNE.motion === 'hop' ? 0 : LEAD) : 0);
      if (this.playing || !this.playing) {
        const m = R.marbleAt(ls, tau, TUNE.motion, TUNE.arc), mr = Math.max(6, sp * 0.6);
        const mx = X(m.t), my = TUNE.motion === 'sweep' ? Y(m.s) : Y(m.s) - ry - mr + 1 - m.lift * sp;
        if (TUNE.motion === 'sweep' && this.playing) {
          const gr = x.createLinearGradient(mx - 10, 0, mx + 10, 0); gr.addColorStop(0, 'rgba(255,230,160,0)'); gr.addColorStop(0.5, `rgba(255,220,140,${0.28 * P.glow + 0.12})`); gr.addColorStop(1, 'rgba(255,230,160,0)');
          x.fillStyle = gr; x.fillRect(mx - 10, Y(R.S_HI) - sp, 20, my - Y(R.S_HI) + sp);
        }
        if (this.playing || ls.length) this.drawMarble(x, P, mx, my, mr, this.playing ? 1 : 0.55, m.t);
      }
    }
    // the strip along the top: the whole piece, small, and where the screen is
    this.drawMap(x, g, P, len);
    // the trash can, while a bell is carried
    if (D) {
      const [bx, by] = this.bin(g), hot = D.bin;
      x.fillStyle = hot ? 'rgba(165,42,33,.92)' : 'rgba(40,32,24,.78)';
      x.beginPath(); x.arc(bx, by, hot ? 30 : 26, 0, 7); x.fill();
      x.strokeStyle = '#f3ead6'; x.lineWidth = 2; x.lineJoin = 'round';
      x.beginPath(); x.moveTo(bx - 9, by - 7); x.lineTo(bx + 9, by - 7); x.moveTo(bx - 3, by - 10); x.lineTo(bx + 3, by - 10);
      x.moveTo(bx - 7, by - 7); x.lineTo(bx - 6, by + 10); x.lineTo(bx + 6, by + 10); x.lineTo(bx + 7, by - 7); x.stroke();
      // and the carried bell's note, big, above the finger
      if (!hot) {
        const nm = R.letterOf(D.n.s), tx = clamp(D.px, 30, Wp - 30), ty = Math.max(46, D.py - 62);
        x.fillStyle = 'rgba(40,32,24,.85)'; x.beginPath(); x.arc(tx, ty, 21, 0, 7); x.fill();
        x.fillStyle = colorOf(D.n.s); x.beginPath(); x.arc(tx, ty, 17, 0, 7); x.fill();
        x.fillStyle = '#fff'; x.font = '700 19px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(nm, tx, ty + 1);
      }
    }
  }
  drawBell(x, g, P, n, cx, cy, sw, glow, lifted) {
    const { sp, rx, ry } = g, col = colorOf(n.s), letters = TUNE.names === 'bells';
    // ledger lines first, so the bell sits on them
    x.strokeStyle = P.line; x.lineWidth = 1.3;
    for (const l of R.ledgersFor(n.s)) { const yy = this.yOf(l, g); x.beginPath(); x.moveTo(cx - rx - 6, yy); x.lineTo(cx + rx + 6, yy); x.stroke(); }
    if (glow > 0) { x.fillStyle = col; x.globalAlpha = glow * 0.35 * P.glow + glow * 0.12; x.beginPath(); x.ellipse(cx, cy, rx + 7, ry + 6, 0, 0, 7); x.fill(); x.globalAlpha = 1; }
    x.save(); x.translate(cx, cy);
    if (lifted) x.scale(1.12, 1.12);
    if (TUNE.bell === 'hand') {
      // a hand bell standing with its mouth on the note, swinging from its handle
      const hb = ry * 2.1;
      x.translate(0, ry * 0.9); x.rotate(sw); x.translate(0, -ry * 0.9);
      x.fillStyle = P === LOOKS.night ? '#3b2a1c' : '#4a3626'; x.fillRect(-1.8, -hb - 2, 3.6, hb * 0.55);
      x.beginPath(); x.arc(0, -hb - 3, 3, 0, 7); x.fill();
      const gr = x.createLinearGradient(-rx, 0, rx, 0); gr.addColorStop(0, shade(col, -0.25)); gr.addColorStop(0.35, shade(col, 0.35)); gr.addColorStop(1, shade(col, -0.35));
      x.fillStyle = gr; x.beginPath();
      x.moveTo(-rx * 0.45, -hb * 0.55); x.quadraticCurveTo(0, -hb * 0.95, rx * 0.45, -hb * 0.55);
      x.quadraticCurveTo(rx * 0.62, ry * 0.2, rx * 1.05, ry * 0.85); x.lineTo(-rx * 1.05, ry * 0.85);
      x.quadraticCurveTo(-rx * 0.62, ry * 0.2, -rx * 0.45, -hb * 0.55); x.fill();
      x.fillStyle = shade(col, -0.45); x.beginPath(); x.ellipse(0, ry * 0.85, rx * 1.05, ry * 0.22, 0, 0, 7); x.fill();
    } else if (TUNE.bell === 'bar') {
      // a short bell bar on the line, held by two pins
      x.rotate(sw * 0.4);
      const bw = rx * 1.25, bh = ry * 0.82;
      const gr = x.createLinearGradient(0, -bh, 0, bh); gr.addColorStop(0, shade(col, 0.4)); gr.addColorStop(0.5, col); gr.addColorStop(1, shade(col, -0.35));
      x.fillStyle = gr; roundRect(x, -bw, -bh, bw * 2, bh * 2, bh * 0.7); x.fill();
      x.fillStyle = 'rgba(0,0,0,.35)'; for (const px of [-bw * 0.55, bw * 0.55]) { x.beginPath(); x.arc(px, 0, 1.8, 0, 7); x.fill(); }
    } else {
      // a round bell seen from above, tilted like a written note head
      x.rotate(-0.3 + sw);
      const gr = x.createRadialGradient(-rx * 0.35, -ry * 0.4, rx * 0.1, 0, 0, rx * 1.05);
      gr.addColorStop(0, shade(col, 0.55)); gr.addColorStop(0.55, col); gr.addColorStop(1, shade(col, -0.35));
      x.fillStyle = gr; x.beginPath(); x.ellipse(0, 0, rx, ry, 0, 0, 7); x.fill();
      x.strokeStyle = shade(col, -0.45); x.lineWidth = 1.2; x.stroke();
      x.fillStyle = 'rgba(255,255,255,.55)'; x.beginPath(); x.ellipse(-rx * 0.38, -ry * 0.42, rx * 0.3, ry * 0.18, -0.2, 0, 7); x.fill();
      if (!letters) { x.fillStyle = shade(col, -0.5); x.beginPath(); x.arc(0, 0, Math.max(1.6, sp * 0.13), 0, 7); x.fill(); }
    }
    x.restore();
    if (letters) {
      x.fillStyle = '#fff'; x.font = `700 ${Math.round(clamp(sp * 0.85, 10, 15))}px system-ui, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(R.letterOf(n.s), cx, cy + (TUNE.bell === 'hand' ? -ry * 0.2 : 1));
    }
  }
  drawMarble(x, P, mx, my, mr, alpha, t) {
    x.globalAlpha = alpha;
    x.fillStyle = 'rgba(0,0,0,.14)'; x.beginPath(); x.ellipse(mx + mr * 0.25, my + mr * 0.9, mr * 0.85, mr * 0.28, 0, 0, 7); x.fill();
    const gr = x.createRadialGradient(mx - mr * 0.35, my - mr * 0.4, mr * 0.1, mx, my, mr);
    gr.addColorStop(0, P.marble[0]); gr.addColorStop(0.6, P.marble[1]); gr.addColorStop(1, P.marble[2]);
    x.fillStyle = gr; x.beginPath(); x.arc(mx, my, mr, 0, 7); x.fill();
    // a swirl inside that turns as it rolls
    const a = (t || 0) * 1.1;
    x.strokeStyle = 'rgba(70,110,160,.45)'; x.lineWidth = mr * 0.22; x.lineCap = 'round';
    x.beginPath(); x.arc(mx, my, mr * 0.5, a, a + 2.2); x.stroke();
    x.globalAlpha = 1;
  }
  drawMap(x, g, P, len) {
    const { Wp, L, u } = g, full = L + len * u + 60;
    if (full <= Wp + 2) return;
    const k = Wp / full, y0 = 8, hgt = 16;
    x.fillStyle = P.faint; roundRect(x, 4, y0 - 2, Wp - 8, hgt + 4, 6); x.fill();
    for (const n of this.notes) {
      const xx = (L + n.t * u) * k, yy = y0 + hgt - (n.s - R.S_LO) / (R.S_HI - R.S_LO) * hgt;
      x.fillStyle = colorOf(n.s); x.fillRect(xx - 1, yy - 1, 2.4, 2.4);
    }
    x.strokeStyle = P.ink; x.globalAlpha = 0.55; x.lineWidth = 1.2;
    roundRect(x, this.cam * k + 2, y0 - 3, Wp * k - 4, hgt + 6, 4); x.stroke();
    if (this.playing) { const tx = (L + this.tau() * u) * k; x.fillStyle = P.ink; x.fillRect(tx - 0.75, y0 - 2, 1.5, hgt + 4); }
    x.globalAlpha = 1;
  }
}

function roundRect(x, a, b, w, h, r) {
  x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath();
}
// A color lighter (k > 0) or darker (k < 0), from #rrggbb or hsl().
function shade(c, k) {
  let r, g, b;
  if (c[0] === '#') { r = parseInt(c.slice(1, 3), 16); g = parseInt(c.slice(3, 5), 16); b = parseInt(c.slice(5, 7), 16); }
  else { const m = /hsl\(([\d.]+),([\d.]+)%,([\d.]+)%\)/.exec(c); if (!m) return c; return `hsl(${m[1]},${m[2]}%,${clamp(Number(m[3]) + k * 40, 5, 95)}%)`; }
  const f = v => Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k));
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}
