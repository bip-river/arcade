// Mahjong: the shapes, the rules, the deal, and what stands behind a hint.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../js/games/mahjong.js';
import { faceArt } from '../js/games/mahjongart.js';
import { way } from '../js/core/sound.js';

const clone = S => JSON.parse(JSON.stringify(S));

test('every shape is 84 tiles, fits six across and eight down, and every tile rests on something', () => {
  for (const id of M.LAYOUT_IDS) {
    const places = M.LAYOUTS[id].places, g = M.geometry(places);
    assert.equal(places.length, 84, id);
    assert.ok(g.cols <= 6 && g.rows <= 8, `${id}: ${g.cols} by ${g.rows}`);
    places.forEach(([x, y, z], i) => {
      assert.ok(Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0, `${id}: place ${i}`);
      for (let j = 0; j < i; j++) {
        const [u, v, w] = places[j];
        assert.ok(!(w === z && Math.abs(u - x) < 2 && Math.abs(v - y) < 2), `${id}: places ${j} and ${i} overlap`);
      }
      // a tile above the table lies wholly on tiles: two half-tiles' worth of support each way
      if (z > 0) {
        const area = g.below[i].reduce((a, j) => a + (2 - Math.abs(places[j][0] - x)) * (2 - Math.abs(places[j][1] - y)), 0);
        assert.equal(area, 4, `${id}: place ${i} hangs over an edge`);
      }
    });
  }
});

test('there are 42 faces, each with a drawing and a name; flowers match flowers and seasons seasons', () => {
  const seen = new Set();
  for (let f = 0; f < M.FACES; f++) { const art = faceArt(f); assert.ok(art.length > 20, 'face ' + f); seen.add(art); assert.ok(M.faceName(f)); }
  assert.equal(seen.size, 42, 'no two faces are drawn alike');
  assert.equal(new Set(Array.from({ length: 42 }, (_, f) => M.kindOf(f))).size, M.KINDS);
  assert.equal(M.kindOf(34), M.kindOf(37));
  assert.equal(M.kindOf(38), M.kindOf(41));
  assert.notEqual(M.kindOf(37), M.kindOf(38));
  assert.equal(M.kindName(2), '3s of dots');
  assert.equal(M.kindName(27), 'east winds');
  assert.equal(M.kindName(34), 'flowers');
  assert.equal(M.kindName(35), 'seasons');
});

test('a shuffle lays four tiles of each of 21 kinds, the same way for the same number', () => {
  for (const id of M.LAYOUT_IDS) {
    const S = M.shuffled(id, 99), count = new Map();
    for (const f of S.face) count.set(M.kindOf(f), (count.get(M.kindOf(f)) || 0) + 1);
    assert.equal(count.size, 21);
    for (const n of count.values()) assert.equal(n, 4);
    assert.deepEqual(M.shuffled(id, 99).face, S.face);
    const flowers = S.face.filter(f => f >= 34 && f < 38);
    assert.equal(new Set(flowers).size, flowers.length, 'the four flowers are four different drawings');
  }
});

test('free: nothing on top, and one side open', () => {
  const S = M.shuffled('tower', 5), places = M.LAYOUTS.tower.places;
  const at = (x, y, z) => places.findIndex(p => p[0] === x * 2 && p[1] === y * 2 && p[2] === z);
  assert.ok(M.free(S, at(0, 0, 0)), 'the end of a bottom row');
  assert.ok(!M.free(S, at(1, 0, 0)), 'shut in on both sides');
  assert.ok(!M.free(S, at(1, 1, 0)), 'covered');
  assert.ok(M.free(S, at(2, 3, 3)), 'the top');
  assert.ok(!M.free(S, at(2, 3, 2)), 'under the top');
  assert.ok(M.free(S, at(2, 2, 2)), 'second layer down, beside the top block');
});

test('taking, undoing and replaying keep to the rules', () => {
  const S = M.dealMahjong('gate', 4242), before = clone(S);
  const [a, b] = M.pairs(S)[0];
  const blocked = S.gone.findIndex((g, i) => !M.free(S, i));
  assert.equal(M.take(S, a, a), false);
  assert.equal(M.take(S, a, blocked), false);
  const other = S.face.findIndex((f, i) => M.free(S, i) && M.kindOf(f) !== M.kindOf(S.face[a]));
  assert.equal(M.take(S, a, other), false, 'two free tiles that do not match');
  assert.deepEqual(S, before, 'a refused move changes nothing');
  assert.equal(M.take(S, a, b), true);
  assert.equal(M.left(S), 82);
  assert.deepEqual(M.undo(S), [a, b]);
  assert.deepEqual(S, before);
  assert.equal(M.undo(S), null);
});

test('every deal can be cleared, and following the hints clears it', () => {
  for (const id of M.LAYOUT_IDS) for (const seed of [1, 77, 31337]) {
    const S = M.dealMahjong(id, seed);
    const r = M.solve(S);
    assert.ok(r.moves, `${id} ${seed}`);
    assert.ok(M.replay(clone(S), r.moves), `${id} ${seed}: the line does not clear the board`);
    assert.ok(M.replay(clone(S), M.lineOf(S)), 'the deal keeps the line that showed it could be cleared');
    // Hints carry a known line forward, as the game does.
    let steps = 0, line = M.lineOf(S);
    while (M.left(S)) {
      const h = M.hintFor(S, line);
      assert.equal(h.kind, 'win', `${id} ${seed}: after ${steps} hinted pairs the hint is "${h.kind}"`);
      assert.ok(M.hintWords(S, h));
      assert.ok(M.take(S, ...h.move));
      line = M.keepLine(S, h.line, ...h.move);
      assert.ok(line, 'a line survives its own first step');
      steps++;
    }
    assert.equal(steps, 42);
    assert.equal(M.hintFor(S).kind, 'none');
    assert.equal(M.layersGone(S), M.geoOf(S).layers);
  }
});

// A row of four, Q X Q X, and two more X standing alone. Three X are free. Take the two
// standing alone and the game is lost: the X at the end of the row then waits for the X
// inside it, which waits for the Q beside it, which waits for the X at the end.
test('three free: the hint leaves the right one behind and says the choice matters', () => {
  const Q = 0, X = 9;
  M.LAYOUTS.lesson = { name: 'Test', places: [[0, 0, 0], [2, 0, 0], [4, 0, 0], [6, 0, 0], [0, 4, 0], [6, 4, 0]] };
  try {
    const S = { layout: 'lesson', seed: 0, face: [Q, X, Q, X, X, X], gone: [0, 0, 0, 0, 0, 0], hist: [], time: 0, shuffles: 0 };
    assert.deepEqual(M.pairs(S).map(p => p.join()).sort(), ['3,4', '3,5', '4,5']);
    const h = M.hintFor(S);
    assert.equal(h.kind, 'win');
    assert.equal(h.why, 'three');
    assert.ok(h.move.includes(3), 'the X at the end of the row has to go');
    assert.equal(h.bad, 1);
    assert.match(M.hintWords(S, h), /^Three 1s of bars are free, and it matters which two you take\./);
    const wrong = clone(S);
    M.take(wrong, 4, 5);
    assert.equal(M.verdict(wrong), 'lost');
    assert.equal(M.hintFor(wrong).kind, 'lost');
    assert.match(M.hintWords(wrong, M.hintFor(wrong)), /Undo/);
    const right = clone(S);
    M.take(right, ...h.move);
    assert.equal(M.verdict(right), 'win');
    const next = M.hintFor(right);
    assert.equal(next.why, 'all', 'the two Qs are now both free, and are the last of their kind');
  } finally { delete M.LAYOUTS.lesson; }
});

test('a known line survives pairs taken out of order, and pairs taken another way when that still works', () => {
  let kept = 0, tried = 0;
  for (const seed of [3, 14, 159, 2653]) {
    const S = M.dealMahjong('steps', seed);
    let line = M.lineOf(S), rnd = seed;
    for (let n = 0; n < 30 && line; n++) {
      const all = M.pairs(S);
      if (!all.length) break;
      rnd = (rnd * 16807) % 2147483647;
      const [a, b] = all[rnd % all.length];
      M.take(S, a, b);
      line = M.keepLine(S, line, a, b);
      tried++;
      if (line) { kept++; assert.ok(M.replay(clone(S), line), 'a line that is kept clears the board'); }
    }
  }
  assert.ok(kept > tried / 2, `kept ${kept} of ${tried}`);
});

test('a shuffle keeps the same tiles in the same places, leaves the board clearable, and can be undone', () => {
  const S = M.dealMahjong('castle', 808);
  let line = M.lineOf(S);
  for (let i = 0; i < 12; i++) { const h = M.hintFor(S, line); M.take(S, ...h.move); line = M.keepLine(S, h.line, ...h.move); }
  const before = clone(S);
  assert.ok(M.reshuffle(S));
  assert.deepEqual(S.gone, before.gone);
  assert.deepEqual(S.face.filter((f, i) => !S.gone[i]).sort((a, b) => a - b), before.face.filter((f, i) => !before.gone[i]).sort((a, b) => a - b));
  assert.equal(S.shuffles, 1);
  assert.ok(M.pairs(S).length);
  assert.equal(M.verdict(S), 'win');
  M.undo(S);
  assert.deepEqual(S, before);
});

test('in a Score, a pair is the tune, flowers ring a bell, a layer cleared is a landmark', () => {
  assert.deepEqual(way('match'), ['place', {}]);
  assert.equal(way('match', { bell: true })[0], 'place');
  assert.ok(way('match', { bell: true })[1].ring != null);
  assert.equal(way('match', { layer: 2 })[0], 'home');
});
