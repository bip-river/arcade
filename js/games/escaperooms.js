// The rooms of the maze escape, with nothing in them that touches the screen (so Node can
// test them): how a room is made, what is in it, how the walker moves and is stopped by
// walls, and a search that knows whether a room can still be left and what to do next.
//
// A room is a grid of squares with walls between some of them. In it:
//   keys      picked up by walking over them. A key opens one door of its color and is used up.
//   doors     sit between two squares. Lean into one for a moment with its key to open it.
//   gates     bars between two squares, open or shut. Every switch flips every gate.
//   switches  floor plates: walking onto one flips the gates. Walking off and on flips them again.
//   stairs    the way out.
//
// Room n is always the same room: it is made from its number. Change how rooms are made
// and GEN must go up, so a saved room from the old way is not put back into a new one.

import { DATA } from './escapedata.js';

export const GEN = 1;
export const ROOMS = 30;
export const COLORS = ['gold', 'blue', 'green'];
export const R = 0.27;            // the walker's size, in squares
export const T = 0.08;            // half a wall's thickness
export const SPEED = 3.6;         // squares a second at a full lean
export const PUSH = 0.4;          // seconds of leaning on a door before it opens

const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];

export function rng(seed) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The side of square i facing d (0 up, 1 right, 2 down, 3 left), as a number shared by
// the two squares it lies between; -1 for the room's outer wall.
export function edge(room, i, d) {
  const { cols, rows } = room, x = i % cols, y = (i / cols) | 0;
  if (d === 0) return y ? (i - cols) * 2 + 1 : -1;
  if (d === 1) return x < cols - 1 ? i * 2 : -1;
  if (d === 2) return y < rows - 1 ? i * 2 + 1 : -1;
  return x ? (i - 1) * 2 : -1;
}
export const step = (room, i, d) => i + DX[d] + DY[d] * room.cols;
// The two squares an inner side lies between.
export const sides = (room, e) => (e & 1 ? [e >> 1, (e >> 1) + room.cols] : [e >> 1, (e >> 1) + 1]);

// What changes while a room is played.
export const fresh = room => ({ at: room.start, got: 0, opened: 0, bit: 0, done: false });
export function held(room, st, c) {
  let n = 0;
  room.keys.forEach((k, j) => { if (k.c === c && st.got >> j & 1) n++; });
  room.doors.forEach((k, j) => { if (k.c === c && st.opened >> j & 1) n--; });
  return n;
}
export const heldAll = (room, st) => COLORS.map((_, c) => held(room, st, c));
export const gateOpen = (g, bit) => (g.g ^ bit) === 1;
// Can the walker cross this side now?
export function passable(room, st, e) {
  if (e < 0 || !room.open[e]) return false;
  const d = room.doorAt[e], g = room.gateAt[e];
  if (d >= 0) return !!(st.opened >> d & 1);
  if (g >= 0) return gateOpen(room.gates[g], st.bit);
  return true;
}
// What walking onto square i does. Returns 'key', 'switch', 'out' or null, and changes st.
export function arrive(room, st, i) {
  st.at = i;
  const k = room.keyAt[i];
  if (k >= 0 && !(st.got >> k & 1)) { st.got |= 1 << k; return 'key'; }
  if (room.switchAt[i]) { st.bit ^= 1; return 'switch'; }
  if (i === room.exit) { st.done = true; return 'out'; }
  return null;
}
// Opens door d if the walker stands beside it with its key. Returns true if it opened.
export function openDoor(room, st, d) {
  const door = room.doors[d];
  if (!door || st.opened >> d & 1 || held(room, st, door.c) < 1) return false;
  if (!sides(room, door.e).includes(st.at)) return false;
  st.opened |= 1 << d;
  return true;
}

// ---------- the search ----------

const pack = (room, st) => st.at + room.n2 * (st.got | st.opened << room.keys.length | st.bit << (room.keys.length + room.doors.length));
function unpack(room, s) {
  const at = s % room.n2, m = (s - at) / room.n2, nk = room.keys.length, nd = room.doors.length;
  return { at, got: m & ((1 << nk) - 1), opened: (m >> nk) & ((1 << nd) - 1), bit: m >> (nk + nd) & 1, done: false };
}
// Every state one action away: [state, event] pairs, event null for a plain step.
function moves(room, st) {
  const out = [];
  for (let d = 0; d < 4; d++) {
    const e = edge(room, st.at, d);
    if (e < 0 || !room.open[e]) continue;
    const dr = room.doorAt[e];
    if (dr >= 0 && !(st.opened >> dr & 1)) {
      if (held(room, st, room.doors[dr].c) > 0) out.push([{ ...st, opened: st.opened | 1 << dr }, { kind: 'door', d: dr }]);
      continue;
    }
    if (!passable(room, st, e)) continue;
    const t = { ...st }, what = arrive(room, t, step(room, st.at, d));
    out.push([t, what ? { kind: what, i: t.at } : null]);
  }
  return out;
}

// The way out from st with the fewest keys, doors and switches (and few steps among
// those). Returns null if there is none, else { events, path }: every event on the way
// in order, and the squares walked up to the first of them.
export function solve(room, st) {
  if (st.done) return { events: [], path: [st.at] };
  const size = room.n2 << (room.keys.length + room.doors.length + 1);
  const prev = new Int32Array(size).fill(-2), how = new Array(size);
  const s0 = pack(room, st);
  prev[s0] = -1;
  let layer = [s0], goal = -1;
  while (layer.length && goal < 0) {
    const next = [];
    for (let h = 0; h < layer.length && goal < 0; h++) {
      const s = layer[h], cur = unpack(room, s);
      for (const [t, ev] of moves(room, cur)) {
        const k = pack(room, t);
        if (prev[k] !== -2) continue;
        prev[k] = s; how[k] = ev;
        if (t.done) { goal = k; break; }
        (ev ? next : layer).push(k);
      }
    }
    if (goal < 0) layer = next;
  }
  if (goal < 0) return null;
  const chain = [];
  for (let s = goal; s !== s0; s = prev[s]) chain.push(s);
  chain.reverse();
  const events = [], path = [st.at];
  for (const s of chain) {
    const ev = how[s], at = s % room.n2;
    if (!events.length && path[path.length - 1] !== at) path.push(at);
    if (ev) events.push(ev);
  }
  return { events, path };
}

// Looks at everything that can happen in a room. Returns
//   events   the fewest keys, doors and switches a way out needs (-1: no way out)
//   stuck    true if the player can get into a spot with no way out (Undo is for that)
//   idle     keys that no way of playing can ever reach
export function study(room) {
  const size = room.n2 << (room.keys.length + room.doors.length + 1);
  const seen = new Uint8Array(size), list = [], from = [], to = [];
  const s0 = pack(room, fresh(room));
  seen[s0] = 1; list.push(s0);
  const goals = [];
  let got = 0;
  for (let h = 0; h < list.length; h++) {
    const s = list[h], cur = unpack(room, s);
    got |= cur.got;
    for (const [t] of moves(room, cur)) {
      const k = pack(room, t);
      from.push(s); to.push(k);
      if (t.done) { if (seen[k] !== 2) { seen[k] = 2; goals.push(k); } continue; }
      if (!seen[k]) { seen[k] = 1; list.push(k); }
    }
  }
  const best = solve(room, fresh(room));
  // Walk back from the ways out: any state not reached this way is stuck.
  const head = new Map();
  for (let j = 0; j < to.length; j++) { const a = head.get(to[j]); if (a) a.push(from[j]); else head.set(to[j], [from[j]]); }
  const can = new Set(goals), q = goals.slice();
  for (let h = 0; h < q.length; h++) for (const p of head.get(q[h]) || []) if (!can.has(p)) { can.add(p); q.push(p); }
  let idle = 0;
  for (let j = 0; j < room.keys.length; j++) if (!(got >> j & 1)) idle++;
  return { events: best ? best.events.length : -1, stuck: list.some(s => !can.has(s)), idle, states: list.length };
}

// What to do next, and why. Returns null when the room is done, else
//   { kind: 'key' | 'door' | 'switch' | 'out' | 'stuck', i, e, path, words }
// i is the square to walk to (for a door, the square to stand in; e is the door's side).
export function hint(room, st) {
  if (st.done) return null;
  const sol = solve(room, st);
  if (!sol) return { kind: 'stuck', i: -1, path: [], words: 'There’s no way out from here. Undo takes back your last key, door or switch.' };
  const ev = sol.events[0], path = sol.path, last = path[path.length - 1];
  if (ev.kind === 'out') return { kind: 'out', i: room.exit, path, words: 'The way is clear. Head for the stairs.' };
  if (ev.kind === 'key') {
    const c = COLORS[room.keys[room.keyAt[ev.i]].c];
    return { kind: 'key', i: ev.i, path, words: `Get the ${c} key. You need it for a ${c} door on the way out.` };
  }
  if (ev.kind === 'switch') {
    return { kind: 'switch', i: ev.i, path, words: 'Step on the switch. It opens a gate you need. Any open gate shuts.' };
  }
  const door = room.doors[ev.d], c = COLORS[door.c];
  const others = room.doors.some((o, j) => j !== ev.d && o.c === door.c && !(st.opened >> j & 1));
  const spare = held(room, st, door.c) > 1;
  return {
    kind: 'door', i: last, e: door.e, d: ev.d, path,
    words: others && !spare ? `Open this ${c} door, not the other one. A key works once.` : `Lean into this ${c} door to open it.`,
  };
}

// ---------- the rooms ----------

// The thirty rooms are made ahead of time by tools/escape-rooms.mjs and kept in
// escapedata.js, so a phone never waits for one. This fills in the lookups the rules use.
export function index(room) {
  const n = room.cols * room.rows;
  room.n2 = n;
  room.doorAt = new Int8Array(n * 2).fill(-1);
  room.gateAt = new Int8Array(n * 2).fill(-1);
  room.keyAt = new Int8Array(n).fill(-1);
  room.switchAt = new Uint8Array(n);
  room.doors.forEach((d, j) => { room.doorAt[d.e] = j; });
  room.gates.forEach((g, j) => { room.gateAt[g.e] = j; });
  room.keys.forEach((k, j) => { room.keyAt[k.i] = j; });
  room.switches.forEach(i => { room.switchAt[i] = 1; });
  return room;
}


const cache = new Map();
// Room n (1 to ROOMS), the same every time.
export function makeRoom(n) {
  if (cache.has(n)) return cache.get(n);
  const d = DATA[n - 1];
  if (!d) return null;
  const open = new Uint8Array(d.c * d.r * 2);
  for (let e = 0; e < open.length; e++) open[e] = d.o[e] === '1' ? 1 : 0;
  const room = index({ n, cols: d.c, rows: d.r, open, start: d.s, exit: d.x,
    keys: d.k.map(([i, c]) => ({ i, c })), doors: d.d.map(([e, c]) => ({ e, c })), gates: d.g.map(([e, g]) => ({ e, g })), switches: d.w.slice() });
  cache.set(n, room);
  return room;
}

// ---------- walking ----------

// Is there something solid on the line between squares? `v` lines run down the left of
// square (cx, cy), `h` lines along its top; both also name the room's outer walls.
// Returns 0 for nothing, 1 for a wall or shut gate, 2 + d for shut door d.
export function solid(room, st, v, cx, cy) {
  const { cols, rows } = room;
  if (v ? (cy < 0 || cy >= rows || cx < 0 || cx > cols) : (cx < 0 || cx >= cols || cy < 0 || cy > rows)) return 0;
  if (v ? (cx === 0 || cx === cols) : (cy === 0 || cy === rows)) return 1;
  const e = v ? (cy * cols + cx - 1) * 2 : ((cy - 1) * cols + cx) * 2 + 1;
  if (!room.open[e]) return 1;
  const d = room.doorAt[e];
  if (d >= 0) return st.opened >> d & 1 ? 0 : 2 + d;
  const g = room.gateAt[e];
  return g >= 0 && !gateOpen(room.gates[g], st.bit) ? 1 : 0;
}

export const center = (room, i) => ({ x: (i % room.cols) + 0.5, y: ((i / room.cols) | 0) + 0.5 });

// Moves the walker p = { x, y } (in squares) by a lean of (lx, ly), each -1 to 1, for dt
// seconds, stopping at anything solid. Returns the door leaned on (-1 for none).
export function walk(room, st, p, lx, ly, dt) {
  const vx = lx * SPEED, vy = ly * SPEED;
  p.x += vx * dt; p.y += vy * dt;
  let leaned = -1;
  const reach = R + T;
  for (let pass = 0; pass < 2; pass++) {
    const fx = Math.floor(p.x), fy = Math.floor(p.y);
    for (let cy = fy - 1; cy <= fy + 2; cy++) for (let cx = fx - 1; cx <= fx + 2; cx++) for (let v = 0; v < 2; v++) {
      const what = solid(room, st, v, cx, cy);
      if (!what) continue;
      // Nearest point of the line from (cx, cy) one square down (v) or right (h).
      const qx = v ? cx : Math.min(cx + 1, Math.max(cx, p.x)), qy = v ? Math.min(cy + 1, Math.max(cy, p.y)) : cy;
      let dx = p.x - qx, dy = p.y - qy;
      const dist = Math.hypot(dx, dy);
      if (dist >= reach) continue;
      if (dist < 1e-6) { dx = v ? 1 : 0; dy = v ? 0 : 1; } else { dx /= dist; dy /= dist; }
      p.x = qx + dx * reach; p.y = qy + dy * reach;
      if (what >= 2 && vx * dx + vy * dy < -0.25 * SPEED) leaned = what - 2;
    }
  }
  return leaned;
}

// The square the walker is in.
export const squareOf = (room, p) => Math.min(room.rows - 1, Math.max(0, Math.floor(p.y))) * room.cols + Math.min(room.cols - 1, Math.max(0, Math.floor(p.x)));
