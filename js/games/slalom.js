// Slalom: a skier heads down a snowy slope, steered left and right by a thumb, through
// gates of two flags and around trees and rocks. The rules come first, with nothing in
// them that touches the screen (so Node can test them); the screen is below.
//
// Two kinds of run:
//   course  six set courses, easy to hard, always the same. The clock runs from the first
//           push to the finish; a missed gate adds PENALTY seconds. Best time per course.
//   open    one hill that never ends and gets faster. A missed gate or a fall uses up one
//           of CHANCES; the score is the number of gates made.
//
// Jack asked for a skier on snow "like SkiFree" (2026-12-07). This is that kind of game,
// with its own drawings, hazards and layout. Steering by thumb and offering both kinds of
// run were the nearest fit to that; he had not picked either when this was built.

import { el, fmtNum, clamp, randomSeed } from '../core/util.js';
import { store, stats } from '../core/store.js';
import { sound } from '../core/sound.js';
import { realtime, tapToGo } from '../core/realtime.js';
import { guideHint } from '../guides/index.js';
import { drawScene } from './slalomart.js';

// The slope is WIDE units across; distance down the hill is in the same units.
export const WIDE = 100;
export const COURSES = 6;
export const PENALTY = 3;          // seconds a missed gate adds to a course time
export const CHANCES = 3;          // misses and falls an open hill run allows
export const SKIER = 1.6;          // the skier's radius
const EDGE = 3;                    // how near the sides the skier can go
const MAXV = 70;                   // fastest sideways, units a second
const CARVE = 300;                 // how fast a turn builds
const FOLLOW = 7;                  // how hard the skier heads for the thumb
const PUSH = 34, BRAKE = 60;       // gaining and losing speed
const SCRUB = 0.22;                // share of speed a full turn costs
const DOWN = 1.1;                  // seconds on the snow after a fall
const START = 70;                  // distance to the first gate
const RUNOUT = 45;                 // from the last gate to the finish

export const gatesIn = course => 14 + 2 * course;

// How hard the hill is, from 0 (course 1) to 1 (course 6); the open hill gets there by
// gate 90 and then only gets faster.
function grade(S, n) {
  const t = S.mode === 'course' ? (S.course - 1) / (COURSES - 1) : Math.min(1, n / 90);
  const extra = S.mode === 'open' ? Math.min(14, Math.max(0, n - 90) * 0.1) : 0;
  return { t, speed: 40 + 28 * t + extra, width: 22 - 6 * t, swing: 11 + 11 * t, dy: 56 + 8 * t + extra * 0.8 };
}

// A random number from the run's own seed, kept in the run so a saved run carries on the same.
function rnd(S) {
  const a = (S.rs = (S.rs + 0x6D2B79F5) | 0);
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const u = clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return Math.hypot(px - ax - u * dx, py - ay - u * dy);
}

// Sets the next gate below the last, on the other side, and scatters trees and rocks
// beside the way to it. Nothing is ever put in the straight path between two gates, so
// every gate can be made.
function addGate(S) {
  const G = S.gen, g = grade(S, G.n);
  const reach = g.swing + g.width / 2 + 6;
  G.c = clamp(G.c + (rnd(S) - 0.5) * 12, reach, WIDE - reach);
  G.side = -G.side;
  const straight = g.t > 0.3 && rnd(S) < 0.12;
  const x = G.c + (straight ? 0 : G.side * g.swing * (0.7 + 0.3 * rnd(S)));
  const y = G.y + (G.n ? g.dy * (0.9 + 0.25 * rnd(S)) : START);
  const gate = { n: G.n + 1, x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, w: Math.round(g.width * 10) / 10, state: 0 };
  const clear = gate.w / 2 + 5.5 + (1 - g.t) * 7;
  const tries = Math.round(3 + 5 * g.t);
  for (let k = 0; k < tries; k++) {
    const ox = 3 + 94 * rnd(S), oy = G.y + rnd(S) * (gate.y - G.y), rock = rnd(S) < 0.25;
    if (oy < 28) continue;
    if (distToSegment(ox, oy, G.x, G.y, gate.x, gate.y) < clear) continue;
    if (S.obs.some(o => Math.hypot(o.x - ox, o.y - oy) < 8)) continue;
    S.obs.push({ x: Math.round(ox * 10) / 10, y: Math.round(oy * 10) / 10, r: rock ? 2.4 : 3.2, kind: rock ? 'rock' : 'tree' });
  }
  S.gates.push(gate);
  G.x = gate.x; G.y = gate.y; G.n++;
}

export function newRun(mode, course, seed) {
  const S = {
    mode, course: mode === 'course' ? clamp(course | 0, 1, COURSES) : 0, seed, rs: seed | 0,
    x: WIDE / 2, y: 0, vx: 0, speed: 0, tx: WIDE / 2,
    time: 0, made: 0, missed: 0, falls: 0, streak: 0, bestStreak: 0, down: 0, next: 0,
    gates: [], obs: [], finish: null, started: false, ended: false,
    gen: { c: WIDE / 2, side: 1, x: WIDE / 2, y: 0, n: 0 },
  };
  if (rnd(S) < 0.5) S.gen.side = -1;
  if (mode === 'course') {
    for (let i = 0; i < gatesIn(S.course); i++) addGate(S);
    S.finish = S.gen.y + RUNOUT;
  } else while (S.gen.y < 320) addGate(S);
  return S;
}
// A set course is the same every time: its seed is its number.
export const newCourse = n => newRun('course', n, 7919 * n + 101);

export const passed = S => S.made + S.missed;
export const chancesLeft = S => Math.max(0, CHANCES - S.missed - S.falls);
// A course's time with its penalties, to a hundredth.
export const total = S => Math.round((S.time + S.missed * PENALTY) * 100) / 100;

// Where the skier is heading: the thumb's place across the slope.
export function steer(S, tx) { S.tx = clamp(tx, EDGE, WIDE - EDGE); }

// Moves the run on by dt seconds. Returns what happened: { gate, made }, { fall }, { finish }, { out }.
export function step(S, dt) {
  const ev = [];
  if (S.ended) return ev;
  S.started = true;
  S.time += dt;
  if (S.down > 0) { S.down = Math.max(0, S.down - dt); return ev; }
  const g = grade(S, passed(S));
  const want = clamp((S.tx - S.x) * FOLLOW, -MAXV, MAXV);
  S.vx += clamp(want - S.vx, -CARVE * dt, CARVE * dt);
  const top = g.speed * (1 - SCRUB * Math.abs(S.vx) / MAXV);
  S.speed += clamp(top - S.speed, -BRAKE * dt, PUSH * dt);
  S.x += S.vx * dt;
  if (S.x < EDGE || S.x > WIDE - EDGE) { S.x = clamp(S.x, EDGE, WIDE - EDGE); S.vx = 0; }
  S.y += S.speed * dt;

  while (S.next < S.gates.length && S.gates[S.next].y <= S.y) {
    const gate = S.gates[S.next++];
    const made = Math.abs(S.x - gate.x) <= gate.w / 2;
    gate.state = made ? 1 : 2;
    if (made) { S.made++; S.streak++; S.bestStreak = Math.max(S.bestStreak, S.streak); } else { S.missed++; S.streak = 0; }
    ev.push({ gate, made, streak: S.streak, last: S.mode === 'course' && gate.n === S.gates.length });
  }
  for (const o of S.obs) {
    if (o.hit || Math.abs(o.y - S.y) > 6) continue;
    if (Math.hypot(o.x - S.x, o.y - S.y) < o.r + SKIER) {
      o.hit = true;
      S.falls++; S.streak = 0; S.down = DOWN; S.vx = 0; S.speed = 0;
      ev.push({ fall: o });
      break;
    }
  }
  if (S.mode === 'course') {
    if (S.y >= S.finish) { S.ended = true; ev.push({ finish: true }); }
  } else {
    if (chancesLeft(S) === 0) { S.ended = true; ev.push({ out: true }); }
    while (S.gen.y < S.y + 320) addGate(S);
    // What is well behind is forgotten.
    while (S.gates.length && S.gates[0].y < S.y - 90 && S.next > 0) { S.gates.shift(); S.next--; }
    while (S.obs.length && S.obs[0].y < S.y - 90) S.obs.shift();
  }
  return ev;
}

// The line a good skier takes: through each gate a little to the side the next turn is
// on, so that turn can start sooner. Returns points from the skier through the next
// `count` gates.
export function line(S, count = 4) {
  const pts = [{ x: S.x, y: S.y }];
  for (let i = S.next; i < Math.min(S.gates.length, S.next + count); i++) {
    const g = S.gates[i], before = pts[pts.length - 1], after = S.gates[i + 1] || g;
    const room = Math.max(0, g.w / 2 - 3.5);
    pts.push({ x: g.x + clamp((before.x + after.x) / 2 - g.x, -room, room), y: g.y });
  }
  if (S.finish != null && S.next + count >= S.gates.length) pts.push({ x: pts[pts.length - 1].x, y: S.finish });
  return pts;
}

// Where a skier following that line would point the thumb now. Used by the tests, to show
// that every course can be run clean, and by nothing a player sees.
export function follow(S) {
  const pts = line(S, 2);
  if (pts.length < 2) return S.x;
  const ahead = S.y + S.speed * 0.16;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    if (ahead <= b.y || i === pts.length - 1) {
      const u = clamp((ahead - a.y) / (b.y - a.y || 1), 0, 1);
      const on = a.x + (b.x - a.x) * u;
      return on + (on - S.x) * 0.6;          // lean past it a little, to make up for the skier's lag
    }
  }
  return S.x;
}

// How far along the run is, for the music: down the course, or toward forty gates.
export const progress = S => clamp(S.mode === 'course' ? S.y / S.finish : S.made / 40, 0, 1);

export function valid(S) {
  return !!S && (S.mode === 'open' || (S.mode === 'course' && S.course >= 1 && S.course <= COURSES && S.finish > 0)) &&
    Array.isArray(S.gates) && Array.isArray(S.obs) && !!S.gen && Number.isFinite(S.x) && Number.isFinite(S.y) && Number.isFinite(S.time);
}

// 0:31.42
export function fmtRun(t) {
  if (t == null) return '–';
  const c = Math.round(t * 100), m = Math.floor(c / 6000), s = Math.floor(c / 100) % 60, h = c % 100;
  return `${m}:${String(s).padStart(2, '0')}.${String(h).padStart(2, '0')}`;
}

// ---------- screen ----------

export const keyOf = (mode, course) => (mode === 'course' ? 'slalom-c' + course : 'slalom-open');
const nameOf = (mode, course) => (mode === 'course' ? 'Course ' + course : 'Open hill');
const bestOf = (mode, course) => {
  const s = stats.get(keyOf(mode, course));
  return mode === 'course' ? (s.bestTime == null ? null : fmtRun(s.bestTime)) : (s.bestScore == null ? null : `${fmtNum(s.bestScore)} gates`);
};

export default class Slalom {
  constructor(ctx) {
    this.ctx = ctx;
    this.shell = ctx.shell;
    this.stage = ctx.stage;
    this.S = null;
    this.dead = false;
    this.mode = store.get('opt:slalom:mode', 'course') === 'open' ? 'open' : 'course';
    this.course = clamp(store.get('opt:slalom:course', 1) | 0, 1, COURSES);
    this.trail = [];
    this.lineTo = 0;               // the hint line shows until this gate has been passed
    this.keys = 0;                 // arrow keys held: -1, 0 or 1
    this.drag = null;
    this.prev = { x: WIDE / 2, y: 0 };

    this.wrap = el('div', { class: 'sl-wrap' });
    this.canvas = el('canvas', { class: 'sl-canvas' });
    this.wrap.append(this.canvas);
    this.stage.append(this.wrap);
    this.g = this.canvas.getContext('2d');

    this.loop = realtime({
      tick: dt => this.tick(dt),
      draw: alpha => this.draw(alpha),
      onHold: () => this.held(),
      onGo: () => { this.banner.hide(); this.drag = null; },
    });
    this.banner = tapToGo(this.wrap, () => this.go());

    this.wrap.addEventListener('pointerdown', e => this.down(e));
    this.wrap.addEventListener('pointermove', e => this.move(e));
    const up = e => { if (this.drag && this.drag.id === e.pointerId) this.drag = null; };
    this.wrap.addEventListener('pointerup', up);
    this.wrap.addEventListener('pointercancel', up);
    this.wrap.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
    this.keyUp = e => { if (e.key === 'ArrowLeft' && this.keys < 0) this.keys = 0; else if (e.key === 'ArrowRight' && this.keys > 0) this.keys = 0; };
    window.addEventListener('keyup', this.keyUp);

    this.ro = new ResizeObserver(() => { this.fit(); this.draw(0); });
    this.ro.observe(this.stage);
  }

  get rules() {
    return 'Goal: Ski between the two flags of every gate, and stay clear of trees and rocks.\nSteer: Slide your thumb left or right anywhere on the snow. The skier follows it. Turning hard costs a little speed.\n' +
      `Courses: Six set courses, easy to hard. The clock runs to the finish, and each missed gate adds ${PENALTY} seconds. A fall costs the time it takes to get up.\n` +
      `Open hill: It never ends and keeps getting faster. You get ${CHANCES} chances: a missed gate or a fall uses one. The score is the gates you make.\n\n` +
      'Anything that interrupts a run holds it until you tap. Hint draws a good line through the next gates.';
  }

  start() {
    this.shell.tools([
      { id: 'new', label: 'New', onTap: () => this.askNew() },
      { id: 'hint', label: 'Hint', onTap: () => this.showHint() },
      { id: 'runs', label: 'Courses', onTap: () => this.pickRun() },
    ]);
    const saved = store.get('save:slalom');
    if (valid(saved) && !saved.ended) {
      this.S = saved;
      this.mode = saved.mode;
      if (saved.mode === 'course') this.course = saved.course;
      this.build();
    } else this.newRun();
  }

  destroy() {
    this.dead = true;
    this.save();
    this.loop.stop();
    clearTimeout(this.endTimer);
    this.ro.disconnect();
    window.removeEventListener('keyup', this.keyUp);
    this.wrap.remove();
  }

  save() {
    const S = this.S;
    if (!S) return;
    if (S.ended || !S.started) store.del('save:slalom');
    else store.set('save:slalom', S);
  }
  pause() { this.loop.hold('away'); this.save(); }
  resume() { this.showBanner(); }

  // ----- starting and holding -----

  newRun() {
    const old = this.S;
    if (old && old.started && !old.ended) this.record(old);
    clearTimeout(this.endTimer);
    this.loop.hold();
    this.S = this.mode === 'course' ? newCourse(this.course) : newRun('open', 0, randomSeed());
    store.del('save:slalom');
    sound.play('deal');
    this.build();
  }

  build() {
    const S = this.S;
    this.trail = [];
    this.lineTo = 0;
    this.prev = { x: S.x, y: S.y };
    this.fit();
    this.refresh();
    this.draw(0);
    this.showBanner();
    sound.progress(progress(S));
  }

  askNew() {
    const S = this.S;
    if (S && S.started && !S.ended && passed(S) >= 3) {
      this.loop.hold();
      this.shell.dialog({
        title: 'Start again?',
        text: 'You’ll lose this run.',
        center: true,
        actions: [{ label: 'Keep going' }, { label: 'Start again', primary: true, onTap: () => this.newRun() }],
      });
    } else this.newRun();
  }

  showBanner() {
    const S = this.S;
    if (!S || S.ended || !this.loop.held) { this.banner.hide(); return; }
    if (S.started) { this.banner.show('Paused', 'The skier is waiting.'); return; }
    const best = bestOf(S.mode, S.course);
    this.banner.show(nameOf(S.mode, S.course), S.mode === 'course'
      ? `${S.gates.length} gates.${best ? ` Best ${best}.` : ''}`
      : `${CHANCES} chances.${best ? ` Best ${best}.` : ''}`);
  }
  held() { this.drag = null; this.keys = 0; this.showBanner(); this.save(); this.draw(0); }

  go() {
    const S = this.S;
    if (this.dead || !S || S.ended) return;
    this.loop.go();
  }

  // ----- steering -----

  // The thumb can be anywhere: the skier moves as far across the slope as it does.
  down(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const S = this.S;
    if (this.dead || !S || S.ended) return;
    if (this.loop.held) { this.go(); return; }
    this.drag = { id: e.pointerId, x0: e.clientX, tx0: S.x };
    if (this.wrap.setPointerCapture) try { this.wrap.setPointerCapture(e.pointerId); } catch { /* not held */ }
  }
  move(e) {
    const d = this.drag;
    if (!d || d.id !== e.pointerId || this.loop.held) return;
    steer(this.S, d.tx0 + (e.clientX - d.x0) / this.unit * 1.15);
  }

  // ----- the run -----

  tick(dt) {
    const S = this.S;
    if (this.keys) steer(S, S.tx + this.keys * 95 * dt);
    this.prev = { x: S.x, y: S.y };
    const was = S.down > 0;
    const events = step(S, dt);
    if (!was && S.down === 0 && S.speed > 4) {
      const last = this.trail[this.trail.length - 1];
      if (!last || S.y - last.y > 1.4) this.trail.push({ x: S.x, y: S.y });
    }
    while (this.trail.length && this.trail[0].y < S.y - 60) this.trail.shift();
    for (const e of events) {
      if (e.gate) {
        // In a Score: a gate made is the tune, every fifth in a row adds a bell, and a
        // course's last gate is a landmark. A miss is the soft "not that".
        if (e.made) sound.play('gate', { streak: e.streak, last: e.last, side: e.gate.x < WIDE / 2 ? -1 : 1 });
        else sound.play('invalid');
        sound.progress(progress(S));
      }
      if (e.fall) { sound.play('spill'); this.trail.push({ gap: true, x: S.x, y: S.y }); }
      if (e.finish || e.out) this.end();
    }
    if (events.length || Math.round(S.time * 10) !== this.shownTenth) this.refresh();
  }

  status() {
    const S = this.S;
    if (S.mode === 'course') return [['Gate', `${Math.min(passed(S) + (S.ended ? 0 : 1), S.gates.length)} of ${S.gates.length}`], ['Missed', S.missed], ['Time', fmtRun(Math.floor(total(S) * 10) / 10).slice(0, -1)]];
    return [['Gates', fmtNum(S.made)], ['Chances', chancesLeft(S)], ['Best', fmtNum(Math.max(S.made, stats.get('slalom-open').bestScore || 0))]];
  }

  refresh() {
    const S = this.S;
    this.shownTenth = Math.round(S.time * 10);
    this.shell.status(this.status());
    this.shell.tool('hint', { disabled: !!S.ended });
  }

  end() {
    const S = this.S;
    this.loop.hold('ended');
    this.banner.hide();
    store.del('save:slalom');
    const rec = this.record(S);
    this.refresh();
    this.draw(0);
    sound.progress(progress(S));
    sound.play(rec.best ? 'win' : S.mode === 'course' ? 'clear' : 'over', { delay: 0.25 });
    this.endTimer = setTimeout(() => {
      if (this.dead || this.S !== S) return;
      if (S.mode === 'course') {
        const clean = !S.missed && !S.falls;
        const more = S.course < COURSES;
        this.shell.dialog({
          title: rec.best ? 'New best!' : clean ? 'Clean run!' : `Course ${S.course} finished`,
          rows: [
            ['Time', fmtRun(total(S))],
            ...(S.missed ? [['Missed gates', `${S.missed} (+${S.missed * PENALTY} s)`]] : []),
            ...(S.falls ? [['Falls', S.falls]] : []),
            ['Best time', fmtRun(rec.stats.bestTime)],
          ],
          actions: [
            { label: 'Close' },
            { label: 'Again', primary: !more, onTap: () => this.newRun() },
            ...(more ? [{ label: 'Next', primary: true, onTap: () => this.setRun('course', S.course + 1) }] : []),
          ],
        });
      } else {
        this.shell.dialog({
          title: rec.best ? 'New best!' : 'Run over',
          rows: [
            ['Gates made', fmtNum(S.made)],
            ['Most in a row', fmtNum(S.bestStreak)],
            ['Best', `${fmtNum(rec.stats.bestScore || 0)} gates`],
          ],
          actions: [{ label: 'Close' }, { label: 'Again', primary: true, onTap: () => this.newRun() }],
        });
      }
    }, 900);
  }

  // Counts a finished or abandoned run, once.
  record(S) {
    const key = keyOf(S.mode, S.course);
    const s = stats.get(key);
    if (S.recorded) return { best: false, stats: s };
    S.recorded = true;
    s.played++;
    s.gates = (s.gates || 0) + S.made;
    let best = false;
    if (S.mode === 'course' && S.ended) {
      s.won++;
      if (!S.missed && !S.falls) s.clean = (s.clean || 0) + 1;
      const t = total(S);
      if (s.bestTime == null || t < s.bestTime) { s.bestTime = t; best = true; }
    } else if (S.mode === 'open') {
      s.bestStreak = Math.max(s.bestStreak || 0, S.bestStreak);
      if (S.made > 0 && stats.better(S.made, s.bestScore, false)) { s.bestScore = S.made; best = S.ended; }
    }
    stats.put(key, s);
    return { best, stats: s };
  }

  // ----- drawing -----

  fit() {
    const W = this.stage.clientWidth, H = this.stage.clientHeight;
    if (!W || !H) return;
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    this.w = Math.min(W, 540);
    this.h = H;
    this.unit = this.w / WIDE;
    this.canvas.style.width = this.w + 'px';
    this.canvas.style.height = H + 'px';
    this.canvas.width = Math.round(this.w * dpr);
    this.canvas.height = Math.round(H * dpr);
    this.dpr = dpr;
  }

  draw(alpha) {
    const S = this.S;
    if (this.dead || !S || !this.w) return;
    const moving = !this.loop.held && S.down === 0;
    const x = moving ? this.prev.x + (S.x - this.prev.x) * alpha : S.x;
    const y = moving ? this.prev.y + (S.y - this.prev.y) * alpha : S.y;
    drawScene(this.g, { w: this.w, h: this.h, dpr: this.dpr, unit: this.unit }, S, {
      x, y, trail: this.trail,
      line: !S.ended && passed(S) < this.lineTo ? line(S, Math.max(1, this.lineTo - passed(S))) : null,
    });
  }

  // ----- hint, menu, keys -----

  // Draws the line through the next four gates, and says what makes it a good one.
  showHint() {
    const S = this.S;
    if (this.dead || !S || S.ended) return;
    this.lineTo = passed(S) + 4;
    sound.play('select');
    const g = S.gates[S.next], after = S.gates[S.next + 1];
    this.shell.toast(!g ? 'Straight to the finish. Don’t turn and you won’t lose speed.'
      : after && Math.abs(after.x - g.x) > 6
        ? `Pass the next gate near its ${after.x < g.x ? 'left' : 'right'} flag. The gate after it is on that side, so your turn starts sooner.`
        : 'The next two gates line up. Go through the middle and keep your speed.');
    if (this.loop.held) this.draw(0);
  }

  setRun(mode, course = this.course) {
    this.mode = mode;
    this.course = course;
    store.set('opt:slalom:mode', mode);
    store.set('opt:slalom:course', course);
    this.newRun();
  }

  runItems() {
    const on = (mode, course) => this.mode === mode && (mode === 'open' || this.course === course);
    return [
      ...Array.from({ length: COURSES }, (_, i) => ({ label: 'Course ' + (i + 1), hint: bestOf('course', i + 1) || `${gatesIn(i + 1)} gates`, checked: on('course', i + 1), onTap: () => this.setRun('course', i + 1) })),
      { label: 'Open hill', hint: bestOf('open') || 'Never ends', checked: on('open'), onTap: () => this.setRun('open') },
    ];
  }

  pickRun() {
    this.loop.hold();
    this.shell.sheet({ title: 'Courses', items: this.runItems() });
  }

  menu() {
    this.loop.hold();
    return [
      { label: 'Courses', hint: nameOf(this.mode, this.course), onTap: () => this.pickRun() },
      { label: 'Start again', onTap: () => this.askNew() },
      { label: 'Statistics', onTap: () => this.showStats() },
      { label: 'How to play', onTap: () => this.shell.dialog({ title: 'Slalom', text: this.rules, actions: [{ label: 'Close', primary: true }] }) },
      { label: 'Strategy', hint: guideHint('slalom'), onTap: () => this.shell.guide('slalom') },
    ];
  }

  showStats() {
    const open = stats.get('slalom-open');
    const courses = Array.from({ length: COURSES }, (_, i) => stats.get('slalom-c' + (i + 1)));
    this.shell.dialog({
      title: 'Statistics',
      groups: [
        { name: 'Best times', rows: courses.map((s, i) => ['Course ' + (i + 1), fmtRun(s.bestTime)]) },
        { name: 'Courses', rows: [
          ['Runs finished', fmtNum(courses.reduce((n, s) => n + s.won, 0))],
          ['Clean runs', fmtNum(courses.reduce((n, s) => n + (s.clean || 0), 0))],
        ] },
        { name: 'Open hill', rows: [
          ['Runs', fmtNum(open.played)],
          ['Most gates', open.bestScore == null ? '–' : fmtNum(open.bestScore)],
          ['Most in a row', fmtNum(open.bestStreak || 0)],
        ] },
      ],
      actions: [{ label: 'Close', primary: true }],
    });
  }

  onKey(e) {
    const k = e.key.toLowerCase();
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      if (this.loop.held) this.go();
      this.keys = e.key === 'ArrowLeft' ? -1 : 1;
    } else if (k === 'n') this.askNew();
    else if (k === 'h') this.showHint();
    else if (k === ' ' && this.loop.held) { e.preventDefault(); this.go(); }
  }
}
