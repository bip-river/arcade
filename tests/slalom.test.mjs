// Slalom's rules: the courses are fixed and can be run clean, gates and falls are judged
// as the game says, the open hill ends after three chances, and a saved run carries on.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newCourse, newRun, newDaily, step, steer, follow, line, total, passed, chancesLeft, progress, valid, fmtRun, gatesIn, featuresOf,
  under, par, medal, medalTime, dayOf, FEATURES, COURSES, PENALTY, CHANCES, WIDE } from '../js/games/slalom.js';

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
    for (const o of S.obs.filter(o => o.kind !== 'log')) {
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
    assert.equal(total(S), Math.round((S.time - (S.bonus || 0)) * 100) / 100);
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

// ----- the new things (courses 7 to 12 and the course of the day) -----

test('courses 1 to 6 are exactly the courses they were before the new things came', () => {
  const was = { 1: [16, 22, 9341.6, 11440.2, 961.4], 2: [18, 33, 11605.4, 20186.8, 1117.7], 3: [20, 55, 14416.3, 36805.2, 1288.8],
    4: [22, 83, 17760.8, 63011.3, 1440.9], 5: [24, 101, 20788.3, 87231.8, 1587.9], 6: [26, 127, 25093.2, 116598.7, 1762.6] };
  for (let n = 1; n <= 6; n++) {
    const S = newCourse(n);
    assert.deepEqual([S.gates.length, S.obs.length, +S.gates.reduce((a, g) => a + g.x + g.y + g.w, 0).toFixed(1), +S.obs.reduce((a, o) => a + o.x + o.y, 0).toFixed(1), S.finish], was[n], 'course ' + n);
    assert.deepEqual(featuresOf(n), []);
    assert.equal(S.patches.length + S.ramps.length + S.gates.filter(g => g.kind).length, 0);
  }
});

test('courses 7 to 12 are exactly the courses they were before courses 13 to 24 came', () => {
  const was = {"7": [20, 59, 14297.3, 36285, 1265.8], "8": [20, 47, 14318.6, 34241.2, 1251.9], "9": [22, 63, 17300.6, 48970.3, 1428.1], "10": [22, 73, 15703.3, 49746.1, 1234.1], "11": [22, 81, 19430.4, 66435.1, 1714.7], "12": [28, 139, 29288.2, 147352.8, 1903.8]};
  for (let n = 7; n <= 12; n++) {
    const S = newCourse(n);
    assert.deepEqual([S.gates.length, S.obs.length, +S.gates.reduce((a, g) => a + g.x + g.y + g.w, 0).toFixed(1), +S.obs.reduce((a, o) => a + o.x + o.y, 0).toFixed(1), S.finish], was[n], 'course ' + n);
    assert.equal(S.crests.length + S.gates.filter(g => g.alt).length + S.patches.filter(p => p.kind === 'moguls' || p.kind === 'berm').length, 0);
  }
});

test('the open hill brings in the new things the deeper you go', async () => {
  const { openFeatures } = await import('../js/games/slalom.js');
  assert.deepEqual(openFeatures(20), []);
  assert.deepEqual(openFeatures(25), ['single']);
  assert.equal(openFeatures(400).length, Object.keys(FEATURES).length);
  const S = ski(newRun('open', 0, 4242), 400);
  assert.ok(S.made > 200, 'a long run: ' + S.made);
});

test('courses 7 to 11 and 13 to 17, 19 and 20 each bring one new thing, and 12 and 24 have them all', () => {
  const has = S => ({
    single: S.gates.some(g => g.kind === 'single'), deep: S.patches.some(p => p.kind === 'deep'), ice: S.patches.some(p => p.kind === 'ice'),
    tight: S.gates.some((g, i) => i && g.y - S.gates[i - 1].y < 40 && g.y - S.gates[i - 1].y > 25), jump: S.ramps.some(r => !r.zone) && S.obs.some(o => o.kind === 'log'),
    moguls: S.patches.some(p => p.kind === 'moguls'), flush: S.gates.some((g, i) => i && g.y - S.gates[i - 1].y <= 21),
    fork: S.gates.some(g => g.alt), crest: S.crests.length > 0, berm: S.patches.some(p => p.kind === 'berm'),
    chute: S.obs.some(o => o.lane), landing: S.ramps.some(r => r.zone),
  });
  const order = Object.keys(FEATURES);
  const teaches = { 7: 'single', 8: 'deep', 9: 'ice', 10: 'tight', 11: 'jump', 13: 'moguls', 14: 'flush', 15: 'fork', 16: 'crest', 17: 'berm', 19: 'chute', 20: 'landing' };
  for (const [n, f] of Object.entries(teaches)) {
    assert.deepEqual(featuresOf(+n), [f]);
    const h = has(newCourse(+n));
    for (const k of order) assert.equal(h[k], k === f, `course ${n} ${k}`);
  }
  assert.deepEqual(featuresOf(12), order.slice(0, 5));
  assert.ok(Object.values(has(newCourse(12))).slice(0, 5).every(Boolean), JSON.stringify(has(newCourse(12))));
  assert.deepEqual(featuresOf(24), order);
  const all = has(newCourse(24));
  for (const k of order) assert.ok(all[k], 'course 24 has ' + k + ' ' + JSON.stringify(all));
  assert.ok(newCourse(24).light === 'night' && newCourse(18).light === 'dusk' && !newCourse(17).light);
});

test('a single flag is made on the side its pennant points to', () => {
  const pass = off => {
    const S = newCourse(7), i = S.gates.findIndex(g => g.kind === 'single'), g = S.gates[i];
    S.obs = [];
    S.next = i; S.y = g.y - 30; S.x = g.pole + off; steer(S, S.x);
    let ev = [];
    while (!ev.length) ev = step(S, 1 / 60);
    return { made: ev[0].made, side: g.pass };
  };
  const { side } = pass(0);
  assert.equal(pass(side * 4).made, true);
  assert.equal(pass(side * 25).made, true, 'wide of it still counts');
  assert.equal(pass(-side * 4).made, false);
  assert.equal(pass(0).made, false, 'over the flag is a miss');
});

test('deep snow slows the skier; ice is quick and hardly turns', () => {
  const across = kind => {
    const S = newCourse(1);
    S.obs = []; S.gates.forEach(g => { g.y += 5000; });
    S.patches = kind ? [{ kind, x: 50, y: 120, rx: 45, ry: 60 }] : [];
    let sawOn = false;
    for (let i = 0; i < 60 * 10; i++) { if (S.y > 100) steer(S, 90); step(S, 1 / 60); if (under(S) === kind) sawOn = true; if (S.y > 125) break; }
    return { S, sawOn };
  };
  const plain = across(null).S, deep = across('deep'), ice = across('ice');
  assert.ok(deep.sawOn && ice.sawOn);
  assert.ok(deep.S.speed < plain.speed * 0.7, 'deep snow is slow');
  assert.ok(deep.S.time > plain.time);
  assert.ok(ice.S.x < plain.x - 5, `ice turns less: ${ice.S.x} against ${plain.x}`);
  assert.ok(ice.S.time < plain.time, 'ice is quick');
});

test('a ramp carries the skier over the log; missing the ramp means hitting it', () => {
  const S = newCourse(11), r = S.ramps[0], log = S.obs.find(o => o.kind === 'log');
  assert.ok(log.y > r.y && log.y < r.y + 25 && Math.abs(log.x - r.x) < log.half);
  const run = off => {
    const T = newCourse(11), ev = [];
    T.obs = T.obs.filter(o => o.kind === 'log');
    while (T.y < log.y + 30 && !T.falls) { steer(T, T.y < r.y - 40 ? follow(T) : r.x + off); ev.push(...step(T, 1 / 60)); if (T.air > 0) { const vx = T.vx; steer(T, 5); step(T, 1 / 60); assert.equal(T.vx, vx, 'no steering in the air'); } }
    return { T, ev };
  };
  const over = run(0);
  assert.equal(over.T.falls, 0);
  assert.ok(over.ev.some(e => e.jump) && over.ev.some(e => e.land));
  const beside = run((log.x < r.x ? -1 : 1) * 7.5);
  assert.equal(beside.T.falls, 1, 'beside the ramp, into the log');
  assert.ok(!beside.ev.some(e => e.jump));
});

test('the course of the day is the same all day, changes with the day, and can be run clean', () => {
  assert.deepEqual(newDaily(20261208), newDaily(20261208));
  assert.notDeepEqual(newDaily(20261208).gates, newDaily(20261209).gates);
  assert.equal(dayOf(new Date(2026, 11, 8)), 20261208);
  const seen = new Set();
  for (let d = 20270101; d <= 20270131; d++) {
    const S = newDaily(d);
    assert.ok(S.feat.length >= 2 && S.feat.length <= 3 && S.gates.length >= 18 && S.gates.length <= 26);
    S.feat.forEach(f => seen.add(f));
    ski(S);
    assert.ok(S.ended && !S.missed && !S.falls, `${d}: ${S.missed} missed, ${S.falls} falls`);
    assert.equal(S.jumps, S.ramps.length, `${d}: every ramp taken`);
    assert.ok(valid(JSON.parse(JSON.stringify(S))));
  }
  assert.equal(seen.size, Object.keys(FEATURES).length, 'a month of days uses every new thing');
});

test('medals: the line’s own time is gold, and slower times earn less', () => {
  for (const S of [newCourse(1), newCourse(9), newCourse(12), newDaily(20261208)]) {
    const p = par(S);
    assert.ok(p > 15 && p < 60);
    assert.equal(medal(S, p), 3);
    assert.equal(medal(S, p + 2), 2);
    assert.equal(medal(S, p + 6), 1);
    assert.equal(medal(S, p + 9), 0);
    assert.equal(medal(S, null), 0);
    assert.ok(medalTime(S, 3) < medalTime(S, 2) && medalTime(S, 2) < medalTime(S, 1));
    assert.equal(medal(S, medalTime(S, 1)), 1);
  }
});

test('the ghost is found along its run, shows only when near, and knows when it reached each gate', async () => {
  const { ghostPlace, ghostShown, ghostTimeAt, GHOST_STEP, GHOST_NEAR } = await import('../js/games/slalom.js');
  const G = { time: 2, x: [], y: [] };
  for (let i = 0; i <= 20; i++) { G.x.push(50 + i); G.y.push(i * 10); }       // 10 units every GHOST_STEP
  const p = ghostPlace(G, 0.55);
  assert.ok(Math.abs(p.y - 55) < 1e-9 && Math.abs(p.x - 55.5) < 1e-9);
  assert.equal(ghostPlace(G, 2.5), null, 'nothing once it has finished');
  assert.equal(ghostPlace(null, 1), null);
  assert.equal(ghostShown(p, p.y), 1, 'full when level with the skier');
  assert.equal(ghostShown(p, p.y + GHOST_NEAR), 1, 'full at the edge of near');
  assert.equal(ghostShown(p, p.y - GHOST_NEAR - 20), 0, 'gone when far ahead');
  assert.ok(ghostShown(p, p.y + GHOST_NEAR + 4) > 0 && ghostShown(p, p.y + GHOST_NEAR + 4) < 1, 'fades between');
  assert.ok(Math.abs(ghostTimeAt(G, 125) - 12.5 * GHOST_STEP) < 1e-9);
  assert.equal(ghostTimeAt(G, 500), null);
});
