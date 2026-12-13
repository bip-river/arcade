// Powder's rules: the hill, the two rides, and one step of a run. Nothing here touches
// the screen, so Node can test it and ride a whole hill in a plain loop.
//
// Distances are meters, speeds meters a second. x is across the hill (right is +), z is
// distance down it. The rider always heads downhill; leaning moves them across.
//
// The hill is never stored. Every tree and rock comes from the hill, the seed and where it
// is (chunk()), so a saved run needs only the rider, and the same hill can be drawn and
// tested from the same numbers. One line down every hill is kept clear (lineAt()), so
// there is always a way through; Line in the game shows it.

import { clamp } from '../core/util.js';

// Skis change edge quickly and lose speed as they turn. A board comes around slowly,
// turns a little less sharply, and keeps its speed.
//   edge   how fast the lean follows the steering (per second)
//   grip   speed across the hill at full lean, as a share of speed down it
//   scrub  how much a turn brakes
//   r      how wide the rider is, for hitting things
export const RIDES = {
  skis: { name: 'Skis', edge: 7, grip: 0.62, scrub: 0.5, r: 0.35 },
  board: { name: 'Board', edge: 3.4, grip: 0.54, scrub: 0.14, r: 0.45 },
};

// The hills. The endless mountain changes as it goes (see at()); a set run is the same
// every time.
//   pitch  how hard the slope pulls (m/s²)     trees  trees and rocks in each 8 m of hill
//   clear  half the width of the clear line    half   half the width of the hill
export const HILLS = {
  endless: { name: 'Endless mountain', length: 0, falls: 3 },
  meadow: { name: 'Meadow', grade: 'Green', length: 700, seed: 7, pitch: 3.1, trees: 1.6, clear: 5.5, half: 24 },
  glades: { name: 'Glades', grade: 'Blue', length: 1000, seed: 23, pitch: 4.4, trees: 3.2, clear: 4.4, half: 22 },
  chute: { name: 'Chute', grade: 'Black', length: 1300, seed: 41, pitch: 5.8, trees: 4.4, clear: 3.6, half: 17 },
};
export const HILL_IDS = Object.keys(HILLS), RIDE_IDS = Object.keys(RIDES);

export const CHUNK = 8;          // meters of hill made at a time
export const START = 36;         // nothing stands in the first stretch
export const DRAG = 0.012;
export const DOWN = 1.1, SAFE = 1.6;   // seconds on the snow after a fall, then seconds nothing can be hit
export const MARK = 250;         // meters between landmarks

// What the hill is like at z.
export function at(hill, z) {
  const h = HILLS[hill] || HILLS.endless;
  if (h.length) return h;
  const k = clamp(z / 4000, 0, 1);
  return { pitch: 3 + 3.4 * k, trees: 1.2 + 3.6 * k, clear: 5.5 - 2.1 * k, half: 24 - 5 * k };
}

const hash = (a, b, c) => {
  let t = (Math.imul(a | 0, 0x9E3779B1) ^ Math.imul(b | 0, 0x85EBCA6B) ^ Math.imul(c | 0, 0xC2B2AE35)) | 0;
  t = Math.imul(t ^ (t >>> 15), 1 | t);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const seedOf = (hill, seed) => (HILLS[hill] && HILLS[hill].length ? HILLS[hill].seed : seed) | 0;

// The middle of the clear line at z: two slow waves, starting from the middle of the hill.
export function lineAt(hill, seed, z) {
  const s = seedOf(hill, seed), A = at(hill, z);
  const room = Math.max(0, A.half - A.clear - 3);
  const p1 = hash(s, 1, 0) * 6.283, p2 = hash(s, 2, 0) * 6.283;
  const w = Math.sin(z / 52 + p1) * 0.7 + Math.sin(z / 21 + p2) * 0.3;
  return w * Math.min(room, 11) * clamp(z / 80, 0, 1);
}
// Half the width of the hill at z: the forest edge wanders in and out.
export function halfAt(hill, seed, z) {
  const s = seedOf(hill, seed);
  return at(hill, z).half + 2.5 * Math.sin(z / 57 + hash(s, 3, 0) * 6.283);
}

// Everything standing in chunk k (z from k * CHUNK), nearest first:
//   { x, z, r, kind: 'tree' | 'rock', s }    r is how close the rider can come; s is its size
export function chunk(hill, seed, k) {
  const s = seedOf(hill, seed), out = [], z0 = k * CHUNK, h = HILLS[hill] || HILLS.endless;
  const A = at(hill, z0), half = halfAt(hill, s, z0);
  const past = h.length && z0 >= h.length - CHUNK;        // the finish is open snow
  if (z0 >= START && !past) {
    const want = A.trees, n = Math.floor(want) + (hash(s, k, 9) < want % 1 ? 1 : 0);
    for (let i = 0; i < n; i++) {
      const z = z0 + hash(s, k, 10 + i * 4) * CHUNK;
      const x = (hash(s, k, 11 + i * 4) * 2 - 1) * (half - 1);
      const rock = hash(s, k, 12 + i * 4) < 0.22;
      const size = 0.8 + hash(s, k, 13 + i * 4) * 0.5;
      const r = rock ? 0.75 * size : 0.8;
      if (Math.abs(x - lineAt(hill, s, z)) < A.clear + r) continue;       // keep the line clear
      out.push({ x, z, r, kind: rock ? 'rock' : 'tree', s: size });
    }
  }
  // The forest on both sides: three ranks of trees, close enough that there is no way through.
  for (let side = -1; side <= 1; side += 2) {
    for (let j = 0; j < 6; j++) {
      const row = j % 3, i = 100 + j * 3 + (side > 0 ? 50 : 0);
      const z = z0 + (j < 3 ? 0 : CHUNK / 2) + hash(s, k, i) * 3;
      const edge = halfAt(hill, s, z);
      const x = side * (edge + 0.6 + row * 3.4 + hash(s, k, i + 1) * 1.6);
      out.push({ x, z, r: row ? 1 : 1.5, kind: 'tree', s: 0.9 + hash(s, k, i + 2) * 0.6, edge: true });
    }
  }
  return out.sort((a, b) => a.z - b.z);
}

export function newRun(hill = 'endless', ride = 'skis', seed = 1) {
  return {
    hill: HILLS[hill] ? hill : 'endless', ride: RIDES[ride] ? ride : 'skis', seed: seed | 0,
    x: 0, z: 0, v: 0, lean: 0, t: 0,
    falls: 0, down: 0, safe: 0, side: 0, close: 0, top: 0, over: false, done: false,
  };
}

export const valid = S => !!S && !!HILLS[S.hill] && !!RIDES[S.ride] &&
  ['x', 'z', 'v', 'lean', 't', 'falls', 'down', 'safe'].every(k => Number.isFinite(S[k]));

// Moves the run on by dt seconds with the steering at `steer` (-1 left to 1 right).
// `near(k)` gives a chunk; pass one that remembers them (the game does) or leave it out.
// Returns what happened, in order:
//   { carve: -1 | 1 }   a new turn began, that way
//   { close: -1 | 1 }   passed close by a tree or rock on that side, at speed
//   { fall: kind }      hit it
//   { mark: n }         passed the nth landmark (every MARK meters)
//   { finish: true }    crossed the line of a set run
//   { over: true }      the last fall of an endless run
export function step(S, steer, dt, near) {
  const out = [];
  if (S.over || S.done) return out;
  const R = RIDES[S.ride], H = HILLS[S.hill], A = at(S.hill, S.z);
  const get = near || (k => chunk(S.hill, S.seed, k));
  S.t += dt;
  if (S.down > 0) {                          // on the snow: nothing to steer
    S.down = Math.max(0, S.down - dt);
    S.lean += (0 - S.lean) * Math.min(1, dt * 6);
    return out;
  }
  if (S.safe > 0) S.safe = Math.max(0, S.safe - dt);
  steer = clamp(steer || 0, -1, 1);
  S.lean += (steer - S.lean) * (1 - Math.exp(-R.edge * dt));
  S.v = Math.max(0, S.v + (A.pitch - DRAG * S.v * S.v - R.scrub * S.lean * S.lean * S.v) * dt);
  if (S.v > S.top) S.top = S.v;
  const z0 = S.z;
  S.x += S.lean * R.grip * S.v * dt;
  S.z += S.v * dt;

  // A turn begins when the lean passes a third the other way from the last one.
  const side = S.lean > 0.33 ? 1 : S.lean < -0.33 ? -1 : 0;
  if (side && side !== S.side) { S.side = side; if (S.v > 3) out.push({ carve: side }); }

  // Trees and rocks between where the rider was and is.
  if (S.safe <= 0) {
    for (let k = Math.floor((z0 - 2) / CHUNK); k <= Math.floor((S.z + 2) / CHUNK); k++) {
      if (k < 0) continue;
      for (const o of get(k)) {
        const dx = S.x - o.x, reach = o.r + R.r;
        if (Math.abs(dx) < reach && o.z > z0 - 0.3 && o.z <= S.z + 0.3) {
          S.falls++; S.v = 0; S.down = DOWN; S.safe = SAFE; S.side = 0;
          S.x += (dx >= 0 ? 1 : -1) * (reach - Math.abs(dx) + 0.2);       // come to rest beside it
          out.push({ fall: o.kind });
          if (!H.length && S.falls >= H.falls) { S.over = true; out.push({ over: true }); }
          return out;
        }
        if (!o.edge && o.z > z0 && o.z <= S.z && Math.abs(dx) < reach + 1.1 && S.v > 8) {
          S.close++;
          out.push({ close: dx > 0 ? -1 : 1 });
        }
      }
    }
  }
  const m0 = Math.floor(z0 / MARK), m1 = Math.floor(S.z / MARK);
  if (m1 > m0 && !(H.length && S.z >= H.length)) out.push({ mark: m1 });
  if (H.length && S.z >= H.length) { S.done = true; out.push({ finish: true }); }
  return out;
}

// Where to steer to stay on the clear line: aim at the line a little way ahead.
export function lineSteer(S) {
  const ahead = lineAt(S.hill, S.seed, S.z + 4 + S.v * 0.55);
  return clamp((ahead - S.x) / 3, -1, 1);
}

// How far through the run, for the music: a set run by distance, the endless mountain
// over its first 3 kilometers.
export function progress(S) {
  const H = HILLS[S.hill];
  return clamp(S.z / (H.length || 3000), 0, 1);
}

// How fast, for the music: 0 at a standstill to 1 at about 45 mph.
export const flowOf = v => clamp((v - 3) / 17, 0, 1);

export const mph = v => Math.round(v * 2.237);
// 72.34 seconds as "1:12.3"
export function fmtRun(t) {
  const tenths = Math.floor((t || 0) * 10 + 1e-6), m = Math.floor(tenths / 600), s = Math.floor(tenths / 10) % 60;
  return `${m}:${String(s).padStart(2, '0')}.${tenths % 10}`;
}
