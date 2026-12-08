// Slalom's rules: the courses are fixed and can be run clean, gates and falls are judged
// as the game says, the open hill ends after three chances, and a saved run carries on.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newCourse, newRun, step, steer, follow, line, total, passed, chancesLeft, progress, valid, fmtRun, gatesIn,
  COURSES, PENALTY, CHANCES, WIDE } from '../js/games/slalom.js';

const DT = 1 / 60;
// Skis a run the way the hint line goes. Stops after `limit` seconds.
function ski(S, limit = 600, aim = follow) {
  for (let i = 0; i < limit * 60 && !S.ended; i++) { steer(S, aim(S)); step(S, DT); }
  return S;
}

test('a course is the same every time', () => {
  for (let n = 1; n <= COURSES; n++) {
    const a = newCourse(n), b = newCourse(n);
    assert.deepEqual(a, b);
    assert.equal(a.gates.length, gatesIn(n));
    assert.ok(a.finish > a.gates[a.gates.length - 1].y);
  }
});

test('every gate and everything in the way is on the slope, and nothing stands in a gate', () => {
  for (let n = 1; n <= COURSES; n++) {
    const S = newCourse(n);
    for (const g of S.gates) assert.ok(g.x - g.w / 2 > 3 && g.x + g.w / 2 < WIDE - 3, `course ${n} gate ${g.n}`);
    for (const o of S.obs) {
      assert.ok(o.x >= 3 && o.x <= 97 && o.y >= 28);
      for (const g of S.gates) assert.ok(Math.hypot(o.x - g.x, o.y - g.y) > g.w / 2 + 4, `course ${n}: something stands in gate ${g.n}`);
    }
  }
});

test('every course can be run clean along the hint line, and harder courses ask for more', () => {
  const times = [];
  for (let n = 1; n <= COURSES; n++) {
    const S = ski(newCourse(n));
    assert.ok(S.ended, `course ${n} finishes`);
    assert.equal(S.missed, 0, `course ${n} missed`);
    assert.equal(S.falls, 0, `course ${n} falls`);
    assert.equal(S.made, gatesIn(n));
    assert.equal(total(S), Math.round(S.time * 100) / 100);
    assert.ok(S.time > 15 && S.time < 60, `course ${n} takes ${S.time}`);
    times.push(S.time);
  }
  const first = newCourse(1), last = newCourse(COURSES);
  assert.ok(last.gates[0].w < first.gates[0].w);
});

test('going straight down misses gates, and each miss adds the penalty', () => {
  const S = ski(newCourse(3), 600, () => WIDE / 2);
  assert.ok(S.ended);
  assert.ok(S.missed > 0);
  assert.equal(S.made + S.missed, gatesIn(3));
  assert.equal(total(S), Math.round((S.time + S.missed * PENALTY) * 100) / 100);
});

test('a gate is made between its flags and missed outside them', () => {
  const at = off => {
    const S = newCourse(1), g = S.gates[0];
    S.obs = [];
    let ev = [];
    while (!ev.length) { steer(S, g.x + off); ev = step(S, DT); }
    return ev[0];
  };
  const w = newCourse(1).gates[0].w;
  assert.equal(at(0).made, true);
  assert.equal(at(w / 2 - 1).made, true);
  assert.equal(at(w / 2 + 2).made, false);
  assert.equal(at(-w / 2 - 2).made, false);
});

test('hitting a tree is a fall: the skier stops, gets up, and the tree is not hit twice', () => {
  const S = newCourse(1);
  S.obs = [{ x: 50, y: 30, r: 3.2, kind: 'tree' }];
  let fell = null;
  for (let i = 0; i < 600 && !fell; i++) fell = step(S, DT).find(e => e.fall);
  assert.ok(fell);
  assert.equal(S.falls, 1);
  assert.equal(S.speed, 0);
  assert.ok(S.down > 0);
  const y = S.y;
  step(S, DT);
  assert.equal(S.y, y, 'still while down');
  for (let i = 0; i < 240; i++) step(S, DT);
  assert.equal(S.falls, 1);
  assert.ok(S.y > y + 20, 'skiing again');
});

test('turning costs speed', () => {
  const a = newCourse(1), b = newCourse(1);
  a.obs = []; b.obs = [];
  for (let i = 0; i < 180; i++) { step(a, DT); steer(b, i % 40 < 20 ? 20 : 80); step(b, DT); }
  assert.ok(a.y > b.y + 5);
});

test('the open hill goes on, gets faster, and ends after three chances', () => {
  const S = ski(newRun('open', 0, 12345), 240);
  assert.ok(!S.ended, 'the line keeps a run alive: ' + JSON.stringify({ made: S.made, missed: S.missed, falls: S.falls }));
  assert.ok(S.made > 150);
  assert.ok(S.speed > 60);
  assert.ok(S.gates.length < 30 && S.obs.length < 120, 'what is behind is forgotten');
  const T = ski(newRun('open', 0, 99), 600, () => WIDE / 2);
  assert.ok(T.ended);
  assert.equal(T.missed + T.falls, CHANCES);
  assert.equal(chancesLeft(T), 0);
});

test('many open hills can be skied clean a long way', () => {
  for (let seed = 1; seed <= 25; seed++) {
    const S = ski(newRun('open', 0, seed * 7717), 120);
    assert.equal(S.missed + S.falls, 0, `seed ${seed * 7717}: ${S.missed} missed, ${S.falls} falls after ${S.made}`);
  }
});

test('a saved run carries on exactly', () => {
  for (const make of [() => newCourse(4), () => newRun('open', 0, 4242)]) {
    const a = make();
    ski(a, 6);
    const b = JSON.parse(JSON.stringify(a));
    assert.ok(valid(b));
    ski(a, 8); ski(b, 8);
    assert.deepEqual(b, a);
  }
  assert.ok(!valid(null) && !valid({ mode: 'course', course: 9 }));
});

test('the hint line starts at the skier and passes inside each gate', () => {
  const S = newCourse(5);
  const pts = line(S, 4);
  assert.equal(pts.length, 5);
  assert.deepEqual(pts[0], { x: S.x, y: S.y });
  pts.slice(1).forEach((p, i) => assert.ok(Math.abs(p.x - S.gates[i].x) <= S.gates[i].w / 2 - 3));
});

test('progress and times read as they should', () => {
  const S = newCourse(2);
  assert.equal(progress(S), 0);
  ski(S);
  assert.equal(progress(S), 1);
  assert.equal(passed(S), gatesIn(2));
  assert.equal(fmtRun(31.416), '0:31.42');
  assert.equal(fmtRun(75.5), '1:15.50');
  assert.equal(fmtRun(null), '–');
});
