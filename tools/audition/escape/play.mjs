// Made-up Escape sessions for auditions: real rooms, walked square by square along the way out
// the game's own Hint would show, at a walking pace, with the pauses a person makes. Each entry
// is [gap seconds, name, options, progress]; names are those in edrafts.js WAY. Runs in Node and
// in the browser (the options page's "Walk it for me").
import { makeRoom, fresh, hint, arrive, openDoor, held, solve, center } from '../../../js/games/escaperooms.js';

// Squares from each square to the stairs, through the room's openings (doors and gates as open).
export function nearness(room) {
  const n = room.cols * room.rows, d = new Array(n).fill(-1), q = [room.exit];
  d[room.exit] = 0;
  const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
  for (let h = 0; h < q.length; h++) {
    const i = q[h], x = i % room.cols, y = (i / room.cols) | 0;
    for (let k = 0; k < 4; k++) {
      const nx = x + DX[k], ny = y + DY[k];
      if (nx < 0 || ny < 0 || nx >= room.cols || ny >= room.rows) continue;
      const e = k === 0 ? ((y - 1) * room.cols + x) * 2 + 1 : k === 1 ? i * 2 : k === 2 ? i * 2 + 1 : (i - 1) * 2;
      const j = ny * room.cols + nx;
      if (room.open[e] && d[j] < 0) { d[j] = d[i] + 1; q.push(j); }
    }
  }
  const far = Math.max(1, ...d);
  return d.map(v => (v < 0 ? 0 : 1 - v / far));
}
export const panOf = (room, i) => (room.cols > 1 ? ((i % room.cols) / (room.cols - 1)) * 2 - 1 : 0);

// One room, played through. `who`: { pace: seconds a square, think: [min, extra] at the start,
// wander: chance of a few wrong squares before a goal, bump: chance of leaning on a door too soon }
export function playRoom(n, who, rnd, out = []) {
  const room = makeRoom(n), st = fresh(room), near = nearness(room), total = Math.max(1, solve(room, fresh(room)).events.length);
  const prog = () => { const left = solve(room, st); return left ? Math.max(0, Math.min(1, 1 - left.events.length / total)) : 0; };
  const say = (gap, name, o = {}) => out.push([+gap.toFixed(3), name, o, prog()]);
  say(out.length ? who.between ?? 2.5 : 0.2, 'deal', { room: n });
  let gap = who.think[0] + rnd() * who.think[1];
  const stride = i => { say(gap, 'stride', { pan: +panOf(room, i).toFixed(2), near: +near[i].toFixed(2) }); gap = who.pace * (0.85 + 0.3 * rnd()); };
  for (let guard = 0; guard < 40 && !st.done; guard++) {
    const h = hint(room, st);
    if (!h || h.kind === 'stuck') break;
    // a few squares the wrong way first, and back
    if (rnd() < who.wander && h.path.length > 2) {
      const back = h.path.slice(0, 1 + Math.floor(rnd() * 2));
      for (const i of back) stride(i);
      gap += 1 + rnd() * 2;
    }
    for (const i of h.path.slice(1)) {
      const what = arrive(room, st, i);
      if (what === 'key') { const c = room.keys[room.keyAt[i]].c; say(gap, 'key', { c, n: held(room, st, c), pan: +panOf(room, i).toFixed(2) }); gap = who.pace + 0.4; }
      else if (what === 'switch') { say(gap, 'lever', { open: st.bit === 1, pan: +panOf(room, i).toFixed(2) }); gap = who.pace + 0.6; }
      else if (what === 'out') { say(gap, 'stairs', {}); return out; }
      else stride(i);
    }
    if (h.kind === 'door') {
      if (rnd() < who.bump) { say(gap + 0.3, 'locked', {}); gap = 1.5 + rnd(); }
      openDoor(room, st, h.d);
      say(gap + 0.45, 'door', { c: room.doors[h.d].c, pan: +panOf(room, st.at).toFixed(2) });
      gap = 0.6 + rnd() * 0.6;
    }
  }
  return out;
}

let seed = 7;
export const rand = s => { seed = s; return () => (seed = (seed * 16807) % 2147483647) / 2147483647; };
export const SESSIONS = {
  // three rooms in a row, unhurried: rooms 6, 12 and 16
  rooms: () => { const r = rand(7), l = []; for (const n of [6, 12, 16]) playRoom(n, { pace: 0.38, think: [3, 5], wander: 0.35, bump: 0.2, between: 3 }, r, l); return l; },
  // a hard room with a long think in the middle, a door leaned on without its key, an undo, a hint
  stuck: () => {
    const r = rand(5), l = [];
    playRoom(14, { pace: 0.38, think: [3, 3], wander: 0.6, bump: 0.6 }, r, l);
    const k = l.findIndex((e, j) => j > l.length / 2 && e[1] === 'stride');
    l.splice(k, 0, [0.4, 'locked', {}, l[k][3]], [22, 'select', {}, l[k][3]], [3, 'undo', {}, l[k][3]], [4, 'stride', l[k][2], l[k][3]]);
    return l;
  },
  // walking fast through two rooms, leaning hard
  fast: () => { const r = rand(3), l = []; for (const n of [9, 10]) playRoom(n, { pace: 0.29, think: [0.6, 0.6], wander: 0.15, bump: 0.1, between: 1.5 }, r, l); return l; },
  // the last room, cleared: the ending for the whole escape
  last: () => { const r = rand(11), l = []; playRoom(30, { pace: 0.34, think: [2, 2], wander: 0.2, bump: 0.1 }, r, l); l[l.length - 1][1] = 'win'; return l; },
};
export { center };
