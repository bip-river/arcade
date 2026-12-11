// Chimes: the rules, with no screen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame, newWall, serve, tick, movePaddle, landing, left, progress, valid, clone, wallRules, height, hintWords, speedOf, padOf,
  EXTRAS, RAMP, RAMP_MAX, WIDE, SLOW, WALLS, W, H, COLS, ROWS, R, PY, PAD, TOP, BH, BW, idx } from '../js/games/chimes.js';

const run = (S, secs) => { const out = []; for (let n = 0; n < secs * 60; n++) out.push(...tick(S)); return out; };
// A paddle that follows the ball, as a careful player would.
function play(S, secs, follow = true) {
  const out = [];
  for (let n = 0; n < secs * 60 && !S.over && !S.ended; n++) {
    if (follow) movePaddle(S, S.bx + 0.4 * Math.sin(n / 37));
    if (!S.served) serve(S);
    out.push(...tick(S));
  }
  return out;
}

test('every drawn wall fits the field and is mirrored', () => {
  for (const w of WALLS) {
    assert.equal(w.length, ROWS);
    for (const row of w) { assert.equal(row.length, COLS); assert.equal(row, [...row].reverse().join('')); }
  }
  const S = newGame(3);
  for (let n = 0; n < 20; n++) {
    newWall(S);
    assert.ok(left(S) >= 16, `wall ${S.wall} has bars`);
    assert.ok(valid(S));
  }
  assert.ok(wallRules(20).speed > wallRules(1).speed && wallRules(99).speed <= 19);
  assert.ok(TOP + ROWS * BH < PY - 8, 'room between the wall and the paddle');
  assert.equal(COLS * BW, W);
});

test('a new game rests the ball on the paddle until served', () => {
  const S = newGame(7);
  assert.equal(S.served, false);
  assert.deepEqual(run(S, 1), []);
  movePaddle(S, 3);
  assert.equal(S.bx, 3, 'the resting ball rides with the paddle');
  movePaddle(S, -9);
  assert.equal(S.px, PAD, 'the paddle stays in the field');
  assert.ok(serve(S));
  assert.ok(S.vy < 0, 'served upward');
  assert.equal(serve(S), false, 'once');
});

test('the ball stays in the field, keeps the speed it should have, and never flies flat', () => {
  const S = newGame(11);
  serve(S);
  for (let n = 0; n < 60 * 30 && !S.over; n++) {
    movePaddle(S, S.bx);
    tick(S);
    if (!S.served) { serve(S); continue; }
    const sp = speedOf(S);
    assert.ok(S.bx >= R - 1e-9 && S.bx <= W - R + 1e-9 && S.by >= R - 1e-9, `in the field at step ${n}`);
    assert.ok(Math.abs(Math.hypot(S.vx, S.vy) - sp) < 1e-6, 'speed as it should be');
    assert.ok(Math.abs(S.vy) / sp >= 0.3 - 1e-9, 'never too flat');
  }
});

test('the ball speeds up as it hits, and slows again when a ball is lost', () => {
  const S = newGame(2);
  const base = speedOf(S);
  S.run = 10;
  assert.ok(Math.abs(speedOf(S) - base * (1 + 10 * RAMP)) < 1e-9);
  S.run = 999;
  assert.ok(Math.abs(speedOf(S) - base * (1 + RAMP_MAX)) < 1e-9, 'up to a limit');
  serve(S); S.vx = 0.5; S.vy = S.speed; S.by = PY - 1; S.px = 2; S.bx = 13;
  run(S, 1);
  assert.equal(S.run, 0);
  assert.equal(speedOf(S), base);
});

test('extras: Sustain widens the paddle, Rubato slows the ball, Harmony adds a ball that costs nothing to lose', () => {
  const catchIt = (S, kind) => { S.bars.fill(0); S.bars[0] = 1; S.token = { x: S.px, y: PY - 1, kind }; return run(S, 0.5).find(e => e.extra); };
  // Sustain
  let S = newGame(3); serve(S); S.bx = 8; S.by = 12; S.vx = 0; S.vy = -S.speed;
  assert.equal(catchIt(S, 'sustain').extra, 'sustain');
  assert.equal(padOf(S), WIDE);
  S.t += EXTRAS.sustain.secs; assert.equal(padOf(S), PAD, 'for a while');
  // Rubato
  S = newGame(3); serve(S); S.bx = 8; S.by = 12; S.vx = 0; S.vy = -S.speed;
  const before = speedOf(S);
  catchIt(S, 'rubato');
  assert.ok(Math.abs(speedOf(S) - before * SLOW) < 1e-9);
  // Harmony: two balls; the second falling costs nothing, and the first falling leaves the second in play
  S = newGame(3); serve(S); S.bx = 8; S.by = 12; S.vx = 0.3; S.vy = -S.speed;
  catchIt(S, 'harmony');
  assert.ok(S.twin, 'a second ball');
  S.twin.x = 15; S.twin.y = PY - 0.5; S.twin.vx = 0; S.twin.vy = 3; S.px = 2;
  const ev = run(S, 1);
  assert.ok(ev.some(e => e.gone) && !ev.some(e => e.lost));
  assert.equal(S.balls, 3);
  assert.equal(S.twin, null);
  // a missed extra just goes
  S.token = { x: 15, y: PY - 1, kind: 'rubato' }; S.px = 2;
  run(S, 1.5);
  assert.equal(S.token, null);
});

test('extras fall now and then, one at a time', () => {
  let drops = 0, bars = 0;
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const S = newGame(seed);
    for (let n = 0; n < 60 * 120 && !S.over && !S.ended; n++) {
      movePaddle(S, S.bx);
      if (!S.served) serve(S);
      const ev = tick(S);
      for (const e of ev) { if (e.drop) { drops++; } if (e.bar != null) bars++; }
      if (ev.some(e => e.drop)) assert.ok(S.token);
    }
  }
  assert.ok(drops > bars * 0.04 && drops < bars * 0.2, `${drops} extras from ${bars} bars`);
});

test('a bar breaks once, rings its row, and scores', () => {
  const S = newGame(2);
  S.bars.fill(0);
  S.bars[idx(4, 3)] = 1;
  S.firstLeft = 1;
  S.bx = 3 * 2 + 1; S.by = PY - 2; S.served = true; S.vx = 0; S.vy = -S.speed;
  const ev = run(S, 3);
  const bars = ev.filter(e => e.bar != null);
  assert.equal(bars.length, 1);
  assert.equal(bars[0].row, 4);
  assert.equal(height(4), 2);
  assert.deepEqual(S.played, [2]);
  assert.deepEqual(S.wallRows, [2], 'the wall remembers its notes, to play back');
  assert.ok(ev.some(e => e.cleared), 'the last bar clears the wall');
  assert.equal(S.score, 10 + 100);
  assert.equal(S.ended, true);
  assert.equal(progress(S), 1);
});

test('the paddle sends the ball by where it lands', () => {
  const at = off => {
    const S = newGame(4);
    S.bars.fill(0); S.bars[0] = 1; S.firstLeft = 1;
    S.px = 8; S.bx = 8 + off * PAD; S.by = PY - 3; S.vx = 0; S.vy = S.speed; S.served = true;
    const e = run(S, 0.5).find(e => e.paddle != null);
    assert.ok(e, 'it reached the paddle');
    return S.vx / S.speed;
  };
  assert.ok(Math.abs(at(0)) < 0.05, 'the middle sends it up');
  assert.ok(at(0.9) > 0.6, 'the right end sends it right');
  assert.ok(at(-0.9) < -0.6, 'the left end sends it left');
});

test('a missed ball costs one, and the last ends the game', () => {
  const S = newGame(5);
  serve(S);
  S.vx = 0.5; S.vy = S.speed * 0.95; S.by = PY - 1; S.px = 2; S.bx = 13;
  const ev = run(S, 1);
  assert.ok(ev.some(e => e.lost));
  assert.equal(S.balls, 2);
  assert.equal(S.served, false);
  assert.equal(S.trail[S.trail.length - 1], null, 'the light breaks off');
  assert.equal(S.run, 0);
  S.balls = 1; serve(S); S.vx = 0.5; S.vy = S.speed * 0.95; S.by = PY - 1; S.px = 2; S.bx = 13;
  run(S, 1);
  assert.equal(S.over, true);
  assert.equal(serve(S), false);
});

test('landing() matches where the ball really comes down', () => {
  const S = newGame(9);
  S.bars.fill(0); S.bars[0] = 1; S.firstLeft = 1;
  S.bx = 12; S.by = 15; S.served = true;
  const a = 0.5; S.vx = Math.sin(a) * S.speed; S.vy = Math.cos(a) * S.speed;
  const x = landing(S);
  assert.ok(x != null);
  const T = clone(S);
  for (let n = 0; n < 600 && !(T.vy > 0 && T.by + R >= PY - 0.05); n++) tick(T);
  assert.ok(Math.abs(T.bx - x) < 1e-6);
  assert.match(hintWords(S, x), /mark/);
});

test('a careful player clears walls, and every third adds a ball', () => {
  let walls = 0;
  for (const seed of [1, 2, 3, 4]) {
    const S = newGame(seed);
    for (let k = 0; k < 4 && !S.over; k++) {
      play(S, 240);
      assert.ok(S.trail.length > 10, 'the ball drew its light');
      if (S.ended) { walls++; newWall(S); }
    }
    if (S.cleared >= 3) assert.ok(S.balls >= 1);
  }
  assert.ok(walls >= 8, `walls cleared: ${walls}`);
});

test('a saved game survives JSON', () => {
  const S = newGame(21);
  serve(S); run(S, 2);
  const T = clone(S);
  assert.ok(valid(T));
  for (let n = 0; n < 120; n++) { tick(S); tick(T); }
  assert.deepEqual(T, JSON.parse(JSON.stringify(S)));
});
