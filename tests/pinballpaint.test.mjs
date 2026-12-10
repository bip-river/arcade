// Orrery's painting: the ball carries the pigment of what it struck, the log of a whole
// chart stays small, and the rose and the plate's name come from how it was played.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as P from '../js/games/pinballrules.js';
import { Painter, emptyLog, validLog, strokePoints, petalsOf, pigmentUse, suggestName, pigment, PAINT, PIGMENTS } from '../js/games/pinballpaint.js';
import { LEGS } from '../js/games/pinballsky.js';

const DT = 1 / 60 * P.FEEL.speed;
// A robot plays a chart (balls given back as needed) while a painter watches, as the game does.
function paintChart(n, seed, secs = 240) {
  const S = P.newGame(seed, n), Pn = new Painter(emptyLog());
  for (let i = 0; i < secs * 60; i++) {
    if (S.wait) P.launch(S, 0.4 + P.rand(S) * 0.5);
    const out = P.tick(S, DT, P.autoKeys(S));
    for (const b of S.balls) Pn.ball(b);
    for (const e of out) {
      if (e.type === 'bumper') Pn.strike('abc'[e.i], 0.5, 0.6);
      else if (e.type === 'sling') Pn.strike('s', 0.2, 1.5);
      else if (e.type === 'target') Pn.strike('t', 0.8, 1.1);
      else if (e.type === 'climb') Pn.strike('r', 0.7, 0.3);
      else if (e.type === 'loop') Pn.strike('o', 0.1, 0.5);
      else if (e.type === 'star') Pn.star(null);
      else if (e.type === 'constellation') Pn.figure();
    }
    if (out.some(e => e.type === 'chart')) break;
    if (S.over) { S.over = false; S.ball = 1; P.newBall(S); }
  }
  Pn.endAll();
  return { S, log: Pn.log };
}

test('whatever lights the ball gives it a pigment', () => {
  const S = P.newGame(5);
  P.launch(S, 0.6);
  assert.equal(S.balls[0].pig, 'o', 'the plunger');
  const seen = new Set();
  for (let i = 0; i < 60 * 90 && !S.over; i++) { if (S.wait) P.launch(S, 0.6); P.tick(S, DT, P.autoKeys(S)); for (const b of S.balls) if (b.charge > 0.4) { assert.ok(b.pig && 'abcstro'.includes(b.pig), 'a glowing ball has a pigment: ' + b.pig); seen.add(b.pig); } }
  assert.ok(seen.size >= 3, 'several pigments in a game: ' + [...seen]);
});

test('a chart painted by a robot: strokes, a rose and a log that stays small', () => {
  for (const [n, seed] of [[1, 11], [3, 12], [6, 13]]) {
    const { log } = paintChart(n, seed);
    assert.ok(validLog(log));
    assert.ok(log.s.length > 20, `chart ${n}: strokes ${log.s.length}`);
    assert.ok(log.q.length > 60, `chart ${n}: strikes and stars ${log.q.length}`);
    let pts = 0;
    for (const s of log.s) {
      assert.ok('abcstro'.includes(s[0]));
      const p = strokePoints(s); pts += p.length;
      assert.ok(p.length >= 3);
      for (const [x, y, w] of p) { assert.ok(x >= 0 && x < P.LANE && y > 0 && y < 2.1, `in the field: ${x},${y}`); assert.ok(w >= 0 && w <= 1); }
      // one load of pigment reaches only so far
      let len = 0; for (let i = 1; i < p.length; i++) len += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
      assert.ok(len < PAINT.reach + 0.05, 'a stroke runs dry: ' + len.toFixed(2));
    }
    assert.ok(pts <= PAINT.maxPoints && log.d.length / 5 <= PAINT.maxDrops && log.q.length <= PAINT.maxSeq);
    assert.ok(JSON.stringify(log).length < 40000, 'kept small: ' + JSON.stringify(log).length);
  }
});

test('the rose and the name come from how the chart was played', () => {
  const L = emptyLog();
  for (let i = 0; i < 30; i++) L.q += 'a';
  for (let i = 0; i < 10; i++) L.q += 'c';
  assert.equal(petalsOf(L), 2, 'Saturn most: a heart');
  for (let i = 0; i < 40; i++) L.q += 'c';
  assert.equal(petalsOf(L), 4, 'Mars most');
  L.q += 'rrrroooo';
  assert.equal(petalsOf(L), 8, 'ramps and orbits add petals');
  for (let i = 0; i < 40; i++) L.q += 'r';
  assert.ok(petalsOf(L) <= 9);
  const C = P.chartOf(1);
  assert.equal(pigmentUse(L)[0][0], 'c');
  assert.equal(suggestName(L, C), `Rose of Seven in ${pigment('c', C)[1]}`, 'the rose’s shape in its main color');

});

test('every planet on every leg has a pigment of its own', () => {
  for (const leg of LEGS) {
    const looks = leg.planets.map(p => p.look);
    for (const l of looks) assert.ok(PIGMENTS[l], 'pigment for ' + l);
    assert.equal(new Set(looks.map(l => PIGMENTS[l][0])).size, 3, leg.name + ': three different colors');
  }
});

test('a damaged log is replaced, not painted', () => {
  assert.ok(!validLog(null) && !validLog({ v: 1 }) && !validLog({ v: 1, s: 'x', d: '', q: '' }));
  assert.deepEqual(new Painter({ junk: true }).log, emptyLog());
});
