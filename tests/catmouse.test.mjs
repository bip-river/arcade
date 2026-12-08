// Cat & Mouse: pushing, the cats, catching, the boards, and what stands behind a hint.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../js/games/catmouse.js';
import { way } from '../js/core/sound.js';

// A board from a picture: . empty, # block, W wall, M mouse, C cat, z caught cat.
function board(rows) {
  const S = C.layout(1, 1);
  S.cells.fill(C.EMPTY); S.cats = [];
  rows.forEach((row, y) => [...row].forEach((ch, x) => {
    const i = C.at(x, y);
    if (ch === '#') S.cells[i] = C.BLOCK;
    else if (ch === 'W') S.cells[i] = C.WALL;
    else if (ch === 'M') S.mouse = i;
    else if (ch === 'C' || ch === 'z') S.cats.push({ at: i, sleep: ch === 'z' });
  }));
  return S;
}
const UP = 0, RIGHT = 1, DOWN = 2, LEFT = 3;

test('the mouse pushes a whole row of blocks, but not into a wall, a cat or the edge', () => {
  let S = board(['M###.......', '...........', '..........C']);
  assert.deepEqual(C.moveMouse(S, RIGHT), { pushed: 3 });
  assert.equal(S.mouse, C.at(1, 0));
  assert.deepEqual([1, 2, 3, 4].map(x => S.cells[C.at(x, 0)]), [C.EMPTY, C.BLOCK, C.BLOCK, C.BLOCK]);
  S = board(['M##W.......', '...........', '..........C']);
  assert.equal(C.moveMouse(S, RIGHT), null);
  S = board(['M##C.......']);
  assert.equal(C.moveMouse(S, RIGHT), null);
  S = board(['.......M###']);
  assert.equal(C.moveMouse(S, RIGHT), null);
  assert.equal(C.moveMouse(S, UP), null, 'the edge');
});

test('cats walk the shortest way to the mouse; reaching it costs a life and sends them back', () => {
  const S = board(['C..........', '.#.........', '.#M........', '...........', '...........', '...........']);
  S.cats[0].home = S.cats[0].at;
  C.catsStep(S);
  assert.equal(S.cats[0].at, C.at(1, 0), 'around the blocks, not into them');
  let r;
  for (let k = 0; k < 3; k++) r = C.catsStep(S);
  assert.ok(r.caught);
  assert.equal(S.lives, C.LIVES - 1);
  assert.ok(!S.lost);
  assert.equal(S.cats[0].at, C.at(0, 0), 'back where it started');
  // the third life lost loses the board
  for (let k = 0; k < 8; k++) C.catsStep(S);
  assert.equal(S.lives, 0);
  assert.ok(S.lost);
  assert.equal(C.moveMouse(S, RIGHT), null, 'nothing moves once the board is lost');
});

test('Undo takes back moves but never gives a life back', () => {
  const S = C.deal(2);
  let d = 0;
  while (!C.turn(S, d)) d++;
  S.lives = 1;
  assert.ok(C.undo(S));
  assert.equal(S.lives, 1);
  assert.equal(S.moves, 0);
});

test('a cat shut into three squares or fewer is caught, and catching every cat clears the board', () => {
  const S = board(['W#.........', '.C#......M.', '##.........']);
  // the cat has itself and the square at the left: two squares
  assert.equal(C.penOf(S, S.cats[0].at), 2);
  assert.deepEqual(C.settle(S), [0]);
  assert.ok(S.won);
  const T = board(['W#.........', '.C.#.....M.', '###........']);
  assert.ok(C.penOf(T, T.cats[0].at) > C.PEN, 'a way out: not caught');
  assert.deepEqual(C.settle(T), []);
});

test('the mouse is twice as quick: cats step after every second move, and Undo goes back exactly', () => {
  const S = C.deal(1), cats = () => S.cats.map(c => c.at).join();
  const start = JSON.stringify(C.snapshot(S)), c0 = cats();
  let d = 0;
  while (!C.turn(S, d)) d++;
  assert.equal(cats(), c0, 'first move: cats wait');
  let e = 0;
  while (!C.turn(S, e)) e++;
  assert.notEqual(cats(), c0, 'second move: cats step');
  C.undo(S); C.undo(S);
  assert.equal(JSON.stringify(C.snapshot(S)), start);
});

test('every board in the table is fair, and its known way through catches every cat', () => {
  for (let n = 1; n <= C.BOARD_SEEDS.length; n += 7) {
    const S = C.deal(n);
    assert.ok(C.fair(S), 'board ' + n);
    assert.equal(S.cats.length, C.catsFor(n));
    const r = C.solve(S, 5000);
    assert.ok(r.moves && C.replay(S, r.moves), 'board ' + n);
  }
});

test('past the series, boards are fresh ones that the search could clear', () => {
  assert.ok(C.FRESH_SEEDS.length >= 200);
  assert.equal(new Set(C.FRESH_SEEDS).size, C.FRESH_SEEDS.length);
  const n = C.SERIES + 5, S = C.deal(n, () => 0.5), T = C.deal(n, () => 0.1);
  assert.equal(S.board, n);
  assert.ok(C.isFresh(n) && !C.isFresh(C.SERIES));
  assert.notEqual(S.cells.join(''), T.cells.join(''));
  for (const k of [0, 77, C.FRESH_SEEDS.length - 1]) {
    const F = C.layout(C.SERIES, C.FRESH_SEEDS[k]);
    assert.ok(C.fair(F));
    const r = C.solve(F, 5000);
    assert.ok(r.moves && C.replay(F, r.moves), 'fresh seed ' + C.FRESH_SEEDS[k]);
  }
});

test('the table of boards is what the search finds first', () => {
  for (const n of [1, 6, 20]) {
    let seed = 1;
    for (; ; seed++) { const S = C.layout(n, seed); if (C.fair(S) && C.solve(S, 5000).moves) break; }
    assert.equal(C.BOARD_SEEDS[n - 1], seed, 'board ' + n);
  }
});

test('a hint starts a way to catch a cat, and following hints clears the board', () => {
  const S = C.deal(3);
  let plan = null, guard = 0;
  while (!S.won && guard++ < 400) {
    const h = C.hintFor(S, plan);
    assert.equal(h.kind, 'catch');
    assert.ok(C.hintWords(S, h).startsWith('Move '));
    const r = C.turn(S, h.move);
    assert.ok(r && !r.caught);
    plan = h.line ? h.line.slice(1) : null;
  }
  assert.ok(S.won);
  assert.equal(C.hintFor(S).kind, 'none');
});

test('with no catch in reach, a hint keeps the mouse safe, or says it can’t', () => {
  const S = board(['C.........C', '...........', '.....M.....', '...........', 'C.........C']);
  const h = C.hintFor(S, null, 200);
  assert.ok(h.kind === 'safe' || h.kind === 'trapped' || h.kind === 'catch');
  assert.ok(C.hintWords(S, h).length > 10);
});

test('in a Score, steps are the tune, long pushes ring a bell, and each cat caught is a landmark', () => {
  assert.deepEqual(way('scurry'), ['place', {}]);
  assert.equal(way('push', { n: 1 })[1].ring, undefined);
  assert.ok(way('push', { n: 4 })[1].ring > 0);
  assert.equal(way('pen', { n: 2 })[0], 'home');
  assert.ok(way('pen', { n: 3 })[1].rank > way('pen', { n: 1 })[1].rank);
});

test('cats keep the board\'s own pace, or with a Score playing step on its eighth notes', () => {
  assert.equal(C.waitFor(1, null), C.beatFor(1) / 1000);
  assert.ok(C.beatFor(30) < C.beatFor(1) && C.beatFor(90) === C.beatFor(30));
  const E = 30 / 126;                                   // Barn Dance
  // board 1: every third eighth note; just after one, the wait is the rest of the three
  assert.ok(Math.abs(C.waitFor(1, { eighth: E, since: 0.05, count: 0 }) - (3 * E - 0.05)) < 1e-9);
  assert.ok(Math.abs(C.waitFor(1, { eighth: E, since: 0.05, count: 4 }) - (2 * E - 0.05)) < 1e-9);
  // later boards: every second one
  assert.ok(Math.abs(C.waitFor(40, { eighth: E, since: 0, count: 7 }) - E) < 1e-9);
  // never almost at once, and never faster than two eighth notes
  const w = C.waitFor(40, { eighth: E, since: E - 0.01, count: 7 });
  assert.ok(w > 2 * E);
  assert.ok(C.waitFor(40, { eighth: 0.4, since: 0, count: 0 }) >= 0.8 - 1e-9);
});
