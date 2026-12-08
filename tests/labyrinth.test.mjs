// Labyrinth's rules: the boards made from their numbers, and a run on one.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeBoard, boardRules, passable, newRun, tick, follow, progress, boardSvg, BALL, HOLE, WALL, BACK } from '../js/games/labyrinth.js';
import { clear } from '../js/core/marble.js';

const DT = 1 / 60;
const BOARDS = Array.from({ length: 40 }, (_, i) => i + 1);

test('a board is the same every time it is made', () => {
  for (const n of [1, 7, 23]) assert.deepEqual(makeBoard(n), makeBoard(n));
  assert.notDeepEqual(makeBoard(4).walls, makeBoard(5).walls);
});

test('the ladder tightens: more squares and more holes', () => {
  assert.deepEqual([boardRules(1).cols, boardRules(5).cols, boardRules(20).cols], [5, 6, 7]);
  const holes = n => makeBoard(n).holes.length - 1;
  assert.ok(holes(1) >= 1 && holes(1) <= 2, 'board 1 is gentle: ' + holes(1));
  assert.ok(holes(8) > holes(1) && holes(25) > holes(8), `${holes(1)}, ${holes(8)}, ${holes(25)}`);
  assert.equal(makeBoard(2).holes.filter(h => h.tucked != null).length, 0, 'no hole on the way before board 4');
  assert.ok(makeBoard(20).holes.some(h => h.tucked != null));
});

test('every board has a start with room, a cup, holes inside it, and a way through', () => {
  for (const n of BOARDS) {
    const B = makeBoard(n);
    assert.ok(clear({ walls: B.walls, holes: B.holes }, B.start[0], B.start[1], BALL + 2), `board ${n}: the start is clear`);
    assert.ok(B.cup.goal && B.holes.includes(B.cup));
    for (const h of B.holes) {
      assert.ok(h.x - h.r > 0 && h.x + h.r < B.width && h.y - h.r > 0 && h.y + h.r < B.height, `board ${n}: a hole is inside`);
      assert.ok(clear({ walls: B.walls }, h.x, h.y, h.r - 0.5), `board ${n}: no hole under a wall`);
    }
    for (let a = 0; a < B.holes.length; a++) for (let b = a + 1; b < B.holes.length; b++) {
      assert.ok(Math.hypot(B.holes[a].x - B.holes[b].x, B.holes[a].y - B.holes[b].y) > HOLE * 2, `board ${n}: holes apart`);
    }
    assert.ok(passable(B), `board ${n}: there is a way with room`);
    assert.ok(B.way.length >= 6, `board ${n}: the way is a real trip (${B.way.length})`);
    assert.equal(B.route.length, B.way.length);
  }
});

test('a board with its way blocked is known to be', () => {
  const B = makeBoard(3);
  B.holes.push({ x: B.route[2][0], y: B.route[2][1], r: 30 });
  B.holes.push({ x: B.route[3][0], y: B.route[3][1], r: 30 });
  // with holes that wide over the way, and over any way around on most boards
  const blocked = !passable(B);
  B.holes.push({ x: B.cup.x - 20, y: B.cup.y, r: 26 }, { x: B.cup.x, y: B.cup.y - 20, r: 26 });
  assert.ok(blocked || !passable(B));
});

test('following the drawn route finishes every board without a fall', () => {
  for (const n of BOARDS) {
    const R = newRun(n), mem = { k: 1 };
    let steps = 0;
    while (!R.done && steps < 60 * 90) { const [x, y] = follow(R, mem); tick(R, x, y, DT); steps++; }
    assert.ok(R.done, `board ${n}: reached the cup (got to ${R.reached} of ${R.B.way.length - 1}, ${R.falls} falls)`);
    assert.equal(R.falls, 0, `board ${n}: no falls`);
    assert.equal(progress(R), 1);
  }
});

test('a run: steps along the way are told once, a hole sends the marble back, the clock runs on', () => {
  const R = newRun(6);
  const trap = R.B.holes.find(h => !h.goal);
  const seen = [];
  const mem = { k: 1 };
  for (let i = 0; i < 240; i++) { const [x, y] = follow(R, mem); seen.push(...tick(R, x, y, DT)); }
  const ks = seen.filter(e => e.type === 'step').map(e => e.k);
  assert.ok(ks.length >= 1);
  assert.deepEqual(ks, [...ks].sort((a, b) => a - b), 'each farther than the last');
  const reached = R.reached, before = R.time;
  // put the marble over a hole
  R.ball.x = trap.x; R.ball.y = trap.y; R.ball.vx = R.ball.vy = 0;
  const ev = tick(R, 0, 0, DT);
  assert.deepEqual(ev.map(e => e.type), ['fall']);
  assert.equal(R.falls, 1);
  let back = [];
  for (let i = 0; i < Math.ceil(BACK * 60) + 2; i++) back.push(...tick(R, 0, 0, DT));
  assert.deepEqual(back.map(e => e.type), ['back']);
  assert.deepEqual([R.ball.x, R.ball.y], R.B.start);
  assert.equal(R.ball.fell, null);
  assert.ok(R.time > before + BACK, 'the clock kept running');
  assert.equal(R.reached, reached, 'ground already covered is not told again');
  assert.ok(progress(R) > 0 && progress(R) < 1);
});

test('a hard knock is told, with how hard', () => {
  const R = newRun(1);
  let knocks = [];
  for (let i = 0; i < 120; i++) knocks.push(...tick(R, -1, 0, DT).filter(e => e.type === 'knock'));
  assert.ok(knocks.length >= 1 && knocks.every(k => k.speed > 0 && k.speed <= 1));
});

test('the cup ends the run', () => {
  const R = newRun(2);
  R.ball.x = R.B.cup.x; R.ball.y = R.B.cup.y;
  assert.deepEqual(tick(R, 0, 0, DT).map(e => e.type), ['done']);
  const t = R.time;
  assert.deepEqual(tick(R, 1, 1, DT), []);
  assert.equal(R.time, t, 'and stops the clock');
});

test('the picture has every wall, hole and the route', () => {
  const B = makeBoard(9), svg = boardSvg(B);
  assert.equal((svg.floor.match(/class="lb-hole"/g) || []).length, B.holes.length - 1);
  assert.equal((svg.walls.match(/M/g) || []).length, B.walls.length * 2);
  assert.ok(svg.route.includes('lb-route') && svg.floor.includes('lb-flag'));
  assert.ok(WALL > 0);
});
