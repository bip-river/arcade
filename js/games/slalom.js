// Slalom: a skier heads down a snowy slope, steered left and right by a thumb, through
// gates of flags and around trees and rocks. The rules come first, with nothing in them
// that touches the screen (so Node can test them); the screen is below.
//
// Three kinds of run:
//   course  twelve set courses, always the same. The clock runs from the first push to the
//           finish; a missed gate adds PENALTY seconds. Best time and a medal per course.
//           Courses 1 to 6 are plain gates, easy to hard. Courses 7 to 11 each bring one
//           new thing (FEATURES), and course 12 has them all.
//   daily   one more course, new each day and the same all day, with a mix of the new things.
//   open    one hill that never ends and gets faster. A missed gate or a fall uses up one
//           of CHANCES; the score is the number of gates made.
//
// Jack asked for a skier on snow "like SkiFree" (2026-12-07). This is that kind of game,
// with its own drawings, hazards and layout. After playing it he asked for more courses
// and more interesting challenges, and picked (2026-12-08): terrain, jumps, new kinds of
// gate, medals and a ghost; twelve courses and one of the day; one new thing per course.

import { el, fmtNum, clamp, randomSeed } from '../core/util.js';
import { store, stats } from '../core/store.js';
import { sound } from '../core/sound.js';
import { realtime, tapToGo } from '../core/realtime.js';
import { guideHint } from '../guides/index.js';
import { drawScene } from './slalomart.js';

// The slope is WIDE units across; distance down the hill is in the same units.
export const WIDE = 100;
export const COURSES = 12;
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
const AIR = 0.6;                   // seconds in the air off a ramp
const DEEP = 0.55, ICE_FAST = 1.08, ICE_CARVE = 0.2;      // deep snow slows; ice is quick and hardly turns

// The new things, in the order the courses teach them: what each is called and the one
// line that says how to take it.
export const FEATURES = {
  single: { name: 'single flags', how: 'Pass each one on the side its pennant points to.' },
  deep: { name: 'deep snow', how: 'It slows you down. Go around it when you can.' },
  ice: { name: 'ice', how: 'It’s fast, but you can hardly turn on it. Line up before you reach it.' },
  tight: { name: 'tight pairs', how: 'Two narrow gates close together. Set up for both at once.' },
  jump: { name: 'jumps', how: 'Hit the ramp to clear the log. You can’t steer in the air.' },
};
// Courses 7 and up: how hard (0 to 1), how many gates, and what is on them.
const SPECS = {
  7: { t: 0.35, gates: 20, feat: ['single'] },
  8: { t: 0.45, gates: 20, feat: ['deep'] },
  9: { t: 0.5, gates: 22, feat: ['ice'] },
  10: { t: 0.65, gates: 22, feat: ['tight'] },
  11: { t: 0.55, gates: 22, feat: ['jump'] },
  12: { t: 0.9, gates: 28, feat: ['single', 'deep', 'ice', 'tight', 'jump'] },
};
const specOf = course => (course <= 6 ? { t: (course - 1) / 5, gates: 14 + 2 * course, feat: [] } : SPECS[course]);
export const gatesIn = course => specOf(course).gates;
export const featuresOf = course => specOf(course).feat;

export const timed = S => S.mode !== 'open';
const hardness = S => (S.t != null ? S.t : (S.course - 1) / 5);

// How hard the hill is, from 0 (course 1) to 1 (course 6); the open hill gets there by
// gate 90 and then only gets faster.
function grade(S, n) {
  const t = timed(S) ? hardness(S) : Math.min(1, n / 90);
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
const r1 = v => Math.round(v * 10) / 10;
const inPatch = (p, x, y) => ((x - p.x) / p.rx) ** 2 + ((y - p.y) / p.ry) ** 2 <= 1;

// Sets the next gate below the last, on the other side, and scatters trees and rocks
// beside the way to it. Nothing is ever put in the straight path between two gates, so
// every gate can be made. On a course with new things, the way to a gate may also have
// one of them on it. (A course with none asks for no extra random numbers, so courses
// 1 to 6 are exactly as they were before there were any.)
function addGate(S) {
  const G = S.gen, g = grade(S, G.n), feat = S.feat || [];
  const second = !!G.tight;                 // the second gate of a tight pair
  G.tight = false;
  G.side = -G.side;
  let x, y, w = g.width;
  if (second) {
    w *= 0.75;
    x = clamp(G.x + G.side * (5 + 4 * rnd(S)), w / 2 + 6, WIDE - w / 2 - 6);
    y = G.y + g.dy * 0.5;
  } else {
    const reach = g.swing + g.width / 2 + 6;
    G.c = clamp(G.c + (rnd(S) - 0.5) * 12, reach, WIDE - reach);
    const straight = g.t > 0.3 && rnd(S) < 0.12;
    x = G.c + (straight ? 0 : G.side * g.swing * (0.7 + 0.3 * rnd(S)));
    y = G.y + (G.n ? g.dy * (0.9 + 0.25 * rnd(S)) : START);
  }
  let what = null;
  if (feat.length && !second && G.n >= 2 && rnd(S) < 0.45) {
    what = feat[Math.floor(rnd(S) * feat.length)];
    if (what === 'tight' && S.count && G.n >= S.count - 1) what = null;      // a pair needs a gate after it
  }
  if (what === 'jump') y += 34;
  const gate = { n: G.n + 1, x: r1(x), y: r1(y), w: r1(w), state: 0 };
  const at = u => ({ x: G.x + (gate.x - G.x) * u, y: G.y + (gate.y - G.y) * u });
  const keep = [];                          // places nothing else may stand: [x, y, how near]
  if (what === 'single') {
    // One flag on the inside of the turn; the skier goes around the outside of it.
    gate.kind = 'single';
    gate.pass = G.side;
    gate.pole = r1(gate.x - G.side * gate.w / 2);
  } else if (what === 'tight') {
    gate.w = r1(gate.w * 0.75);
    G.tight = true;
  } else if (what === 'deep') {
    const p = at(0.45 + 0.2 * rnd(S)), rx = 8 + 3 * rnd(S), side = rnd(S) < 0.5 ? -1 : 1;
    S.patches.push({ kind: 'deep', x: r1(p.x + side * rx * 0.5), y: r1(p.y), rx: r1(rx), ry: r1(6 + 2 * rnd(S)) });
  } else if (what === 'ice') {
    const p = at(0.42);
    S.patches.push({ kind: 'ice', x: r1(p.x), y: r1(p.y), rx: r1(11 + 4 * rnd(S)), ry: r1(9 + 3 * rnd(S)) });
  } else if (what === 'jump') {
    // A ramp on the line, and a log lying across the line a little below it.
    const a = at(14 / (gate.y - G.y)), b = at(31 / (gate.y - G.y));
    S.ramps.push({ x: r1(a.x), y: r1(a.y), half: 5 });
    S.obs.push({ kind: 'log', x: r1(b.x), y: r1(b.y), half: 10, r: 10 });
    keep.push([a.x, a.y, 9], [b.x, b.y, 15]);
  }
  const clear = gate.w / 2 + 5.5 + (1 - g.t) * 7;
  const tries = Math.round(3 + 5 * g.t);
  for (let k = 0; k < tries; k++) {
    const ox = 3 + 94 * rnd(S), oy = G.y + rnd(S) * (gate.y - G.y), rock = rnd(S) < 0.25;
    if (oy < 28) continue;
    if (distToSegment(ox, oy, G.x, G.y, gate.x, gate.y) < clear) continue;
    if (S.obs.some(o => o.kind !== 'log' && Math.hypot(o.x - ox, o.y - oy) < 8)) continue;
    if (keep.some(([kx, ky, near]) => Math.hypot(kx - ox, ky - oy) < near)) continue;
    if (what && S.patches.length && inPatch({ ...S.patches[S.patches.length - 1], rx: S.patches[S.patches.length - 1].rx + 3, ry: S.patches[S.patches.length - 1].ry + 3 }, ox, oy)) continue;
    S.obs.push({ x: r1(ox), y: r1(oy), r: rock ? 2.4 : 3.2, kind: rock ? 'rock' : 'tree' });
  }
  if (what) S.obs.sort((p, q) => p.y - q.y);
  S.gates.push(gate);
  G.x = gate.x; G.y = gate.y; G.n++;
}

// spec: { t, gates, feat } for a run on the clock; nothing for the open hill.
export function newRun(mode, course, seed, spec = null) {
  const S = {
    mode, course: mode === 'course' ? clamp(course | 0, 1, COURSES) : 0, seed, rs: seed | 0,
    x: WIDE / 2, y: 0, vx: 0, speed: 0, tx: WIDE / 2,
    time: 0, made: 0, missed: 0, falls: 0, streak: 0, bestStreak: 0, down: 0, next: 0,
    gates: [], obs: [], finish: null, started: false, ended: false,
    gen: { c: WIDE / 2, side: 1, x: WIDE / 2, y: 0, n: 0 },
  };
  if (rnd(S) < 0.5) S.gen.side = -1;
  if (mode !== 'open') {
    const sp = spec || specOf(S.course);
    Object.assign(S, { t: sp.t, feat: sp.feat, count: sp.gates, patches: [], ramps: [], air: 0, jumps: 0 });
    for (let i = 0; i < sp.gates; i++) addGate(S);
    S.finish = S.gen.y + RUNOUT;
  } else while (S.gen.y < 320) addGate(S);
  return S;
}
// A set course is the same every time: its seed is its number.
export const newCourse = n => newRun('course', n, 7919 * n + 101);

// The course of the day: `day` is a date as a number, 20261208. How hard it is, how long,
// and which two or three of the new things it has all come from the date.
export function newDaily(day) {
  const h = { rs: day | 0 };
  rnd(h);
  const names = Object.keys(FEATURES);
  const feat = names.filter(() => rnd(h) < 0.5);
  while (feat.length < 2) { const f = names[Math.floor(rnd(h) * names.length)]; if (!feat.includes(f)) feat.push(f); }
  while (feat.length > 3) feat.splice(Math.floor(rnd(h) * feat.length), 1);
  const S = newRun('daily', 0, (day * 31 + 7) | 0, { t: r1(0.35 + 0.5 * rnd(h)), gates: 18 + Math.floor(rnd(h) * 9), feat: names.filter(f => feat.includes(f)) });
  S.day = day;
  return S;
}
export const dayOf = (d = new Date()) => d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();

export const passed = S => S.made + S.missed;
export const chancesLeft = S => Math.max(0, CHANCES - S.missed - S.falls);
// A course's time with its penalties, to a hundredth.
export const total = S => Math.round((S.time + S.missed * PENALTY) * 100) / 100;

// Where the skier is heading: the thumb's place across the slope.
export function steer(S, tx) { S.tx = clamp(tx, EDGE, WIDE - EDGE); }

// What the skier is on: 'deep', 'ice' or null.
export function under(S) {
  if (S.air > 0 || !S.patches) return null;
  for (const p of S.patches) if (Math.abs(p.y - S.y) <= p.ry && inPatch(p, S.x, S.y)) return p.kind;
  return null;
}

// Moves the run on by dt seconds. Returns what happened:
// { gate, made }, { fall }, { jump }, { land }, { finish }, { out }.
export function step(S, dt) {
  const ev = [];
  if (S.ended) return ev;
  S.started = true;
  S.time += dt;
  if (S.down > 0) { S.down = Math.max(0, S.down - dt); return ev; }
  const g = grade(S, passed(S));
  const flying = S.air > 0;
  const y0 = S.y;
  if (flying) {
    // In the air: no turning, no slowing, nothing to hit.
    S.air = Math.max(0, S.air - dt);
    if (!S.air) ev.push({ land: true });
  } else {
    const on = under(S);
    const want = clamp((S.tx - S.x) * FOLLOW, -MAXV, MAXV);
    const carve = CARVE * (on === 'ice' ? ICE_CARVE : 1) * dt;
    S.vx += clamp(want - S.vx, -carve, carve);
    const top = g.speed * (on === 'ice' ? ICE_FAST : 1 - SCRUB * Math.abs(S.vx) / MAXV) * (on === 'deep' ? DEEP : 1);
    S.speed += clamp(top - S.speed, -BRAKE * dt, PUSH * dt);
  }
  S.x += S.vx * dt;
  if (S.x < EDGE || S.x > WIDE - EDGE) { S.x = clamp(S.x, EDGE, WIDE - EDGE); S.vx = 0; }
  S.y += S.speed * dt;

  while (S.next < S.gates.length && S.gates[S.next].y <= S.y) {
    const gate = S.gates[S.next++];
    const made = gate.kind === 'single' ? (S.x - gate.pole) * gate.pass >= 1 : Math.abs(S.x - gate.x) <= gate.w / 2;
    gate.state = made ? 1 : 2;
    if (made) { S.made++; S.streak++; S.bestStreak = Math.max(S.bestStreak, S.streak); } else { S.missed++; S.streak = 0; }
    ev.push({ gate, made, streak: S.streak, last: timed(S) && gate.n === S.gates.length });
  }
  if (!flying && S.ramps) {
    for (const r of S.ramps) {
      if (r.used || r.y <= y0 || r.y > S.y || Math.abs(S.x - r.x) > r.half) continue;
      r.used = true;
      S.air = AIR;
      S.jumps = (S.jumps || 0) + 1;
      ev.push({ jump: r });
    }
  }
  if (!(S.air > 0)) {
    for (const o of S.obs) {
      if (o.hit || Math.abs(o.y - S.y) > 6) continue;
      const struck = o.kind === 'log'
        ? Math.abs(o.y - S.y) < 1 + SKIER && Math.abs(o.x - S.x) < o.half + SKIER / 2
        : Math.hypot(o.x - S.x, o.y - S.y) < o.r + SKIER;
      if (struck) {
        o.hit = true;
        S.falls++; S.streak = 0; S.down = DOWN; S.vx = 0; S.speed = 0;
        ev.push({ fall: o });
        break;
      }
    }
  }
  if (timed(S)) {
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

// Where a skier following that line would point the thumb now: along the straight way
// from the last gate to the next, which is the way that is always clear and that any
// ramp sits on. Used to set each course's medal times and by the tests, to show that
// every course can be run clean; it never steers for a player.
export function follow(S) {
  const g = S.gates[S.next];
  if (!g) return S.x;
  const prev = S.gates[S.next - 1] || { x: WIDE / 2, y: 0 };
  const after = S.gates[S.next + 1] || g;
  const room = Math.max(0, g.w / 2 - 3.5);
  const to = { x: g.x + clamp((prev.x + after.x) / 2 - g.x, -room, room) * 0.6, y: g.y };
  const ahead = S.y + S.speed * 0.16;
  const u = clamp((ahead - prev.y) / (to.y - prev.y || 1), 0, 1);
  const on = prev.x + (to.x - prev.x) * u;
  return on + (on - S.x) * 0.6;            // lean past it a little, to make up for the skier's lag
}

// The time the line above takes on a course: the yardstick for its medals.
const pars = new Map();
export function par(S) {
  const key = S.mode + ':' + (S.mode === 'daily' ? S.day : S.course);
  if (!pars.has(key)) {
    const T = S.mode === 'daily' ? newDaily(S.day) : newCourse(S.course);
    for (let i = 0; i < 60 * 300 && !T.ended; i++) { steer(T, follow(T)); step(T, 1 / 60); }
    pars.set(key, total(T));
  }
  return pars.get(key);
}
export const MEDALS = ['', 'Bronze', 'Silver', 'Gold'];
const MARGIN = [0, 8, 3.5, 1];             // seconds over par that still earn bronze, silver, gold
export const medalTime = (S, m) => Math.round((par(S) + MARGIN[m]) * 100) / 100;
export const medal = (S, time) => (time == null ? 0 : [3, 2, 1].find(m => time <= medalTime(S, m)) || 0);

// How far along the run is, for the music: down the course, or toward forty gates.
export const progress = S => clamp(timed(S) ? S.y / S.finish : S.made / 40, 0, 1);

export function valid(S) {
  return !!S && (S.mode === 'open' || (S.mode === 'daily' && S.day > 0 && S.finish > 0) || (S.mode === 'course' && S.course >= 1 && S.course <= COURSES && S.finish > 0)) &&
    Array.isArray(S.gates) && Array.isArray(S.obs) && !!S.gen && Number.isFinite(S.x) && Number.isFinite(S.y) && Number.isFinite(S.time);
}

// 0:31.42
export function fmtRun(t) {
  if (t == null) return '–';
  const c = Math.round(t * 100), m = Math.floor(c / 6000), s = Math.floor(c / 100) % 60, h = c % 100;
  return `${m}:${String(s).padStart(2, '0')}.${String(h).padStart(2, '0')}`;
}

// ---------- screen ----------

export const keyOf = (mode, course) => (mode === 'course' ? 'slalom-c' + course : mode === 'daily' ? 'slalom-daily' : 'slalom-open');
const nameOf = (mode, course) => (mode === 'course' ? 'Course ' + course : mode === 'daily' ? 'Today’s course' : 'Open hill');
const cap = t => t[0].toUpperCase() + t.slice(1);
const listOf = a => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);
const dateOf = day => new Date(Math.floor(day / 10000), Math.floor(day / 100) % 100 - 1, day % 100).toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
// Today's statistics for the course of the day: yesterday's best is not today's.
function dailyStats(day = dayOf()) {
  const s = stats.get('slalom-daily');
  return s.day === day ? s : { ...s, day, bestTime: null, medal: 0 };
}
const statsOf = (mode, course) => (mode === 'daily' ? dailyStats() : stats.get(keyOf(mode, course)));
// The run kept to ski beside: { time, x: [...], y: [...] }, one place every GHOST_STEP seconds.
// Jack found a second skier too distracting (2026-12-11), so the ghost is drawn as a soft
// light with a short tail, shown only when it is within GHOST_NEAR of the skier, and each
// gate shows how far ahead or behind the ghost you are.
export const GHOST_STEP = 0.1;
export const GHOST_NEAR = 20;      // down-the-hill distance within which the ghost shows
const GHOST_FADE = 8;              // and over which it fades in and out
const GHOST_TAIL = 0.7;            // seconds of tail behind it
const GAP_FOR = 1.4;               // seconds a gate's gap stays on screen

// Where a kept run was at `time` on its own clock: { x, y, lean }, or null once it has finished.
export function ghostPlace(G, time) {
  if (!G || !G.x || !G.x.length || time < 0) return null;
  const f = time / GHOST_STEP, i = Math.floor(f), n = G.x.length - 1;
  if (i >= n) return null;
  const u = f - i;
  return { x: G.x[i] + (G.x[i + 1] - G.x[i]) * u, y: G.y[i] + (G.y[i + 1] - G.y[i]) * u, lean: (G.x[i + 1] - G.x[i]) / Math.max(0.5, G.y[i + 1] - G.y[i]) };
}
// How strongly to show the ghost, 0 to 1, when the skier is at y: full when near, none far off.
export const ghostShown = (p, y) => (p ? clamp(1 - (Math.abs(p.y - y) - GHOST_NEAR) / GHOST_FADE, 0, 1) : 0);
// When, on its own clock, a kept run came down to y; null if it never did.
export function ghostTimeAt(G, y) {
  if (!G || !G.y) return null;
  for (let i = 1; i < G.y.length; i++) {
    if (G.y[i] >= y) return (i - 1 + clamp((y - G.y[i - 1]) / ((G.y[i] - G.y[i - 1]) || 1), 0, 1)) * GHOST_STEP;
  }
  return null;
}
const ghostKey = S => 'slalom:ghost:' + (S.mode === 'daily' ? 'daily' : 'c' + S.course);

export default class Slalom {
  constructor(ctx) {
    this.ctx = ctx;
    this.shell = ctx.shell;
    this.stage = ctx.stage;
    this.S = null;
    this.dead = false;
    const mode = store.get('opt:slalom:mode', 'course');
    this.mode = mode === 'open' || mode === 'daily' ? mode : 'course';
    this.course = clamp(store.get('opt:slalom:course', 1) | 0, 1, COURSES);
    this.ghostOn = store.get('opt:slalom:ghost', true) !== false;
    this.trail = [];
    this.lineTo = 0;               // the hint line shows until this gate has been passed
    this.keys = 0;                 // arrow keys held: -1, 0 or 1
    this.drag = null;
    this.prev = { x: WIDE / 2, y: 0 };
    this.ghost = null;             // the kept run for this course, if there is one
    this.tape = null;              // this run, being kept as it goes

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
      `Courses: Twelve set courses. The clock runs to the finish, and each missed gate adds ${PENALTY} seconds. A fall costs the time it takes to get up. A fast time earns a bronze, silver or gold medal.\n` +
      'New things: From course 7 on, each course brings one. A single flag: pass on the side its pennant points to. Deep snow slows you. Ice is fast, but you can hardly turn on it. A ramp carries you over a log, with no steering in the air.\n' +
      'Today’s course: One more course, new every day.\n' +
      `Open hill: It never ends and keeps getting faster. You get ${CHANCES} chances: a missed gate or a fall uses one. The score is the gates you make.\n\n` +
      'Anything that interrupts a run holds it until you tap. Hint draws a good line through the next gates. Your best run on a course shows as a soft blue light when it’s near you, and each gate shows how far ahead (green) or behind (red) of it you are. You can turn it off in the menu.';
  }

  start() {
    this.shell.tools([
      { id: 'new', label: 'New', onTap: () => this.askNew() },
      { id: 'hint', label: 'Hint', onTap: () => this.showHint() },
      { id: 'runs', label: 'Courses', onTap: () => this.pickRun() },
    ]);
    const saved = store.get('save:slalom');
    if (valid(saved) && !saved.ended && (saved.mode !== 'daily' || saved.day === dayOf())) {
      this.S = saved;
      this.mode = saved.mode;
      if (saved.mode === 'course') this.course = saved.course;
      this.tape = null;            // a run picked up part way is not kept as a ghost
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
    this.S = this.mode === 'course' ? newCourse(this.course) : this.mode === 'daily' ? newDaily(dayOf()) : newRun('open', 0, randomSeed());
    this.tape = timed(this.S) ? { x: [], y: [] } : null;
    store.del('save:slalom');
    sound.play('deal');
    this.build();
  }

  build() {
    const S = this.S;
    this.trail = [];
    this.lineTo = 0;
    this.prev = { x: S.x, y: S.y };
    this.ghost = null;
    this.gap = null;               // the last gate's gap to the ghost, while it shows
    if (timed(S)) {
      const kept = store.get(ghostKey(S));
      if (kept && Array.isArray(kept.x) && Array.isArray(kept.y) && kept.x.length === kept.y.length && (S.mode !== 'daily' || kept.day === S.day)) this.ghost = kept;
    }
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

  // What the banner says before a run: the course, and what is new on it.
  intro() {
    const S = this.S, s = statsOf(S.mode, S.course);
    if (S.mode === 'open') return `${CHANCES} chances.${s.bestScore == null ? '' : ` Best ${fmtNum(s.bestScore)} gates.`}`;
    const best = s.bestTime == null ? '' : ` Best ${fmtRun(s.bestTime)}.`;
    const feat = S.feat || [];
    if (S.mode === 'daily') return `${dateOf(S.day)}. ${S.gates.length} gates, with ${listOf(feat.map(f => FEATURES[f].name))}.${best}`;
    if (feat.length === 1 && s.bestTime == null) return `New: ${FEATURES[feat[0]].name}. ${FEATURES[feat[0]].how}`;
    if (feat.length === 1) return `${S.gates.length} gates, with ${FEATURES[feat[0]].name}.${best}`;
    if (feat.length) return `${S.gates.length} gates, with everything.${best}`;
    return `${S.gates.length} gates.${best}`;
  }

  showBanner() {
    const S = this.S;
    if (!S || S.ended || !this.loop.held) { this.banner.hide(); return; }
    if (S.started) this.banner.show('Paused', 'The skier is waiting.');
    else this.banner.show(nameOf(S.mode, S.course), this.intro());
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
    const flying = S.air > 0;
    if (!was && S.down === 0 && S.speed > 4 && !flying) {
      const last = this.trail[this.trail.length - 1];
      if (!last || last.gap || S.y - last.y > 1.4) this.trail.push({ x: S.x, y: S.y });
    }
    while (this.trail.length && this.trail[0].y < S.y - 60) this.trail.shift();
    if (this.tape) while (this.tape.x.length * GHOST_STEP <= S.time) { this.tape.x.push(Math.round(S.x * 10) / 10); this.tape.y.push(Math.round(S.y * 10) / 10); }
    for (const e of events) {
      if (e.gate) {
        // In a Score: a gate made is the tune, every fifth in a row adds a bell, and a
        // course's last gate is a landmark. A miss is the soft "not that".
        if (e.made) sound.play('gate', { streak: e.streak, last: e.last, side: e.gate.x < WIDE / 2 ? -1 : 1 });
        else sound.play('invalid');
        sound.progress(progress(S));
        if (this.ghostOn && this.ghost) {
          const t = ghostTimeAt(this.ghost, e.gate.y);
          if (t != null) this.gap = { v: Math.round((S.time - t) * 10) / 10, at: S.time };
        }
      }
      if (e.jump) { sound.play('ramp'); this.trail.push({ gap: true, x: S.x, y: S.y }); }
      if (e.fall) { sound.play('spill'); this.trail.push({ gap: true, x: S.x, y: S.y }); }
      if (e.finish || e.out) this.end();
    }
    if (events.length || Math.round(S.time * 10) !== this.shownTenth) this.refresh();
  }

  status() {
    const S = this.S;
    if (timed(S)) return [['Gate', `${Math.min(passed(S) + (S.ended ? 0 : 1), S.gates.length)} of ${S.gates.length}`], ['Missed', S.missed], ['Time', fmtRun(Math.floor(total(S) * 10) / 10).slice(0, -1)]];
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
    sound.play(rec.best ? 'win' : timed(S) ? 'clear' : 'over', { delay: 0.25 });
    this.endTimer = setTimeout(() => {
      if (this.dead || this.S !== S) return;
      if (timed(S)) {
        const clean = !S.missed && !S.falls;
        const more = S.mode === 'course' && S.course < COURSES;
        const have = rec.stats.medal || 0;
        this.shell.dialog({
          title: rec.best ? 'New best!' : clean ? 'Clean run!' : `${nameOf(S.mode, S.course)} finished`,
          text: rec.medal ? `${MEDALS[rec.medal]} medal!` : '',
          center: true,
          rows: [
            ['Time', fmtRun(total(S))],
            ...(S.missed ? [['Missed gates', `${S.missed} (+${S.missed * PENALTY} s)`]] : []),
            ...(S.falls ? [['Falls', S.falls]] : []),
            ['Best time', fmtRun(rec.stats.bestTime)],
            ['Medal', have ? MEDALS[have] : 'None yet'],
            ...(have < 3 ? [[`For ${MEDALS[have + 1].toLowerCase()}`, fmtRun(medalTime(S, have + 1))]] : []),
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

  // Counts a finished or abandoned run, once. `medal` is set when this run earned a
  // better medal than the course had.
  record(S) {
    const key = keyOf(S.mode, S.course);
    const s = S.mode === 'daily' ? dailyStats(S.day) : stats.get(key);
    if (S.recorded) return { best: false, medal: 0, stats: s };
    S.recorded = true;
    s.played++;
    s.gates = (s.gates || 0) + S.made;
    let best = false, earned = 0;
    if (timed(S) && S.ended) {
      s.won++;
      if (!S.missed && !S.falls) s.clean = (s.clean || 0) + 1;
      const t = total(S);
      if (S.mode === 'daily' && s.bestTime == null) s.days = (s.days || 0) + 1;
      if (s.bestTime == null || t < s.bestTime) { s.bestTime = t; best = true; }
      const m = medal(S, t);
      if (m > (s.medal || 0)) {
        if (S.mode === 'daily' && !s.medal) s.medals = (s.medals || 0) + 1;      // days with a medal
        s.medal = m; earned = m;
      }
      // The ghost is the best run there is a recording of.
      if (this.tape && this.tape.x.length && (!this.ghost || t <= this.ghost.time)) {
        this.ghost = { time: t, day: S.day || 0, x: this.tape.x, y: this.tape.y };
        try { store.set(ghostKey(S), this.ghost); } catch { /* no room: the run still counts */ }
      }
    } else if (S.mode === 'open') {
      s.bestStreak = Math.max(s.bestStreak || 0, S.bestStreak);
      if (S.made > 0 && stats.better(S.made, s.bestScore, false)) { s.bestScore = S.made; best = S.ended; }
    }
    stats.put(key, s);
    return { best, medal: earned, stats: s };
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

  // Where the kept run was at this moment of its own clock, with its tail and how strongly
  // to show it (by how near it is to the skier).
  ghostAt(time) {
    if (!this.ghostOn) return null;
    const p = ghostPlace(this.ghost, time);
    if (!p) return null;
    p.show = ghostShown(p, this.S ? this.S.y : p.y);
    p.tail = [];
    for (let d = GHOST_TAIL; d > 0.001; d -= 0.05) { const q = ghostPlace(this.ghost, Math.max(0, time - d)); if (q) p.tail.push(q); }
    return p;
  }

  draw(alpha) {
    const S = this.S;
    if (this.dead || !S || !this.w) return;
    const moving = !this.loop.held && S.down === 0;
    const x = moving ? this.prev.x + (S.x - this.prev.x) * alpha : S.x;
    const y = moving ? this.prev.y + (S.y - this.prev.y) * alpha : S.y;
    drawScene(this.g, { w: this.w, h: this.h, dpr: this.dpr, unit: this.unit }, S, {
      x, y, trail: this.trail,
      ghost: S.started && !S.ended ? this.ghostAt(S.time) : null,
      gap: this.gap && !S.ended && S.time - this.gap.at < GAP_FOR ? { v: this.gap.v, fade: clamp((GAP_FOR - (S.time - this.gap.at)) / 0.3, 0, 1) } : null,
      line: !S.ended && passed(S) < this.lineTo ? line(S, Math.max(1, this.lineTo - passed(S))) : null,
    });
  }

  // ----- hint, menu, keys -----

  // Draws the line through the next four gates, and says what matters most about the
  // way to the next one.
  showHint() {
    const S = this.S;
    if (this.dead || !S || S.ended) return;
    this.lineTo = passed(S) + 4;
    sound.play('select');
    const g = S.gates[S.next], after = S.gates[S.next + 1];
    const between = o => o.y > S.y && g && o.y < g.y;
    const patch = (S.patches || []).find(between);
    let say;
    if (!g) say = 'Straight to the finish. Don’t turn and you won’t lose speed.';
    else if ((S.ramps || []).some(r => !r.used && between(r))) say = 'Line up with the ramp before you reach it. It carries you over the log, and you can’t steer in the air.';
    else if (patch && patch.kind === 'ice') say = 'Get on your line before the ice. You can hardly turn on it, but it’s fast.';
    else if (patch) say = 'The straight way clips deep snow. Going around it is longer but quicker.';
    else if (g.kind === 'single') say = `Pass the next flag on its ${g.pass < 0 ? 'left' : 'right'}, the side its pennant points to. Stay close to it.`;
    else if (after && after.y - g.y < 40) say = 'Two gates close together. Go through the first already heading for the second.';
    else if (after && Math.abs(after.x - g.x) > 6) say = `Pass the next gate near its ${after.x < g.x ? 'left' : 'right'} flag. The gate after it is on that side, so your turn starts sooner.`;
    else say = 'The next two gates line up. Go through the middle and keep your speed.';
    this.shell.toast(say);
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
    const on = (mode, course) => this.mode === mode && (mode !== 'course' || this.course === course);
    const hintFor = n => {
      const s = stats.get('slalom-c' + n), feat = featuresOf(n);
      if (s.bestTime != null) return fmtRun(s.bestTime) + (s.medal ? ' · ' + MEDALS[s.medal] : '');
      return feat.length === 1 ? cap(FEATURES[feat[0]].name) : feat.length ? 'Everything' : `${gatesIn(n)} gates`;
    };
    const d = dailyStats(), o = stats.get('slalom-open');
    return [
      { label: 'Today’s course', hint: d.bestTime == null ? dateOf(dayOf()) : fmtRun(d.bestTime) + (d.medal ? ' · ' + MEDALS[d.medal] : ''), checked: on('daily'), onTap: () => this.setRun('daily') },
      ...Array.from({ length: COURSES }, (_, i) => ({ label: 'Course ' + (i + 1), hint: hintFor(i + 1), checked: on('course', i + 1), onTap: () => this.setRun('course', i + 1) })),
      { label: 'Open hill', hint: o.bestScore == null ? 'Never ends' : `${fmtNum(o.bestScore)} gates`, checked: on('open'), onTap: () => this.setRun('open') },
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
      { label: 'New run', onTap: () => this.askNew() },
      { label: 'Ghost of your best run', hint: this.ghostOn ? 'On' : 'Off', onTap: () => { this.ghostOn = !this.ghostOn; store.set('opt:slalom:ghost', this.ghostOn); this.draw(0); } },
      { label: 'Statistics', onTap: () => this.showStats() },
      { label: 'How to play', onTap: () => this.shell.howto('slalom', 'Slalom', this.rules, { penalty: PENALTY, chances: CHANCES }) },
      { label: 'Strategy', hint: guideHint('slalom'), onTap: () => this.shell.guide('slalom') },
    ];
  }

  showStats() {
    const open = stats.get('slalom-open'), daily = stats.get('slalom-daily');
    const courses = Array.from({ length: COURSES }, (_, i) => stats.get('slalom-c' + (i + 1)));
    const count = m => courses.filter(s => (s.medal || 0) >= m).length;
    this.shell.dialog({
      title: 'Statistics',
      groups: [
        { name: 'Best times', rows: courses.map((s, i) => ['Course ' + (i + 1), fmtRun(s.bestTime) + (s.medal ? ' · ' + MEDALS[s.medal] : '')]) },
        { name: 'Courses', rows: [
          ['Gold medals', `${count(3)} of ${COURSES}`],
          ['Any medal', `${count(1)} of ${COURSES}`],
          ['Runs finished', fmtNum(courses.reduce((n, s) => n + s.won, 0))],
          ['Clean runs', fmtNum(courses.reduce((n, s) => n + (s.clean || 0), 0))],
        ] },
        { name: 'Today’s course', rows: [
          ['Days skied', fmtNum(daily.days || 0)],
          ['Days with a medal', fmtNum(daily.medals || 0)],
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
