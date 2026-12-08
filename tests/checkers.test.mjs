// Checkers: the rules and the computer player, with no screen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame, moves, play, clone, choose, rate, canJump, count, evaluate, lastOf, keyOf, playable, DARK, LIGHT, QUIET_LIMIT } from '../js/solve/checkers.js';
import { boardSvg, pieceSvg, LOOKS } from '../js/games/checkersart.js';
import { mulberry32 } from '../js/core/util.js';

// A position from eight rows of text: d D dark man and king, l L light, . empty.
function set(rows, turn = DARK, forced = true) {
  const b = rows.flatMap(r => r.split(' ').map(x => ({ '.': 0, d: 1, D: 2, l: -1, L: -2 })[x]));
  assert.equal(b.length, 64);
  const S = { b, turn, forced, quiet: 0, ply: 10, seen: {}, over: null };
  S.seen[keyOf(S)] = 1;
  return S;
}
const at = (r, c) => r * 8 + c;
const find = (S, from, to) => moves(S).find(m => m.from === from && lastOf(m) === to);

test('the start: twelve a side on dark squares, dark to move with seven moves', () => {
  const S = newGame();
  assert.deepEqual(count(S.b), { dark: 12, light: 12, darkKings: 0, lightKings: 0 });
  S.b.forEach((p, i) => { if (p) assert.ok(playable(i)); });
  assert.equal(S.b[at(7, 0)], DARK);
  assert.equal(S.turn, DARK);
  assert.equal(moves(S).length, 7);
  assert.equal(evaluate(S.b), 0);
});

test('men move forward only; kings both ways', () => {
  const S = set([
    '. . . . . . . .', '. . . . . . . .', '. . . . . . . .', '. . d . . . . .',
    '. . . . . D . .', '. . . . . . . .', '. . . . . . . .', '. . . . . . . l'], DARK);
  const ms = moves(S);
  assert.equal(ms.filter(m => m.from === at(3, 2)).length, 2);
  assert.ok(ms.filter(m => m.from === at(3, 2)).every(m => lastOf(m) < at(3, 0)));
  assert.equal(ms.filter(m => m.from === at(4, 5)).length, 4);
});

test('a jump must be taken, and runs on to its end', () => {
  const S = set([
    '. . . . . . . .', '. . l . . . . .', '. . . . . . . .', '. . l . . . . .',
    '. d . . . . . d', '. . . . . . . .', '. . . . . . . .', '. . . . . . . .'], DARK);
  assert.ok(canJump(S));
  const ms = moves(S);
  assert.equal(ms.length, 1);
  assert.deepEqual(ms[0].path, [at(2, 3), at(0, 1)]);
  assert.deepEqual(ms[0].caps, [at(3, 2), at(1, 2)]);
  assert.ok(ms[0].crown);
  play(S, ms[0]);
  assert.equal(S.b[at(0, 1)], 2);
  assert.equal(count(S.b).light, 0);
  assert.deepEqual(S.over, { winner: DARK, why: 'taken' });
});

test('with jumps optional, a player may step instead, or stop part way', () => {
  const rows = [
    '. . . . . . . .', '. . l . . . . .', '. . . . . . . .', '. . l . . . . .',
    '. d . . . . . d', '. . . . . . . .', '. . . . . . . .', '. . . . . . . l'];
  const S = set(rows, DARK, false);
  const ms = moves(S);
  assert.ok(find(S, at(4, 1), at(3, 0)), 'a plain step is allowed');
  assert.ok(ms.some(m => m.from === at(4, 1) && m.path.length === 1 && m.caps.length === 1), 'may stop after one jump');
  assert.ok(ms.some(m => m.caps.length === 2));
});

test('a man crowned in the middle of a jump stops there', () => {
  const S = set([
    '. . . . . . . .', '. . l . l . . .', '. d . . . . . .', '. . . . . . . .',
    '. . . . . . . .', '. . . . . . . .', '. . . . . . . .', 'l . . . . . . .'], DARK);
  const ms = moves(S);
  assert.equal(ms.length, 1);
  assert.deepEqual(ms[0].path, [at(0, 3)]);
  assert.ok(ms[0].crown);
});

test('a king can jump in a ring back to where it began, taking each piece once', () => {
  const S = set([
    '. . . . . . . .', '. . . . . . . .', '. l . l . . . .', '. . . . . . . .',
    '. l . l . . . .', '. . D . . . . .', '. . . . . . . .', '. . . . . . . l'], DARK);
  const ring = moves(S).filter(m => m.caps.length === 4);
  assert.equal(ring.length, 2, 'once round each way');
  for (const m of ring) { assert.equal(lastOf(m), at(5, 2)); assert.equal(new Set(m.caps).size, 4); }
  for (const m of moves(S)) assert.equal(new Set(m.caps).size, m.caps.length);
});

test('a player with no move loses', () => {
  const S = set([
    '. . . . . . . .', '. . . . . . . .', '. . . . . . . .', '. . . . . . . .',
    '. . . . . . . .', '. . . . . . d .', '. . . . . d . l', '. . . . . . d .'], DARK);
  play(S, find(S, at(5, 6), at(4, 5)));
  assert.deepEqual(S.over, { winner: DARK, why: 'blocked' });
});

test('draws: forty quiet moves a side, or the same position three times', () => {
  const rows = [
    '. L . . . . . .', '. . . . . . . .', '. . . . . . . .', '. . . . . . . .',
    '. . . . . . . .', '. . . . . . . .', '. . . . . . . .', '. . . . . . D .'];
  const S = set(rows, DARK);
  const hop = (from, to) => play(S, find(S, from, to));
  hop(at(7, 6), at(6, 5)); hop(at(0, 1), at(1, 2)); hop(at(6, 5), at(7, 6)); hop(at(1, 2), at(0, 1));
  assert.equal(S.over, null);
  hop(at(7, 6), at(6, 5)); hop(at(0, 1), at(1, 2)); hop(at(6, 5), at(7, 6)); hop(at(1, 2), at(0, 1));
  assert.deepEqual(S.over, { winner: 0, why: 'repeat' });
  const T = set(rows, DARK);
  T.quiet = QUIET_LIMIT - 1;
  play(T, moves(T)[0]);
  assert.deepEqual(T.over, { winner: 0, why: 'quiet' });
});

test('every game played out ends, and never breaks a rule on the way', () => {
  const rnd = mulberry32(11);
  for (let g = 0; g < 60; g++) {
    const S = newGame({ forced: g % 2 === 0 });
    let n = count(S.b);
    while (!S.over) {
      const ms = moves(S);
      if (S.forced && ms.some(m => m.caps.length)) assert.ok(ms.every(m => m.caps.length));
      const m = ms[Math.floor(rnd() * ms.length)];
      const before = clone(S);
      play(S, m);
      const now = count(S.b);
      assert.equal(now.dark + now.light, n.dark + n.light - m.caps.length);
      assert.equal(before.b[m.from] !== 0 && S.b[m.from] === 0 || lastOf(m) === m.from, true);
      n = now;
      assert.ok(S.ply < 2000);
    }
    assert.ok([DARK, LIGHT, 0].includes(S.over.winner));
  }
});

test('the computer takes a win in one and sees a two-for-one', () => {
  const S = set([
    '. . . . . . . .', '. . . . . . . .', '. . . . . . . .', '. . . . . . . .',
    '. . . l . . . .', '. . d . . . d .', '. . . . . . . .', '. . . . . . . .'], DARK);
  for (const level of ['easy', 'medium', 'hard']) assert.equal(choose(S, level).move.caps.length, 1);
  // Dark gives up one man to take two: 5,4 steps up, light must take it, and the man
  // behind takes both light men.
  const T = set([
    '. . . . . . . l', '. . . . . . . .', '. . . . . . . .', '. . l . l . . .',
    '. . . . . . . .', '. . d . d . . .', '. . . . . d . .', '. . . . . . d .'], DARK);
  for (const level of ['medium', 'hard']) {
    const best = choose(T, level, { ms: 300, rnd: () => 0.5 });
    assert.equal(best.move.from, at(5, 4), level);
    assert.equal(lastOf(best.move), at(4, 3), level);
  }
});

test('levels: each one beats the one below it', () => {
  const rnd = mulberry32(3);
  const match = (a, b, n) => {
    let score = 0;
    for (let i = 0; i < n; i++) {
      const S = newGame();
      const dark = i % 2 ? b : a, light = i % 2 ? a : b;
      while (!S.over) play(S, choose(S, S.turn === DARK ? dark : light, { rnd, ms: 40 }).move);
      score += (i % 2 ? -1 : 1) * S.over.winner;
    }
    return score;
  };
  assert.ok(match('medium', 'easy', 6) >= 4);
  assert.ok(match('hard', 'medium', 4) >= 2);
});

test('rate lists every move, best first', () => {
  const S = newGame();
  const r = rate(S, 3);
  assert.equal(r.length, 7);
  for (let i = 1; i < r.length; i++) assert.ok(r[i - 1].score >= r[i].score);
});

test('every look draws the board and both kinds of king', () => {
  const S = newGame();
  for (const look of Object.keys(LOOKS)) {
    assert.ok(boardSvg(S.b, { look, marks: { from: 40, to: [33] } }).length > 2000);
    for (const king of [false, 'stack', 'crown']) assert.ok(pieceSvg({ side: 1, king, look }).includes('circle'));
  }
});
