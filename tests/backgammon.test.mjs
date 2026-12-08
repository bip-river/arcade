// Backgammon: the rules, and that the computer player only ever makes legal moves.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../js/games/backgammonrules.js';

const empty = () => [new Array(26).fill(0), new Array(26).fill(0)];
// A board from two lists of [point, count], each in its owner's numbering. Checkers
// not placed are counted as home already.
function board(mine, theirs) {
  const c = empty();
  [mine, theirs].forEach((list, side) => {
    let n = 0;
    for (const [p, k] of list) { c[side][p] = k; n += k; }
    c[side][0] += 15 - n;
  });
  return c;
}
const names = steps => steps.map(s => `${s.from}/${s.to}${s.hit ? '*' : ''}`).sort().join(' ');
const seeded = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

test('the start: fifteen checkers a side, 167 pips each', () => {
  const c = R.startBoard();
  for (const side of c) { assert.equal(side.reduce((a, b) => a + b), 15); assert.equal(R.pips(side), 167); }
  for (let i = 1; i <= 24; i++) assert.ok(!(c[0][i] && c[1][25 - i]), 'no point is shared');
});

test('a point with two enemy checkers is closed; one alone is hit', () => {
  const c = R.startBoard();
  // My 24 with a 5 lands on my 19, their 6 point (five checkers): closed.
  assert.ok(!R.stepsFor(c, 0, 5).some(s => s.from === 24));
  const d = board([[13, 1]], [[25 - 9, 1], [1, 1]]);
  const s = R.stepsFor(d, 0, 4).find(x => x.from === 13);
  assert.ok(s.hit);
  R.apply(d, 0, s);
  assert.equal(d[1][R.BAR], 1); assert.equal(d[1][25 - 9], 0); assert.equal(d[0][9], 1);
  R.unapply(d, 0, s);
  assert.equal(d[1][R.BAR], 0); assert.equal(d[1][25 - 9], 1); assert.equal(d[0][13], 1);
});

test('a checker on the bar must come in first, and may have no way in', () => {
  const c = board([[25, 1], [6, 2]], [[6, 2], [5, 2], [4, 2], [3, 2], [2, 2], [1, 2]]);
  assert.deepEqual(R.legalSteps(c, 0, [3, 5]), [], 'their home is shut: nothing to play');
  const d = board([[25, 1], [6, 2]], [[6, 2], [4, 2]]);
  assert.equal(names(R.legalSteps(d, 0, [6, 2])), '25/23', 'the 6 is closed, the 2 comes in');
});

test('both dice must be played when some order allows it', () => {
  // My checkers on 7 and 4; 4 then 2 is fine for either, but a 5 from 7 lands on a
  // closed point. With 4 and 3 where only one order plays both, that order is forced.
  const c = board([[10, 1]], [[25 - 7, 2], [25 - 3, 2], [20, 1]]);
  // 10 with 3 goes to 7 (closed). 10 with 4 goes to 6, then 3 goes to 3 (closed). So only the 4 plays.
  assert.equal(names(R.legalSteps(c, 0, [4, 3])), '10/6');
  const d = board([[10, 1], [20, 1]], [[25 - 6, 2], [25 - 16, 2], [25 - 13, 2], [1, 1]]);
  // 10/7 then 7/3 uses both dice (10/6 is closed). 20/17 would leave the 4 unplayable
  // (17/13 closed, 10/6 closed), so it isn't allowed.
  assert.equal(R.maxPlay(d, 0, [4, 3]), 2);
  assert.equal(names(R.legalSteps(d, 0, [4, 3])), '10/7');
});

test('when either die plays but not both, the larger must be played', () => {
  const c = board([[9, 1]], [[25 - 1, 2], [25 - 6, 0], [25 - 2, 2], [10, 1]]);
  // 9 with 5 goes to 4, then a 3 would go to 1 (closed). 9 with 3 goes to 6, then a 5 to 1 (closed).
  assert.equal(R.maxPlay(c, 0, [5, 3]), 1);
  assert.equal(names(R.legalSteps(c, 0, [5, 3])), '9/4');
});

test('bearing off: only with every checker home, and a high roll takes the farthest', () => {
  const c = board([[7, 1], [3, 2]], [[1, 2]]);
  assert.ok(!R.stepsFor(c, 0, 3).some(s => s.to === 0), 'a checker is still outside');
  const d = board([[5, 1], [3, 2]], [[1, 2]]);
  assert.equal(names(R.stepsFor(d, 0, 3)), '3/0 5/2');
  assert.equal(names(R.stepsFor(d, 0, 6)), '5/0', 'a 6 takes off the farthest checker only');
  assert.equal(names(R.stepsFor(d, 0, 4)), '5/1', 'a 4 can\'t take off the 3s while the 5 stands');
});

test('doubles play four times', () => {
  const c = R.startBoard();
  const ends = R.allTurns(c, 0, R.diceList(3, 3));
  assert.ok(ends.length > 10);
  for (const e of ends) assert.equal(e.steps.length, 4);
});

test('a win is worth 1, a gammon 2, a backgammon 3', () => {
  assert.equal(R.winValue(board([], [[3, 2]]), 0), 1);
  assert.equal(R.winValue(board([], [[3, 15]]), 0), 2);
  assert.equal(R.winValue(board([], [[3, 14], [20, 1]]), 0), 3);
  assert.equal(R.winValue(board([], [[3, 14], [25, 1]]), 0), 3);
});

test('whole games: every step is legal, counts stay right, someone wins', () => {
  const rnd = seeded(7);
  for (let g = 0; g < 60; g++) {
    const S = R.newMatch();
    R.openingRoll(S, rnd);
    assert.notEqual(S.dice[0], S.dice[1]);
    let guard = 0;
    while (S.phase !== 'over') {
      assert.ok(++guard < 3000);
      if (S.phase === 'roll') R.roll(S, rnd);
      for (;;) {
        const st = R.steps(S);
        if (!st.length) break;
        assert.ok(R.play(S, st[Math.floor(rnd() * st.length)]));
        assert.ok(R.valid(S));
      }
      R.endTurn(S);
    }
    assert.equal(S.c[S.winner][0], 15);
    assert.equal(S.score[S.winner], S.value);
  }
});

test('taking a step back restores the board and the dice', () => {
  const S = R.newMatch();
  R.openingRoll(S, seeded(3));
  const before = R.boardKey(S.c), dice = S.left.slice().sort();
  R.play(S, R.steps(S)[0]); R.play(S, R.steps(S)[0]);
  R.takeBack(S); R.takeBack(S);
  assert.equal(R.boardKey(S.c), before);
  assert.deepEqual(S.left.slice().sort(), dice);
  assert.equal(R.takeBack(S), null);
});

test('the cube: offer, take, drop, and the Crawford game', () => {
  const S = R.newMatch({ cube: true, to: 3 });
  R.openingRoll(S, seeded(1));
  while (R.steps(S).length) R.play(S, R.steps(S)[0]);
  R.endTurn(S);
  assert.ok(R.canDouble(S));
  const doubler = S.turn;
  R.offerDouble(S);
  assert.equal(R.answerDouble(S, true), 'taken');
  assert.equal(S.cube, 2); assert.equal(S.owner, 1 - doubler);
  assert.ok(!R.canDouble(S), 'only the owner may double again');
  // The owner doubles back next turn and it is dropped: the doubler wins 2.
  R.roll(S, seeded(2));
  while (R.steps(S).length) R.play(S, R.steps(S)[0]);
  R.endTurn(S);
  assert.ok(R.canDouble(S));
  const again = S.turn;
  R.offerDouble(S);
  assert.equal(R.answerDouble(S, false), 'over');
  assert.equal(S.winner, again); assert.equal(S.score[again], 2);
  assert.ok(S.crawford, 'one point from the match: the next game has no cube');
  R.newGame(S);
  R.openingRoll(S, seeded(5));
  while (R.steps(S).length) R.play(S, R.steps(S)[0]);
  R.endTurn(S);
  assert.ok(!R.canDouble(S));
});

test('a race is known once the sides have passed', () => {
  assert.ok(!R.isRace(R.startBoard()));
  assert.ok(R.isRace(board([[6, 5], [4, 5]], [[6, 5], [3, 5]])));
  assert.ok(!R.isRace(board([[20, 1], [4, 5]], [[6, 5], [3, 5]])));
});

// ---------- the screen's helpers and the computer player ----------
const { reach, progress } = await import('../js/games/backgammon.js');
const AI = await import('../js/solve/backgammon.js');
const { NET } = await import('../js/solve/backgammonnet.js');
const net = AI.unpackNet(NET);

test('a tapped checker is offered every point it can reach, with one die or both', () => {
  const S = R.newMatch();
  S.turn = 0; S.phase = 'move'; S.dice = [6, 5]; S.left = [6, 5]; S.played = [];
  const d = reach(S, 24);
  assert.deepEqual([...d.keys()].sort((a, b) => a - b), [13, 18], '24/19 is closed; 24/18 and on to 13 are open');
  assert.equal(d.get(13).length, 2);
  assert.equal(reach(S, 6).size, 0, 'from the 6 point a 5 lands on a closed point and a 6 would leave the board');
  assert.deepEqual([...reach(S, 8).keys()].sort(), [2, 3]);
  assert.equal(progress(S), 0);
});

test('the network packs to text and back', () => {
  const again = AI.unpackNet(AI.packNet(net));
  const c = R.startBoard();
  const a = AI.chances(net, c, 0), b = AI.chances(again, c, 0);
  for (let i = 0; i < 3; i++) assert.ok(Math.abs(a[i] - b[i]) < 0.01);
  assert.ok(a[0] > 0.3 && a[0] < 0.7, 'the start is close to even for the side on roll: ' + a[0]);
});

test('every level plays a legal turn, from the start and from odd spots', () => {
  const rnd = seeded(11);
  for (const level of ['easy', 'medium', 'hard']) {
    const S = R.newMatch();
    R.openingRoll(S, rnd);
    for (let t = 0; t < (level === 'hard' ? 12 : 40) && S.phase !== 'over'; t++) {
      if (S.phase === 'roll') R.roll(S, rnd);
      const legal = new Set(R.allTurns(S.c, S.turn, S.left).map(e => R.boardKey(e.board)));
      const e = AI.choose(net, S.c, S.turn, S.left, level, { rnd });
      assert.ok(legal.has(R.boardKey(e.board)), level + ' ended somewhere legal');
      for (const s of e.steps) assert.ok(R.play(S, s), level + ' step is legal');
      assert.ok(R.turnDone(S));
      R.endTurn(S);
    }
  }
});

test('Hint says what its play does', () => {
  const c = R.startBoard();
  const ends = R.allTurns(c, 0, [3, 1]);
  const point = ends.find(e => e.board[0][5] === 2);
  assert.match(AI.hintWords(c, point, 0, ends.length), /^Move the ringed checkers to the marked spots\. This makes a point in your home\.$/);
  assert.match(AI.hintWords(c, point, 0, 1), /only play/);
  const d = board([[13, 1], [6, 2]], [[25 - 9, 1], [1, 2]]);
  const hit = R.allTurns(d, 0, [4, 2]).find(e => e.steps.some(s => s.hit));
  assert.match(AI.hintWords(d, hit, 0, 5), /hits a checker/);
  assert.deepEqual(AI.joined([{ from: 13, to: 9 }, { from: 9, to: 7 }, { from: 6, to: 4 }]), [{ from: 13, to: 7 }, { from: 6, to: 4 }]);
});

test('the cube: no double at the start, a double and a pass when far ahead in a race', () => {
  const start = AI.cubeAdvice(net, R.startBoard(), 0);
  assert.ok(!start.double && start.take, JSON.stringify(start));
  // Both sides home and racing: mine nearly off, theirs spread across their home.
  const ahead = board([[1, 3]], [[6, 5], [5, 5], [4, 5]]);
  const a = AI.cubeAdvice(net, ahead, 0);
  assert.ok(a.win > 0.9 && !a.take, JSON.stringify(a));
});
