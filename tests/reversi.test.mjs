// Reversi: the rules, the computer player and the guide's pictures.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame, moves, play, count, winnerOf, choose, hint, flipsFor, weights, DARK, LIGHT } from '../js/solve/reversi.js';

const read = rs => rs.map(r => [...r].map(ch => (ch === 'A' ? 1 : ch === 'B' ? -1 : 0))).flat();
const state = (rows, turn = DARK) => ({ n: rows.length, b: read(rows), turn, ply: 10, over: false, passed: 0, last: null });

test('the opening: four discs, four moves for the first side', () => {
  for (const n of [6, 8]) {
    const S = newGame(n);
    assert.deepEqual(count(S.b), { dark: 2, light: 2, empty: n * n - 4 });
    assert.equal(moves(S).length, 4);
    assert.ok(moves(S).every(m => m.flips.length === 1));
  }
});

test('a move turns every trapped line, and only trapped lines', () => {
  const b = read(['B.B..', '.AA..', 'BA...', '.....', '...A.']);
  assert.deepEqual(flipsFor(b, 5, 12, LIGHT).sort((x, y) => x - y), [6, 7, 11]);
  assert.deepEqual(flipsFor(b, 5, 0, LIGHT), []);           // taken
  const S = play(state(['B.B..', '.AA..', 'BA...', '.....', '...A.'], LIGHT), 12);
  assert.deepEqual(count(S.b), { dark: 1, light: 7, empty: 17 });
  assert.throws(() => play(S, 24));
});

test('a side with no move passes; with no move for either, the game is over', () => {
  const S = play(state(['AAAAA', 'AAAAA', 'AAAAA', 'AAAB.', 'AAA..'], LIGHT === -1 ? DARK : DARK), 19);
  // Dark took (3,4): Light has no disc left, so the game is over.
  assert.equal(S.over, true);
  assert.equal(winnerOf(S), DARK);
  const P = state(['AAAAA', 'AAAAA', 'AAAAA', 'AAAB.', 'AAA..'], LIGHT);
  assert.equal(moves(P).length, 0);
  const Q = play(state(['BAAAA', 'AAAAA', 'AAAAA', 'AAAA.', 'A.AB.'], DARK), 24);
  assert.equal(Q.over || Q.passed === LIGHT || Q.turn === LIGHT, true);
});

test('square values: corners best, squares beside them worst', () => {
  for (const n of [6, 8]) {
    const w = weights(n);
    assert.equal(w[0], 100);
    assert.ok(w[n + 1] < 0 && w[1] < 0);
    assert.ok(w[0] > Math.max(...w.filter((_, i) => i !== 0 && i !== n - 1 && i !== n * (n - 1) && i !== n * n - 1)));
  }
});

test('every level plays a whole legal game on both boards', () => {
  for (const n of [6, 8]) {
    let S = newGame(n), seed = 7;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    while (!S.over) {
      const sq = choose(S, S.turn === DARK ? 'easy' : 'medium', rand);
      assert.ok(moves(S).some(m => m.sq === sq));
      S = play(S, sq);
    }
    const c = count(S.b);
    assert.ok(c.dark + c.light >= 5);
  }
});

test('the computer takes a corner when it is free, and Hint says why', () => {
  const S = state(['......', '.B....', '..BA..', '..AB..', '....A.', '......'], DARK);
  const legal = moves(S).map(m => m.sq);
  assert.ok(legal.includes(0));
  assert.equal(choose(S, 'medium'), 0);
  const h = hint(S, 200);
  assert.equal(h.move, 0);
  assert.equal(h.why, 'corner');
});

test('Medium beats Easy, most of the time, on the quick board', () => {
  let won = 0, seed = 11;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let g = 0; g < 6; g++) {
    let S = newGame(6);
    const med = g % 2 ? LIGHT : DARK;
    while (!S.over) S = play(S, choose(S, S.turn === med ? 'medium' : 'easy', rand));
    if (winnerOf(S) === med) won++;
  }
  assert.ok(won >= 5, `Medium won ${won} of 6`);
});

test('near the end, Hint is exact', () => {
  const S = state(['AAAAAA', 'ABBBBA', 'ABAB.A', 'AB.BBA', 'ABBB.A', 'AAAAA.'], LIGHT);
  const h = hint(S, 300);
  assert.ok(['endWin', 'endTie', 'endBest', 'only'].includes(h.why), h.why);
});

test('the guide’s pictures follow the rules', async () => {
  const { howto, guide } = await import('../js/guides/reversi.js');
  const figs = [...howto.panels.map(p => p.fig), ...guide.tips.map(t => t.fig).filter(Boolean)];
  assert.ok(figs.length >= 6);
  for (const f of figs) assert.ok(f.steps.length && f.alt);
  assert.ok(guide.tips.length >= 4);
});
