// Escape: thirty stone rooms, each a small puzzle of keys, doors, gates and switches,
// walked through by lantern light. Steered by leaning the phone; a finger or the arrow
// keys do the same job. The walker walks: it stops when the phone is level, never rolls
// on, and there is nothing to fall into. The rules are in escaperooms.js, the drawing in
// escapeart.js; this is the screen.
//
// Jack's choices (2026-12-07): the name Escape, the whole room dim so it can be read, and
// a soft footstep note for each new square walked into.
// Its sounds (2026-12-13) are its own, and its own Score is Lantern (scores/lantern.js): a footstep
// (stride), a key (key: its color, how many of that color are now in hand), a door opening (door),
// a door leaned on without its key (locked), a switch (lever: whether the gates are now switched),
// the stairs (stairs; the last room is the win). Each is heard from where it happens (pan).

import { el, fmtNum, fmtTime, clamp } from '../core/util.js';
import { store, stats } from '../core/store.js';
import { sound } from '../core/sound.js';
import { steer, keepAwake } from '../core/motion.js';
import { realtime } from '../core/realtime.js';
import { guideHint } from '../guides/index.js';
import { GEN, ROOMS, COLORS, T, PUSH, makeRoom, fresh, arrive, openDoor, held, heldAll, hint, walk, squareOf, center, solve } from './escaperooms.js';
import { baseLayer, paint, keySvg } from './escapeart.js';

export const NAME = 'Escape';
const STEP_GAP = 0.3;
const SAVE = 'save:escape', DONE = 'escape:rooms';

// What has been cleared: { top: the farthest room cleared, best: { room: seconds } }.
export const progressOf = () => ({ top: 0, best: {}, ...store.get(DONE, {}) });

export default class Escape {
  constructor(ctx) {
    this.ctx = ctx;
    this.shell = ctx.shell;
    this.stage = ctx.stage;
    this.dead = false;
    this.asked = false;
    this.want = store.get('opt:escape:steer', 'tilt');
    this.room = null;
    this.S = null;
    this.p = { x: 0, y: 0 };
    this.push = { d: -1, f: 0 };
    this.hintNow = null;
    this.bumped = -9;
    this.stepped = -9;
    this.act = null;

    this.wrap = el('div', { class: 'es-wrap' });
    this.keysEl = el('div', { class: 'es-keys' });
    this.canvas = el('canvas', { class: 'es-board' });
    this.banner = el('div', { class: 'rt-banner es-banner', role: 'button', hidden: true });
    this.wrap.append(this.keysEl, this.canvas, this.banner);
    this.stage.append(this.wrap);
    // A tap that ends on the banner. Asking an iPhone for motion only works from inside a
    // finished tap, so this listens for the finger lifting, and for a click as well.
    const tap = e => { e.preventDefault(); if (performance.now() - (this.tapped || -999) > 350) { this.tapped = performance.now(); if (this.act) this.act(); } };
    this.banner.addEventListener('pointerup', tap);
    this.banner.addEventListener('click', tap);

    this.input = steer({ target: this.wrap, reach: 60 });
    this.loop = realtime({
      tick: dt => this.tick(dt),
      draw: () => this.draw(),
      onHold: why => this.onHold(why),
    });
    this.ro = new ResizeObserver(() => { this.fit(); this.draw(); });
    this.ro.observe(this.stage);
  }

  get rules() {
    return 'Goal: Reach the stairs in each room.\nWalk: Lean the phone the way you want to go. Hold it level to stop. If tilt is off, drag a finger on the screen, or use the arrow keys.\nKeys: Walk over a key to pick it up. It opens one door of its color, then it’s gone.\nDoors: Lean into a door for a moment to open it with its key.\nGates: Stepping on a switch opens every shut gate and shuts every open one.\n\nUndo takes back your last key, door or switch. Hint shows what to do next and says why. Set flat sets the way you’re holding the phone now as standing still.';
  }

  start() {
    this.shell.tools([
      { id: 'undo', label: 'Undo', onTap: () => this.undo() },
      { id: 'hint', label: 'Hint', onTap: () => this.showHint() },
      { id: 'level', label: 'Set flat', onTap: () => this.setLevel() },
    ]);
    const s = store.get(SAVE);
    const room = s && s.gen === GEN ? makeRoom(s.n) : null;
    if (room && s.st && s.p && !s.st.done && s.st.at < room.n2) this.open(s.n, s);
    else this.open(clamp(progressOf().top + 1, 1, ROOMS));
  }

  destroy() {
    this.save();
    this.dead = true;
    this.loop.stop();
    this.input.stop();
    this.sleep();
    this.ro.disconnect();
    this.wrap.remove();
  }

  // The shell calls these when the app is left and come back to; the loop has held itself.
  pause() { this.save(); }
  resume() {}

  save() {
    const S = this.S;
    if (!S || S.st.done) return;
    store.set(SAVE, { gen: GEN, n: this.room.n, st: S.st, p: { x: this.p.x, y: this.p.y }, time: S.time, undo: S.undo, counted: S.counted });
  }

  // ----- a room -----

  open(n, saved = null) {
    this.loop.hold('room');
    this.room = makeRoom(n);
    const st = saved ? { ...saved.st, done: false } : fresh(this.room);
    this.S = { st, time: saved ? saved.time || 0 : 0, undo: saved && Array.isArray(saved.undo) ? saved.undo : [], counted: !!(saved && saved.counted) };
    const c = saved ? saved.p : center(this.room, st.at);
    this.p = { x: c.x, y: c.y };
    this.push = { d: -1, f: 0 };
    this.hintNow = null;
    this.base = null;
    this.total = Math.max(1, solve(this.room, fresh(this.room)).events.length);
    this.fit();
    this.refresh();
    this.draw();
    sound.play('deal', { room: n });       // (the room's number: Lantern climbs every ten rooms)
    this.music();
    const moved = saved && (saved.time > 0.5 || st.got || st.bit);
    this.say(moved ? 'Paused' : `Room ${n}`, moved ? `Room ${n} is waiting.` : this.intro(n), () => this.go());
  }

  intro(n) {
    const walkBy = this.asked && this.input.mode === 'touch' ? 'Drag a finger to walk.' : 'Lean the phone to walk.';
    if (n === 1) return `${walkBy} Get the key, open the door, reach the stairs.`;
    if (n === 3) return 'New here: a switch. Step on it and the gate opens.';
    if (n === 6) return 'More doors than keys from here on. A key works once, so choose.';
    return walkBy;
  }

  say(head, text, act) {
    this.banner.replaceChildren(el('b', { text: head }), el('span', { text }), el('i', { text: 'Tap to go' }));
    this.banner.hidden = false;
    this.act = act;
  }

  // The tap that starts or carries on. The first one asks the phone for motion.
  async go() {
    if (this.dead || this.going || !this.S || this.S.st.done) return;
    this.going = true;
    try {
      if (!this.asked) {
        const how = await this.input.ask();
        this.asked = true;
        if (this.want === 'touch') this.input.use('touch');
        else if (how === 'touch') this.shell.toast('Tilt isn’t available here. Drag a finger on the screen to walk, or use the arrow keys.');
      }
      if (this.dead) return;
      if (this.input.mode === 'tilt') this.input.setLevel();
      this.input.rest();
      this.banner.hidden = true;
      this.act = null;
      this.wake();
      this.loop.go();
    } finally { this.going = false; }
  }

  onHold(why) {
    this.sleep();
    this.input.rest();
    if (this.dead || !this.S || this.S.st.done || why === 'room') return;
    this.save();
    this.draw();
    this.say(why === 'undo' ? 'Taken back' : 'Paused', why === 'undo' ? 'Your last step is undone.' : `Room ${this.room.n} is waiting.`, () => this.go());
  }

  async wake() {
    if (this.awake) return;
    const w = await keepAwake();
    if (w.ok) { if (this.dead || this.loop.held) w.release(); else this.awake = w; }
  }
  sleep() { if (this.awake) { this.awake.release(); this.awake = null; } }

  // ----- play -----

  tick(dt) {
    const S = this.S, room = this.room, st = S.st;
    if (st.done) return;
    const lean = this.input.read(dt);
    const before = st.at;
    const leaned = walk(room, st, this.p, lean.x, lean.y, dt);
    S.time += dt;
    if (!S.counted && (Math.abs(lean.x) > 0.2 || Math.abs(lean.y) > 0.2)) { S.counted = true; stats.played('escape'); }

    const at = squareOf(room, this.p);
    if (at !== before) {
      const snap = { at: before, got: st.got, opened: st.opened, bit: st.bit };
      const what = arrive(room, st, at);
      if (what) {
        S.undo.push(snap);
        this.hintNow = null;
        if (what === 'key') { const c = room.keys[room.keyAt[at]].c; sound.play('key', { c, n: held(room, st, c), pan: this.pan(at) }); }
        else if (what === 'switch') sound.play('lever', { open: st.bit === 1, pan: this.pan(at) });
        if (what === 'out') { this.finish(); return; }
        this.music();
        this.refresh();
      } else if (S.time - this.stepped > STEP_GAP) {
        // A footstep: a soft note for a new square, never faster than a brisk walk.
        this.stepped = S.time;
        sound.play('stride', { pan: this.pan(at) });
      }
    }

    // Leaning into a door: with its key it opens after a moment; without, it says so.
    if (leaned >= 0) {
      const door = room.doors[leaned];
      if (held(room, st, door.c) > 0) {
        if (this.push.d !== leaned) this.push = { d: leaned, f: 0 };
        this.push.f += dt / PUSH;
        if (this.push.f >= 1) {
          const snap = { at: st.at, got: st.got, opened: st.opened, bit: st.bit, x: this.p.x, y: this.p.y };
          if (openDoor(room, st, leaned)) {
            S.undo.push(snap);
            this.hintNow = null;
            sound.play('door', { c: door.c, pan: this.pan(st.at) });
            this.music();
            this.refresh();
          }
          this.push = { d: -1, f: 0 };
        }
      } else if (S.time - this.bumped > 2.5) {
        this.bumped = S.time;
        sound.play('locked');
        this.shell.toast(`This door needs a ${COLORS[door.c]} key.`);
      }
    } else if (this.push.d >= 0) this.push = { d: -1, f: 0 };
  }

  // Where a square is, left (-1) to right (1): its sounds are heard from there.
  pan(i) { const c = this.room.cols; return c > 1 ? ((i % c) / (c - 1)) * 2 - 1 : 0; }

  // How far through the room, for the music: the share of its keys, doors and switches done.
  music() {
    const left = solve(this.room, this.S.st);
    sound.progress(left ? clamp(1 - left.events.length / this.total, 0, 1) : 0);
  }

  finish() {
    const S = this.S, n = this.room.n, time = Math.round(S.time);
    this.loop.hold('room');
    store.del(SAVE);
    const P = progressOf(), old = P.best[n];
    const best = old != null && time < old;
    if (old == null || time < old) P.best[n] = time;
    P.top = Math.max(P.top, n);
    store.set(DONE, P);
    const s = stats.get('escape');
    s.won++;
    stats.put('escape', s);
    this.refresh();
    this.draw();
    sound.progress(1);
    const last = n >= ROOMS;
    sound.play(last ? 'win' : 'stairs');
    const line = `Time ${fmtTime(time)}.` + (best ? ' New best!' : '');
    if (!last) {
      this.say(`Room ${n} cleared!`, line, () => this.open(n + 1));
      return;
    }
    this.banner.hidden = true;
    this.shell.dialog({
      title: 'You escaped!',
      text: `All ${ROOMS} rooms cleared. ${line}`,
      center: true,
      actions: [{ label: 'Close' }, { label: 'Rooms', primary: true, onTap: () => this.pickRoom() }],
    });
    this.say(`Room ${n} cleared!`, line, () => this.pickRoom());
  }

  undo() {
    const S = this.S;
    if (this.dead || !S || S.st.done) return;
    const u = S.undo.pop();
    if (!u) { this.shell.toast('Nothing to undo yet.'); return; }
    Object.assign(S.st, { at: u.at, got: u.got, opened: u.opened, bit: u.bit });
    const c = u.x != null ? u : center(this.room, u.at);
    this.p.x = c.x; this.p.y = c.y;
    this.push = { d: -1, f: 0 };
    this.hintNow = null;
    sound.play('undo');
    this.music();
    this.refresh();
    this.draw();
    if (this.loop.held) this.save();
    else this.loop.hold('undo');
  }

  showHint() {
    const S = this.S;
    if (this.dead || !S || S.st.done) return;
    const h = hint(this.room, S.st);
    if (!h) return;
    this.hintNow = { ...h, until: S.time + 7 };
    sound.play('select');
    this.shell.toast(h.words);
    this.draw();
  }

  setLevel() {
    if (!this.asked) { this.shell.toast('Tap to go first. Then Set flat sets how you’re holding the phone as standing still.'); return; }
    if (this.input.mode !== 'tilt') { this.shell.toast('Tilt is off. Drag a finger on the screen to walk.'); return; }
    this.input.setLevel();
    this.input.rest();
    this.shell.toast('Flat is set. Hold the phone this way to stand still.');
  }

  setSteer(which) {
    this.want = which;
    store.set('opt:escape:steer', which);
    if (!this.asked) return;
    const got = this.input.use(which);
    if (which === 'tilt' && got !== 'tilt') this.shell.toast('Tilt isn’t available here. Drag a finger on the screen to walk.');
  }

  // ----- the screen -----

  fit() {
    const W = this.stage.clientWidth, H = this.stage.clientHeight, room = this.room;
    if (!W || !H || !room) return;
    const cell = Math.floor(clamp(Math.min((W - 8) / (room.cols + 2 * T), (H - 52) / (room.rows + 2 * T)), 20, 96));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.round((room.cols + 2 * T) * cell), h = Math.round((room.rows + 2 * T) * cell);
    if (cell === this.cell && dpr === this.dpr && this.base && this.baseFor === room.n) return;
    this.cell = cell; this.dpr = dpr; this.baseFor = room.n;
    this.canvas.style.width = w + 'px'; this.canvas.style.height = h + 'px';
    this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(h * dpr);
    this.base = baseLayer(room, cell * dpr, T * cell * dpr, (cw, ch) => { const c = document.createElement('canvas'); c.width = cw; c.height = ch; return c; });
  }

  draw() {
    if (this.dead || !this.base || !this.S) return;
    const S = this.S;
    if (this.hintNow && S.time > this.hintNow.until) this.hintNow = null;
    if (!this.loop.held && Math.floor(S.time) !== this.shownTime) this.refresh();
    paint(this.canvas.getContext('2d'), {
      room: this.room, st: S.st, cell: this.cell * this.dpr, m: T * this.cell * this.dpr, base: this.base,
      p: this.p, time: S.time, hint: this.hintNow, push: this.push,
    });
  }

  refresh() {
    const S = this.S, room = this.room;
    this.shownTime = Math.floor(S.time);
    this.shell.status([['Room', `${room.n} of ${ROOMS}`], ['Time', fmtTime(this.shownTime)]]);
    this.shell.tool('undo', { disabled: !S.undo.length || S.st.done });
    this.shell.tool('hint', { disabled: S.st.done });
    const have = heldAll(room, S.st);
    const html = '<span class="es-label">Keys</span>' + (have.some(Boolean)
      ? have.map((n, c) => `<span class="es-key" title="${COLORS[c]} key">${keySvg(c)}</span>`.repeat(Math.max(0, n))).join('')
      : '<span class="es-none">none</span>');
    if (this.keysEl._html !== html) { this.keysEl._html = html; this.keysEl.innerHTML = html; }
    this.keysEl.setAttribute('aria-label', 'Keys in hand: ' + (have.map((n, c) => (n ? `${n} ${COLORS[c]}` : '')).filter(Boolean).join(', ') || 'none'));
  }

  // ----- menus -----

  pickRoom() {
    const P = progressOf(), open = clamp(P.top + 1, 1, ROOMS);
    this.shell.sheet({
      title: 'Rooms',
      items: Array.from({ length: open }, (_, k) => {
        const n = open - k, t = P.best[n];
        return { label: `Room ${n}`, hint: t != null ? `Best ${fmtTime(t)}` : 'Not cleared yet', checked: n === this.room.n, onTap: () => { if (n !== this.room.n || this.S.st.done) this.open(n); } };
      }),
    });
  }

  again() {
    const S = this.S;
    if (!S.undo.length || S.st.done) { this.open(this.room.n); return; }
    this.shell.dialog({
      title: 'Start this room again?',
      text: 'Keys, doors and gates go back to how the room began.',
      center: true,
      actions: [{ label: 'Keep playing' }, { label: 'Start again', primary: true, onTap: () => this.open(this.room.n) }],
    });
  }

  menu() {
    return [
      { label: 'Steer', seg: [
        { label: 'Tilt', checked: () => this.want === 'tilt', onTap: () => this.setSteer('tilt') },
        { label: 'Touch', checked: () => this.want === 'touch', onTap: () => this.setSteer('touch') },
      ] },
      { label: 'Rooms', hint: `${Object.keys(progressOf().best).length} of ${ROOMS} cleared`, onTap: () => this.pickRoom() },
      { label: 'Start this room again', onTap: () => this.again() },
      { label: 'Statistics', onTap: () => this.showStats() },
      { label: 'How to play', onTap: () => this.shell.howto('escape', NAME, this.rules) },
      { label: 'Strategy', hint: guideHint('escape'), onTap: () => this.shell.guide('escape') },
    ];
  }

  showStats() {
    const P = progressOf(), s = stats.get('escape'), times = Object.values(P.best);
    this.shell.dialog({
      title: 'Statistics',
      rows: [
        ['Rooms cleared', `${times.length} of ${ROOMS}`],
        ['Farthest room', P.top ? fmtNum(P.top) : '–'],
        ['Rooms started', fmtNum(s.played)],
        ['Total of best times', times.length ? fmtTime(times.reduce((a, b) => a + b, 0)) : '–'],
      ],
      actions: [{ label: 'Close', primary: true }],
    });
  }

  onKey(e) {
    const k = e.key.toLowerCase();
    if (k === 'u' || (k === 'z' && (e.ctrlKey || e.metaKey))) this.undo();
    else if (k === 'h') this.showHint();
    else if ((k === ' ' || k === 'enter') && !this.banner.hidden && this.act) { e.preventDefault(); this.act(); }
  }
}
