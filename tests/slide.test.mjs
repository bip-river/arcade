// Sliding blocks: the rules, the ladder of levels, and the hints.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseLevel, writeLevel, startOf, solved, grid, reach, moves, chart, solve, keyOf } from '../js/solve/slide.js';
import { LEVELS, COUNT, begin, blocksOf, fewestOf, slide, undo, hintFor, hintWords, nextUnsolved } from '../js/games/slide.js';
import { way } from '../js/core/sound.js';

// A small yard: the red block at the left of its row, one upright block in its way.
const SMALL = 'c....3';   // red at the left of the third row; an upright block of 3 at the top of the fourth column

test('a level is read and written back the same', () => {
  for (const n of [1, 2, Math.floor(COUNT / 2), COUNT]) {
    const text = LEVELS[n - 1].text, blocks = parseLevel(text);
    assert.equal(writeLevel(blocks), text);
    assert.ok(blocks[0].h && blocks[0].r === 2 && blocks[0].len === 2, 'block 0 is the red block on the third row');
  }
});

test('a block slides only along its length, as far as it is free', () => {
  const blocks = parseLevel(SMALL), pos = startOf(blocks);
  assert.deepEqual(reach(blocks, pos, 0), [0, 1], 'the red block stops at the upright block');
  assert.deepEqual(reach(blocks, pos, 1), [0, 3]);
  assert.deepEqual(moves(blocks, pos).sort(), [[0, 1], [1, 1], [1, 2], [1, 3]]);
  const S = { level: 1, pos, hist: [] };
  assert.equal(slide(S, blocks, 0, 3), false, 'not through another block');
  assert.equal(slide(S, blocks, 1, 4), false, 'not out of the yard');
  assert.deepEqual(S.pos, [0, 0]);
});

test('the long upright block clears the red row only at the bottom', () => {
  const blocks = parseLevel(SMALL), ch = chart(blocks, startOf(blocks));
  assert.equal(ch.dist.get(keyOf([0, 0])), 2);
  assert.deepEqual(solve(blocks, [0, 0], ch), [[1, 3], [0, 4]]);
  assert.ok(solved([4, 3]));
});

test('sliding the same block again is one move, and sliding it back is none', () => {
  const blocks = parseLevel(SMALL), S = { level: 1, pos: startOf(blocks), hist: [] };
  assert.ok(slide(S, blocks, 1, 1));
  assert.ok(slide(S, blocks, 1, 3));
  assert.deepEqual(S.hist, [[1, 0, 3]]);
  assert.ok(slide(S, blocks, 0, 2));
  assert.equal(S.hist.length, 2);
  assert.ok(slide(S, blocks, 0, 0));
  assert.equal(S.hist.length, 1, 'the red block went back where it was');
  assert.deepEqual(undo(S), [1, 0, 3]);
  assert.deepEqual(S.pos, [0, 0]);
  assert.equal(undo(S), null);
});

test('the ladder: no level twice, every one a legal yard, and it climbs', () => {
  assert.ok(COUNT >= 1000);
  assert.equal(new Set(LEVELS.map(l => l.text)).size, COUNT);
  let last = 0;
  for (const l of LEVELS) {
    const blocks = parseLevel(l.text), pos = startOf(blocks);
    assert.ok(grid(blocks, pos), l.text + ' has blocks that overlap');
    assert.ok(!solved(pos));
    assert.ok(blocks.every((b, i) => i === 0 || !(b.h && b.r === 2)), 'only the red block lies across the third row');
    assert.ok(l.fewest >= last);
    last = l.fewest;
  }
  assert.equal(LEVELS[0].fewest, 3);
});

// Charting every level takes a while, so a spread of them is checked: the first and
// last, and every 23rd between.
const SPREAD = [...new Set([1, 2, 3, COUNT - 1, COUNT, ...Array.from({ length: Math.floor(COUNT / 23) }, (_, k) => 5 + k * 23)])];

test('the fewest moves shown for a level is exact, and no position in it is farther from the gap', () => {
  for (const n of SPREAD) {
    const S = begin(n), blocks = blocksOf(S), ch = chart(blocks, S.pos);
    assert.ok(ch, `level ${n} charts`);
    assert.equal(ch.dist.get(keyOf(S.pos)), fewestOf(S), `level ${n}`);
    assert.equal(ch.far, fewestOf(S), `level ${n} starts at its hardest position`);
    assert.equal(ch.dist.size, ch.size, `level ${n}: every position can be solved`);
  }
});

test('following the hints solves a level in its fewest moves', () => {
  for (const n of SPREAD.filter((_, k) => k % 3 === 0)) {
    const S = begin(n), blocks = blocksOf(S), ch = chart(blocks, S.pos);
    for (let guard = 0; !solved(S.pos) && guard < 200; guard++) {
      const h = hintFor(S, blocks, ch);
      assert.equal(h.left, fewestOf(S) - S.hist.length);
      assert.ok(hintWords(S, blocks, h).length > 10);
      assert.ok(slide(S, blocks, h.move[0], h.move[1]));
    }
    assert.ok(solved(S.pos));
    assert.equal(S.hist.length, fewestOf(S), `level ${n}`);
    assert.equal(hintFor(S, blocks, ch), null);
  }
});

test('a hint says what the move is for', () => {
  const blocks = parseLevel(SMALL), ch = chart(blocks, startOf(blocks));
  const S = { level: 1, pos: startOf(blocks), hist: [] };
  let h = hintFor(S, blocks, ch);
  assert.deepEqual([h.move, h.why, h.left], [[1, 3], 'way', 2]);
  assert.equal(hintWords(S, blocks, h), 'This block is in the red block’s way. Slide it 3 squares down. 2 moves to go at best.');
  slide(S, blocks, 1, 3);
  h = hintFor(S, blocks, ch);
  assert.deepEqual([h.move, h.why], [[0, 4], 'out']);
  assert.equal(hintWords(S, blocks, h), 'The way is clear. Slide the red block out.');
  // from a worse place, a hint still leads out
  const T = { level: 1, pos: [1, 0], hist: [] };
  assert.equal(hintFor(T, blocks, ch).left, 2);
});

test('the level to open is the first one not solved yet', () => {
  assert.equal(nextUnsolved({}), 1);
  assert.equal(nextUnsolved({ 1: 3, 2: 4, 4: 9 }), 3);
  assert.equal(nextUnsolved({ 1: 3, 2: 4, 4: 9 }, 4), 5);
  assert.equal(nextUnsolved({ 2: 3 }, COUNT + 1), 1);
});

test('in a Score a slide is the tune, the red block rings, and its best reach is a landmark', () => {
  assert.deepEqual(way('shift'), ['place', {}]);
  assert.deepEqual(way('shift', { red: true }), ['place', { red: true, ring: 1 }]);
  assert.equal(way('shift', { reach: 3 })[0], 'home');
});
