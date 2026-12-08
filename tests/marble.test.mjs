// The shared marble: rolling, walls and holes (js/core/marble.js), and turning the
// phone's angles into a lean (js/core/motion.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { marble, place, stepMarble, wall, box, rect, clear, FEEL } from '../js/core/marble.js';
import { lean, downOf } from '../js/core/motion.js';

const DT = 1 / 60;
const run = (ball, world, ax, ay, secs) => {
  const all = [];
  for (let i = 0; i < Math.round(secs * 60); i++) all.push(...stepMarble(ball, world, ax, ay, DT));
  return all;
};
const open = () => ({ walls: box(0, 0, 300, 400, 4), holes: [] });

test('a ball on a level board stays put, and a rolling one comes to rest', () => {
  const b = marble(150, 200);
  run(b, open(), 0, 0, 2);
  assert.deepEqual([b.x, b.y, b.vx, b.vy], [150, 200, 0, 0]);
  b.vx = 120;
  run(b, open(), 0, 0, 6);
  assert.equal(b.vx, 0);
  assert.ok(b.x > 160 && b.x < 292, 'it rolled some way and stopped: ' + b.x);
});

test('a lean rolls the ball that way, faster for a steeper lean', () => {
  const a = marble(50, 200), b = marble(50, 200);
  run(a, open(), 0.3, 0, 0.4);
  run(b, open(), 1, 0, 0.4);
  assert.ok(a.x > 50 && b.x > a.x);
  assert.equal(a.y, 200);
  const c = marble(150, 50);
  run(c, open(), 0, 1, 0.3);
  assert.ok(c.y > 50 && c.x === 150);
  assert.ok(c.rx > 0, 'it turns as it rolls');
});

test('a lean longer than full counts as full', () => {
  const a = marble(50, 50), b = marble(50, 50);
  run(a, open(), 1, 0, 0.2);
  run(b, open(), 5, 0, 0.2);
  assert.equal(a.x, b.x);
});

test('the ball stays inside the box and reports the wall it hits', () => {
  const b = marble(150, 200);
  const ev = run(b, open(), 1, 0.4, 3);
  assert.ok(b.x <= 300 - b.r + 1e-6 && b.y <= 400 - b.r + 1e-6);
  const hits = ev.filter(e => e.type === 'hit');
  assert.ok(hits.length >= 2);
  assert.ok(hits[0].speed > 100 && hits[0].nx < 0, 'first the right wall, pushing back to the left');
  // pressed into the corner, it is at rest there and says no more
  assert.equal(run(b, open(), 1, 0.4, 1).length, 0);
});

test('a fast ball does not pass through a thin wall', () => {
  for (const speed of [400, 1500, 4000, 9000]) {
    const w = { walls: [wall(150, 0, 150, 400, 2)], holes: [] };
    const b = marble(20, 200, 6);
    b.vx = speed;
    run(b, w, 0, 0, 0.5);
    assert.ok(b.x < 150, `at ${speed} it stayed on its side (x ${b.x})`);
  }
});

test('a bounce gives back part of the speed; a slow touch gives none', () => {
  const w = { walls: [wall(100, 0, 100, 400, 4)], holes: [], drag: 0, grip: 0 };
  const b = marble(60, 200);
  b.vx = 300;
  const ev = run(b, w, 0, 0, 0.3);
  assert.equal(ev.length, 1);
  assert.ok(Math.abs(b.vx + 300 * FEEL.bounce) < 1e-6, 'came back at bounce times the speed: ' + b.vx);
  const c = marble(89, 200);
  c.vx = 20;
  run(c, w, 0, 0, 0.3);
  assert.equal(c.vx, 0);
});

test('the ball slides along a wall and around the end of one', () => {
  const w = { walls: [...box(0, 0, 300, 400, 4), wall(0, 200, 200, 200, 4)], holes: [] };
  const b = marble(40, 150);
  run(b, w, 0.5, 1, 4);
  assert.ok(b.y > 380, 'down the wall, off its end and on to the bottom: ' + b.x + ',' + b.y);
});

test('a slanted wall turns the ball', () => {
  const w = { walls: [wall(0, 300, 300, 400, 4)], holes: [] };
  const b = marble(60, 200);
  run(b, w, 0, 1, 1.2);
  assert.ok(b.x > 120, 'pulled down, it ran along the slope to the right: ' + b.x);
});

test('a ball over a hole drops, stops, and can be put back', () => {
  const hole = { x: 150, y: 300, r: 11, id: 'h1' };
  const w = { walls: box(0, 0, 300, 400, 4), holes: [hole] };
  const b = marble(150, 100);
  const ev = run(b, w, 0, 0.6, 3);
  assert.deepEqual(ev.filter(e => e.type === 'hole').map(e => e.hole.id), ['h1']);
  assert.equal(b.fell, hole);
  const at = [b.x, b.y];
  assert.equal(run(b, w, 1, 0, 0.5).length, 0);
  assert.deepEqual([b.x, b.y], at, 'a fallen ball does not move');
  place(b, 30, 30);
  assert.equal(b.fell, null);
  run(b, w, 1, 0, 0.2);
  assert.ok(b.x > 30);
});

test('a ball passing clear of a hole is left alone; one hanging over the edge is drawn in', () => {
  const w = { walls: [], holes: [{ x: 150, y: 200, r: 11 }] };
  const far = marble(50, 200 + 11 + 8 + 4);
  run(far, w, 0.4, 0, 2);
  assert.equal(far.fell, null);
  assert.ok(Math.abs(far.y - 223) < 1e-9, 'and not pulled off its line');
  const near = marble(150 + 13, 200);           // center just outside the edge, at rest
  run(near, w, 0, 0, 2);
  assert.ok(near.fell, 'it tips in');
});

test('rect() is a solid block and clear() knows free ground', () => {
  const w = { walls: [...box(0, 0, 300, 400, 4), ...rect(100, 100, 80, 40)], holes: [{ x: 250, y: 350, r: 11 }] };
  const b = marble(140, 30);
  run(b, w, 0, 1, 2);
  assert.ok(b.y <= 100 - b.r + 1e-6, 'it rests on top of the block');
  assert.ok(clear(w, 30, 30, 8));
  assert.ok(!clear(w, 140, 120, 8), 'inside the block');
  assert.ok(!clear(w, 3, 200, 8), 'against the edge');
  assert.ok(!clear(w, 250, 340, 8), 'over the hole');
});

test('the same input gives the same result', () => {
  const go = () => {
    const w = { walls: [...box(0, 0, 300, 400, 4), wall(60, 120, 240, 160, 4), ...rect(100, 250, 60, 30)], holes: [] };
    const b = marble(30, 30);
    for (let i = 0; i < 600; i++) stepMarble(b, w, Math.sin(i / 37), Math.cos(i / 53), DT);
    return [b.x, b.y, b.vx, b.vy];
  };
  assert.deepEqual(go(), go());
});

// ----- the phone's angles as a lean -----

const near = (a, b, why) => assert.ok(Math.abs(a - b) < 1e-9, `${why}: ${a} vs ${b}`);

test('down, as the phone sees it', () => {
  assert.deepEqual(downOf({ side: 0, front: 0 }), [0, 0, 1]);
  assert.ok(downOf({ side: 20, front: 0 })[0] > 0, 'right edge down: down is to the right');
  assert.ok(downOf({ side: 0, front: 20 })[1] > 0, 'top edge up: down is toward the bottom');
});

test('lean from flat: right is +x, top raised is +y, full at fullAt', () => {
  const o = { fullAt: 20, dead: 0 };
  let v = lean({ side: 20, front: 0 }, undefined, o);
  near(v.x, 1, 'full right'); near(v.y, 0, 'no y');
  v = lean({ side: 0, front: -10 }, undefined, o);
  near(v.x, 0, 'no x'); near(v.y, -Math.sin(10 * Math.PI / 180) / Math.sin(20 * Math.PI / 180), 'half back');
  v = lean({ side: 60, front: 0 }, undefined, o);
  near(Math.hypot(v.x, v.y), 1, 'never more than full');
});

test('lean is measured from the level the player set, the same both ways', () => {
  const level = { side: 0, front: 40 }, o = { fullAt: 20, dead: 0 };
  const rest = lean(level, level, o);
  near(rest.x, 0, 'level x'); near(rest.y, 0, 'level y');
  const fwd = lean({ side: 0, front: 50 }, level, o), back = lean({ side: 0, front: 30 }, level, o);
  near(fwd.y, -back.y, '10 degrees either way is the same lean');
  assert.ok(fwd.y > 0);
  const right = lean({ side: 10, front: 40 }, level, o);
  assert.ok(right.x > 0.3 && Math.abs(right.y) < 0.05, 'side to side still reads as x: ' + JSON.stringify(right));
});

test('a small wobble around level is level', () => {
  assert.deepEqual(lean({ side: 0.6, front: -0.5 }, undefined, { dead: 1 }), { x: 0, y: 0 });
  const v = lean({ side: 3, front: 0 }, undefined, { dead: 1, fullAt: 20 });
  assert.ok(v.x > 0 && v.x < 0.15);
});

test('a turned screen has its lean turned back', () => {
  const o = { fullAt: 20, dead: 0 };
  const v = lean({ side: 20, front: 0 }, undefined, { ...o, turned: 90 });
  near(v.x, 0, 'x'); near(v.y, -1, 'the phone\'s right edge is the top of a screen turned 90');
  const u = lean({ side: 20, front: 0 }, undefined, { ...o, turned: 180 });
  near(u.x, -1, 'upside down');
});
