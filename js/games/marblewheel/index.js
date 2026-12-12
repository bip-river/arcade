// Marble wheel, a music toy (the Music toys family; Jack's pick, 2026-12-12, one of four
// "build a tune with marbles alone" experiments). A wide wheel turns slowly at the top of the
// room, its face covered in holes. Tap a hole to set a marble in it. As the wheel turns, each
// row of holes reaches the bottom and lets its marbles go: they fall onto the bells below (the
// column is the note, the place round the wheel is the time), roll down the gutter, ride the
// lift back up and drop into the wheel again. One turn is the whole tune.
//
// A new player starts with a ready-made tune (Ode to Joy) and is shown how to change it.
// Jack's family picks hold: nothing to win, gentle prompts, a band that follows (a switch, on at
// first), the toy's own instruments, the last wheel kept as it was left and favorites kept by name.
//
// The rules are in wheel.js and tunes.js; the sound in voice.js; this is the screen.

import { el, clamp } from '../../core/util.js';
import { store } from '../../core/store.js';
import { sound } from '../../core/sound.js';
import { haptics } from '../../core/haptics.js';
import { guideHint } from '../../guides/index.js';
import { TUNES, chordAt, chordNotes, midiAt } from './tunes.js';
import {
  W, REL, TAP_MAX, TUNE, layout, colW, colX, gutterY, marbleR, fallTime, rowAngle, holeAt, releases,
  cellKey, parseCell, wheelOf, fitsOn, midiOf, addable, recol, chordsFor, validWheel, sameWheel, changes,
  launch, fly, LIFT_V, LIFT_GAP, BUCKET_HOLDS, hueOf, PROMPTS,
} from './wheel.js';
import { Voice } from './voice.js';

export { TUNE, TODAY } from './wheel.js';
export { TUNES } from './tunes.js';

const clock = () => performance.now() / 1000;
const ID = 'marblewheel', KEPT_MAX = 30, BALLS_MAX = 140;
const TEMPOS = [['Slower', 0.8], ['As written', 1], ['Faster', 1.2]];

// The looks (TUNE.look).
const LOOKS = {
  brass: { bg: ['#0f1f27', '#183236'], drum: ['#5a3d17', '#d9b36a', '#f4dc9e'], hole: '#1b1208', rim: 'rgba(255,236,190,.35)', line: 'rgba(40,24,6,.45)', bar: 'rgba(40,24,6,.75)',
    seam: '#f6e3a8', frame: '#3b2a1a', rail: '#c9a55b', bell: [38, 52, 46], ink: '#efe8da', glow: false, silver: '#cfd8dc' },
  wood: { bg: ['#f1e6d0', '#e0cfae'], drum: ['#6e4b2a', '#c99a62', '#efcf9c'], hole: '#3a2616', rim: 'rgba(255,240,215,.35)', line: 'rgba(58,38,22,.35)', bar: 'rgba(58,38,22,.7)',
    seam: '#fff3dc', frame: '#7a5a3a', rail: '#8a6a44', bell: [40, 55, 44], ink: '#2a1f18', glow: false, silver: '#b9c2c6' },
  glass: { bg: ['#0b0d20', '#1a1a3e'], drum: ['#141c3c', '#33467e', '#7f9be0'], hole: '#070915', rim: 'rgba(170,200,255,.4)', line: 'rgba(170,200,255,.18)', bar: 'rgba(190,215,255,.45)',
    seam: '#d6e2ff', frame: '#22284a', rail: '#9fb7ff', bell: [220, 30, 70], ink: '#e6ebff', glow: true, silver: '#e8eeff' },
};
const look = () => LOOKS[TUNE.look] || LOOKS.brass;

// The toy's own small styles, kept with it so the folder stands alone.
const STYLE = `
.mw { position: absolute; inset: 0; }
.mw-cv { display: block; touch-action: none; }
.mw-tip { position: absolute; left: 50%; bottom: 10px; transform: translateX(-50%); width: max-content; max-width: calc(100% - 32px);
  font: italic 15px/1.35 "Libre Caslon Text", Georgia, serif; color: #f3ead6; background: rgba(8, 20, 26, .74); border: 1px solid rgba(201, 165, 91, .5);
  border-radius: 18px; padding: 8px 16px; min-height: 36px; text-align: center; cursor: pointer; transition: background .4s, color .4s; }
.mw-tip.met { background: rgba(201, 165, 91, .92); color: #1c1917; font-style: normal; }
`;
function addStyle() {
  if (typeof document === 'undefined' || document.getElementById('mw-style')) return;
  const s = document.createElement('style'); s.id = 'mw-style'; s.textContent = STYLE; document.head.append(s);
}

export default class MarbleWheel {
  constructor({ stage, shell }) {
    addStyle();
    this.stage = stage; this.shell = shell; this.dead = false;
    this.wrap = el('div', { class: 'mw' });
    this.cv = el('canvas', { class: 'mw-cv', 'aria-label': 'The marble wheel. Tap a hole to set a marble in it; drag the wheel to turn it by hand.' });
    this.tip = el('button', { class: 'mw-tip', type: 'button', hidden: true });
    this.tip.addEventListener('click', () => this.nextPrompt(true));
    this.wrap.append(this.cv, this.tip);
    stage.append(this.wrap);
    this.balls = []; this.hist = []; this.glow = new Map();
    this.playing = false; this.tau = 0; this.tauA = 0; this.tA = 0; this.drag = null; this.liftT = 0; this.tempo = 1;
    this.cv.addEventListener('pointerdown', e => this.down(e));
    this.cv.addEventListener('pointermove', e => this.move(e));
    this.cv.addEventListener('pointerup', e => this.up(e));
    this.cv.addEventListener('pointercancel', () => { this.endDrag(); });
    this.wrap.addEventListener('touchstart', e => haptics.hold(e), { passive: false });
    this.ro = new ResizeObserver(() => this.draw());
    this.ro.observe(this.stage);
    this.onHide = () => { if (document.hidden) this.stop(); };
    document.addEventListener('visibilitychange', this.onHide);
  }

  get rules() {
    return 'The wheel: Each column of holes is a bell, low on the left, high on the right. Each row is an eighth note. Tap a hole to set a marble in it; tap a marble to take it out.\nPlaying: Tap Play and the wheel turns. When a row reaches the bottom its marbles fall, each onto its own bell, on the beat. They roll down to the lift, ride it up and drop back into the wheel. One turn is the whole tune, and it plays round and round.\nTurning by hand: Drag the wheel up or down to turn it yourself, to find a place or to hear it slowly.\nTunes: The wheel starts with a tune you know. Change it as you like: every note is in the tune’s key, and the band follows what you lay. Tunes opens another, or a wheel you kept.\n\nThere is nothing to win. Keep saves a wheel you like under a name you give it.';
  }

  start() {
    this.shell.tools([
      { id: 'play', label: 'Play', primary: true, onTap: () => this.toggle() },
      { id: 'undo', label: 'Undo', onTap: () => this.undo() },
      { id: 'tunes', label: 'Tunes', onTap: () => this.tunes() },
      { id: 'keep', label: 'Keep', onTap: () => this.keep() },
    ]);
    this.band = store.get(`${ID}:band`, true) !== false;
    this.promptsOn = store.get(`${ID}:prompts`, true) !== false && TUNE.prompts;
    this.promptAt = clamp(store.get(`${ID}:prompt`, 0) | 0, 0, PROMPTS.length);
    this.tempo = TEMPOS.some(t => t[1] === store.get(`${ID}:tempo`, 1)) ? store.get(`${ID}:tempo`, 1) : 1;
    const saved = store.get(`save:${ID}`);
    this.open(validWheel(saved) ? saved : wheelOf('ode'));
    this.showPrompt();
    this.loop();
  }

  destroy() {
    this.dead = true;
    this.stop();
    this.save();
    this.ro.disconnect();
    document.removeEventListener('visibilitychange', this.onHide);
    clearTimeout(this.tipTimer);
    this.wrap.remove();
  }

  open(w) {
    if (w.cols !== TUNE.cols) w = recol(w, Math.max(TUNE.cols, w.cols > TUNE.cols && !fitsOn(w.tune, TUNE.cols) ? w.cols : TUNE.cols));
    this.wheel = { ...w, cells: [...w.cells] };
    this.cells = new Set(this.wheel.cells);
    this.hist = []; this.glow.clear();
    this.tau = this.tauA = 0; this.tA = clock(); this.bandK = 0;
    this.rechord();
    if (this.playing) this.anchor();
    this.refresh(); this.draw(); this.save();
  }
  current() { return { ...this.wheel, cells: [...this.cells] }; }
  save() { store.set(`save:${ID}`, this.current()); }
  pause() { this.save(); }
  rechord() { this.chords = chordsFor(this.current()); }
  // The number of bells changed (the options page): every marble keeps its note where it can.
  setCols(n) { TUNE.cols = n; const w = recol(this.current(), Math.max(n, fitsOn(this.wheel.tune, n) ? n : this.wheel.cols)); this.wheel = w; this.cells = new Set(w.cells); this.rechord(); this.refresh(); this.save(); }

  refresh() {
    const short = (this.wheel.name || '').replace(/\s*\(.*\)$/, '').replace(/^Twinkle, Twinkle, Little Star$/, 'Twinkle');
    this.shell.status([['Tune', short || 'Your own'], ['Speed', TEMPOS.find(t => t[1] === this.tempo)[0]], ['Marbles', String(this.cells.size)]]);
    this.shell.tool('play', { label: this.playing ? 'Stop' : 'Play' });
    this.shell.tool('undo', { disabled: !this.hist.length });
    const k = this.keptIndex() >= 0;
    this.shell.tool('keep', { label: k ? 'Unkeep' : 'Keep', disabled: !this.cells.size && !k });
  }

  // ---- time ----
  rate() { return this.wheel.bpm * this.tempo * TUNE.speed * 2 / 60; }      // rows (eighth notes) a second
  lay() { return this.geo().lay; }
  lead(lay = this.lay()) { return fallTime(lay, marbleR(lay, this.wheel.rows, this.wheel.cols)) * this.rate(); }
  anchor(now = clock()) { this.tauA = this.tau; this.tA = now; this.bandK = Math.ceil(this.tau - 1e-6); }
  toggle() { if (this.playing) this.stop(); else this.play(); }
  play() {
    sound.unlock();
    if (!this.out() && !sound.volume) this.shell.toast('The volume is off. Turn it up in the menu.');
    this.playing = true; this.anchor(clock() + 0.08);
    if (this.v) this.v.warm(Array.from({ length: this.wheel.cols }, (_, c) => midiOf(this.wheel, c)), TUNE.inst);
    this.met('play');
    this.refresh();
  }
  stop() {
    if (!this.playing) return;
    this.playing = false;
    if (!this.dead) { this.refresh(); this.save(); }
  }

  // ---- sound ----
  out() {
    const o = sound.toyOut();
    if (!o) return null;
    if (!this.v || this.v.ac !== o.ac) this.v = new Voice(o.ac, o.out);
    return o;
  }
  at(o, t) { return o.ac.currentTime + Math.max(0, t - clock()) + 0.005; }
  ringCol(c, t, vel = 0.75) {
    const o = this.out();
    if (!o) return;
    this.v.ring(midiOf(this.wheel, c), this.at(o, t), vel, (c / Math.max(1, this.wheel.cols - 1) - 0.5) * 0.7, TUNE.inst);
  }
  tick(up) { const o = this.out(); if (o) this.v.tick(this.at(o, clock()), up); }
  // The band, a little ahead: a pad at each chord, the bass on the first beat of each bar.
  bandAhead(now) {
    if (!this.playing || this.drag || !this.band || TUNE.band === 'off') { this.bandK = Math.ceil(this.tau); return; }
    const o = this.out(), rate = this.rate(), rows = this.wheel.rows, bar = this.wheel.beats * 2;
    if (!o) return;
    for (let n = 0; n < 16; n++) {
      const t = this.tA + (this.bandK - this.tauA) / rate;
      if (t > now + 0.15) break;
      const r = ((this.bandK % rows) + rows) % rows;
      const ch = this.chords.find(c => c.row === r);
      if (ch || r % bar === 0) {
        const name = chordAt(this.chords, r);
        if (name) {
          const next = this.chords.find(c => c.row > r), until = (next ? next.row : rows) - r;
          const { root, tones } = chordNotes(name, this.wheel.key);
          if (ch || r === 0) for (const m of tones) this.v.tone('pad', m, this.at(o, t), 0.5, Math.max(0.3, until / rate - 0.1));
          if (r % bar === 0) this.v.tone('bass', root, this.at(o, t), 0.8, 0.25);
        }
      }
      this.bandK++;
    }
  }

  // ---- the loop ----
  loop() {
    if (this.dead) return;
    const now = clock(), dt = Math.min(0.05, now - (this.last || now));
    this.last = now;
    const lay = this.lay(), rows = this.wheel.rows, lead = this.lead(lay), r = marbleR(lay, rows, this.wheel.cols);
    const before = this.tau;
    if (this.playing && !this.drag) this.tau = this.tauA + Math.max(0, now - this.tA) * this.rate();
    // rows that reached the bottom since the last frame let their marbles go
    if (this.tau > before && (!this.drag || TUNE.scrub)) {
      for (const { k, at } of releases(before, this.tau, lead)) {
        const row = ((k % rows) + rows) % rows, from = this.drag || !this.playing ? now : this.tA + (at - this.tauA) / this.rate();
        for (let c = 0; c < this.wheel.cols; c++) {
          if (!this.cells.has(cellKey(row, c))) continue;
          if (this.balls.length >= BALLS_MAX) this.shed();
          const m = launch(lay, c, this.wheel.cols, colX(lay, this.wheel.cols, c), r, from, now);
          this.balls.push(m);
          this.ringCol(c, m.hit, 0.72 + (row % (this.wheel.beats * 2) === 0 ? 0.08 : 0));
          setTimeout(() => { if (!this.dead) this.glow.set(c, 1); }, Math.max(0, (m.hit - now) * 1000));
        }
        if (this.changedRows && this.changedRows.has(row)) { this.changedRows.delete(row); if (!this.changedRows.size) setTimeout(() => this.met('listen'), Math.max(0, (from + lead / this.rate() - now) * 1000)); }
      }
    }
    if (this.playing || this.balls.length) sound.toyOut();      // keeps the audio awake while marbles move
    this.bandAhead(now);
    this.moveBalls(lay, dt, now);
    for (const [c, g] of this.glow) { const left = g - dt * 2; if (left <= 0) this.glow.delete(c); else this.glow.set(c, left); }
    this.draw();
    requestAnimationFrame(() => this.loop());
  }
  shed() {
    const i = this.balls.findIndex(m => m.phase === 'wait' || m.phase === 'rail' || m.phase === 'lift');
    this.balls.splice(i >= 0 ? i : 0, 1);
  }
  moveBalls(lay, dt, now) {
    const footY = lay.gut1 - 6, topY = lay.railY + 4;
    // the lift's chain moves on whether or not anything rides it
    const prev = this.liftT; this.liftT += dt;
    const newBuckets = Math.floor(this.liftT * LIFT_V / LIFT_GAP) - Math.floor(prev * LIFT_V / LIFT_GAP);
    let room = TUNE.lift === 'buckets' ? newBuckets * BUCKET_HOLDS : TUNE.lift === 'screw' ? (Math.floor(this.liftT * 6) - Math.floor(prev * 6)) : 0;
    for (const m of this.balls) {
      if (m.phase === 'wait') {
        if (TUNE.lift === 'none') { m.phase = 'sink'; m.t = 0; continue; }
        if (room > 0) { room--; m.phase = 'lift'; m.t = 0; m.x = lay.liftX; m.y = footY; }
        continue;
      }
      if (m.phase === 'lift') {
        m.t += dt; m.y = footY - m.t * LIFT_V;
        m.x = TUNE.lift === 'screw' ? lay.liftX + 7 * Math.sin((footY - m.y) / 13) : lay.liftX;
        if (m.y <= topY) { m.phase = 'rail'; m.y = topY; m.v = 40; m.x = lay.liftX - 14; }
        continue;
      }
      if (m.phase === 'rail') {
        m.v = Math.min(170, m.v + 90 * dt); m.x -= m.v * dt; m.y = lay.railY - m.r + (lay.liftX - m.x) * 0.03 + 2;
        m.spin = (m.spin || 0) - m.v * dt / m.r;
        if (m.x <= colX(lay, this.wheel.cols, m.col)) { m.phase = 'home'; m.t = 0; }
        continue;
      }
      if (m.phase === 'home' || m.phase === 'sink') { m.t += dt; if (m.phase === 'home') m.y += 60 * dt; if (m.t > 0.35) m.phase = 'gone'; continue; }
      fly(lay, m, dt, now);
    }
    // marbles waiting at the foot of the lift sit in a queue, not on top of one another
    let q = 0;
    for (const m of this.balls) if (m.phase === 'wait') { m.x = lay.liftX - 12 - q * (m.r * 2 + 1); m.y = gutterY(lay, m.x) - m.r; q++; }
    if (q > 14) this.shed();
    this.balls = this.balls.filter(m => m.phase !== 'gone');
  }

  // ---- touch: tap a hole to set or take a marble; drag to turn the wheel ----
  pt(e) { const b = this.cv.getBoundingClientRect(), { k } = this.geo(); return { x: (e.clientX - b.left) / k, y: (e.clientY - b.top) / k, sy: e.clientY }; }
  down(e) {
    sound.unlock();
    const p = this.pt(e), lay = this.lay();
    try { this.cv.setPointerCapture(e.pointerId); } catch { /* fine */ }
    const onWheel = Math.abs(p.y - lay.cy) < lay.R && p.x > lay.L - 18 && p.x < lay.Rx + 18;
    if (onWheel) { this.press = { id: e.pointerId, x: p.x, y: p.y, tau: this.tau, moved: false }; return; }
    // a tap on a bell rings it
    if (p.y > lay.bellY - 8 && p.y < lay.bellY + 44) {
      const c = Math.floor((p.x - lay.L) / colW(lay, this.wheel.cols));
      if (c >= 0 && c < this.wheel.cols) { this.ringCol(c, clock(), 0.6); this.glow.set(c, 1); haptics.tick(); }
    }
  }
  move(e) {
    const P = this.press;
    if (!P || P.id !== e.pointerId) return;
    const p = this.pt(e), lay = this.lay();
    if (!P.moved && Math.hypot(p.x - P.x, p.y - P.y) < 8) return;
    if (!P.moved) { P.moved = true; this.drag = P; }
    // the face under the finger follows it
    const s0 = clamp((P.y - lay.cy) / lay.R, -0.97, 0.97), s1 = clamp((p.y - lay.cy) / lay.R, -0.97, 0.97);
    const D = 2 * Math.PI / this.wheel.rows, t = P.tau + (Math.asin(s1) - Math.asin(s0)) / D;
    if (t < this.tau && !this.playing) { /* turning back: no marbles fall, and none come back */ }
    this.tau = t;
  }
  up(e) {
    const P = this.press;
    if (!P || P.id !== e.pointerId) return;
    this.press = null;
    if (P.moved) { this.endDrag(); this.met('turn'); return; }
    const lay = this.lay(), h = holeAt(lay, this.wheel, this.tau, this.lead(lay), P.x, P.y);
    if (h) this.toggleHole(h.row, h.col);
  }
  endDrag() { if (!this.drag) return; this.drag = null; this.press = null; if (this.playing) this.anchor(); }
  toggleHole(row, col) {
    const key = cellKey(row, col), had = this.cells.has(key);
    if (!had && !addable(this.wheel, col)) { this.shell.toast('This wheel takes marbles on the five sweetest notes only.'); return; }
    this.remember();
    if (had) { this.cells.delete(key); this.tick(true); this.met('take'); }
    else { this.cells.add(key); this.tick(false); this.ringCol(col, clock() + 0.02, 0.5); this.glow.set(col, 0.6); this.met('add'); }
    haptics.tick();
    (this.changedRows = this.changedRows || new Set()).add(row);
    const bar = this.wheel.beats * 2;
    if (row >= this.wheel.rows - bar) this.met('end');
    this.changed();
  }
  remember() { this.hist.push([...this.cells]); if (this.hist.length > 200) this.hist.shift(); }
  changed() { if (this.keptIndex() < 0 && this.wheel.keptName) this.wheel = { ...this.wheel, keptName: '' }; this.rechord(); this.refresh(); this.save(); }
  undo() {
    const last = this.hist.pop();
    if (!last) return;
    this.cells = new Set(last);
    this.rechord(); this.refresh(); this.save();
  }
  // Back to the tune as it was written.
  reset() {
    const w = wheelOf(this.wheel.tune, this.wheel.cols);
    if (!w) return;
    this.remember();
    this.cells = new Set(w.cells); this.wheel = { ...this.wheel, keptName: '' };
    this.changed();
  }

  // ---- prompts ----
  showPrompt() {
    const on = this.promptsOn && this.promptAt < PROMPTS.length;
    this.tip.hidden = !on;
    if (on) { const t = PROMPTS[this.promptAt].text; this.tip.textContent = t; this.tip.classList.remove('met'); this.tip.setAttribute('aria-label', `${t} Tap for the next.`); }
  }
  met(id) {
    if (!this.promptsOn || this.promptAt >= PROMPTS.length || this.metting || PROMPTS[this.promptAt].id !== id) return;
    this.metting = true;
    this.tip.textContent = 'Lovely!'; this.tip.classList.add('met');
    this.tipTimer = setTimeout(() => { this.metting = false; this.nextPrompt(); }, 1800);
  }
  nextPrompt(skip = false) {
    clearTimeout(this.tipTimer); this.metting = false;
    this.promptAt++;
    if (skip && this.promptAt >= PROMPTS.length) this.promptAt = 0;
    store.set(`${ID}:prompt`, this.promptAt);
    this.showPrompt();
  }
  setPrompts(on) {
    this.promptsOn = on; store.set(`${ID}:prompts`, on);
    if (on && this.promptAt >= PROMPTS.length) { this.promptAt = 0; store.set(`${ID}:prompt`, 0); }
    this.showPrompt();
  }

  // ---- tunes and keeping ----
  kept() { const k = store.get(`${ID}:kept`, []); return Array.isArray(k) ? k.filter(validWheel) : []; }
  keptIndex() { const c = this.current(); return this.kept().findIndex(m => sameWheel(m, c)); }
  keep() {
    const list = this.kept(), i = this.keptIndex();
    if (i >= 0) {
      const gone = list.splice(i, 1)[0];
      store.set(`${ID}:kept`, list);
      this.shell.toast(`${gone.keptName} is no longer kept.`);
      this.refresh(); this.save();
      return;
    }
    if (!this.cells.size) return;
    const used = new Set(list.map(m => (m.keptName || '').toLowerCase()));
    this.shell.dialog({
      title: 'Name this wheel',
      input: { placeholder: 'A name', max: 30, label: 'Wheel name', check: w => (used.has(w.toLowerCase()) ? 'A kept wheel already has that name.' : '') },
      actions: [{ label: 'Cancel' }, { label: 'Keep', primary: true, onTap: w => this.keepAs(w) }],
    });
  }
  keepAs(name) {
    name = String(name || '').trim().slice(0, 30);
    if (!name || !this.cells.size) return;
    const list = this.kept();
    this.wheel = { ...this.wheel, keptName: name };
    list.push(this.current());
    while (list.length > KEPT_MAX) list.shift();
    store.set(`${ID}:kept`, list);
    this.shell.toast(`Kept as ${name}.`);
    this.met('keep');
    this.refresh(); this.save();
  }
  tunes() {
    const list = this.kept();
    let close = null;
    const go = w => { close(); this.open(w); this.met('tune'); };
    const ready = TUNES.filter(t => fitsOn(t.id, TUNE.cols));
    close = this.shell.dialog({
      title: 'Tunes',
      text: list.length ? 'Open a wheel you kept, or start from a tune.' : 'Start from a tune. Wheels you keep show here too.',
      center: true,
      buttons: [
        ...list.slice().reverse().map(m => ({ label: `${m.keptName} · ${m.name}`, onTap: () => go(m) })),
        ...ready.map(t => ({ label: `${t.name} · ${t.by}`, onTap: () => go(wheelOf(t.id, TUNE.cols)) })),
      ],
      actions: [{ label: 'Close', primary: true }],
    });
  }
  setTempo(v) { this.tempo = v; store.set(`${ID}:tempo`, v); if (this.playing) this.anchor(); this.refresh(); }
  setBand(on) { this.band = on; store.set(`${ID}:band`, on); }

  menu() {
    const c = changes(this.current());
    return [
      { label: `Back to ${this.wheel.name} as written`, hint: c.added + c.taken ? `${c.added + c.taken} changed` : '', onTap: () => this.reset() },
      { label: 'Speed', seg: TEMPOS.map(([l, v]) => ({ label: l, checked: () => this.tempo === v, onTap: () => this.setTempo(v) })) },
      // two switches (an On/Off hint keeps the menu from reading them as one choice)
      { label: 'Band follows', checked: () => this.band, hint: 'On', stay: true, onTap: () => this.setBand(!this.band) },
      { label: 'Prompts', checked: () => this.promptsOn, hint: 'On', stay: true, onTap: () => this.setPrompts(!this.promptsOn) },
      { label: 'How to play', onTap: () => this.shell.howto(ID, 'Marble wheel', this.rules) },
      { label: 'Ideas', hint: guideHint(ID), onTap: () => this.shell.guide(ID) },
    ];
  }
  onKey(e) {
    const k = e.key.toLowerCase();
    if (k === ' ') { e.preventDefault(); this.toggle(); }
    else if ((k === 'z' && (e.ctrlKey || e.metaKey)) || k === 'u') { e.preventDefault(); this.undo(); }
  }

  // ---- drawing ----
  geo() {
    const Wp = this.stage.clientWidth || 400, Hp = this.stage.clientHeight || 700, k = Wp / W, H = Hp / k;
    if (!this.layCache || this.layCache.H !== H || this.layCache.key !== `${TUNE.gap}:${TUNE.size}`) { this.layCache = layout(H); this.layCache.key = `${TUNE.gap}:${TUNE.size}`; }
    return { Wp, Hp, k, H, lay: this.layCache };
  }
  draw() {
    if (this.dead || !this.wheel) return;
    const { Wp, Hp, k, H, lay } = this.geo(), dpr = Math.min(3, window.devicePixelRatio || 1), cv = this.cv;
    if (Wp <= 0 || Hp <= 0) return;
    const w = Math.round(Wp * dpr), h = Math.round(Hp * dpr);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; cv.style.width = Wp + 'px'; cv.style.height = Hp + 'px'; }
    const x = cv.getContext('2d'), Lk = look(), now = clock();
    x.setTransform(dpr * k, 0, 0, dpr * k, 0, 0);
    const bg = x.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, Lk.bg[0]); bg.addColorStop(1, Lk.bg[1]);
    x.fillStyle = bg; x.fillRect(0, 0, W, H);
    this.drawFrame(x, lay, Lk);
    this.drawWheel(x, lay, Lk);
    this.drawBells(x, lay, Lk, now);
    this.drawGutterAndLift(x, lay, Lk);
    this.drawBalls(x, lay, Lk);
  }
  marbleFill(x, cx, cy, r, c, Lk, alpha = 1) {
    const col = TUNE.marbles === 'note' ? `hsl(${hueOf(c, this.wheel.cols)},${Lk.glow ? 80 : 62}%,${Lk.glow ? 66 : 56}%)` : Lk.silver;
    if (Lk.glow) { x.fillStyle = `hsla(${hueOf(c, this.wheel.cols)},90%,70%,${0.22 * alpha})`; x.beginPath(); x.arc(cx, cy, r * 1.9, 0, 7); x.fill(); }
    const g = x.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, col); g.addColorStop(1, TUNE.marbles === 'note' ? `hsl(${hueOf(c, this.wheel.cols)},55%,30%)` : '#69757a');
    x.globalAlpha = alpha; x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); x.globalAlpha = 1;
  }
  drawFrame(x, lay, Lk) {
    // two posts hold the wheel's axle; the rail the marbles come home along runs over the top
    x.fillStyle = Lk.frame;
    for (const px of [lay.L - 22, lay.Rx + 14]) { x.fillRect(px, lay.cy - 8, 8, lay.R + TUNE.gap * 0.6); }
    x.strokeStyle = Lk.rail; x.lineWidth = 3; x.lineCap = 'round';
    x.beginPath(); x.moveTo(lay.L - 4, lay.railY + 3 + (lay.liftX - lay.L + 4) * 0.03); x.lineTo(lay.liftX - 6, lay.railY + 3); x.stroke();
  }
  drawWheel(x, lay, Lk) {
    const { cy, R, L, Rx } = lay, wh = this.wheel, rows = wh.rows, cols = wh.cols, cw = colW(lay, cols), lead = this.lead(lay);
    const D = 2 * Math.PI / rows, r = marbleR(lay, rows, cols), bar = wh.beats * 2;
    // the drum, shaded as a cylinder: bright across the front, dark over the top and bottom
    const body = x.createLinearGradient(0, cy - R, 0, cy + R);
    body.addColorStop(0, Lk.drum[0]); body.addColorStop(0.18, Lk.drum[1]); body.addColorStop(0.45, Lk.drum[2]); body.addColorStop(0.75, Lk.drum[1]); body.addColorStop(1, Lk.drum[0]);
    x.fillStyle = body; x.fillRect(L - 6, cy - R, Rx - L + 12, 2 * R);
    // each column faintly in its bell's color
    for (let c = 0; c < cols; c++) {
      x.fillStyle = `hsla(${hueOf(c, cols)},70%,55%,${Lk.glow ? 0.12 : 0.1})`;
      x.fillRect(colX(lay, cols, c) - cw * 0.42, cy - R, cw * 0.84, 2 * R);
      if (!addable(wh, c)) { x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(colX(lay, cols, c) - cw / 2, cy - R, cw, 2 * R); }
    }
    // bar lines and the seam where the tune starts again
    for (let k = 0; k < rows; k += 2) {
      const a = rowAngle(k - 0.5, this.tau, rows, lead);
      if (Math.cos(a) <= 0.02) continue;
      const y = cy + R * Math.sin(a), seam = k === 0, isBar = k % bar === 0;
      if (!isBar && k % 2) continue;
      x.strokeStyle = seam ? Lk.seam : isBar ? Lk.bar : Lk.line; x.lineWidth = seam ? 2.4 : isBar ? 1.3 : 0.6;
      x.globalAlpha = Math.min(1, Math.cos(a) * 1.6);
      x.beginPath(); x.moveTo(L - 6, y); x.lineTo(Rx + 6, y); x.stroke();
    }
    x.globalAlpha = 1;
    // the holes, and the marbles set in them
    const hr = Math.min(cw * 0.2, r * 0.9);
    for (let k = 0; k < rows; k++) {
      const a = rowAngle(k, this.tau, rows, lead), ca = Math.cos(a);
      if (ca <= 0.05) continue;
      const y = cy + R * Math.sin(a), gone = a > REL;
      for (let c = 0; c < cols; c++) {
        const cx = colX(lay, cols, c), set = this.cells.has(cellKey(k, c));
        x.fillStyle = Lk.hole; x.beginPath(); x.ellipse(cx, y, hr, hr * ca, 0, 0, 7); x.fill();
        x.strokeStyle = Lk.rim; x.lineWidth = 0.8; x.beginPath(); x.ellipse(cx, y + 0.6 * ca, hr, hr * ca, 0, 0, Math.PI); x.stroke();
        if (!set) continue;
        if (gone) {          // its marble has gone; a ring of its color shows the hole is set
          x.strokeStyle = TUNE.marbles === 'note' ? `hsla(${hueOf(c, cols)},70%,60%,.8)` : Lk.silver; x.lineWidth = 1.4;
          x.beginPath(); x.ellipse(cx, y, hr * 0.8, hr * 0.8 * ca, 0, 0, 7); x.stroke();
        } else this.marbleFill(x, cx, y - (1 - ca) * 1.5, r * (0.72 + 0.28 * ca), c, Lk, Math.min(1, ca * 2.2));
      }
    }
    // the curve of the drum: darker as its face turns away over the top and under the bottom
    const sh = x.createLinearGradient(0, cy - R, 0, cy + R);
    sh.addColorStop(0, 'rgba(0,0,0,.55)'); sh.addColorStop(0.22, 'rgba(0,0,0,.08)'); sh.addColorStop(0.42, 'rgba(255,255,255,.06)'); sh.addColorStop(0.62, 'rgba(0,0,0,0)'); sh.addColorStop(0.85, 'rgba(0,0,0,.18)'); sh.addColorStop(1, 'rgba(0,0,0,.6)');
    x.fillStyle = sh; x.fillRect(L - 6, cy - R, Rx - L + 12, 2 * R);
    // the rims at each end, with the axle
    for (const ex of [L - 14, Rx + 6]) {
      const g = x.createLinearGradient(0, cy - R, 0, cy + R);
      g.addColorStop(0, Lk.drum[0]); g.addColorStop(0.45, Lk.seam); g.addColorStop(1, Lk.drum[0]);
      x.fillStyle = g; x.fillRect(ex, cy - R - 2, 8, 2 * R + 4);
      x.fillStyle = Lk.frame; x.beginPath(); x.arc(ex + 4, cy, 5, 0, 7); x.fill();
      x.fillStyle = Lk.seam; x.beginPath(); x.arc(ex + 4, cy, 1.8, 0, 7); x.fill();
    }
    // the lip where marbles let go
    const ry = lay.relY;
    x.strokeStyle = Lk.rail; x.lineWidth = 1; x.globalAlpha = 0.55;
    x.beginPath(); x.moveTo(L - 6, ry + r + 1); x.lineTo(Rx + 6, ry + r + 1); x.stroke(); x.globalAlpha = 1;
  }
  drawBells(x, lay, Lk, now) {
    const cols = this.wheel.cols, cw = colW(lay, cols), by = lay.bellY;
    for (let c = 0; c < cols; c++) {
      const cx = colX(lay, cols, c), g = this.glow.get(c) || 0, s = 1 - 0.3 * c / Math.max(1, cols - 1), hue = hueOf(c, cols);
      const wdt = Math.min(cw * 0.78, 30) * s, ht = 30 * s, sw = Math.sin(now * 16 + c) * g * 0.12;
      x.save(); x.translate(cx, by); x.rotate(sw);
      if (g > 0) { x.fillStyle = `hsla(${hue},90%,70%,${g * 0.35})`; x.beginPath(); x.arc(0, ht * 0.5, wdt * 0.9, 0, 7); x.fill(); }
      const [bh, bs, bl] = Lk.bell, metal = `hsl(${bh},${bs}%,${bl + g * 14}%)`, dark = `hsl(${bh},${bs}%,${bl - 18}%)`;
      if (TUNE.inst === 'musicbox') {
        // a steel tine on a block: longer for lower notes
        x.fillStyle = Lk.frame; x.fillRect(-wdt * 0.5, ht * 0.95, wdt, 6);
        const tg = x.createLinearGradient(-3, 0, 3, 0); tg.addColorStop(0, '#8d979c'); tg.addColorStop(0.5, '#f1f5f7'); tg.addColorStop(1, '#7b8589');
        x.fillStyle = tg; x.fillRect(-2.5, 0, 5, ht * 0.95);
        x.fillStyle = `hsl(${hue},70%,${58 + g * 15}%)`; x.fillRect(-3.5, 0, 7, 4);
      } else if (TUNE.inst === 'bowl') {
        // a bronze bowl on a cushion, mouth up
        x.fillStyle = `hsl(${hue},45%,35%)`; x.beginPath(); x.ellipse(0, ht * 0.9, wdt * 0.55, 4, 0, 0, 7); x.fill();
        const bg = x.createLinearGradient(-wdt / 2, 0, wdt / 2, 0); bg.addColorStop(0, dark); bg.addColorStop(0.4, metal); bg.addColorStop(1, dark);
        x.fillStyle = bg; x.beginPath(); x.moveTo(-wdt / 2, 2); x.quadraticCurveTo(-wdt * 0.45, ht * 0.85, 0, ht * 0.85); x.quadraticCurveTo(wdt * 0.45, ht * 0.85, wdt / 2, 2); x.closePath(); x.fill();
        x.strokeStyle = `hsl(${hue},70%,${62 + g * 15}%)`; x.lineWidth = 2; x.beginPath(); x.ellipse(0, 2, wdt / 2, 2.6, 0, 0, 7); x.stroke();
      } else {
        // a hand bell, mouth down, a band of its note's color round the waist
        x.fillStyle = Lk.frame; x.fillRect(-1.5, -6, 3, 7);
        const bg = x.createLinearGradient(-wdt / 2, 0, wdt / 2, 0); bg.addColorStop(0, dark); bg.addColorStop(0.38, metal); bg.addColorStop(1, dark);
        x.fillStyle = bg; x.beginPath();
        x.moveTo(-wdt * 0.22, 0); x.quadraticCurveTo(-wdt * 0.3, ht * 0.55, -wdt * 0.5, ht * 0.92); x.lineTo(wdt * 0.5, ht * 0.92); x.quadraticCurveTo(wdt * 0.3, ht * 0.55, wdt * 0.22, 0);
        x.quadraticCurveTo(0, -wdt * 0.16, -wdt * 0.22, 0); x.fill();
        x.strokeStyle = `hsl(${hue},72%,${58 + g * 16}%)`; x.lineWidth = 2.4; x.beginPath(); x.moveTo(-wdt * 0.33, ht * 0.62); x.lineTo(wdt * 0.33, ht * 0.62); x.stroke();
        x.fillStyle = dark; x.beginPath(); x.arc(0, ht * 0.98, 2, 0, 7); x.fill();
      }
      x.restore();
    }
  }
  drawGutterAndLift(x, lay, Lk) {
    // the gutter, sloping down to the lift
    x.strokeStyle = Lk.rail; x.lineWidth = 3; x.lineCap = 'round';
    x.beginPath(); x.moveTo(lay.L - 12, lay.gut0 - 1); x.lineTo(lay.liftX + 10, lay.gut1 + 2); x.stroke();
    x.globalAlpha = 0.5; x.lineWidth = 1.2; x.beginPath(); x.moveTo(lay.L - 12, lay.gut0 - 8); x.lineTo(lay.L - 12, lay.gut0); x.stroke(); x.globalAlpha = 1;
    const lx = lay.liftX, foot = lay.gut1 - 2, top = lay.railY - 6;
    if (TUNE.lift === 'buckets') {
      x.strokeStyle = Lk.frame; x.lineWidth = 2;
      x.beginPath(); x.moveTo(lx - 9, foot + 6); x.lineTo(lx - 9, top); x.moveTo(lx + 11, foot + 6); x.lineTo(lx + 11, top); x.stroke();
      x.fillStyle = Lk.rail;
      for (const yy of [foot + 6, top]) { x.beginPath(); x.arc(lx + 1, yy, 6, 0, 7); x.fill(); }
      const ph = (this.liftT * LIFT_V) % LIFT_GAP;
      x.strokeStyle = Lk.rail; x.lineWidth = 1.6;
      for (let y = foot - ph; y > top + 4; y -= LIFT_GAP) { x.beginPath(); x.moveTo(lx - 8, y - 6); x.lineTo(lx - 8, y + 4); x.lineTo(lx + 8, y + 4); x.lineTo(lx + 10, y - 6); x.stroke(); }
    } else if (TUNE.lift === 'screw') {
      x.fillStyle = Lk.frame; x.globalAlpha = 0.6; x.fillRect(lx - 11, top, 22, foot - top + 6); x.globalAlpha = 1;
      x.strokeStyle = Lk.rail; x.lineWidth = 1.5;
      const ph = (this.liftT * LIFT_V) % 26;
      x.beginPath();
      for (let y = foot + 6 - ph + 26; y > top; y -= 1.5) { const a = (foot - y) / 13; x.lineTo(lx + 9 * Math.sin(a), y); }
      x.stroke();
      x.strokeStyle = Lk.rail; x.globalAlpha = 0.45; x.beginPath(); x.moveTo(lx - 11, top); x.lineTo(lx - 11, foot + 6); x.moveTo(lx + 11, top); x.lineTo(lx + 11, foot + 6); x.stroke(); x.globalAlpha = 1;
    } else {
      x.fillStyle = 'rgba(0,0,0,.45)'; x.beginPath(); x.ellipse(lx - 4, lay.gut1 + 2, 10, 3.5, 0, 0, 7); x.fill();
    }
  }
  drawBalls(x, lay, Lk) {
    for (const m of this.balls) {
      let a = 1, r = m.r;
      if (m.phase === 'home') { a = Math.max(0, 1 - m.t / 0.35); }
      if (m.phase === 'sink') { a = Math.max(0, 1 - m.t / 0.35); r *= a; }
      if (m.phase === 'home' && m.y > lay.cy - lay.R) continue;          // gone behind the wheel's top
      this.marbleFill(x, m.x, m.y, r, m.col, Lk, a);
    }
  }
}

// For the tests and the options page.
export { layout, wheelOf, fitsOn, midiAt };
