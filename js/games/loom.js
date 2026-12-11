// The Loom, the first music toy (the Music toys family, 2026-12-11). Eight dyed threads run
// down the loom, lowest note at the left. Tap a thread on a row to raise it: that is a note.
// The shuttle passes over the rows one at a time, plucking the raised threads (a harp), and
// every row it passes is woven into the cloth below, in the colors played. So the cloth is
// the music made visible, and it keeps growing for as long as the piece plays.
//
// The player leads every note; a quiet band follows (Jack's conductor rule, 2026-12-10): a
// soft pad and bass under each half of the loom, on the chord of its lowest raised note.
// Nothing can sound wrong: every note is in the mood's five-note scale.
//
// A toy has no win and no score. The piece on the loom is kept as it is left, and a piece
// can be kept for good with Keep (Jack's art picks, 2026-12-08: keep favorites).
//
// The rules and the music's arithmetic come first, with nothing that touches the screen
// (Node tests them); the sound and the screen are at the end.

import { el, clamp } from '../core/util.js';
import { store } from '../core/store.js';
import { sound } from '../core/sound.js';
import { haptics } from '../core/haptics.js';
import { harp } from '../core/instruments.js';
import { guideHint } from '../guides/index.js';

export const THREADS = 8, ROWS = 16;
export const MOODS = {
  bright: { name: 'Bright', scale: [0, 2, 4, 7, 9], weft: '#efe4c8' },
  wistful: { name: 'Wistful', scale: [0, 3, 5, 7, 10], weft: '#d9dde0' },
  celtic: { name: 'Celtic', scale: [0, 2, 5, 7, 9], weft: '#e6dcc0' },
};
export const MOOD_IDS = Object.keys(MOODS);
// Speeds: beats a minute; each row is half a beat.
export const SPEEDS = { slow: { name: 'Slow', bpm: 72 }, walk: { name: 'Walk', bpm: 92 }, lively: { name: 'Lively', bpm: 116 } };
export const SPEED_IDS = Object.keys(SPEEDS);
// The dyes, lowest thread first: madder, saffron, weld, moss, teal, indigo, violet, rose.
export const DYES = ['#b8352b', '#d47a26', '#d6a632', '#6c963a', '#2a877d', '#2f63a3', '#654b98', '#a64a77'];
const KEEP_MAX = 30, CLOTH_MAX = 240;

// The note of step `i` of a mood's scale (it carries on into the octaves above and
// below), counted up from `base` (D4).
export function pitchOf(i, mood, base = 62) {
  const s = MOODS[mood].scale, n = s.length, o = Math.floor(i / n);
  return base + 12 * o + s[((i % n) + n) % n];
}

// A pattern is ROWS x THREADS on/off, row by row: on[row * THREADS + thread].
export const empty = () => new Array(ROWS * THREADS).fill(false);
export const isOn = (on, row, t) => !!on[row * THREADS + t];
export const rowBits = (on, row) => { let b = 0; for (let t = 0; t < THREADS; t++) if (isOn(on, row, t)) b |= 1 << t; return b; };
export const count = on => on.filter(Boolean).length;
// As text, for saving: one hex pair per row.
export const encode = on => Array.from({ length: ROWS }, (_, r) => rowBits(on, r).toString(16).padStart(2, '0')).join('');
export function decode(text) {
  const on = empty();
  if (typeof text !== 'string' || !/^[0-9a-f]{32}$/.test(text)) return on;
  for (let r = 0; r < ROWS; r++) { const b = parseInt(text.slice(r * 2, r * 2 + 2), 16); for (let t = 0; t < THREADS; t++) on[r * THREADS + t] = !!(b & (1 << t)); }
  return on;
}

// Tunes to start from: { name, mood, speed, rows: [[row, thread, thread…], …] }.
export const TUNES = [
  { name: 'First thread', mood: 'celtic', speed: 'walk',
    rows: [[0, 0, 4], [2, 5], [3, 4], [4, 2], [6, 3], [8, 1, 4], [10, 6], [11, 5], [12, 0, 4], [14, 2]] },
  { name: 'Lullaby', mood: 'bright', speed: 'slow',
    rows: [[0, 0, 4], [2, 5], [4, 4], [6, 2], [8, 1, 3], [10, 4], [12, 0, 2], [13, 1], [14, 0]] },
  { name: 'Reel', mood: 'celtic', speed: 'lively',
    rows: [[0, 0, 5], [1, 6], [2, 5], [3, 4], [4, 2, 5], [5, 4], [6, 2], [7, 1], [8, 0, 3], [9, 4], [10, 5], [11, 6], [12, 2, 7], [13, 6], [14, 5], [15, 4]] },
  { name: 'Rain', mood: 'wistful', speed: 'slow',
    rows: [[0, 0, 7], [3, 5], [5, 6], [8, 1, 4], [11, 3], [13, 2], [15, 4]] },
];
export function tuneOn(tune) {
  const on = empty();
  for (const [r, ...ts] of tune.rows) for (const t of ts) on[r * THREADS + t] = true;
  return on;
}

// The band (the conductor rule): under each half of the loom, the chord built on the half's
// lowest raised thread (the other half's when this one is bare). A bare loom has no band:
// there is nothing to follow.
export function rootFor(on, half) {
  for (const h of [half, 1 - half]) {
    let low = -1;
    for (let r = h * 8; r < h * 8 + 8; r++) for (let t = 0; t < THREADS; t++) if (isOn(on, r, t) && (low < 0 || t < low)) low = t;
    if (low >= 0) return low % 5;
  }
  return -1;
}
// What the band plays as the shuttle reaches `row`: [{ part: 'pad' | 'bass', midi, vel, rows }]
// (rows: how many rows a pad chord is held).
export function bandAt(on, row, mood) {
  if (row % 4) return [];
  const root = rootFor(on, row < 8 ? 0 : 1);
  if (root < 0) return [];
  const out = [{ part: 'bass', midi: pitchOf(root, mood, 38), vel: row % 8 ? 0.3 : 0.45 }];
  if (row % 8 === 0) out.push({ part: 'pad', midi: pitchOf(root, mood, 50), vel: 0.22, rows: 7 }, { part: 'pad', midi: pitchOf(root + 2, mood, 50), vel: 0.17, rows: 7 });
  return out;
}

// The cloth: each row woven is a number, the row's threads as bits and its mood above them
// (a mood's weft color stays in the cloth after the mood changes). Newest last.
export const clothRow = (on, row, mood) => rowBits(on, row) | (Math.max(0, MOOD_IDS.indexOf(mood)) << 8);

// A piece: what's on the loom and how it sounds. Saved as it's left, and kept with Keep.
export function piece(on, mood, speed, cloth = [], name = '') {
  return { v: 1, on: encode(on), mood, speed, cloth: cloth.slice(-CLOTH_MAX), name };
}
export const validPiece = p => !!p && p.v === 1 && /^[0-9a-f]{32}$/.test(p.on) && MOODS[p.mood] && SPEEDS[p.speed] && Array.isArray(p.cloth);

// ---- the sound: the toy's own instruments ------------------------------------------
// The threads are a harp (the app's own, from core/instruments.js, worked out once per
// note); the band is a soft pad and a round bass made here. Everything goes through one
// gain and a small room, into the app's mixer (sound.toyOut()).
class Voices {
  constructor(ac, out) {
    this.ac = ac;
    this.bus = ac.createGain(); this.bus.gain.value = 0.9; this.bus.connect(out);
    const n = Math.floor(ac.sampleRate * 2.6), ir = ac.createBuffer(2, n, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let seed = 7 + c; for (let i = 0; i < n; i++) { seed = (seed * 16807) % 2147483647; d[i] = (seed / 1073741823.5 - 1) * Math.pow(1 - i / n, 2.8); } }
    this.room = ac.createConvolver(); this.room.buffer = ir;
    this.wet = ac.createGain(); this.wet.gain.value = 0.22;
    this.wet.connect(this.room); this.room.connect(this.bus);
    this.notes = new Map();
  }
  buffer(midi) {
    let b = this.notes.get(midi);
    if (!b) {
      const rate = this.ac.sampleRate, data = harp(440 * Math.pow(2, (midi - 69) / 12), 0.8, 3.2, rate);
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
  pluck(midi, t, vel, pan = 0) {
    const src = this.ac.createBufferSource(); src.buffer = this.buffer(midi);
    const g = this.out(pan, 0.7); g.gain.value = vel * 1.6;
    src.connect(g); src.start(Math.max(t, this.ac.currentTime));
  }
  // A soft held tone (pad), or a short round one (bass). Smooth in and out: no clicks.
  tone(part, midi, t, vel, hold) {
    const ac = this.ac, f = 440 * Math.pow(2, (midi - 69) / 12), pad = part === 'pad';
    t = Math.max(t, ac.currentTime);
    const a = pad ? 0.45 : 0.02, rel = pad ? 1.4 : 0.7, end = t + a + hold + rel * 4;
    const g = this.out(0, pad ? 1 : 0.3), lp = ac.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = Math.min(8000, f * (pad ? 3 : 4)); lp.Q.value = 0.3; lp.connect(g);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vel * 0.32, t + a); g.gain.setTargetAtTime(0, t + a + hold, rel);
    for (const [r, amp, type] of pad ? [[1, 0.55, 'triangle'], [1.004, 0.45, 'triangle'], [2, 0.1, 'sine']] : [[1, 1, 'sine'], [2, 0.22, 'sine']]) {
      const o = ac.createOscillator(), og = ac.createGain();
      o.type = type; o.frequency.value = f * r; og.gain.value = amp;
      o.connect(og); og.connect(lp); o.start(t); o.stop(end);
    }
  }
}

// ---- the screen ---------------------------------------------------------------------
const WOOD = '#2c2018', POST = '#5a3d27', BEAM = '#8a6440', AHEAD = 0.12;

export default class Loom {
  constructor({ stage, shell }) {
    this.stage = stage; this.shell = shell; this.dead = false;
    this.wrap = el('div', { class: 'loom' });
    this.cv = el('canvas', { class: 'loom-cv', 'aria-label': 'The loom: eight threads, sixteen rows. Tap a thread on a row to raise it.' });
    this.wrap.append(this.cv);
    stage.append(this.wrap);
    this.playing = false; this.shown = -1; this.q = []; this.hist = []; this.paint = null;
    this.cv.addEventListener('pointerdown', e => this.down(e));
    this.cv.addEventListener('pointermove', e => this.move(e));
    const up = () => { this.paint = null; this.lastCell = -1; };
    this.cv.addEventListener('pointerup', up);
    this.cv.addEventListener('pointercancel', up);
    this.wrap.addEventListener('touchstart', e => haptics.hold(e), { passive: false });
    this.ro = new ResizeObserver(() => this.draw());
    this.ro.observe(this.stage);
    this.onHide = () => { if (document.hidden) this.stop(); };
    document.addEventListener('visibilitychange', this.onHide);
  }

  get rules() {
    return 'Threads: Tap a thread on any row to raise it. Each raised thread is a note: lower at the left, higher at the right. Drag to raise or lower several.\nPlay: The shuttle passes down the rows and plucks the raised threads, then starts again at the top.\nCloth: Every row the shuttle passes is woven into the cloth below, in the colors you played.\nBand: A quiet band follows the lowest notes you raise. Turn it off in the menu.\n\nEvery note fits the mood, so nothing sounds wrong. Keep saves a piece you like; Pieces opens it again, or a tune to start from.';
  }

  start() {
    this.shell.tools([
      { id: 'play', label: 'Play', primary: true, onTap: () => this.toggle() },
      { id: 'undo', label: 'Undo', onTap: () => this.undo() },
      { id: 'keep', label: 'Keep', onTap: () => this.keep() },
      { id: 'pieces', label: 'Pieces', onTap: () => this.pieces() },
    ]);
    const saved = store.get('save:loom');
    if (validPiece(saved)) this.open(saved);
    else this.open(piece(tuneOn(TUNES[0]), TUNES[0].mood, TUNES[0].speed, [], TUNES[0].name));
  }

  destroy() {
    this.dead = true;
    this.stop();
    this.save();
    this.ro.disconnect();
    document.removeEventListener('visibilitychange', this.onHide);
    this.wrap.remove();
  }

  open(p) {
    this.on = decode(p.on); this.mood = p.mood; this.speed = p.speed; this.cloth = p.cloth.slice(); this.name = p.name || '';
    this.band = store.get('loom:band', true) !== false;
    this.hist = [];
    this.refresh(); this.draw(); this.save();
  }
  save() { store.set('save:loom', piece(this.on, this.mood, this.speed, this.cloth, this.name)); }
  pause() { this.save(); }

  refresh() {
    this.shell.status([['Mood', MOODS[this.mood].name], ['Speed', SPEEDS[this.speed].name], ['Woven', `${this.cloth.length} ${this.cloth.length === 1 ? 'row' : 'rows'}`]]);
    this.shell.tool('play', { label: this.playing ? 'Stop' : 'Play' });
    this.shell.tool('undo', { disabled: !this.hist.length });
    this.shell.tool('keep', { label: this.keptIndex() >= 0 ? 'Unkeep' : 'Keep', disabled: !count(this.on) && this.keptIndex() < 0 });
  }

  // ---- play ----
  out() {
    const o = sound.toyOut();
    if (!o) return null;
    if (!this.v || this.v.ac !== o.ac) this.v = new Voices(o.ac, o.out);
    return o;
  }
  toggle() { if (this.playing) this.stop(); else this.play(); }
  play() {
    sound.unlock();
    const o = this.out();
    if (!o) { this.shell.toast(sound.volume ? 'Tap again to start the sound.' : 'The volume is off. Turn it up in the menu.'); return; }
    this.playing = true; this.row = -1; this.next = o.ac.currentTime + 0.08; this.q = [];
    for (let t = 0; t < THREADS; t++) this.v.buffer(pitchOf(t, this.mood));      // ready before the first row
    clearInterval(this.timer);
    this.timer = setInterval(() => this.tick(), 30);
    this.tick();
    this.refresh();
    this.frame();
  }
  stop() {
    if (!this.playing) return;
    this.playing = false; this.shown = -1; this.q = [];
    clearInterval(this.timer);
    if (!this.dead) { this.refresh(); this.draw(); this.save(); }
  }
  tick() {
    if (!this.playing) return;
    const o = this.out();
    if (!o) { this.stop(); return; }
    const ac = o.ac, step = 60 / SPEEDS[this.speed].bpm / 2;
    if (this.next < ac.currentTime - 0.25) this.next = ac.currentTime + 0.02;     // back from a stall: carry on, don't rush
    while (this.next < ac.currentTime + AHEAD) {
      this.row = (this.row + 1) % ROWS;
      const r = this.row, t = this.next, ways = r % 2 ? -1 : 1;
      // The raised threads, plucked a hair apart in the shuttle's direction: a little strum.
      const ts = []; for (let k = 0; k < THREADS; k++) if (isOn(this.on, r, k)) ts.push(k);
      if (ways < 0) ts.reverse();
      ts.forEach((k, i) => this.v.pluck(pitchOf(k, this.mood), t + i * 0.014, ts.length > 2 ? 0.62 : 0.75, (k / (THREADS - 1) - 0.5) * 0.7));
      if (this.band) for (const b of bandAt(this.on, r, this.mood)) this.v.tone(b.part, b.midi, t, b.vel, b.part === 'pad' ? b.rows * step : 0.1);
      this.q.push({ r, t, mood: this.mood });
      this.next += step;
    }
  }
  frame() {
    if (!this.playing || this.dead) return;
    const now = this.v ? this.v.ac.currentTime : 0;
    let wove = false;
    while (this.q.length && this.q[0].t <= now) {
      const { r, t, mood } = this.q.shift();
      this.shown = r; this.shownAt = t;
      this.cloth.push(clothRow(this.on, r, mood)); wove = true;
      if (this.cloth.length > CLOTH_MAX) this.cloth.splice(0, this.cloth.length - CLOTH_MAX);
    }
    if (wove && this.shown % 8 === 0) this.refresh();
    this.draw(now);
    requestAnimationFrame(() => this.frame());
  }

  // ---- the threads ----
  geo() {
    const W = this.stage.clientWidth, H = this.stage.clientHeight;
    const clothH = clamp(Math.round(H * 0.2), 56, 150);
    const colW = Math.floor(clamp((W - 40) / THREADS, 30, 64));
    const rowH = Math.floor(clamp((H - clothH - 30) / ROWS, 18, 44));
    const gw = colW * THREADS, gh = rowH * ROWS;
    const x0 = Math.round((W - gw) / 2), y0 = Math.max(6, Math.round((H - clothH - 16 - gh) / 2));
    return { W, H, colW, rowH, gw, gh, x0, y0, beamY: y0 + gh + 4, clothY: y0 + gh + 16, clothH: H - (y0 + gh + 16) };
  }
  cell(e) {
    const g = this.geo(), b = this.cv.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
    const t = Math.floor((x - g.x0) / g.colW), r = Math.floor((y - g.y0) / g.rowH);
    if (t < 0 || t >= THREADS || r < 0 || r >= ROWS) return -1;
    return r * THREADS + t;
  }
  down(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    sound.unlock();
    const i = this.cell(e);
    if (i < 0) return;
    try { this.cv.setPointerCapture(e.pointerId); } catch { /* fine without */ }
    this.hist.push(encode(this.on)); if (this.hist.length > 100) this.hist.shift();
    this.paint = !this.on[i]; this.lastCell = -1;
    this.set(i);
  }
  move(e) { if (this.paint != null) { const i = this.cell(e); if (i >= 0) this.set(i); } }
  set(i) {
    if (i === this.lastCell || this.on[i] === this.paint) { this.lastCell = i; return; }
    this.lastCell = i;
    this.on[i] = this.paint;
    if (this.paint) {
      haptics.tick();
      const o = this.out();
      if (o) this.v.pluck(pitchOf(i % THREADS, this.mood), o.ac.currentTime + 0.005, this.playing ? 0.35 : 0.6, ((i % THREADS) / (THREADS - 1) - 0.5) * 0.7);
    }
    this.refresh(); this.draw(); this.save();
  }
  undo() {
    const last = this.hist.pop();
    if (last == null) return;
    this.on = decode(last);
    this.refresh(); this.draw(); this.save();
  }
  fresh() {
    if (count(this.on)) { this.hist.push(encode(this.on)); if (this.hist.length > 100) this.hist.shift(); }
    this.on = empty(); this.cloth = []; this.name = '';
    this.refresh(); this.draw(); this.save();
  }
  setMood(m) { this.mood = m; if (this.v) for (let t = 0; t < THREADS; t++) this.v.buffer(pitchOf(t, m)); this.refresh(); this.draw(); this.save(); }
  setSpeed(s) { this.speed = s; this.refresh(); this.save(); }
  setBand(on) { this.band = on; store.set('loom:band', on); }

  // ---- keeping ----
  kept() { const k = store.get('loom:kept', []); return Array.isArray(k) ? k.filter(validPiece) : []; }
  keptIndex() { const on = encode(this.on); return this.kept().findIndex(p => p.on === on && p.mood === this.mood); }
  keep() {
    const list = this.kept(), i = this.keptIndex();
    if (i >= 0) {
      const gone = list.splice(i, 1)[0];
      store.set('loom:kept', list);
      this.shell.toast(`${gone.name} is no longer kept.`);
    } else {
      if (!count(this.on)) return;
      const used = new Set(list.map(p => p.name));
      let n = list.length + 1; while (used.has(`Piece ${n}`)) n++;
      this.name = `Piece ${n}`;
      list.push(piece(this.on, this.mood, this.speed, this.cloth, this.name));
      while (list.length > KEEP_MAX) list.shift();
      store.set('loom:kept', list);
      this.shell.toast(`Kept as ${this.name}.`);
    }
    this.refresh(); this.save();
  }
  pieces() {
    const list = this.kept();
    let close = null;
    const go = p => { close(); this.stop(); this.open(p); };
    close = this.shell.dialog({
      title: 'Pieces',
      text: list.length ? 'Open a piece you kept, or start from a tune.' : 'Pieces you keep show here. Start from a tune:',
      center: true,
      buttons: [
        ...list.slice().reverse().map(p => ({ label: `${p.name} · ${MOODS[p.mood].name}`, onTap: () => go(p) })),
        ...TUNES.map(t => ({ label: `Tune: ${t.name}`, onTap: () => go(piece(tuneOn(t), t.mood, t.speed, [], t.name)) })),
      ],
      actions: [{ label: 'Close', primary: true }],
    });
  }

  menu() {
    return [
      { label: 'New piece', onTap: () => this.fresh() },
      { label: 'Mood', seg: MOOD_IDS.map(m => ({ label: MOODS[m].name, checked: () => this.mood === m, onTap: () => this.setMood(m) })) },
      { label: 'Speed', seg: SPEED_IDS.map(s => ({ label: SPEEDS[s].name, checked: () => this.speed === s, onTap: () => this.setSpeed(s) })) },
      { label: 'Band follows', checked: () => this.band, stay: true, onTap: () => this.setBand(!this.band) },
      { label: 'How to play', onTap: () => this.shell.howto('loom', 'Loom', this.rules) },
      { label: 'Strategy', hint: guideHint('loom'), onTap: () => this.shell.guide('loom') },
    ];
  }

  onKey(e) {
    const k = e.key.toLowerCase();
    if (k === ' ') { e.preventDefault(); this.toggle(); }
    else if ((k === 'z' && (e.ctrlKey || e.metaKey)) || k === 'u') { e.preventDefault(); this.undo(); }
  }

  // ---- drawing ----
  draw(now) {
    if (this.dead || !this.on) return;
    const g = this.geo(), dpr = Math.min(3, window.devicePixelRatio || 1), cv = this.cv;
    if (g.W <= 0 || g.H <= 0) return;
    const w = Math.round(g.W * dpr), h = Math.round(g.H * dpr);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; cv.style.width = g.W + 'px'; cv.style.height = g.H + 'px'; }
    const x = cv.getContext('2d');
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    const { colW, rowH, gw, gh, x0, y0, beamY, clothY, clothH } = g;
    x.fillStyle = WOOD; x.fillRect(0, 0, g.W, g.H);
    // the loom's posts, and the rows in fours (a beat each two rows)
    x.fillStyle = POST; x.fillRect(x0 - 12, y0 - 4, 6, g.H - y0 + 4); x.fillRect(x0 + gw + 6, y0 - 4, 6, g.H - y0 + 4);
    for (let r = 0; r < ROWS; r += 2) { x.fillStyle = r % 8 === 0 ? 'rgba(255,236,200,.07)' : 'rgba(255,236,200,.035)'; x.fillRect(x0, y0 + r * rowH, gw, rowH); }
    const live = this.playing && this.shown >= 0;
    if (live) { x.fillStyle = 'rgba(255,236,200,.13)'; x.fillRect(x0 - 4, y0 + this.shown * rowH, gw + 8, rowH); }
    // the warp threads, down through the loom and on into the cloth
    for (let t = 0; t < THREADS; t++) {
      const cx = x0 + t * colW + colW / 2;
      x.strokeStyle = DYES[t]; x.globalAlpha = 0.5; x.lineWidth = 2;
      x.beginPath(); x.moveTo(cx, y0 - 4); x.lineTo(cx, g.H); x.stroke();
      x.globalAlpha = 1;
    }
    // raised threads: a float of dyed yarn; the rest, the heddle's small eye
    for (let r = 0; r < ROWS; r++) for (let t = 0; t < THREADS; t++) {
      const cx = x0 + t * colW + colW / 2, cy = y0 + r * rowH + rowH / 2;
      if (isOn(this.on, r, t)) {
        const hot = live && r === this.shown, k = hot ? 1.12 : 1, fw = colW * 0.8 * k, fh = Math.min(rowH * 0.72, 30) * k;
        if (hot) { x.fillStyle = 'rgba(255,230,170,.22)'; x.beginPath(); x.ellipse(cx, cy, fw * 0.75, fh * 0.9, 0, 0, 7); x.fill(); }
        x.fillStyle = DYES[t]; x.beginPath(); x.roundRect(cx - fw / 2, cy - fh / 2, fw, fh, fh / 2); x.fill();
        x.fillStyle = 'rgba(255,255,255,.28)'; x.beginPath(); x.roundRect(cx - fw / 2 + 3, cy - fh / 2 + 2, fw - 6, fh * 0.32, fh * 0.16); x.fill();
        x.strokeStyle = 'rgba(0,0,0,.18)'; x.lineWidth = 1;
        for (let s = -1; s <= 1; s++) { x.beginPath(); x.moveTo(cx + s * fw * 0.22 - 3, cy + fh * 0.3); x.lineTo(cx + s * fw * 0.22 + 3, cy - fh * 0.3); x.stroke(); }
      } else {
        x.fillStyle = 'rgba(255,240,210,.22)'; x.beginPath(); x.arc(cx, cy, 1.8, 0, 7); x.fill();
      }
    }
    // the shuttle, sweeping across the row it plays, one way then the other
    if (live && now != null) {
      const step = 60 / SPEEDS[this.speed].bpm / 2, f = clamp((now - this.shownAt) / step, 0, 1), dir = this.shown % 2 ? -1 : 1;
      const sx = x0 + (dir > 0 ? f : 1 - f) * gw, sy = y0 + this.shown * rowH + rowH / 2;
      x.fillStyle = '#e3c99a'; x.beginPath(); x.ellipse(sx, sy, 18, 5.5, 0, 0, 7); x.fill();
      x.fillStyle = '#6b4a2b'; x.beginPath(); x.ellipse(sx, sy, 7, 1.8, 0, 0, 7); x.fill();
    }
    // the beam, then the cloth: newest row at the top, against the beam
    x.fillStyle = BEAM; x.fillRect(x0 - 12, beamY, gw + 24, 8);
    x.fillStyle = 'rgba(255,255,255,.18)'; x.fillRect(x0 - 12, beamY, gw + 24, 2);
    const ch = clamp(Math.floor(clothH / 22), 3, 6), fit = Math.ceil(clothH / ch);
    const rows = this.cloth.slice(-fit);
    for (let i = 0; i < rows.length; i++) {
      const v = rows[rows.length - 1 - i], bits = v & 255, weft = MOODS[MOOD_IDS[v >> 8] || 'bright'].weft, y = clothY + i * ch;
      for (let t = 0; t < THREADS; t++) {
        const up = bits & (1 << t), cx = x0 + t * colW;
        x.fillStyle = up ? DYES[t] : weft; x.fillRect(cx, y, colW + 0.5, ch + 0.5);
        if ((i + t) % 2) { x.fillStyle = 'rgba(255,255,255,.14)'; x.fillRect(cx, y, colW, ch * 0.45); }
        else { x.fillStyle = 'rgba(0,0,0,.08)'; x.fillRect(cx, y + ch * 0.55, colW, ch * 0.45); }
        if (!up) { x.fillStyle = DYES[t]; x.globalAlpha = 0.28; x.fillRect(cx + colW / 2 - 1, y, 2, ch); x.globalAlpha = 1; }
      }
    }
  }
}
