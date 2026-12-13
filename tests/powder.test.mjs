// Powder's rules: the hills can always be ridden, the two rides differ the way the game
// says, and a run counts what it should.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HILLS, RIDES, HILL_IDS, RIDE_IDS, CHUNK, START, MARK, DOWN, SAFE, newRun, valid, step, chunk, lineAt, halfAt, at, lineSteer, progress, mph, fmtRun } from '../js/games/powderhill.js';
import { way, SOUNDS } from '../js/core/sound.js';

const DT = 1 / 60;
function ride(S, steerOf, { until = () => false, max = 60 * 600 } = {}) {
  const seen = { carve: 0, close: 0, mark: 0, fall: 0 };
  for (let n = 0; n < max && !S.over && !S.done && !until(S); n++) {
    for (const e of step(S, steerOf(S), DT)) for (const k of Object.keys(seen)) if (e[k]) seen[k]++;
  }
  return seen;
}

test('the same hill comes from the same numbers, and a set run ignores the seed', () => {
  assert.deepEqual(chunk('endless', 5, 40), chunk('endless', 5, 40));
  assert.notDeepEqual(chunk('endless', 5, 40), chunk('endless', 6, 40));
  assert.deepEqual(chunk('glades', 1, 40), chunk('glades', 99, 40));
  assert.equal(lineAt('chute', 1, 500), lineAt('chute', 2, 500));
});

test('nothing stands at the start, on the clear line, or at the finish', () => {
  for (const hill of HILL_IDS) {
    const len = HILLS[hill].length || 5000;
    let inside = 0;
    for (let k = 0; k * CHUNK < len + 40; k++) {
      for (const o of chunk(hill, 3, k)) {
        assert.ok(o.z >= k * CHUNK && o.z < (k + 1) * CHUNK, 'in its own chunk');
        if (o.edge) { assert.ok(Math.abs(o.x) > halfAt(hill, 3, o.z)); continue; }
        inside++;
        assert.ok(o.z >= START, `${hill}: clear start`);
        assert.ok(Math.abs(o.x - lineAt(hill, 3, o.z)) >= at(hill, k * CHUNK).clear + o.r - 1e-9, `${hill}: clear line at ${o.z}`);
        if (HILLS[hill].length) assert.ok(o.z < HILLS[hill].length - CHUNK + CHUNK, `${hill}: open finish`);
      }
    }
    assert.ok(inside > 60, `${hill} has trees on it: ${inside}`);
  }
  // the clear line never asks for more than either ride can turn
  for (const hill of HILL_IDS) for (let z = 0; z < 6000; z++) {
    assert.ok(Math.abs(lineAt(hill, 1, z + 1) - lineAt(hill, 1, z)) < 0.4);
    assert.ok(Math.abs(lineAt(hill, 1, z)) + at(hill, z).clear < halfAt(hill, 1, z), 'the line stays on the hill');
  }
});

test('every set run can be ridden clean on skis and on a board by following the line', () => {
  for (const hill of HILL_IDS.filter(h => HILLS[h].length)) for (const r of RIDE_IDS) {
    const S = newRun(hill, r, 1);
    ride(S, lineSteer);
    assert.ok(S.done && S.falls === 0, `${hill} on ${r}: done ${S.done}, falls ${S.falls}`);
    assert.ok(S.t > 30 && S.t < 120, `${hill} on ${r} took ${S.t}`);
  }
});

test('the endless mountain can be ridden 3 kilometers clean, and gets harder', () => {
  for (const r of RIDE_IDS) for (const seed of [1, 2, 3, 4, 5]) {
    const S = newRun('endless', r, seed);
    ride(S, lineSteer, { until: s => s.z >= 3000 });
    assert.equal(S.falls, 0, `${r}, seed ${seed}`);
  }
  assert.ok(at('endless', 3000).trees > at('endless', 0).trees * 2);
  assert.ok(at('endless', 3000).pitch > at('endless', 0).pitch);
  assert.ok(at('endless', 9000).clear >= 3, 'the line never closes');
});

test('going straight does not get far, and three falls end an endless run', () => {
  for (const seed of [1, 2, 3, 4, 5]) {
    const S = newRun('endless', 'skis', seed);
    const seen = ride(S, () => 0);
    assert.ok(S.over && S.falls === 3 && seen.fall === 3, `seed ${seed}`);
    assert.ok(S.z < 2500, `seed ${seed} went ${S.z}`);
    assert.deepEqual(step(S, 1, DT), [], 'nothing happens after the end');
  }
});

test('a fall stops the rider, then nothing can be hit for a moment; a set run goes on', () => {
  const S = newRun('chute', 'skis', 1);
  let fell = null;
  for (let n = 0; n < 60 * 60 && !fell; n++) fell = step(S, 0, DT).find(e => e.fall);
  assert.ok(fell && ['tree', 'rock'].includes(fell.fall));
  assert.equal(S.v, 0);
  assert.equal(S.falls, 1);
  const z = S.z;
  for (let t = 0; t < DOWN - 0.05; t += DT) step(S, 1, DT);
  assert.equal(S.z, z, 'still on the snow');
  assert.ok(S.safe > 0);
  ride(S, lineSteer);
  assert.ok(S.done && !S.over, 'falls never end a set run');
});

test('skis turn sooner and brake in a turn; a board keeps its speed', () => {
  const run = (r, steerOf, secs) => { const S = newRun('meadow', r, 1); S.safe = 1e9; for (let n = 0; n < secs * 60; n++) step(S, steerOf(n / 60), DT); return S; };
  // from straight, a quarter second of full lean
  assert.ok(run('skis', () => 1, 0.25).lean > run('board', () => 1, 0.25).lean + 0.2);
  // linked turns for twenty seconds
  const weave = t => (Math.floor(t / 1.2) % 2 ? 1 : -1);
  const skis = run('skis', weave, 20), board = run('board', weave, 20);
  assert.ok(board.v > skis.v * 1.25, `board ${board.v}, skis ${skis.v}`);
  // straight down, the two are as fast as each other
  assert.ok(Math.abs(run('skis', () => 0, 4).v - run('board', () => 0, 4).v) < 1e-9);
});

test('a run reports turns, close passes and landmarks for the music', () => {
  const S = newRun('endless', 'skis', 2);
  const seen = ride(S, lineSteer, { until: s => s.z >= 3000 });
  assert.ok(seen.carve >= 10, 'turns: ' + seen.carve);
  assert.equal(S.close, seen.close);
  // riding straight until the falls run out brushes past a few
  let close = 0;
  for (let seed = 1; seed <= 12; seed++) { const T = newRun('chute', 'board', seed); T.x = seed - 6; close += ride(T, () => 0, { max: 60 * 40 }).close; }
  assert.ok(close >= 3, 'close passes: ' + close);
  assert.equal(seen.mark, Math.floor(3000 / MARK));
  assert.ok(S.top > 15 && mph(S.top) < 70);
  // each has a part in a Score and a sound without one
  // (Powder is not a conductor game: a turn is an ornament on its side, from riding, not a touch)
  assert.deepEqual(way('carve', { dir: 1 }), ['flip', { dir: 1, carve: 1, pan: 0.7, tapped: false }]);
  assert.equal(way('carve', { dir: -1 })[1].pan, -0.7);
  assert.equal(way('close', {})[0], 'home');
  assert.equal(way('milepost', {})[1].rank, 6);
  for (const name of ['carve', 'close', 'milepost']) assert.ok(SOUNDS[name]({ dir: 1 }, { walk: () => 3, turn: () => 0, side: () => 0 }).length);
});

test('a saved run is checked, progress runs 0 to 1, and times read to the tenth', () => {
  const S = newRun('glades', 'board', 9);
  assert.ok(valid(S) && valid(JSON.parse(JSON.stringify(S))));
  assert.ok(!valid(null) && !valid({ ...S, hill: 'nowhere' }) && !valid({ ...S, z: null }));
  assert.equal(newRun('nowhere', 'sled').hill, 'endless');
  assert.equal(progress(S), 0);
  S.z = 500; assert.equal(progress(S), 0.5);
  S.z = 5000; assert.equal(progress(S), 1);
  assert.equal(fmtRun(72.34), '1:12.3');
  assert.equal(fmtRun(9.96), '0:09.9');
  assert.equal(SAFE > 1, true);
});

// The drawing, without a screen: every state of a run is drawn onto a canvas that only
// checks what it is handed. It catches a slip in the arithmetic, not how the hill looks.
test('every frame of a run draws with real numbers', async () => {
  const { default: Powder } = await import('../js/games/powder.js');
  let calls = 0;
  const grad = { addColorStop() {} };
  const g = new Proxy({}, {
    get: (t, name) => (name in t ? t[name] : (...args) => {
      calls++;
      for (const a of args) if (typeof a === 'number') assert.ok(Number.isFinite(a), `${String(name)} was given ${a}`);
      return name === 'createLinearGradient' ? grad : undefined;
    }),
    set: (t, name, v) => { if (typeof v === 'number') assert.ok(Number.isFinite(v), `${String(name)} = ${v}`); t[name] = v; return true; },
  });
  for (const hill of HILL_IDS) for (const r of RIDE_IDS) {
    const S = newRun(hill, r, 4);
    const game = Object.create(Powder.prototype);
    Object.assign(game, { S, g, W: 390, H: 606, dpr: 3, dead: false, trail: [], chunks: new Map(), lineUntil: 5 });
    game.draw();                                             // standing at the top
    for (let n = 0; n < 60 * 45 && !S.over && !S.done; n++) {
      step(S, n < 900 ? lineSteer(S) : Math.sin(n / 20), DT, k => game.near(k));
      if (n % 4 === 0) game.trail.push([S.x, S.z, S.down > 0]);
      if (game.trail.length > 40) game.trail.shift();
      if (n % 7 === 0) game.draw();
    }
    game.draw();
    assert.ok(game.chunks.size <= 81, 'old stretches of hill are forgotten');
  }
  assert.ok(calls > 10000);
});
