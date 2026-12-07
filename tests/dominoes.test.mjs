// Dominoes: the rules and the computer player, with no screen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newMatch, deal, legal, plays, apply, ends, endCount, pips, allTiles, choose, hint, rank, VARIANTS } from '../js/games/dominoesrules.js';
import { mulberry32 } from '../js/core/util.js';

const key = t => t[0] + '-' + t[1];
function whole(G) {
  // every tile is in exactly one place
  const seen = [...G.hands[0], ...G.hands[1], ...G.yard, ...G.line.map(([a, b]) => (a <= b ? [a, b] : [b, a]))].map(key).sort();
  assert.deepEqual(seen, allTiles().map(key).sort());
  for (let i = 1; i < G.line.length; i++) assert.equal(G.line[i - 1][1], G.line[i][0], 'neighbours match');
}
function playHand(G, levels, rnd) {
  for (let i = 0; i < 300 && !G.over; i++) { apply(G, choose(G, levels[G.turn], rnd, 12)); whole(G); }
  assert.ok(G.over, 'the hand ends');
}

test('the set has 28 tiles and 168 spots', () => {
  assert.equal(allTiles().length, 28);
  assert.equal(pips(allTiles()), 168);
});

test('the first hand is led with the highest double', () => {
  for (let seed = 1; seed < 80; seed++) {
    const G = newMatch({ seed });
    whole(G);
    const ms = legal(G);
    assert.equal(ms.length, 1);
    const [a, b] = ms[0].tile;
    const doubles = [...G.hands[0], ...G.hands[1]].filter(t => t[0] === t[1]);
    if (doubles.length) { assert.equal(a, b); assert.equal(a, Math.max(...doubles.map(t => t[0]))); }
    assert.ok(G.hands[G.turn].some(t => key(t) === key(ms[0].tile)));
  }
});

test('a tile is turned to match the end it joins', () => {
  const G = newMatch({ seed: 3 });
  G.must = null; G.turn = 0;
  G.hands[0] = [[2, 5], [1, 2], [5, 6]]; G.hands[1] = [[0, 0], [3, 3]]; G.yard = [];
  apply(G, { type: 'play', tile: [2, 5], side: 'R' });
  G.turn = 0;
  apply(G, { type: 'play', tile: [1, 2], side: 'L' });
  G.turn = 0;
  assert.deepEqual(G.line, [[1, 2], [2, 5]]);
  assert.throws(() => apply(G, { type: 'play', tile: [5, 6], side: 'L' }));
  apply(G, { type: 'play', tile: [5, 6], side: 'R' });
  assert.deepEqual(ends(G), [1, 6]);
  assert.equal(G.over.winner, 0);
  assert.equal(G.over.points, 6);
  assert.equal(G.scores[0], 6);
});

test('block: stuck players pass, and a blocked hand goes to the lighter hand', () => {
  const G = newMatch({ variant: 'block', seed: 5 });
  G.must = null; G.turn = 0; G.line = [[6, 6]];
  G.hands = [[[1, 2]], [[0, 1], [3, 4]]];
  assert.deepEqual(legal(G), [{ type: 'pass' }]);
  assert.throws(() => apply(G, { type: 'draw' }));
  apply(G, { type: 'pass' });
  assert.equal(G.turn, 1);
  assert.deepEqual(G.lacks[0], [6]);
  const ev = apply(G, { type: 'pass' });
  assert.ok(ev.over.blocked);
  assert.equal(G.over.winner, 0);
  assert.equal(G.over.points, 5);
});

test('draw: a stuck player draws until a tile fits, then passes when the pile is empty', () => {
  const G = newMatch({ variant: 'draw', seed: 5 });
  G.must = null; G.turn = 0; G.line = [[6, 6]];
  G.hands = [[[1, 2]], [[0, 1]]]; G.yard = [[3, 6], [2, 2]];
  assert.deepEqual(legal(G), [{ type: 'draw' }]);
  assert.deepEqual(apply(G, { type: 'draw' }).tile, [2, 2]);
  assert.equal(G.turn, 0);
  apply(G, { type: 'draw' });
  assert.equal(legal(G)[0].type, 'play');
  assert.throws(() => apply(G, { type: 'draw' }));
  apply(G, legal(G)[0]);
  assert.deepEqual(legal(G), [{ type: 'pass' }]);
});

test('fives: ends that add to a multiple of five score, doubles count twice', () => {
  const G = newMatch({ variant: 'fives', seed: 9 });
  G.must = null; G.turn = 0; G.yard = [];
  G.hands = [[[5, 5], [0, 5], [1, 1]], [[2, 2], [3, 3]]];
  assert.equal(apply(G, { type: 'play', tile: [5, 5], side: 'R' }).scored, 10);
  G.turn = 0;
  assert.equal(apply(G, { type: 'play', tile: [0, 5], side: 'R' }).scored, 10); // 5+5 and 0
  assert.equal(endCount(G), 10);
  assert.equal(G.scores[0], 20);
});

test('whole matches play out in every game, at every level', () => {
  for (const variant of VARIANTS) for (let seed = 1; seed <= 12; seed++) {
    const rnd = mulberry32(seed);
    const G = newMatch({ variant, seed, target: 50 });
    for (let h = 0; h < 60 && G.won == null; h++) {
      if (G.over) deal(G);
      playHand(G, seed % 2 ? ['hard', 'easy'] : ['medium', 'hard'], rnd);
    }
    assert.ok(G.won === 0 || G.won === 1, `${variant} ${seed} finishes`);
    assert.ok(G.scores[G.won] >= 50);
  }
});

test('Hard beats Medium, and Medium beats Easy, more often than not', () => {
  const score = (a, b, variant) => {
    let won = 0, n = 0;
    for (let seed = 1; seed <= 120; seed++) {
      const rnd = mulberry32(seed * 31);
      const G = newMatch({ variant, seed, target: 0 });
      const levels = seed % 2 ? [a, b] : [b, a];
      playHand(G, levels, rnd);
      if (G.over.winner != null) { n++; if (levels[G.over.winner] === a) won++; }
    }
    return won / n;
  };
  assert.ok(score('medium', 'easy', 'block') > 0.55);
  assert.ok(score('hard', 'medium', 'block') > 0.5);
  assert.ok(score('medium', 'easy', 'draw') > 0.5);
});

test('Hint gives a legal move and a reason', () => {
  for (let seed = 1; seed < 30; seed++) {
    const rnd = mulberry32(seed);
    const G = newMatch({ variant: VARIANTS[seed % 3], seed });
    for (let i = 0; i < 300 && !G.over; i++) {
      const h = hint(G, rnd, 8);
      assert.ok(h.why.length > 8 && !/undefined|NaN/.test(h.why));
      assert.ok(legal(G).some(m => m.type === h.move.type && (m.type !== 'play' || (key(m.tile) === key(h.move.tile) && m.side === h.move.side))));
      apply(G, h.move);
    }
  }
});

test('rank lists every play, best first', () => {
  const G = newMatch({ seed: 4 });
  apply(G, legal(G)[0]);
  const r = rank(G, mulberry32(1), 20);
  assert.equal(r.length, plays(G).length || 0);
  for (let i = 1; i < r.length; i++) assert.ok(r[i - 1].value >= r[i].value);
});
