// Marble run: the courses and the rules, with nothing in them that touches the screen
// (so Node can test them). A course is a raised track with open edges, seen from above.
// The marble rolls where the phone leans (js/core/motion.js gives the lean, js/core/marble.js
// rolls the ball and handles rails, pegs and holes). What this file adds to that shared
// marble: a track the ball can roll off, slopes that pull it, rings to come back to,
// studs to roll over, and a clock.
//
// A course is written as a few points and is built into plain lists by build():
//   paths   each a list of points [x, y, { w, slope, rail }]. The first path is the course
//           from start to cup; others are side tracks (a shortcut, a loop).
//             w      track width from this point on (it tapers to the next point's width)
//             slope  for the stretch to the next point: how hard the track pulls the
//                    ball forward, as a share of a full lean (0.4 downhill, -0.3 uphill)
//             rail   for the stretch to the next point: 'l', 'r' or 'b' (both). Sides
//                    are the screen's when the track heads down it.
//   rings   point numbers on the first path. Fall, and the marble comes back to the last
//           ring it reached.
//   pegs, holes   [k, off, r]: at point number k of the first path (2.5 is halfway
//           between points 2 and 3), off to the side by `off`, of radius r.
//   sweeps  [k, off, len, speed, phase]: a brass arm turning on a post at that spot, len
//           long, at `speed` radians a second. It pushes the marble.
//   brass   seconds: the time to beat for the course's brass mark. The race gives half as
//           much again for each course (`allow`).
//
// Height: a slope is a real drop. build() works back from the cup (height 0) and gives
// every piece of track its height at each end, so the picture can raise the track off
// the table (rise() below). The rules stay flat: height only shows, and a slope only pulls.
// Lengths are screen points on a phone 390 wide; the track runs down the screen.

import { marble, stepMarble, wall, place } from '../core/marble.js';

export const R = 11;                 // the marble
export const VIEW = 390;             // every course fits this width
export const FEEL = { pull: 600, drag: 1.35, grip: 14, bounce: 0.35, rim: 420, catch: 0.9 };
const PIECE = 12;                    // a curve is cut into straight pieces about this long
const EDGE = R * 0.2;                // how far past the edge the ball's center can be and still hold
const RING_R = 26, STUD_R = 17, STUD_GAP = 48;
const DROP = 0.75;                   // height lost per unit of track at a slope of 1
// How far up the screen something at height z is drawn: the course is seen at an angle.
export const rise = z => (z + 30) * 0.85;
export const FALL_TIME = 0.65, SET_TIME = 0.4;

const DEFS = [
  { name: 'First Roll', brass: 12,
    paths: [[[195, 60, { w: 88, rail: 'b' }], [195, 210, { rail: 'b', slope: 0.15 }], [125, 360, { rail: 'r' }], [120, 500, { slope: 0.18 }], [250, 650], [275, 790, { rail: 'r' }], [195, 930]]],
    rings: [3] },
  { name: 'Switchback', brass: 22,
    paths: [[[80, 60, { w: 72, slope: 0.18 }], [290, 110, { rail: 'b' }], [318, 215, { slope: 0.2 }], [110, 290, { rail: 'b' }], [72, 395, { slope: 0.2 }], [285, 470, { rail: 'r' }], [318, 575, { slope: 0.22 }], [120, 650, { rail: 'l' }], [80, 755], [195, 880]]],
    rings: [3, 6] },
  { name: 'The Narrows', brass: 34,
    paths: [[[110, 60, { w: 76, slope: 0.2 }], [110, 180, { w: 76 }], [150, 260, { w: 36 }], [240, 380, { w: 36 }], [280, 460, { w: 90, slope: 0.25 }], [280, 560, { w: 90 }], [250, 640, { w: 30 }], [130, 800, { w: 30 }], [100, 880, { w: 80, slope: 0.25 }], [110, 980, { w: 80 }], [195, 1060, { w: 32 }], [195, 1200, { w: 32 }], [195, 1280, { w: 70 }]]],
    rings: [5, 9] },
  { name: 'Downhill', brass: 26,
    paths: [[[90, 60, { w: 78 }], [90, 170, { slope: 0.4 }], [110, 420, { rail: 'l' }], [220, 520], [300, 600, { slope: 0.45 }], [300, 860, { w: 78 }], [270, 960, { w: 100, rail: 'b' }], [150, 1010, { w: 78 }], [95, 1100, { slope: -0.3 }], [95, 1290, {}], [150, 1400, { slope: 0.5 }], [290, 1640, { w: 78 }], [300, 1740, { w: 96 }], [195, 1840]]],
    rings: [4, 8, 10] },
  { name: 'Pegs', brass: 32,
    paths: [[[195, 60, { w: 70 }], [195, 170, { w: 70 }], [195, 260, { w: 190, slope: 0.22 }], [195, 600, { w: 190 }], [150, 700, { w: 64 }], [100, 820, { w: 64 }], [130, 930, { w: 170, slope: 0.3 }], [250, 1250, { w: 170 }], [270, 1350, { w: 60 }], [195, 1470]]],
    rings: [4, 6],
    pegs: [[2.2, -45, 9], [2.2, 45, 9], [2.42, 0, 9], [2.42, -75, 8], [2.42, 75, 8], [2.64, -40, 9], [2.64, 40, 9], [2.86, 0, 10], [2.86, -72, 8], [2.86, 72, 8],
      [6.15, -40, 9], [6.15, 30, 9], [6.38, -5, 9], [6.38, 60, 8], [6.38, -65, 8], [6.6, -35, 9], [6.6, 32, 9], [6.82, 0, 10]] },
  { name: 'Two Ways', brass: 22,
    paths: [
      [[195, 60, { w: 74, slope: 0.2 }], [195, 190, { w: 74 }], [100, 280, { rail: 'l' }], [70, 420, { slope: 0.2 }], [80, 580, { rail: 'l' }], [170, 690], [195, 780, { w: 74 }], [290, 880, { rail: 'r' }], [320, 1020, { slope: 0.22 }], [305, 1170, { rail: 'r' }], [215, 1270], [195, 1370, { w: 74 }], [195, 1480]],
      [[195, 190, { w: 34 }], [205, 480, { w: 30 }], [195, 780, { w: 34 }]],
      [[195, 780, { w: 32 }], [185, 1080, { w: 28 }], [195, 1370, { w: 32 }]],
    ],
    rings: [6, 11] },
  { name: 'Potholes', brass: 21,
    paths: [[[110, 60, { w: 80 }], [110, 170, { w: 80 }], [150, 270, { w: 130 }], [260, 480, { w: 130 }], [285, 580, { w: 76 }], [270, 690, { w: 76, slope: 0.3 }], [130, 880, { w: 120 }], [100, 990, { w: 120 }], [120, 1100, { w: 140, slope: 0.25 }], [250, 1380, { w: 140 }], [270, 1480, { w: 66 }], [195, 1600]]],
    rings: [4, 7, 10],
    holes: [[2.25, -28, 14], [2.5, 30, 15], [2.78, -22, 14], [5.55, 14, 13], [6.4, -30, 14], [6.75, 28, 14], [8.2, 30, 15], [8.42, -38, 14], [8.64, 16, 15], [8.86, -30, 14]],
    pegs: [[2.62, -50, 8], [8.52, 52, 8]],
    sweeps: [[6.95, 0, 46, 1.5, 0]] },
  { name: 'The Long Drop', brass: 48,
    paths: [
      [[195, 60, { w: 76 }], [195, 170, { slope: 0.35 }], [120, 400, { w: 76, rail: 'l' }], [80, 500, { w: 60 }], [110, 610, { w: 34 }], [250, 760, { w: 34 }], [290, 850, { w: 150, slope: 0.25 }], [280, 1130, { w: 150 }], [240, 1230, { w: 66 }], [130, 1330, { w: 66, slope: 0.45 }], [100, 1590, { w: 110, rail: 'b' }], [150, 1690, { w: 110 }], [260, 1760, { w: 120 }], [300, 1880, { w: 120, slope: 0.2 }], [270, 2120, { w: 120 }], [200, 2220, { w: 30 }], [120, 2380, { w: 30 }], [100, 2470, { w: 80 }], [195, 2590]],
      [[290, 850, { w: 30 }], [345, 1040, { w: 28 }], [240, 1230, { w: 30 }]],
    ],
    rings: [3, 6, 9, 12, 15],
    pegs: [[6.25, -30, 9], [6.25, 40, 9], [6.5, 5, 9], [6.5, -62, 8], [6.75, -28, 9], [6.75, 44, 9]],
    holes: [[13.2, -26, 14], [13.45, 28, 15], [13.7, -20, 14], [13.92, 30, 13]],
    sweeps: [[10.9, 0, 44, -1.6, 1], [12.45, 0, 46, 1.4, 2.5]] },
];

// A smooth curve through the points: where stretch i is at t (0 to 1), and which way it heads.
function along(P, i, t) {
  const a = P[Math.max(0, i - 1)], b = P[i], c = P[Math.min(P.length - 1, i + 1)], d = P[Math.min(P.length - 1, i + 2)];
  const f = k => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t);
  const g = k => 0.5 * ((c[k] - a[k]) + 2 * (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t + 3 * (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t);
  let tx = g(0), ty = g(1);
  const m = Math.hypot(tx, ty) || 1;
  tx /= m; ty /= m;
  return { x: f(0), y: f(1), tx, ty, nx: ty, ny: -tx };     // n: to the screen's right when heading down it
}

export function build(def, id) {
  const floors = [], walls = [], line = [], pads = [];
  def.paths.forEach((raw, pi) => {
    // Widths carry on from point to point until changed.
    let w = 64;
    const P = raw.map(([x, y, o = {}]) => { w = o.w || w; return [x, y, { ...o, w }]; });
    let s = 0;
    for (let i = 0; i < P.length - 1; i++) {
      const o = P[i][2], w1 = o.w, w2 = P[i + 1][2].w;
      const n = Math.max(2, Math.ceil(Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]) / PIECE));
      let a = along(P, i, 0);
      for (let k = 1; k <= n; k++) {
        const b = along(P, i, k / n), wa = w1 + (w2 - w1) * (k - 1) / n, wb = w1 + (w2 - w1) * k / n, wd = (wa + wb) / 2;
        const len = Math.hypot(b.x - a.x, b.y - a.y), ux = (b.x - a.x) / len, uy = (b.y - a.y) / len;
        const sl = o.slope || 0;
        floors.push({ n: floors.length, x1: a.x, y1: a.y, x2: b.x, y2: b.y, w: wd, sx: ux * sl, sy: uy * sl, slope: sl, path: pi });
        if (pi === 0) line.push({ x: a.x, y: a.y, s, w: wd, slope: sl, sx: ux * sl, sy: uy * sl });
        for (const side of o.rail === 'b' ? [1, -1] : o.rail === 'r' ? [1] : o.rail === 'l' ? [-1] : []) {
          const ra = wa / 2 - 3, rb = wb / 2 - 3;
          walls.push({ ...wall(a.x + a.nx * side * ra, a.y + a.ny * side * ra, b.x + b.nx * side * rb, b.y + b.ny * side * rb, 5), rail: true });
        }
        s += len;
        a = b;
      }
      if (pi === 0 && i === P.length - 2) line.push({ x: a.x, y: a.y, s, w: w2, slope: 0, sx: 0, sy: 0 });
    }
    def.paths[pi].built = P;
  });
  // Heights. The first path: back from the cup, each piece as much higher as its slope says.
  const mine = pi => floors.filter(f => f.path === pi), flen = f => Math.hypot(f.x2 - f.x1, f.y2 - f.y1);
  let z = 0;
  for (const f of mine(0).reverse()) { f.z2 = z; z += f.slope * flen(f) * DROP; f.z1 = z; }
  mine(0).forEach((f, i) => { line[i].z = f.z1; });
  line[line.length - 1].z = 0;
  const lineZ = (x, y) => { let b = line[0], bd = Infinity; for (const q of line) { const d = (q.x - x) ** 2 + (q.y - y) ** 2; if (d < bd) { bd = d; b = q; } } return b.z; };
  // A side track leaves and joins the first path, so its ends are given: it slopes evenly between them.
  for (let pi = 1; pi < def.paths.length; pi++) {
    const fs = mine(pi), za = lineZ(fs[0].x1, fs[0].y1), zb = lineZ(fs[fs.length - 1].x2, fs[fs.length - 1].y2);
    const total = fs.reduce((a, f) => a + flen(f), 0), sl = (za - zb) / (total * DROP);
    let zz = za;
    for (const f of fs) {
      const l = flen(f);
      f.slope = sl; f.sx = (f.x2 - f.x1) / l * sl; f.sy = (f.y2 - f.y1) / l * sl;
      f.z1 = zz; zz -= sl * l * DROP; f.z2 = zz;
    }
  }
  const main = def.paths[0].built, first = main[0], last = main[main.length - 1];
  const spot = (k, off = 0) => {
    const i = Math.min(main.length - 2, Math.floor(k)), p = along(main, i, k - i);
    return { x: p.x + p.nx * off, y: p.y + p.ny * off };
  };
  const start = { x: first[0], y: first[1] }, goal = { x: last[0], y: last[1], r: 16, goal: true };
  pads.push({ x: start.x, y: start.y, r: first[2].w / 2 + 4, z: line[0].z }, { x: goal.x, y: goal.y, r: 36, z: 0 });
  const holes = [goal, ...(def.holes || []).map(([k, off, r]) => ({ ...spot(k, off), r }))];
  const pegs = (def.pegs || []).map(([k, off, r]) => ({ ...spot(k, off), r }));
  // A peg is a wall with no length: the shared marble bounces the ball off it.
  for (const p of pegs) walls.push({ ...wall(p.x, p.y, p.x, p.y, p.r * 2), peg: true });
  const rings = [start, ...(def.rings || []).map(k => spot(k))];
  // Studs along every path, clear of the start, the cup, pegs and holes.
  const studs = [];
  def.paths.forEach((raw, pi) => {
    let since = pi === 0 ? 0 : STUD_GAP / 2;
    for (const f of floors) {
      if (f.path !== pi) continue;
      since += Math.hypot(f.x2 - f.x1, f.y2 - f.y1);
      if (since < STUD_GAP) continue;
      since = 0;
      const p = { x: f.x2, y: f.y2 };
      const near = (o, d) => Math.hypot(o.x - p.x, o.y - p.y) < d;
      if (near(start, 60) || near(goal, 60) || holes.some(h => near(h, h.r + 16)) || pegs.some(g => near(g, g.r + 18)) || studs.some(q => near(q, 30))) continue;
      studs.push(p);
    }
  });
  const sweeps = (def.sweeps || []).map(([k, o, len, speed, phase]) => ({ ...spot(k, o), len, speed, phase, r: 7 }));
  for (const w of sweeps) walls.push({ ...wall(w.x, w.y, w.x, w.y, w.r * 2), peg: true });
  const c = {
    id, name: def.name, brass: def.brass, allow: Math.round(def.brass * 1.5), floors, pads, walls, holes, pegs, sweeps, rings, studs, start, goal, line,
    length: line[line.length - 1].s,
  };
  // Everything on the track knows its height, for the picture.
  for (const o of [...rings, ...studs, ...pegs, ...holes, ...sweeps]) o.z = heightAt(c, o.x, o.y);
  for (const s of walls) { s.z1 = heightAt(c, s.x1, s.y1); s.z2 = heightAt(c, s.x2, s.y2); }
  c.top = Math.min(...floors.map(f => Math.min(f.y1 - rise(f.z1), f.y2 - rise(f.z2)))) - 70;
  c.bottom = Math.max(...floors.map(f => Math.max(f.y1, f.y2))) + 60;
  return c;
}

export const COURSES = DEFS.map((d, i) => build(d, i + 1));
export const course = id => COURSES[id - 1];

// Distance from x,y to the middle line of floor piece f.
function off(f, x, y) {
  const dx = f.x2 - f.x1, dy = f.y2 - f.y1, len = dx * dx + dy * dy;
  const k = len ? Math.max(0, Math.min(1, ((x - f.x1) * dx + (y - f.y1) * dy) / len)) : 0;
  return Math.hypot(x - f.x1 - dx * k, y - f.y1 - dy * k);
}

// The track under x,y: null if there is none, else the slope there as { sx, sy }.
const LEVEL = { sx: 0, sy: 0 };
export function under(c, x, y) {
  let best = null, bd = Infinity;
  for (const f of c.floors) {
    if (Math.abs(f.y1 - y) > f.w + 40) continue;
    const d = off(f, x, y);
    if (d <= f.w / 2 + EDGE && d < bd) { bd = d; best = f; }
  }
  if (best) return best;
  for (const p of c.pads) if (Math.hypot(p.x - x, p.y - y) <= p.r + EDGE) return LEVEL;
  return null;
}

// The track's height at x,y (0 where there is no track).
export function heightAt(c, x, y) {
  let best = null, bd = Infinity, bk = 0;
  for (const f of c.floors) {
    if (Math.abs(f.y1 - y) > f.w + 40) continue;
    const dx = f.x2 - f.x1, dy = f.y2 - f.y1, len = dx * dx + dy * dy;
    const k = len ? Math.max(0, Math.min(1, ((x - f.x1) * dx + (y - f.y1) * dy) / len)) : 0;
    const d = Math.hypot(x - f.x1 - dx * k, y - f.y1 - dy * k);
    if (d <= f.w / 2 + EDGE + 8 && d < bd) { bd = d; best = f; bk = k; }
  }
  if (best) return best.z1 + (best.z2 - best.z1) * bk;
  for (const p of c.pads) if (Math.hypot(p.x - x, p.y - y) <= p.r + EDGE) return p.z;
  return 0;
}

// Where the tip of sweeping arm w is at time t.
export const sweepTip = (w, t) => ({ x: w.x + Math.cos(w.speed * t + w.phase) * w.len, y: w.y + Math.sin(w.speed * t + w.phase) * w.len });

// How far down the course x,y is (0 to 1), by the nearest point of the first path.
export function progressAt(c, x, y) {
  let bs = 0, bd = Infinity;
  for (const p of c.line) { const d = (p.x - x) ** 2 + (p.y - y) ** 2; if (d < bd) { bd = d; bs = p.s; } }
  return bs / c.length;
}

// A fresh try at a course. `from` carries on a saved one: { t, falls, ring, studs }.
export function newRun(c, from = null) {
  const ring = from ? Math.min(from.ring | 0, c.rings.length - 1) : 0;
  const at = c.rings[ring];
  return {
    c: c.id, t: from ? +from.t || 0 : 0, falls: from ? from.falls | 0 : 0, ring,
    studs: c.studs.map((_, i) => (from && from.studs && from.studs[i] ? 1 : 0)),
    ball: marble(at.x, at.y, R), state: 'roll', wait: 0, how: '', far: from ? progressAt(c, at.x, at.y) : 0,
  };
}
export const saved = S => ({ c: S.c, t: S.t, falls: S.falls, ring: S.ring, studs: S.studs });
export const studCount = S => S.studs.reduce((a, b) => a + b, 0);

// Moves a run on by dt seconds with the phone leaning lx, ly. Returns what happened:
//   { type: 'stud', i, n }   rolled over stud i, the nth taken
//   { type: 'ring', i }      reached ring i
//   { type: 'hit', speed, peg }
//   { type: 'fall', how }    'edge' or 'hole': the clock keeps running
//   { type: 'back' }         set down again at the last ring
//   { type: 'done' }         in the cup
export function stepRun(S, c, lx, ly, dt) {
  const out = [], ball = S.ball;
  if (S.state === 'done') return out;
  S.t += dt;
  if (S.state === 'fall') {
    S.wait -= dt;
    if (S.wait <= 0) { const at = c.rings[S.ring]; place(ball, at.x, at.y); S.state = 'set'; S.wait = SET_TIME; out.push({ type: 'back' }); }
    return out;
  }
  if (S.state === 'set') { S.wait -= dt; if (S.wait <= 0) S.state = 'roll'; return out; }

  const here = under(c, ball.x, ball.y) || LEVEL;
  const px = ball.x, py = ball.y;
  // The slope adds to the lean. Together they can pull harder than a full lean alone.
  let ax = lx + here.sx, ay = ly + here.sy;
  const lm = Math.hypot(lx, ly);
  if (lm > 1) { ax = lx / lm + here.sx; ay = ly / lm + here.sy; }
  const m = Math.max(1, Math.hypot(ax, ay));
  const world = {
    ...FEEL, pull: FEEL.pull * m, holes: c.holes,
    walls: c.walls.filter(s => Math.abs(s.y1 - ball.y) < 60 && Math.abs(s.x1 - ball.x) < 60),
  };
  // A sweeping arm is a wall that has moved since the last step: it pushes the ball along.
  for (const w of c.sweeps) {
    if (Math.abs(w.y - ball.y) > w.len + 30 || Math.abs(w.x - ball.x) > w.len + 30) continue;
    const tip = sweepTip(w, S.t);
    world.walls.push({ ...wall(w.x, w.y, tip.x, tip.y, 7), arm: true });
  }
  for (const e of stepMarble(ball, world, ax / m, ay / m, dt)) {
    if (e.type === 'hit') out.push({ type: 'hit', speed: e.speed, peg: !!e.wall.peg, arm: !!e.wall.arm });
    else if (e.type === 'hole') {
      if (e.hole.goal) { S.state = 'done'; S.far = 1; out.push({ type: 'done' }); return out; }
      S.state = 'fall'; S.how = 'hole'; S.wait = FALL_TIME; S.falls++;
      out.push({ type: 'fall', how: 'hole' });
      return out;
    }
  }
  if (!under(c, ball.x, ball.y)) {
    S.fz = heightAt(c, px, py);
    S.state = 'fall'; S.how = 'edge'; S.wait = FALL_TIME; S.falls++;
    out.push({ type: 'fall', how: 'edge' });
    return out;
  }
  for (let i = 0; i < c.studs.length; i++) {
    if (!S.studs[i] && Math.abs(c.studs[i].y - ball.y) < STUD_R && Math.hypot(c.studs[i].x - ball.x, c.studs[i].y - ball.y) < STUD_R) {
      S.studs[i] = 1;
      out.push({ type: 'stud', i, n: studCount(S) });
    }
  }
  for (let i = S.ring + 1; i < c.rings.length; i++) {
    if (Math.hypot(c.rings[i].x - ball.x, c.rings[i].y - ball.y) < RING_R) { S.ring = i; out.push({ type: 'ring', i }); }
  }
  S.far = Math.max(S.far, progressAt(c, ball.x, ball.y));
  return out;
}

// A careful player made of arithmetic: follows the middle of the first path. Used by the
// tests to show every course can be finished, and to set the brass times.
export function pilot(c, { pace = 1 } = {}) {
  let at = 0;
  return S => {
    const b = S.ball;
    if (S.state !== 'roll') { at = -1; return { x: 0, y: 0 }; }
    let lo = Math.max(0, at - 4), hi = Math.min(c.line.length - 1, at + 30);
    if (at < 0) { lo = 0; hi = c.line.length - 1; }
    let bd = Infinity;
    for (let i = lo; i <= hi; i++) { const d = (c.line[i].x - b.x) ** 2 + (c.line[i].y - b.y) ** 2; if (d < bd) { bd = d; at = i; } }
    const here = c.line[at];
    let aim = here, wmin = here.w;
    for (let i = at; i < c.line.length && c.line[i].s - here.s < 75; i++) { wmin = Math.min(wmin, c.line[i].w); if (c.line[i].s - here.s <= 34) aim = c.line[i]; }
    if (at >= c.line.length - 3) aim = c.goal;
    const dx = aim.x - b.x, dy = aim.y - b.y, d = Math.hypot(dx, dy) || 1;
    const v = Math.min(230, Math.max(70, 60 + (wmin - 28) * 2.6)) * pace;
    const u = under(c, b.x, b.y) || LEVEL;
    let x = (dx / d * v - b.vx) * 5 / FEEL.pull - u.sx, y = (dy / d * v - b.vy) * 5 / FEEL.pull - u.sy;
    const m = Math.hypot(x, y);
    if (m > 1) { x /= m; y /= m; }
    return { x, y };
  };
}
