// Bead tube, a music toy (the Music toys family). String colored marbles into a glass tube,
// like beads; each color is a note. On every beat the tube lets the front marble go: it drops
// down the chute, rolls along the rail, and the gate of its own color drops it into a cup over
// its bell. The cup tips on the beat and the marble rings the bell. The order of the beads
// spells the tune. A clear bead is a rest. See rules.js for the design and Jack's picks.
//
// The game lives in this folder (rules, sound, screen, guide), so it can be lifted into an app
// of its own; it asks the app only for the shell, the sound output and the store.

import { el, clamp } from '../../core/util.js';
import { store } from '../../core/store.js';
import { sound } from '../../core/sound.js';
import { haptics } from '../../core/haptics.js';
import { guideHint } from '../../guides/index.js';
import {
  TUNE, LANES, COLORS, LIGHT, SOLFA, REST, MOODS, MOOD_IDS, ROW, ROWS_MAX, TUNES, TUNE_BY, FIRST_TUNE,
  pitchOf, harmonize, chordBeats, chordNotes, barsOf, layout, slotXY, slotAt, slotNear, timing, marbleAt,
  BEAD_R, W, PAL, tuneFrom, validSave, sameTune, INST_IDS, INST_NAMES, rowsFor,
} from './rules.js';
import { Voices } from './voices.js';

export const ID = 'beadtube';
export const SPEED = { slow: { name: 'Slow', k: 0.8 }, usual: { name: 'Usual', k: 1 }, quick: { name: 'Quick', k: 1.2 } };
const SPEED_IDS = Object.keys(SPEED);
// The room's look (an options-page choice; 'night' is today's).
export const LOOKS = {
  night: { name: 'Night', bg: ['#17162b', '#2a1d36'], glass: 'rgba(205,225,255,.20)', inner: 'rgba(10,10,24,.55)', rail: '#c9a55b', ink: '#efe8da', tray: 'rgba(0,0,0,.28)' },
  wood: { name: 'Walnut', bg: ['#2b1d14', '#3d2a1c'], glass: 'rgba(255,240,220,.20)', inner: 'rgba(20,10,4,.5)', rail: '#d9b46a', ink: '#f3ead6', tray: 'rgba(0,0,0,.3)' },
  day: { name: 'Day', bg: ['#f3ecdc', '#e6dcc4'], glass: 'rgba(80,90,110,.22)', inner: 'rgba(255,255,255,.55)', rail: '#9a7a3a', ink: '#2a2420', tray: 'rgba(60,40,20,.14)' },
};

const CSS = `
.bt { position: absolute; inset: 0; overflow: hidden; }
.bt-cv { display: block; touch-action: none; }
.bt-pal { position: absolute; left: 0; right: 0; bottom: 0; display: flex; gap: 5px; justify-content: center; align-items: center; padding: 0 6px; }
.bt-pal button { flex: 0 1 36px; height: 36px; min-width: 0; border-radius: 50%; border: 2px solid rgba(255,255,255,.55); padding: 0; font: 600 12px system-ui, sans-serif; color: rgba(20,16,30,.85);
  box-shadow: inset -3px -4px 6px rgba(0,0,0,.22), inset 3px 3px 5px rgba(255,255,255,.45); cursor: pointer; }
.bt-pal button[aria-pressed="true"] { outline: 3px solid #f3d68d; outline-offset: 2px; }
.bt-pal .bt-rest { background: radial-gradient(circle at 35% 35%, rgba(255,255,255,.7), rgba(255,255,255,.12) 60%, rgba(255,255,255,.05)); border-style: dashed; }
.bt-pal .bt-out { border-radius: 10px; background: rgba(255,255,255,.12); color: #efe8da; font-size: 18px; box-shadow: none; flex-basis: 40px; }
.bt.day .bt-pal .bt-out { color: #2a2420; background: rgba(0,0,0,.08); border-color: rgba(0,0,0,.25); }
.bt.day .bt-pal .bt-rest { border-color: rgba(0,0,0,.35); }
.bt-tip { position: absolute; left: 50%; transform: translateX(-50%); width: max-content; max-width: calc(100% - 28px); font: italic 15px/1.35 "Libre Caslon Text", Georgia, serif;
  color: #f3ead6; background: rgba(12,10,26,.78); border: 1px solid rgba(201,165,91,.5); border-radius: 18px; padding: 7px 15px; text-align: center; cursor: pointer; }
.bt-tip.met { background: rgba(201,165,91,.92); color: #1c1917; font-style: normal; }
`;
function style() {
  if (document.getElementById('bt-style')) return;
  document.head.append(el('style', { id: 'bt-style', text: CSS }));
}

const clock = () => performance.now() / 1000;
const TIPS = [
  'Tap Play to hear the tube’s tune.',
  'Now tap a bead, then a color, to change a note.',
  'Lovely! Play it to hear your version.',
  'Keep saves your tune. Tunes has more to play.',
];

export default class BeadTube {
  constructor({ stage, shell }) {
    style();
    this.stage = stage; this.shell = shell; this.dead = false;
    this.wrap = el('div', { class: 'bt' });
    this.cv = el('canvas', { class: 'bt-cv', 'aria-label': 'The bead tube. Tap a bead, then a color below, to change a note. Tap Play to hear the tune.' });
    this.pal = el('div', { class: 'bt-pal', role: 'group', 'aria-label': 'Bead colors' });
    this.tip = el('button', { class: 'bt-tip', type: 'button', hidden: true });
    this.tip.addEventListener('click', () => this.nextTip(true));
    this.wrap.append(this.cv, this.pal, this.tip);
    stage.append(this.wrap);
    this.makePal();
    this.marbles = []; this.hist = []; this.backAt = []; this.glow = new Array(LANES).fill(0); this.hits = [];
    this.playing = false; this.c = 0; this.cursor = null;
    this.cv.addEventListener('pointerdown', e => this.down(e));
    this.wrap.addEventListener('touchstart', e => { if (e.target === this.cv) haptics.hold(e); }, { passive: false });
    this.ro = new ResizeObserver(() => { this.L = null; this.draw(); });
    this.ro.observe(this.stage);
    this.onHide = () => { if (document.hidden) this.stop(); };
    document.addEventListener('visibilitychange', this.onHide);
  }

  get rules() {
    return 'Beads: Each color is a note. The tube plays its beads in order, one on every beat, from the front (by the chute, top left) along the tube as it winds. Tap a bead, then tap a color below to change its note. The next bead is picked for you, so you can tap colors one after another, like stringing beads.\nRests: The clear bead is a rest: a beat with no note. Tap ⌫ to take the picked bead out of the tube.\nThe machine: Each marble rolls along the rail until the gate of its own color opens. It drops into a cup, and the cup tips on the beat to ring its bell. Tap a bell to hear it.\nTunes: The tube starts with a tune everyone knows. Change it a little or a lot. Tunes has more, or an empty tube to fill. Keep saves your tune under a name you give it.\nBand: A quiet band follows your beads. Turn it off in the menu.\n\nThere is nothing to win. Every bead is a note of the scale, so nothing sounds wrong.';
  }

  start() {
    this.shell.tools([
      { id: 'play', label: 'Play', primary: true, onTap: () => this.toggle() },
      { id: 'undo', label: 'Undo', onTap: () => this.undo() },
      { id: 'keep', label: 'Keep', onTap: () => this.keep() },
      { id: 'tunes', label: 'Tunes', onTap: () => this.tunes() },
    ]);
    this.band = store.get('beadtube:band', true) !== false;
    TUNE.loop = store.get('beadtube:loop', true) !== false;
    TUNE.marks = ['none', 'numbers', 'solfa'].includes(store.get('beadtube:marks')) ? store.get('beadtube:marks') : TUNE.marks;
    this.tipAt = clamp(store.get('beadtube:tip', 0) | 0, 0, TIPS.length);
    const saved = store.get('save:beadtube');
    this.open(validSave(saved) ? saved : tuneFrom(TUNE_BY[FIRST_TUNE]), true);
    this.showTip();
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

  // ---- the tune ----
  open(t, keepCursor = false) {
    const was = this.playing;
    if (was) this.stop();
    this.t = { ...t, beads: t.beads.slice(), speed: SPEED[t.speed] ? t.speed : 'usual', home: t.home || 0 };
    if (!keepCursor) this.cursor = null;
    this.marbles = []; this.backAt = []; this.hist = [];
    this.L = null; this.rechord(); this.refresh(); this.draw(); this.save();
  }
  get beads() { return this.t.beads; }
  get cap() { return this.t.rows * ROW; }
  rechord() { this.chords = harmonize(this.beads, this.t.bpb, this.t.pick, { home: this.t.home, mood: this.t.mood }); this.segs = barsOf(this.beads.length, chordBeats(this.t.bpb), this.t.pick % chordBeats(this.t.bpb)); }
  save() { store.set('save:beadtube', this.t); }
  pause() { this.save(); }
  remember() { this.hist.push(JSON.stringify(this.t)); if (this.hist.length > 100) this.hist.shift(); }
  changed() {
    if (this.keptIndex() < 0 && this.t.from !== 'kept') this.t.name = '';
    this.rechord(); this.refresh(); this.save();
    if (this.tipAt === 1) this.nextTip();
  }
  undo() {
    const last = this.hist.pop();
    if (last == null) return;
    const t = JSON.parse(last);
    this.t = t; this.cursor = this.cursor == null ? null : Math.min(this.cursor, t.beads.length);
    this.L = null; this.rechord(); this.refresh(); this.save();
  }
  refresh() {
    const n = this.beads.length;
    this.shell.status([['Tune', this.t.name || (n ? 'Your tune' : 'Empty tube')], ['Mood', MOODS[this.t.mood].name], ['Beads', `${n} of ${this.cap}`]]);
    this.shell.tool('play', { label: this.playing ? 'Stop' : 'Play', disabled: !n && !this.playing });
    this.shell.tool('undo', { disabled: !this.hist.length });
    const k = this.keptIndex() >= 0;
    this.shell.tool('keep', { label: k ? 'Unkeep' : 'Keep', disabled: !n && !k });
    this.wrap.classList.toggle('day', TUNE.look === 'day');
    this.showPal();
  }

  // ---- the palette: eight colors, a clear bead (rest), take out ----
  makePal() {
    this.pal.textContent = '';
    for (let j = 0; j < LANES; j++) {
      const b = el('button', { type: 'button', 'data-j': String(j), 'aria-label': `Note ${j + 1}, ${SOLFA[j]}` });
      b.style.background = `radial-gradient(circle at 35% 32%, ${LIGHT[j]}, ${COLORS[j]} 62%)`;
      b.addEventListener('click', () => this.string(j));
      this.pal.append(b);
    }
    const rest = el('button', { type: 'button', class: 'bt-rest', 'data-j': String(REST), 'aria-label': 'Clear bead: a rest' });
    rest.addEventListener('click', () => this.string(REST));
    const out = el('button', { type: 'button', class: 'bt-out', 'aria-label': 'Take the bead out' }, '⌫');
    out.addEventListener('click', () => this.takeOut());
    this.pal.append(rest, out);
  }
  showPal() {
    const cur = this.cursor != null && this.cursor < this.beads.length ? this.beads[this.cursor] : null;
    for (const b of this.pal.children) {
      if (b.dataset.j == null) continue;
      const j = Number(b.dataset.j);
      b.setAttribute('aria-pressed', String(cur === j));
      b.textContent = j === REST ? '' : TUNE.marks === 'numbers' ? String(j + 1) : TUNE.marks === 'solfa' ? SOLFA[j] : '';
    }
  }
  // A color tapped: it goes in at the cursor (or on the end), and the cursor moves on.
  string(j) {
    sound.unlock();
    const n = this.beads.length, at = this.cursor == null ? n : this.cursor;
    const insert = at >= n || TUNE.edit === 'insert';
    if (insert && n >= this.cap) {
      if (this.t.rows < ROWS_MAX && at >= n) { this.remember(); this.t.rows++; this.L = null; }
      else { this.shell.toast(at >= n ? 'The tube is full. Tap a bead to change it.' : 'The tube is full. Take a bead out first.'); return; }
    } else this.remember();
    if (insert) this.beads.splice(at, 0, j); else this.beads[at] = j;
    if (j !== REST) this.ringNow(j);
    haptics.tick();
    const next = at + 1;
    this.cursor = TUNE.advance ? (next <= this.beads.length && next < this.cap ? next : null) : at;
    if (this.cursor === this.beads.length && this.cursor >= this.cap) this.cursor = null;
    this.changed();
  }
  takeOut() {
    const n = this.beads.length;
    if (!n) return;
    this.remember();
    const at = this.cursor != null && this.cursor < n ? this.cursor : n - 1;
    this.beads.splice(at, 1);
    this.cursor = this.cursor == null ? null : Math.min(at, this.beads.length);
    haptics.tick();
    this.changed();
  }

  // ---- sound and time ----
  out() {
    const o = sound.toyOut();
    if (!o) return null;
    if (!this.v || this.v.ac !== o.ac) this.v = new Voices(o.ac, o.out);
    return o;
  }
  inst() { return TUNE.inst || this.t.inst; }
  beat() { return 60 / (this.t.bpm * SPEED[this.t.speed].k); }
  ring(j, t, vel = 0.75) {
    const o = this.out();
    if (!o) return;
    this.v.ring(pitchOf(j, this.t.mood, this.t.key), o.ac.currentTime + Math.max(0, t - clock()) + 0.005, vel, ((j + 0.5) / LANES - 0.5) * 0.7, this.inst());
  }
  ringNow(j) { this.ring(j, clock(), 0.6); this.glow[j] = 1; }
  chord(r, t, hold) {
    const o = this.band ? this.out() : null;
    if (!o) return;
    const { pad, bass } = chordNotes(r, this.t.mood, this.t.key), at = o.ac.currentTime + Math.max(0, t - clock()) + 0.005;
    for (const m of pad) this.v.tone('pad', m, at, 0.5, hold);
    this.v.tone('bass', bass, at, 0.8, Math.min(0.5, hold * 0.4));
  }
  toggle() { if (this.playing) this.stop(); else this.play(); }
  play() {
    if (!this.beads.length) return;
    sound.unlock();
    if (!this.out() && !sound.volume) this.shell.toast('The volume is off. Turn it up in the menu.');
    this.playing = true; this.c = 0; this.t0 = clock() + 0.12; this.nextRel = this.t0; this.lastRel = -1;
    if (this.v) for (let j = 0; j < LANES; j++) this.v.buffer(pitchOf(j, this.t.mood, this.t.key) + 12, this.inst());
    if (this.tipAt === 0 || this.tipAt === 2) this.tipPlays = 0;
    this.refresh(); this.showTip();
  }
  stop() {
    if (!this.playing) return;
    this.playing = false; this.c = 0;
    if (!this.dead) { this.refresh(); this.save(); this.showTip(); }
  }
  // Which bead the tube lets go as its m-th marble, or -1 when it has run out.
  beadFor(m) { const n = this.beads.length; return !n ? -1 : TUNE.loop ? m % n : m < n ? m : -1; }
  release(now) {
    const m = this.c, idx = this.beadFor(m);
    if (idx < 0) { if (!this.marbles.length) this.stop(); return false; }
    const tr = this.nextRel, b = this.beat(), j = this.beads[idx], strike = tr + TUNE.lead * b;
    this.marbles.push({ idx, j, tr, b, lead: TUNE.lead, dir: m % 2 ? -1 : 1 });
    if (j !== REST) { this.ring(j, strike); this.hits.push({ j, t: strike }); }
    // the band, from the bar this bead starts
    const si = this.segs.findIndex(([s]) => s === idx);
    if (si >= 0) { const [s, e] = this.segs[si]; this.chord(this.chords[si], strike, (e - s) * b * 0.92); }
    this.backAt[idx] = tr + (TUNE.lead + 2) * b;      // home through the return under the room
    this.c++; this.lastRel = tr; this.nextRel = this.t0 + this.c * b;
    if (this.tipAt === 0 || this.tipAt === 2) { this.tipPlays = (this.tipPlays || 0) + 1; if (this.tipPlays >= Math.min(this.beads.length, 16)) this.nextTip(); }
    return true;
  }
  setSpeed(s) {
    this.t.speed = s;
    if (this.playing) { const b = this.beat(); this.t0 = clock() + 0.05 - this.c * b; this.nextRel = this.t0 + this.c * b; }
    this.refresh(); this.save();
  }

  loop() {
    if (this.dead) return;
    const now = clock();
    if (this.playing) {
      let guard = 0;
      while (this.playing && now >= this.nextRel - 0.004 && guard++ < 4) if (!this.release(now)) break;
      if (this.playing && now - this.nextRel > 1) { this.t0 = now - this.c * this.beat(); this.nextRel = now; }
      sound.toyOut();                     // keeps the audio awake while marbles fall
    } else if (this.marbles.length) sound.toyOut();
    this.hits = this.hits.filter(h => { if (now >= h.t) { this.glow[h.j] = 1; return false; } return true; });
    const L = this.geo().L;
    this.marbles = this.marbles.filter(m => !marbleAt(L, timing(L, m.lead), m.j, (now - m.tr) / m.b, m.dir).done);
    for (let j = 0; j < LANES; j++) this.glow[j] = Math.max(0, this.glow[j] - 0.035);
    this.draw();
    requestAnimationFrame(() => this.loop());
  }

  // ---- the screen ----
  geo() {
    const Wp = this.stage.clientWidth, Hp = this.stage.clientHeight;
    if (this.L && this.L.Wp === Wp && this.L.Hp === Hp && this.L.rows === this.t.rows) return { L: this.L, k: this.L.k, ox: this.L.ox };
    const rows = this.t.rows, minH = layout(0, rows).trayY + PAL + 30;
    let k = Wp / W;
    if (Hp / k < minH) k = Hp / minH;
    const L = layout(Hp / k, rows);
    Object.assign(L, { Wp, Hp, k, ox: (Wp / k - W) / 2 });
    this.L = L;
    this.pal.style.height = Math.round(PAL * k) + 'px';
    this.tip.style.bottom = Math.round(PAL * k + 8) + 'px';
    return { L, k, ox: L.ox };
  }
  at(e) { const b = this.cv.getBoundingClientRect(), { k, ox } = this.geo(); return { x: (e.clientX - b.left) / k - ox, y: (e.clientY - b.top) / k }; }
  // The slot a bead index shows in now (the tube moves on as it plays), and back.
  slotOf(idx) {
    const n = this.beads.length;
    if (!this.playing || !n) return idx;
    if (idx >= n) return this.slotOf(n - 1) + 1;
    return TUNE.loop ? (((idx - this.c) % n) + n) % n : idx - this.c;
  }
  idxAt(s) {
    const n = this.beads.length;
    if (!this.playing) return Math.min(s, n);
    if (TUNE.loop) return s < n ? (this.c + s) % n : n;
    return Math.min(this.c + s, n);
  }
  down(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    sound.unlock();
    const p = this.at(e), { L } = this.geo();
    // a bead in the tube
    if (p.y < L.rowY(this.t.rows - 1) + 16) {
      const s = slotNear(L, p.x, p.y, this.cap);
      if (s >= 0) {
        const idx = this.idxAt(s);
        this.cursor = idx;
        if (idx < this.beads.length && this.beads[idx] !== REST) this.ringNow(this.beads[idx]);
        haptics.tick();
        this.showPal(); this.draw();
        return;
      }
    }
    // a bell
    for (let j = 0; j < LANES; j++) {
      const top = L.bellTop(j), len = L.bellLen(j);
      if (Math.abs(p.x - L.gx(j)) < 21 && p.y > top - 12 && p.y < top + len + 6) { this.ringNow(j); haptics.tick(); return; }
    }
    this.cursor = null; this.showPal(); this.draw();
  }

  // ---- keeping ----
  kept() { const k = store.get('beadtube:kept', []); return Array.isArray(k) ? k.filter(validSave) : []; }
  keptIndex() { return this.kept().findIndex(m => sameTune(m, this.t)); }
  keep() {
    const list = this.kept(), i = this.keptIndex();
    if (i >= 0) {
      const gone = list.splice(i, 1)[0];
      store.set('beadtube:kept', list);
      this.shell.toast(`${gone.name} is no longer kept.`);
      this.refresh(); return;
    }
    if (!this.beads.length) return;
    const used = new Set(list.map(m => m.name.toLowerCase()));
    this.shell.dialog({
      title: 'Name this tune',
      input: { placeholder: 'A name', max: 30, label: 'Tune name', check: w => (used.has(w.toLowerCase()) ? 'A kept tune already has that name.' : '') },
      actions: [{ label: 'Cancel' }, { label: 'Keep', primary: true, onTap: w => this.keepAs(w) }],
    });
  }
  keepAs(name) {
    name = String(name || '').trim().slice(0, 30);
    if (!name || !this.beads.length) return;
    const list = this.kept();
    this.t.name = name; this.t.from = 'kept';
    list.push(JSON.parse(JSON.stringify(this.t)));
    while (list.length > 30) list.shift();
    store.set('beadtube:kept', list);
    this.shell.toast(`Kept as ${name}.`);
    if (this.tipAt === 3) this.nextTip();
    this.refresh(); this.save();
  }
  tunes() {
    const list = this.kept();
    let close = null;
    const go = t => { close(); this.open(t); };
    close = this.shell.dialog({
      title: 'Tunes',
      text: list.length ? 'Open a tune you kept, or start from one of these.' : 'Tunes you keep show here. Start from one of these:',
      center: true,
      buttons: [
        ...list.slice().reverse().map(t => ({ label: `${t.name} · ${MOODS[t.mood].name}`, onTap: () => go(t) })),
        ...TUNES.map(t => ({ label: t.name, onTap: () => go(tuneFrom(t)) })),
        ...(this.emptyOpen(list) ? [{ label: 'An empty tube', onTap: () => go(this.empty()) }] : []),
      ],
      actions: [{ label: 'Close', primary: true }],
    });
  }
  // Starting from an empty tube comes later (Jack, 2026-12-12: first a ready-made tune, then
  // change it; an empty start later in the game). TUNE.empty: 'start', 'kept' (once a tune is kept) or 'never'.
  emptyOpen(list) { return TUNE.empty === 'start' || (TUNE.empty === 'kept' && list.length > 0); }
  empty() { return { v: 1, beads: [], bpb: 4, pick: 0, home: 0, key: 62, bpm: 84, inst: 'glass', mood: this.t ? this.t.mood : 'bright', rows: 2, name: '', from: '' }; }

  setMood(m) { this.t.mood = m; this.rechord(); this.refresh(); this.save(); }
  setInst(i) { this.t.inst = i; TUNE.inst = ''; this.ringNow(4); this.save(); }
  setRows(r) {
    if (r * ROW < this.beads.length) { this.shell.toast(`This tune needs ${this.beads.length} beads.`); return; }
    this.remember(); this.t.rows = r; this.L = null; if (this.cursor != null && this.cursor >= this.cap) this.cursor = null;
    this.refresh(); this.save();
  }
  setBand(on) { this.band = on; store.set('beadtube:band', on); }

  menu() {
    return [
      { label: 'Mood', seg: MOOD_IDS.map(m => ({ label: MOODS[m].name, checked: () => this.t.mood === m, onTap: () => this.setMood(m) })) },
      { label: 'Speed', seg: SPEED_IDS.map(s => ({ label: SPEED[s].name, checked: () => this.t.speed === s, onTap: () => this.setSpeed(s) })) },
      { label: 'Bells', seg: INST_IDS.map(i => ({ label: INST_NAMES[i], checked: () => this.inst() === i, onTap: () => this.setInst(i) })) },
      { label: 'Tube', seg: [1, 2, 3, 4].map(r => ({ label: String(r * ROW), checked: () => this.t.rows === r, onTap: () => this.setRows(r) })) },
      { label: 'Band follows', checked: () => this.band, hint: 'On', stay: true, onTap: () => this.setBand(!this.band) },
      { label: 'Numbers on the beads', checked: () => TUNE.marks !== 'none', hint: 'On', stay: true, onTap: () => { TUNE.marks = TUNE.marks === 'none' ? 'numbers' : 'none'; store.set('beadtube:marks', TUNE.marks); this.refresh(); } },
      { label: 'Play again and again', checked: () => TUNE.loop, hint: 'On', stay: true, onTap: () => { TUNE.loop = !TUNE.loop; store.set('beadtube:loop', TUNE.loop); } },
      { label: 'How to play', onTap: () => this.shell.howto(ID, 'Bead tube', this.rules) },
      { label: 'Strategy', hint: guideHint(ID), onTap: () => this.shell.guide(ID) },
    ];
  }
  onKey(e) {
    const k = e.key;
    if (k === ' ') { e.preventDefault(); this.toggle(); }
    else if ((k.toLowerCase() === 'z' && (e.ctrlKey || e.metaKey)) || k === 'u') { e.preventDefault(); this.undo(); }
    else if (k >= '1' && k <= '8') { e.preventDefault(); this.string(Number(k) - 1); }
    else if (k === '.' || k === '0') { e.preventDefault(); this.string(REST); }
    else if (k === 'Backspace') { e.preventDefault(); this.takeOut(); }
  }

  // ---- first-time prompts (Jack's pick: gentle prompts, no score) ----
  showTip() {
    clearTimeout(this.tipTimer);
    const on = TUNE.tips && this.tipAt < TIPS.length;
    this.tip.hidden = !on;
    if (!on) return;
    this.tip.textContent = this.tipAt === 0 && this.playing ? 'Each bead rings the bell of its own color.' : TIPS[this.tipAt];
    this.tip.classList.toggle('met', this.tipAt === 2);
    if (this.tipAt === 3) this.tipTimer = setTimeout(() => this.nextTip(), 9000);
  }
  nextTip() {
    if (this.tipAt >= TIPS.length) return;
    this.tipAt++; store.set('beadtube:tip', this.tipAt); this.showTip();
  }

  draw() {
    if (this.dead || !this.t) return;
    const { L, k, ox } = this.geo(), { Wp, Hp } = L, dpr = Math.min(3, window.devicePixelRatio || 1), cv = this.cv;
    if (Wp <= 0 || Hp <= 0) return;
    const w = Math.round(Wp * dpr), h = Math.round(Hp * dpr);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; cv.style.width = Wp + 'px'; cv.style.height = Hp + 'px'; }
    const x = cv.getContext('2d'), look = LOOKS[TUNE.look] || LOOKS.night, now = clock();
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    const bg = x.createLinearGradient(0, 0, 0, Hp); bg.addColorStop(0, look.bg[0]); bg.addColorStop(1, look.bg[1]);
    x.fillStyle = bg; x.fillRect(0, 0, Wp, Hp);
    x.save(); x.scale(k, k); x.translate(ox, 0);
    const Tm = timing(L);
    this.drawTube(x, L, look, now);
    this.drawMachine(x, L, look, Tm, now);
    for (const m of this.marbles) {
      const u = (now - m.tr) / m.b, p = marbleAt(L, timing(L, m.lead), m.j, u, m.dir);
      if (p.stage === 'exit') continue;          // still drawn in the tube
      this.bead(x, p.x, p.y, m.j, BEAD_R - 2);
    }
    x.restore();
  }
  // a glass marble, colored by its note (clear for a rest)
  bead(x, cx, cy, j, r = BEAD_R, alpha = 1) {
    x.globalAlpha = alpha;
    if (j === REST) {
      const g = x.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r);
      g.addColorStop(0, 'rgba(255,255,255,.75)'); g.addColorStop(0.6, 'rgba(255,255,255,.14)'); g.addColorStop(1, 'rgba(255,255,255,.3)');
      x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill();
      x.strokeStyle = 'rgba(255,255,255,.45)'; x.lineWidth = 0.8; x.stroke();
    } else {
      const g = x.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r);
      g.addColorStop(0, LIGHT[j]); g.addColorStop(0.55, COLORS[j]); g.addColorStop(1, shade(COLORS[j], 0.62));
      x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill();
      x.fillStyle = 'rgba(255,255,255,.75)'; x.beginPath(); x.ellipse(cx - r * 0.38, cy - r * 0.42, r * 0.28, r * 0.18, -0.6, 0, 7); x.fill();
      if (TUNE.marks !== 'none' && r >= BEAD_R - 1) {
        x.fillStyle = 'rgba(20,16,30,.82)'; x.font = `600 ${TUNE.marks === 'solfa' ? 7.5 : 9.5}px system-ui, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
        x.fillText(TUNE.marks === 'solfa' ? SOLFA[j] : String(j + 1), cx, cy + 0.5);
      }
    }
    x.globalAlpha = 1;
  }
  drawTube(x, L, look, now) {
    const rows = this.t.rows, cap = this.cap, n = this.beads.length;
    // the glass: chute, then the tube winding row under row
    const path = () => {
      x.beginPath();
      x.moveTo(L.chuteX, L.railY0 - 8);
      const f = slotXY(L, 0);
      x.lineTo(L.chuteX, f.y + 10); x.quadraticCurveTo(L.chuteX, f.y, L.chuteX + 10, f.y);
      for (let s = 0; s <= cap - 1; s += 0.25) { const p = slotAt(L, s); x.lineTo(p.x, p.y); }
      const last = slotXY(L, cap - 1), dir = Math.floor((cap - 1) / ROW) % 2 === 0 ? 1 : -1;
      x.lineTo(last.x + dir * 10, last.y);
    };
    x.lineCap = 'round'; x.lineJoin = 'round';
    path(); x.strokeStyle = look.glass; x.lineWidth = BEAD_R * 2 + 6; x.stroke();
    path(); x.strokeStyle = look.inner; x.lineWidth = BEAD_R * 2 + 2; x.stroke();
    // the slots: faint dots show how long the tube is
    x.fillStyle = 'rgba(255,255,255,.10)';
    for (let s = 0; s < cap; s++) { const p = slotXY(L, s); x.beginPath(); x.arc(p.x, p.y, 2, 0, 7); x.fill(); }
    // the beads, where they are now (sliding on one slot each beat while playing)
    const b = this.beat(), slide = this.playing && this.lastRel > 0 ? Math.max(0, 1 - (now - this.lastRel) / (0.28 * b)) : 0;
    const sl = slide * slide * (3 - 2 * slide);
    const shown = [];
    if (n) {
      const count = this.playing ? (TUNE.loop ? n : Math.max(0, n - this.c)) : n;
      for (let q = 0; q < count; q++) {
        const idx = this.playing ? (TUNE.loop ? (this.c + q) % n : this.c + q) : q;
        const back = this.backAt[idx] || 0;
        if (now < back) continue;
        const a = Math.min(1, (now - back) / 0.25);
        const p = slotAt(L, q + sl);
        shown.push({ idx, q: q + sl, p });
        this.bead(x, p.x, p.y - (1 - a) * 10, this.beads[idx], BEAD_R, a);
      }
    }
    // the bead that has just left, rolling out of the front
    for (const m of this.marbles) {
      const u = (now - m.tr) / m.b;
      if (u < 0.15) { const p = marbleAt(L, timing(L, m.lead), m.j, u); this.bead(x, p.x, p.y, m.j, BEAD_R); }
    }
    // bar lines and the tune's start
    if (TUNE.bars) {
      x.strokeStyle = look.rail; x.lineWidth = 1.6; x.globalAlpha = 0.75;
      for (const { idx, q } of shown) {
        if (idx === 0 || (idx - this.t.pick) % this.t.bpb !== 0 || q < 0.5) continue;
        const p = slotAt(L, q - 0.5);
        x.beginPath(); x.moveTo(p.x, p.y - BEAD_R - 2); x.lineTo(p.x, p.y + BEAD_R + 2); x.stroke();
      }
      x.globalAlpha = 1;
    }
    const first = shown.find(s => s.idx === 0);
    if (first && n > 1 && (this.playing || TUNE.loop)) {
      x.fillStyle = look.rail; x.beginPath(); x.moveTo(first.p.x - 4, first.p.y - BEAD_R - 6); x.lineTo(first.p.x + 4, first.p.y - BEAD_R - 6); x.lineTo(first.p.x, first.p.y - BEAD_R - 1.5); x.closePath(); x.fill();
    }
    // the cursor: where the next color goes
    if (this.cursor != null) {
      const s = this.slotOf(this.cursor);
      if (s >= 0 && s < cap) {
        const p = slotAt(L, s + sl), pulse = 0.6 + 0.4 * Math.sin(now * 5);
        x.strokeStyle = `rgba(243,214,141,${pulse})`; x.lineWidth = 2.4;
        x.beginPath(); x.arc(p.x, p.y, BEAD_R + 3.5, 0, 7); x.stroke();
      }
    }
  }
  drawMachine(x, L, look, Tm, now) {
    const lanes = [...Array(LANES).keys()], us = this.marbles.map(m => ({ j: m.j, u: (now - m.tr) / m.b, Tm: timing(L, m.lead) }));
    // the rail, with a gate of each color in it
    x.strokeStyle = look.rail; x.lineWidth = 2.2; x.lineCap = 'round';
    x.beginPath(); x.moveTo(L.chuteX - 9, L.railY0 - 26); x.quadraticCurveTo(L.chuteX - 9, L.railY0 + 2, L.chuteX + 8, L.railY(L.chuteX + 8) + 1);
    x.lineTo(L.railEnd, L.railY(L.railEnd) + 1); x.stroke();
    for (const j of lanes) {
      const gx = L.gx(j), gy = L.railY(gx) + 1;
      const open = us.some(m => m.j === j && m.u > m.Tm.arrive(j) - 0.1 && m.u < m.Tm.arrive(j) + 0.14);
      x.fillStyle = look.bg[0]; x.fillRect(gx - 9, gy - 2, 18, 4);       // the gap in the rail
      x.strokeStyle = COLORS[j]; x.lineWidth = 3.4;
      x.beginPath(); x.moveTo(gx - 9, gy);
      if (open) x.lineTo(gx - 9 + Math.cos(1.2) * 18, gy + Math.sin(1.2) * 18); else x.lineTo(gx + 9, gy);
      x.stroke();
      // the cup under it, tipping on the beat
      const cy = L.cupY(j), tipping = us.find(m => m.j === j && m.u > m.Tm.tip - 0.02 && m.u < m.Tm.tip + 0.35);
      const ang = tipping ? Math.sin(Math.PI * clamp((tipping.u - tipping.Tm.tip) / 0.35, 0, 1)) * 0.9 : 0;
      x.save(); x.translate(gx + 9, cy - 4); x.rotate(ang); x.translate(-gx - 9, -(cy - 4));
      x.strokeStyle = shade(COLORS[j], 0.85); x.lineWidth = 2.2; x.lineJoin = 'round';
      x.beginPath(); x.moveTo(gx - 10, cy - 8); x.lineTo(gx - 8, cy + 4); x.lineTo(gx + 8, cy + 4); x.lineTo(gx + 10, cy - 8); x.stroke();
      x.restore();
    }
    // the bells: struck from the top; shorter rings higher
    for (const j of lanes) {
      const gx = L.gx(j), top = L.bellTop(j), len = L.bellLen(j), g = this.glow[j];
      const wob = g > 0 ? Math.sin(now * 55) * g * 1.4 : 0, bw = 28;
      if (g > 0) { x.fillStyle = hexA(COLORS[j], g * 0.35); x.beginPath(); x.roundRect(gx - bw / 2 - 6 + wob, top - 6, bw + 12, len + 12, 10); x.fill(); }
      const gr = x.createLinearGradient(gx - bw / 2, 0, gx + bw / 2, 0);
      gr.addColorStop(0, shade(COLORS[j], 0.7)); gr.addColorStop(0.35, mix(COLORS[j], LIGHT[j], 0.4 + g * 0.4)); gr.addColorStop(1, shade(COLORS[j], 0.6));
      x.fillStyle = gr; x.beginPath(); x.roundRect(gx - bw / 2 + wob, top, bw, len, 5); x.fill();
      x.fillStyle = 'rgba(20,16,30,.45)';
      for (const f of [0.22, 0.78]) { x.beginPath(); x.arc(gx + wob, top + len * f, 2.1, 0, 7); x.fill(); }
      if (TUNE.marks !== 'none') {
        x.fillStyle = 'rgba(20,16,30,.8)'; x.font = '600 11px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
        x.fillText(TUNE.marks === 'solfa' ? SOLFA[j] : String(j + 1), gx + wob, top + len * 0.5);
      }
    }
    // the tray under the bells, and the way back to the tube at its end
    x.strokeStyle = look.tray; x.lineWidth = 6;
    x.beginPath(); x.moveTo(36, L.trayY + 1); x.lineTo(W - 8, L.trayY + 1); x.stroke();
    x.fillStyle = look.tray; x.beginPath(); x.arc(W - 4, L.trayY - 4, 8, 0, 7); x.fill();
  }
}

function shade(hex, k) { const n = parseInt(hex.slice(1), 16); return `rgb(${((n >> 16) & 255) * k | 0},${((n >> 8) & 255) * k | 0},${(n & 255) * k | 0})`; }
function hexA(hex, a) { const n = parseInt(hex.slice(1), 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; }
function mix(a, b, f) {
  const p = parseInt(a.slice(1), 16), q = parseInt(b.slice(1), 16), c = s => Math.round(((p >> s) & 255) * (1 - f) + ((q >> s) & 255) * f);
  return `rgb(${c(16)},${c(8)},${c(0)})`;
}
export { rowsFor };
