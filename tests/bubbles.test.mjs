// Bubbles: the rules, with no screen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame, newBoard, boardRules, shotPath, fire, swap, hint, hintWords, reach, outcome, group, hanging, neighbors, count, colorsLeft, room, progress, valid,
  idx, rowOf, cx, cy, rowLen, COLS, ROWS, LIMIT, WID, RH, LX, LY, MIN_ANGLE } from '../js/games/bubbles.js';
import { bubbleSvg, bubbleUrl, COLORS, NAMES, STYLE_IDS } from '../js/games/bubblesart.js';

const UP = Math.PI / 2;
// An empty field with the given bubbles: [[row, col, color], ...].
function field(list, cur = 1, next = 2) {
  const S = newGame(7);
  S.grid.fill(0);
  for (const [r, c, v] of list) S.grid[idx(r, c)] = v;
  S.cur = cur; S.next = next; S.start = Math.max(1, list.length); S.miss = 0; S.allow = 3;
  return S;
}

test('the field: rows of 8 and 7, six neighbors in the middle, fewer at the edges', () => {
  assert.equal(rowLen(0), COLS); assert.equal(rowLen(1), COLS - 1);
  assert.deepEqual(neighbors(idx(2, 3)).sort((a, b) => a - b), [idx(1, 2), idx(1, 3), idx(2, 2), idx(2, 4), idx(3, 2), idx(3, 3)]);
  assert.deepEqual(neighbors(idx(1, 3)).sort((a, b) => a - b), [idx(0, 3), idx(0, 4), idx(1, 2), idx(1, 4), idx(2, 3), idx(2, 4)]);
  assert.deepEqual(neighbors(idx(0, 0)).sort((a, b) => a - b), [idx(0, 1), idx(1, 0)]);
  assert.equal(neighbors(idx(1, 6)).includes(idx(1, 7)), false);
  // touching bubbles are two radii apart
  for (const j of neighbors(idx(4, 4))) assert.ok(Math.abs(Math.hypot(cx(j) - cx(idx(4, 4)), cy(j) - cy(idx(4, 4))) - 2) < 1e-9);
  for (let n = 1; n <= 12; n++) {
    const S = newGame(n);
    for (let r = 0; r < ROWS; r += 2) assert.ok(!S.grid[idx(r + 1, COLS - 1)], 'no bubble in the square a short row lacks');
  }
});

test('boards get harder and always start with room to play', () => {
  let last = boardRules(1);
  assert.deepEqual(last, { colors: 4, rows: 5, allow: 5 });
  for (let n = 2; n <= 30; n++) {
    const R = boardRules(n);
    assert.ok(R.colors >= last.colors && R.rows >= last.rows && R.allow <= last.allow);
    assert.ok(R.colors <= 6 && R.rows <= LIMIT - 3 && R.allow >= 2);
    last = R;
  }
  const S = newGame(3);
  assert.equal(count(S), 5 * 8 - 2);
  assert.ok(valid(S) && colorsLeft(S).includes(S.cur) && colorsLeft(S).includes(S.next));
  assert.ok(valid(JSON.parse(JSON.stringify(S))), 'a saved game is still a game');
  assert.deepEqual(newGame(3).grid, S.grid, 'the same seed sets the same board');
});

test('a shot straight up lands under what it hits, or on the ceiling', () => {
  const S = field([]);
  const p = shotPath(S, UP);
  assert.equal(rowOf(p.cell), 0);
  assert.ok(Math.abs(cx(p.cell) - LX) <= 1.01);
  assert.equal(p.bounces, 0);
  const T = field([[0, 3, 2], [0, 4, 2]]);
  const q = shotPath(T, UP);
  assert.equal(q.cell, idx(1, 3), 'it settles in the hollow between the two');
});

test('a shot bounces off a wall and stays inside the field', () => {
  const S = field([]);
  for (const a of [MIN_ANGLE, 0.5, 1, 2.2, Math.PI - MIN_ANGLE, 0, Math.PI]) {
    const p = shotPath(S, a);
    assert.ok(p.cell >= 0, 'lands somewhere at angle ' + a);
    for (const [x, y] of p.points) assert.ok(x >= 1 - 1e-6 && x <= WID - 1 + 1e-6 && y <= LY + 1e-6 && y >= 0);
  }
  const b = shotPath(S, 0.5);
  assert.ok(b.bounces >= 1 && b.points.length === b.bounces + 2);
  // mirror shots land in mirror squares
  const l = shotPath(S, Math.PI - 0.5);
  assert.ok(Math.abs(cx(l.cell) + cx(b.cell) - WID) < 1e-9 && rowOf(l.cell) === rowOf(b.cell));
});

test('every shot settles in an empty square that touches something', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const S = newGame(seed * 31);
    for (let k = 0; k <= 60; k++) {
      const p = shotPath(S, MIN_ANGLE + (Math.PI - 2 * MIN_ANGLE) * k / 60);
      assert.ok(p.cell >= 0 && !S.grid[p.cell]);
      assert.ok(rowOf(p.cell) === 0 || neighbors(p.cell).some(j => S.grid[j]));
    }
  }
});

test('three of a color pop; two do not, and cost a miss', () => {
  const S = field([[0, 3, 1], [0, 4, 1], [0, 0, 2]], 1, 2);
  const r = fire(S, UP);
  assert.equal(r.popped.length, 3);
  assert.equal(r.gain, 30); assert.equal(S.score, 30); assert.equal(S.miss, 0);
  assert.equal(count(S), 1);
  const T = field([[0, 3, 1], [0, 0, 2]], 1, 2);
  const q = fire(T, UP);
  assert.equal(q.popped.length, 0); assert.equal(T.miss, 1); assert.equal(count(T), 3);
});

test('bubbles left hanging drop, and score double', () => {
  // two reds on the ceiling hold a blue and a gold below them
  const S = field([[0, 3, 1], [0, 4, 1], [1, 3, 2], [2, 3, 3], [0, 0, 2]], 1, 2);
  assert.deepEqual(hanging(S.grid), []);
  const o = outcome(S.grid, idx(1, 4), 1);
  assert.equal(o.popped.length, 3); assert.equal(o.dropped.length, 2);
  // fire it there: aim to the right of the blue
  const spot = reach(S).find(s => s.cell === idx(1, 4));
  assert.ok(spot, 'the square beside the blue can be reached');
  const r = fire(S, spot.angle);
  assert.equal(r.cell, idx(1, 4));
  assert.equal(r.gain, 30 + 40);
  assert.equal(count(S), 1);
  assert.equal(group(S.grid, idx(0, 0)).length, 1);
});

test('misses bring the ceiling down, and a bubble at the line ends the game', () => {
  const S = field([[0, 0, 2], [0, 7, 3]], 1, 1);
  S.allow = 2;
  let r = fire(S, UP); S.cur = 1; S.next = 1;
  assert.equal(r.lowered, false); assert.equal(S.miss, 1);
  r = fire(S, 1.2); 
  assert.equal(r.lowered, true); assert.equal(S.drop, 1); assert.equal(S.miss, 0);
  assert.equal(cy(0, S.drop), 1 + RH);
  const p = shotPath(S, UP);
  assert.ok(p.points.at(-1)[1] >= RH + 1 - 1e-9 || S.grid.some(Boolean), 'the ceiling is lower for the next shot');
  // a column of bubbles down to the last row before the line: one more miss ends it
  const T = field(Array.from({ length: LIMIT }, (x, r) => [r, 3, r % 2 ? 2 : 3]), 4, 4);
  T.grid[idx(0, 0)] = 4;
  assert.equal(room(T), 0);
  T.allow = 1;
  const end = fire(T, 0.9);
  assert.ok(end.lowered && end.over && T.over && T.ended);
  assert.equal(fire(T, UP), null);
});

test('clearing the field ends the board with 100 more, and the next board is set', () => {
  const S = field([[0, 3, 1], [0, 4, 1]], 1, 2);
  const r = fire(S, UP);
  assert.ok(r.cleared && S.ended && !S.over);
  assert.equal(S.score, 130); assert.equal(S.cleared, 1);
  assert.equal(progress(S), 1 / 5);
  newBoard(S);
  assert.equal(S.board, 2); assert.ok(!S.ended && count(S) > 30 && S.drop === 0 && S.miss === 0);
  assert.equal(S.score, 130);
});

test('the launcher only gives colors still in the field', () => {
  for (let seed = 1; seed <= 5; seed++) {
    const S = newGame(seed * 97);
    for (let k = 0; k < 200 && !S.ended; k++) {
      const h = hint(S);
      if (h.why === 'swap') { assert.ok(swap(S)); continue; }
      const r = fire(S, h.angle);
      if (!r.cleared) { const left = colorsLeft(S); assert.ok(left.includes(S.cur) && left.includes(S.next)); }
    }
  }
});

test('swap trades the two bubbles, unless they are the same', () => {
  const S = field([[0, 0, 1], [0, 1, 2]], 1, 2);
  assert.ok(swap(S)); assert.equal(S.cur, 2); assert.equal(S.next, 1);
  S.next = 2;
  assert.equal(swap(S), false);
});

test('hint: the pop that drops the most, a swap when only the other color pops, else a useful miss', () => {
  // reds on the ceiling hold a tail; a pair of blues sits apart
  const S = field([[0, 3, 1], [0, 4, 1], [1, 3, 3], [2, 3, 3], [0, 0, 2], [0, 1, 2]], 1, 2);
  let h = hint(S);
  assert.equal(h.why, 'drop'); assert.equal(h.popped, 3); assert.equal(h.dropped, 2);
  assert.match(hintWords(S, h, NAMES), /pop 3\. 2 more drop with them\./);
  const r = fire(S, h.angle);
  assert.equal(r.popped.length, 3); assert.equal(r.dropped.length, 2);
  // gold in the launcher pops nothing; the blue waiting does
  const T = field([[0, 0, 2], [0, 1, 2], [0, 6, 3]], 3, 2);
  h = hint(T);
  assert.equal(h.why, 'swap');
  assert.match(hintWords(T, h, NAMES), /gold bubble pops nothing from here\. Swap to the blue one\./);
  // nothing pops with either: go beside its own color
  const U = field([[0, 0, 2], [0, 6, 3]], 3, 3);
  h = hint(U);
  assert.equal(h.why, 'pair');
  assert.ok(neighbors(h.cell).includes(idx(0, 6)));
  assert.match(hintWords(U, h, NAMES), /beside another gold one/);
  // no bubble of its color anywhere near: high and out of the way
  const V = field([[0, 0, 2]], 3, 3);
  h = hint(V);
  assert.equal(h.why, 'park'); assert.equal(rowOf(h.cell), 0);
  assert.equal(hint({ ...V, ended: true }), null);
});

test('a player who follows the hint clears boards, and what the hint promises happens', () => {
  const S = newGame(2026);
  let shots = 0;
  while (S.cleared < 2 && !S.over && shots < 300) {
    const h = hint(S);
    if (h.why === 'swap') { swap(S); continue; }
    const r = fire(S, h.angle);
    shots++;
    assert.equal(r.cell, h.cell);
    if (h.why === 'pop' || h.why === 'drop') { assert.equal(r.popped.length, h.popped); assert.equal(r.dropped.length, h.dropped); }
    if (r.cleared && S.cleared < 2) newBoard(S);
  }
  assert.equal(S.cleared, 2, 'two boards cleared');
});

test('every color is drawn in every look, each with its own mark', () => {
  assert.equal(COLORS.length, 7); assert.equal(NAMES[2], 'blue');
  for (const st of STYLE_IDS) {
    const seen = new Set();
    for (let n = 1; n <= 6; n++) {
      const s = bubbleSvg(n, st);
      assert.ok(s.includes('<circle') && !s.includes('NaN') && !s.includes('undefined'), `${st} ${n}`);
      seen.add(s);
    }
    assert.equal(seen.size, 6);
  }
  assert.equal(bubbleSvg(0), '');
  assert.match(bubbleUrl(1, 'glass'), /^url\("data:image\/svg\+xml,/);
});
