// Escape: every room can be left, Hint always leads out, walls hold, keys work once.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ROOMS, COLORS, R, T, PUSH, makeRoom, index, fresh, study, solve, hint, arrive, openDoor, held, passable, edge, step, sides, walk, squareOf, center, solid, gateOpen } from '../js/games/escaperooms.js';
import { keySvg } from '../js/games/escapeart.js';

const rooms = Array.from({ length: ROOMS }, (_, k) => makeRoom(k + 1));

test('there are thirty rooms, and each can be left', () => {
  assert.equal(rooms.length, 30);
  rooms.forEach((room, k) => {
    assert.ok(room, `room ${k + 1}`);
    const s = study(room);
    assert.ok(s.events > 0, `room ${k + 1} has a way out`);
    assert.equal(s.idle, 0, `room ${k + 1} has no key that can never be reached`);
    assert.notEqual(room.start, room.exit);
    assert.ok(room.keys.length <= 5 && room.doors.length <= 7);
    for (const g of room.gates) assert.ok(!sides(room, g.e).some(c => room.switchAt[c]), `room ${k + 1}: no gate beside a switch`);
  });
});

test('the first rooms cannot be made unwinnable, and rooms get harder', () => {
  for (let n = 1; n <= 5; n++) assert.equal(study(rooms[n - 1]).stuck, false, `room ${n}`);
  const need = n => study(rooms[n - 1]).events;
  const mean = list => list.reduce((a, n) => a + need(n), 0) / list.length;
  assert.ok(need(1) === 3, 'room 1 is a key, a door and the stairs');
  assert.ok(mean([26, 27, 28, 29, 30]) > mean([11, 12, 13, 14, 15]) && mean([11, 12, 13, 14, 15]) > mean([1, 2, 3, 4, 5]));
  assert.ok(rooms.some(r => study(r).stuck), 'some later rooms can be got wrong');
});

test('room n is the same room every time', () => {
  assert.equal(makeRoom(7), makeRoom(7));
  assert.equal(makeRoom(0), null);
  assert.equal(makeRoom(31), null);
});

// Follows Hint and nothing else: walk its squares, then do what it says.
function follow(room) {
  const st = fresh(room);
  for (let guard = 0; guard < 80 && !st.done; guard++) {
    const h = hint(room, st);
    assert.notEqual(h.kind, 'stuck');
    assert.ok(h.words.length > 10);
    for (let k = 1; k < h.path.length; k++) {
      const d = [0, 1, 2, 3].find(d => edge(room, st.at, d) >= 0 && step(room, st.at, d) === h.path[k]);
      assert.ok(d != null && passable(room, st, edge(room, st.at, d)), 'the way shown can be walked');
      const what = arrive(room, st, h.path[k]);
      if (what) assert.ok(k === h.path.length - 1 && what === h.kind, 'nothing happens before the step Hint named');
    }
    if (h.kind === 'door') assert.ok(openDoor(room, st, h.d));
  }
  return st.done;
}
test('following Hint alone leaves every room', () => {
  rooms.forEach((room, k) => assert.ok(follow(room), `room ${k + 1}`));
});

// A room by hand: three squares in a row, a door then a gate, the key and switch at the start end.
const tiny = extra => index({ n: 0, cols: 4, rows: 1, open: Uint8Array.from([1, 0, 1, 0, 1, 0, 0, 0]), start: 0, exit: 3, keys: [{ i: 1, c: 1 }], doors: [{ e: 2, c: 1 }], gates: [{ e: 4, g: 0 }], switches: [], ...extra });

test('a key opens one door and is used up', () => {
  const room = tiny({ gates: [] }), st = fresh(room);
  assert.equal(openDoor(room, st, 0), false, 'no key yet');
  assert.equal(arrive(room, st, 1), 'key');
  assert.equal(held(room, st, 1), 1);
  assert.equal(passable(room, st, 2), false);
  assert.ok(openDoor(room, st, 0));
  assert.equal(held(room, st, 1), 0);
  assert.ok(passable(room, st, 2));
  assert.equal(arrive(room, st, 2), null);
  assert.equal(arrive(room, st, 3), 'out');
  assert.ok(st.done);
});

test('a switch flips every gate, and a room with no way out says so', () => {
  const shut = tiny({}), st = fresh(shut);
  assert.equal(solve(shut, st), null);
  assert.equal(hint(shut, st).kind, 'stuck');
  assert.equal(study(shut).events, -1);
  const room = tiny({ switches: [2], gates: [{ e: 4, g: 1 }] }), s2 = fresh(room);
  assert.ok(gateOpen(room.gates[0], s2.bit));
  arrive(room, s2, 1); openDoor(room, s2, 0);
  assert.equal(arrive(room, s2, 2), 'switch');
  assert.equal(passable(room, s2, 4), false, 'the open gate shut');
  arrive(room, s2, 1);
  assert.equal(arrive(room, s2, 2), 'switch');
  assert.ok(passable(room, s2, 4), 'a second step opens it again');
  assert.equal(hint(room, s2).kind, 'out');
});

test('hints name the color and warn when a key has two doors', () => {
  const room = index({ n: 0, cols: 3, rows: 2, open: Uint8Array.from([1, 1, 1, 0, 0, 0, 1, 0, 1, 0, 0, 0]), start: 0, exit: 2, keys: [{ i: 1, c: 0 }], doors: [{ e: 2, c: 0 }, { e: 1, c: 0 }], gates: [], switches: [] });
  const st = fresh(room);
  assert.match(hint(room, st).words, /gold key/);
  arrive(room, st, 1);
  const h = hint(room, st);
  assert.equal(h.kind, 'door');
  assert.match(h.words, /not the other one/);
  assert.equal(study(room).stuck, true, 'the wrong door leaves no way out');
});

test('walls, shut doors and shut gates stop the walker; leaning on a door is noticed', () => {
  for (const n of [1, 9, 24]) {
    const room = makeRoom(n), st = fresh(room), p = center(room, room.start);
    let seed = n * 977, at = st.at;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff) * 2 - 1;
    let lx = 0, ly = 0;
    for (let k = 0; k < 20000; k++) {
      if (k % 45 === 0) { lx = rnd(); ly = rnd(); const m = Math.hypot(lx, ly); if (m > 1) { lx /= m; ly /= m; } }
      walk(room, st, p, lx, ly, 1 / 60);
      const now = squareOf(room, p);
      if (now !== at) {
        const d = [0, 1, 2, 3].find(d => edge(room, at, d) >= 0 && step(room, at, d) === now);
        if (d != null) assert.ok(passable(room, st, edge(room, at, d)), `room ${n}: walked through something solid`);
        else assert.ok(Math.abs((now % room.cols) - (at % room.cols)) === 1, 'only a corner can be cut');
        at = now; st.at = now;                      // keys and switches left alone: every door stays shut
      }
      assert.ok(p.x > R && p.y > R && p.x < room.cols - R && p.y < room.rows - R);
    }
  }
  const room = tiny({ gates: [] }), st = fresh(room), p = center(room, 1);
  st.at = 1;
  let leaned = -1;
  for (let k = 0; k < 60; k++) leaned = walk(room, st, p, 1, 0, 1 / 60);
  assert.equal(leaned, 0);
  assert.ok(Math.abs(p.x - (2 - R - T)) < 1e-6, 'stopped at the door');
  assert.equal(solid(room, st, 1, 2, 0), 2);
  assert.ok(PUSH > 0.2);
  assert.equal(walk(room, st, p, 0, 0, 1 / 60), -1, 'standing by a door is not leaning on it');
});

test('each key color has its own shape', () => {
  const shapes = COLORS.map((_, c) => keySvg(c));
  assert.equal(new Set(shapes).size, COLORS.length);
  assert.match(shapes[0], /circle/); assert.match(shapes[2], /rect/);
});
