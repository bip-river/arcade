// Bell drops (a music toy): bars, marbles, notes, the band and the ideas.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { mem.set(k, String(v)); }, removeItem: k => { mem.delete(k); } };

const B = await import('../js/games/belldrops.js');

test('a shorter bar rings higher, and every note is in the mood', () => {
  for (let d = 1; d < B.DEGREES; d++) {
    assert.ok(B.barLen(d) < B.barLen(d - 1));
    for (const m of B.MOOD_IDS) assert.ok(B.pitchOf(d, m) > B.pitchOf(d - 1, m));
  }
  for (let d = 0; d < B.DEGREES; d++) assert.equal(B.degreeFor(B.barLen(d)), d);
  const b = B.laid(100, 100, 190, 100);
  assert.equal(Math.round(Math.hypot(b.x2 - b.x1, b.y2 - b.y1)), Math.round(B.barLen(b.d)));
  for (const m of B.MOOD_IDS) for (let d = 0; d < B.DEGREES; d++) assert.ok(B.MOODS[m].scale.includes((B.pitchOf(d, m) - 62 + 120) % 12));
});

test('the first machine rings its bells in a cascade, and marbles leave the room', () => {
  const world = { bars: B.machineBars(B.MACHINES[0]), balls: [] };
  const rang = [];
  let t = 0, rnd = 0.5;
  for (let i = 0; i < 6 * 60; i++) {
    if (i % 50 === 0) world.balls.push(B.drop(200, () => rnd));
    B.step(world, 1 / 60, 560, k => rang.push(k), t);
    t += 1 / 60;
  }
  assert.ok(new Set(rang).size >= 3, `rang ${[...new Set(rang)]}`);
  // with no more drops, every marble rolls off the bars and out of the room
  for (let i = 0; i < 15 * 60; i++) { B.step(world, 1 / 60, 560, () => {}, t); t += 1 / 60; }
  assert.equal(world.balls.length, 0);
});

test('the band follows the bells, and rests when none ring', () => {
  assert.deepEqual(B.bandAt([], 0, 'wistful'), []);
  const out = B.bandAt([7, 3, 5], 0, 'wistful');
  assert.equal(out[0].midi, B.pitchOf(3, 'wistful', 38));
  assert.equal(out.filter(o => o.part === 'pad').length, 2);
  assert.equal(B.bandAt([3], 1, 'wistful').length, 1);
});

test('ideas: a falling tune, and machines saved and read back', () => {
  assert.ok(B.falling([7, 5, 2]));
  assert.ok(!B.falling([7, 5, 6, 8]));
  assert.ok(B.IDEAS.length >= 5 && B.IDEAS.every(i => i.text && typeof i.met === 'function'));
  const bars = B.machineBars(B.MACHINES[1]), m = B.machine(bars, 200, 'celtic', 'walk', 'x');
  assert.ok(B.validMachine(m));
  const back = B.barsOf(JSON.parse(JSON.stringify(m)));
  assert.equal(back.length, bars.length);
  assert.ok(Math.abs(back[0].x1 - bars[0].x1) < 0.1);
  assert.ok(!B.validMachine({ v: 1, bars: [[1, 2]], mood: 'bright', speed: 'walk', spout: 3 }));
});

test('a struck bell bar starts and ends quietly (no click)', () => {
  const s = B.bellBar(440, 0.7, 1, 8000);
  assert.ok(Math.abs(s[s.length - 1]) < 0.01);
  assert.ok(Math.max(...s.slice(0, 4000).map(Math.abs)) > 0.1);
});
