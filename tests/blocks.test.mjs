// Blocks: the rules, with no screen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame, tick, slide, turn, lower, drop, keep, landing, squares, fits, hint, hintWords, measure, progress, valid, speed,
  SHAPES, COLS, ROWS, QUEUE, REST, CLEAR_TIME, LEVEL_ROWS, ROW_POINTS, MOVES_AT_REST } from '../js/games/blocks.js';
import { blockSvg, STYLES, WELL } from '../js/games/blocksart.js';
import { STEP } from '../js/core/realtime.js';

const at = (x, y) => y * COLS + x;
// A game with an empty well and a chosen falling shape.
function bare(name, queue = ['two', 'two', 'two']) {
  const S = newGame(5);
  const id = n => SHAPES.findIndex(s => s.name === n);
  S.grid.fill(0);
  S.queue = queue.map(id);
  const p = id(name);
  S.cur = { p, o: 0, x: Math.floor((COLS - SHAPES[p].turns[0].w) / 2), y: 0, f: 0, rest: 0, moves: 0 };
  return S;
}
const run = (S, seconds) => { const out = []; for (let t = 0; t < seconds; t += STEP) out.push(...tick(S, STEP)); return out; };
const fillRow = (S, y, gapX = -1) => { for (let x = 0; x < COLS; x++) if (x !== gapX) S.grid[at(x, y)] = 1; };

test('ten shapes of two, three and four squares, each with its distinct turns', () => {
  assert.equal(SHAPES.length, 10);
  assert.deepEqual(SHAPES.map(s => s.turns[0].cells.length), [2, 3, 3, 4, 4, 4, 4, 4, 4, 4]);
  assert.deepEqual(SHAPES.map(s => s.turns.length), [2, 2, 4, 2, 1, 4, 2, 2, 4, 4]);
  for (const s of SHAPES) for (const t of s.turns) {
    assert.equal(t.cells.length, s.turns[0].cells.length);
    assert.ok(t.cells.every(([x, y]) => x >= 0 && y >= 0 && x < t.w && y < t.h));
    assert.ok(s.fam >= 0 && s.fam < 8);
  }
});

test('every face draws in every look', () => {
  for (const style of Object.keys(STYLES)) {
    assert.ok(WELL[style]);
    for (let k = 0; k < 8; k++) assert.ok(blockSvg(k, style).length > 80);
  }
});

test('a new game is the same for the same seed, and shapes vary', () => {
  const a = newGame(42), b = newGame(42);
  assert.deepEqual(a, b);
  assert.ok(valid(a));
  assert.equal(a.queue.length, QUEUE);
  const seen = new Set(), S = newGame(9);
  let streak = 0, last = -1;
  for (let i = 0; i < 400; i++) {
    const p = S.cur.p; seen.add(p);
    streak = p === last ? streak + 1 : 1; last = p;
    assert.ok(streak <= 2, 'never the same shape three times running');
    S.grid.fill(0);
    drop(S);
  }
  assert.equal(seen.size, 10);
});

test('a shape falls at the level’s speed, rests, and is set down', () => {
  const S = bare('square');
  run(S, 1);
  assert.ok(S.cur.y >= 0 && S.cur.y <= 1, 'about a row in the first second');
  const ev = run(S, 20);
  const set = ev.find(e => e.set);
  assert.ok(ev.some(e => e.landed) && set);
  assert.deepEqual(set.set.map(q => q[1]).sort(), [ROWS - 2, ROWS - 2, ROWS - 1, ROWS - 1]);
  assert.equal(S.pieces, 1);
  assert.ok(speed(8) > speed(1) && speed(99) <= 14);
});

test('slides stop at the walls and at the stack; turns nudge off a wall', () => {
  const S = bare('four');
  let n = 0;
  while (slide(S, -1)) n++;
  assert.equal(S.cur.x, 0);
  assert.equal(n, Math.floor((COLS - 4) / 2));
  assert.ok(!slide(S, -1));
  while (slide(S, 1));
  assert.equal(S.cur.x, COLS - 4);
  // upright at the right wall, then turned flat again: it is nudged back inside
  lower(S, 3);
  assert.ok(turn(S));
  while (slide(S, 1));
  assert.equal(S.cur.x, COLS - 1);
  assert.ok(turn(S));
  assert.ok(squares(S).every(([x]) => x >= 0 && x < COLS));
  const sq = bare('square');
  assert.ok(!turn(sq), 'the square has one turn');
  S.grid[at(3, 8)] = 1;
  const T = bare('two');
  T.grid[at(T.cur.x - 1, 0)] = 1;
  assert.ok(!slide(T, -1));
});

test('drop sets the shape where the outline shows and scores the rows it fell', () => {
  const S = bare('tee');
  const y = landing(S);
  assert.equal(y, ROWS - 2);
  const ev = drop(S);
  assert.equal(ev[0].n, 0);
  assert.equal(S.score, y);
  assert.equal(S.grid.filter(Boolean).length, 4);
  assert.ok(S.cur && S.cur.y === 0, 'the next shape has come in');
});

test('a full row clears after a moment, and what is above comes down', () => {
  const S = bare('two');
  fillRow(S, ROWS - 1, 4);
  S.grid[at(0, ROWS - 2)] = 3;
  S.cur.x = 4;
  assert.ok(turn(S));
  S.cur.x = 4;
  const ev = drop(S);
  assert.equal(ev[0].n, 1);
  assert.deepEqual(ev[0].rows, [ROWS - 1]);
  assert.ok(S.clearing && !S.cur);
  assert.equal(S.rows, 1);
  assert.ok(S.score >= ROW_POINTS[1]);
  assert.deepEqual(run(S, CLEAR_TIME + 0.05).filter(e => e.cleared), [{ cleared: 1 }]);
  assert.equal(S.grid[at(0, ROWS - 1)], 3, 'the square above came down');
  assert.equal(S.grid[at(4, ROWS - 1)], SHAPES[0].fam + 1, 'so did the top of the shape');
  assert.equal(S.grid.filter(Boolean).length, 2);
  assert.ok(S.cur);
});

test('four rows at once score most, and eight rows make a level', () => {
  const S = bare('four');
  for (let y = ROWS - 4; y < ROWS; y++) fillRow(S, y, 0);
  turn(S);
  while (slide(S, -1));
  const before = S.score, fell = landing(S) - S.cur.y;
  const ev = drop(S);
  assert.equal(ev[0].n, 4);
  assert.equal(S.score - before - fell, ROW_POINTS[4]);
  assert.equal(S.most, 4);
  run(S, 0.5);
  assert.equal(S.grid.filter(Boolean).length, 0);
  const L = bare('four');
  L.rows = LEVEL_ROWS - 1;
  fillRow(L, ROWS - 1, 0); fillRow(L, ROWS - 2, 0); fillRow(L, ROWS - 3, 0); fillRow(L, ROWS - 4, 0);
  turn(L); while (slide(L, -1));
  assert.equal(drop(L)[0].level, 2);
  assert.equal(L.level, 2);
});

test('a resting shape can still slide, a limited number of times', () => {
  const S = bare('two');
  lower(S, ROWS);
  run(S, REST * 0.8);
  assert.ok(S.cur && S.pieces === 0);
  slide(S, 1);
  run(S, REST * 0.8);
  assert.equal(S.pieces, 0, 'the slide gave it longer');
  run(S, REST);
  assert.equal(S.pieces, 1);
  const T = bare('two');
  lower(T, ROWS);
  for (let i = 0; i < MOVES_AT_REST * 3 && T.pieces === 0; i++) { run(T, REST * 0.6); slide(T, i % 2 ? 1 : -1); }
  assert.equal(T.pieces, 1, 'but not for ever');
});

test('Keep sets a shape aside, once for each shape', () => {
  const S = bare('four', ['tee', 'two', 'two']);
  assert.ok(keep(S));
  assert.equal(SHAPES[S.kept].name, 'four');
  assert.equal(SHAPES[S.cur.p].name, 'tee');
  assert.ok(!keep(S), 'not twice');
  drop(S);
  assert.ok(keep(S));
  assert.equal(SHAPES[S.cur.p].name, 'four');
  assert.equal(SHAPES[S.kept].name, 'two');
});

test('the game ends when a shape has no room to come in', () => {
  const S = bare('square');
  for (let y = 1; y < ROWS; y++) fillRow(S, y, y % 2 ? 0 : COLS - 1);
  const ev = drop(S);
  assert.ok(ev.some(e => e.over));
  assert.ok(S.over);
  assert.deepEqual(tick(S, STEP), []);
  assert.ok(!slide(S, 1) && !turn(S) && !keep(S));
});

test('Hint finds the row, the flat place, and says which', () => {
  const S = bare('two');
  fillRow(S, ROWS - 1, 4);
  const h = hint(S);
  assert.equal(h.why, 'rows');
  assert.ok(h.cells.some(([x, y]) => x === 4 && y === ROWS - 1));
  assert.match(hintWords(h), /completes a row/);
  const F = bare('square');
  const f = hint(F);
  assert.equal(f.why, 'flush');
  assert.ok(f.cells.every(([, y]) => y >= ROWS - 2));
  assert.match(hintWords(f), /flat/);
  // a step shape on a flat floor can't sit flat, but need not cover a gap... it must: one
  const Z = bare('step');
  const z = hint(Z);
  assert.ok(['low', 'least'].includes(z.why));
  assert.ok(hintWords(z).length > 10);
  assert.equal(measure(F.grid).gaps, 0);
});

test('a player who only follows Hint clears many rows', () => {
  let total = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const S = newGame(seed);
    for (let n = 0; n < 400 && !S.over; n++) {
      if (S.clearing) { tick(S, CLEAR_TIME + STEP); continue; }
      const h = hint(S);
      assert.ok(h);
      S.cur.o = h.o; S.cur.x = h.x;
      assert.ok(fits(S, S.cur.p, h.o, h.x, S.cur.y));
      assert.equal(landing(S), h.y, 'the hint is where the shape lands');
      drop(S);
    }
    total += S.rows;
    assert.ok(valid(S) || S.over);
  }
  assert.ok(total / 6 > 60, 'average rows: ' + total / 6);
});

test('progress for the music runs from 0 to 1 over the first five levels', () => {
  const S = newGame(1);
  assert.equal(progress(S), 0);
  S.rows = LEVEL_ROWS * 5; assert.equal(progress(S), 1);
  S.rows = 999; assert.equal(progress(S), 1);
});
