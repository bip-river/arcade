// Walls: the rules, with no screen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cutPanes, hintWords, newGame, newBoard, startWall, tick, fence, tryWall, hint, clone, valid, boardRules, solidAt, fencedPart, progress, at, COLS, ROWS, DT, R, TARGET } from '../js/games/walls.js';

const run = (S, secs) => { const out = []; for (let n = 0; n < secs / DT; n++) out.push(...tick(S)); return out; };
// One ball, placed and aimed by hand.
function one(x, y, vx, vy) {
  const S = newGame(5);
  S.balls = [{ x, y, vx, vy }];
  return S;
}

test('a new game is fair, and boards get harder', () => {
  for (let seed = 1; seed < 100; seed++) {
    const S = newGame(seed);
    assert.ok(valid(S));
    assert.equal(S.balls.length, 2);
    assert.equal(S.lives, 3);
    for (const b of S.balls) assert.ok(Math.abs(b.vx) > 1 && Math.abs(b.vy) > 1, 'no ball runs nearly straight');
  }
  assert.ok(boardRules(5).balls > boardRules(1).balls && boardRules(5).speed > boardRules(1).speed);
  assert.ok(boardRules(99).balls <= 9 && boardRules(99).speed <= 11);
});

test('balls stay in the field and keep their speed', () => {
  const S = newGame(3);
  for (let i = 0; i < 4; i++) { newBoard(S); }
  const speeds = S.balls.map(b => Math.hypot(b.vx, b.vy));
  const ev = run(S, 60);
  assert.ok(ev.some(e => e.bounce != null));
  S.balls.forEach((b, i) => {
    assert.ok(b.x >= R - 1e-9 && b.x <= COLS - R + 1e-9 && b.y >= R - 1e-9 && b.y <= ROWS - R + 1e-9);
    assert.ok(Math.abs(Math.hypot(b.vx, b.vy) - speeds[i]) < 1e-9);
  });
});

test('a wall that reaches both sides fences off the part with no ball', () => {
  const S = one(3, 3, 0.5, 0.25);
  assert.ok(startWall(S, 10, 15, 'h'));
  assert.equal(startWall(S, 4, 20, 'v'), false, 'one wall at a time');
  const ev = run(S, 2);
  const built = ev.filter(e => e.built != null);
  assert.equal(built.length, 2);
  assert.equal(S.wall, null);
  assert.equal(S.lives, 3);
  for (let c = 0; c < COLS; c++) assert.ok(solidAt(S, c, 15));
  assert.ok(solidAt(S, 5, 25), 'below the wall is fenced');
  assert.ok(!solidAt(S, 5, 5), 'the ball keeps its part');
  assert.equal(S.solid, COLS * (ROWS - 15));
  assert.equal(S.grid.filter(Boolean).length, S.solid);
  assert.equal(S.score, S.solid);
  assert.ok(!S.done);
  // A second wall, up and down beside the ball, takes it past three quarters.
  S.balls[0] = { x: 2, y: 2, vx: 0.25, vy: 0.5 };
  assert.ok(startWall(S, 5, 7, 'v'));
  const ev2 = run(S, 2);
  assert.ok(ev2.some(e => e.cleared === 1));
  assert.ok(S.done && fencedPart(S) >= TARGET);
  assert.equal(tick(S).length, 0, 'nothing moves once the board is cleared');
  assert.equal(startWall(S, 2, 2, 'h'), false);
  newBoard(S);
  assert.equal(S.board, 2);
  assert.equal(S.balls.length, 3);
  assert.equal(S.lives, 4, 'a life more than the balls');
  assert.equal(S.solid, 0);
});

test('a ball breaks the end it hits; the other end still builds', () => {
  // The ball heads straight down onto the right-hand end.
  const S = one(16.5, 10, 0, 9);
  startWall(S, 10, 15, 'h');
  const ev = run(S, 2);
  assert.deepEqual(ev.filter(e => e.broke != null).map(e => e.broke), [1]);
  assert.equal(S.lives, 2);
  assert.ok(S.balls[0].vy < 0, 'it bounces back');
  for (let c = 0; c <= 10; c++) assert.ok(solidAt(S, c, 15), 'left end and the touched square are wall');
  for (let c = 11; c < COLS; c++) assert.ok(!solidAt(S, c, 15), 'right end is gone');
  assert.equal(S.solid, 11, 'nothing is fenced: the field is still one part');
});

test('the last life ends the game', () => {
  const S = one(10.5, 10, 0, 9);
  S.lives = 1;
  startWall(S, 10, 15, 'h');
  const ev = run(S, 2);
  assert.ok(ev.some(e => e.lost));
  assert.ok(S.ended);
  assert.equal(startWall(S, 3, 3, 'v'), false);
});

test('walls cannot start on wall, and stop at walls already built', () => {
  const S = one(3, 3, 0.5, 0.25);
  startWall(S, 10, 15, 'h'); run(S, 2);
  assert.equal(startWall(S, 10, 15, 'v'), false);
  assert.equal(startWall(S, 10, 20, 'v'), false, 'fenced ground is closed too');
  assert.equal(startWall(S, -1, 3, 'v'), false);
  assert.ok(startWall(S, 12, 7, 'v'));
  run(S, 2);
  for (let r = 0; r < 15; r++) assert.ok(solidAt(S, 12, r));
});

test('fence leaves alone any part a ball is in', () => {
  const S = newGame(9);
  for (let r = 0; r < ROWS; r++) S.grid[at(11, r)] = 1;
  S.solid = ROWS;
  S.balls = [{ x: 3, y: 3, vx: 5, vy: 5 }, { x: 18, y: 20, vx: 5, vy: 5 }];
  assert.equal(fence(S), 0);
  S.balls.pop();
  assert.equal(fence(S), 10 * ROWS);
});

test('the rules are exact, so a wall can be tried out first', () => {
  const S = newGame(21);
  run(S, 1.5);
  const T = clone(S);
  const h = hint(S);
  assert.deepEqual(S, T, 'hint changes nothing');
  assert.ok(h && h.gain > 0 && h.broke === 0);
  const again = tryWall(S, h.c, h.r, h.dir);
  assert.deepEqual(again, h);
  const before = S.solid;
  startWall(S, h.c, h.r, h.dir);
  const ev = run(S, 6);
  assert.ok(!ev.some(e => e.broke != null));
  assert.equal(S.solid - before, h.gain);
});

test('hint finds a safe wall on most moments of a real game, quickly', () => {
  let found = 0, ms = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const S = newGame(seed);
    newBoard(S); newBoard(S);
    run(S, seed * 0.37);
    const t = performance.now();
    if (hint(S)) found++;
    ms = Math.max(ms, performance.now() - t);
  }
  assert.ok(found >= 15, `found ${found} of 20`);
  assert.ok(ms < 1500, `slowest hint ${ms} ms`);
});

test('progress climbs with the part fenced and the boards cleared', () => {
  const S = one(3, 3, 0.5, 0.25);
  assert.equal(progress(S), 0);
  startWall(S, 10, 15, 'h'); run(S, 2);
  const p = progress(S);
  assert.ok(p > 0.1 && p < 0.2);
  S.cleared = 7;
  assert.equal(progress(S), 1);
});

test('fenced squares are cut into panes that cover each square once', () => {
  const S = one(3, 3, 0.5, 0.25);
  startWall(S, 10, 15, 'h');
  const ev = run(S, 2).filter(e => e.built != null && e.cells.length);
  assert.equal(ev.length, 1);
  assert.equal(ev[0].dir, 'h');
  const panes = cutPanes(ev[0].cells);
  const seen = new Set();
  for (const [c, r, w, h, k] of panes) {
    assert.ok(k >= 0 && k < 6 && w >= 1 && h >= 1);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = at(c + x, r + y); assert.ok(!seen.has(i)); seen.add(i); }
  }
  assert.deepEqual([...seen].sort((a, b) => a - b), ev[0].cells.slice().sort((a, b) => a - b));
  assert.match(hintWords({ dir: 'h', gain: 300 }), /across.*45%/);
  assert.match(hintWords(null), /No wall is safe/);
});
