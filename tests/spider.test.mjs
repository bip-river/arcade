// Spider: two packs, the deal, the rules, and a Hint that plans well enough to win.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as Sp from '../js/games/spider.js';
import { mk, rankOf, suitOf, isUp, faceUp } from '../js/core/cards.js';

const all = P => Object.values(P).flat();

test('a card from a second pack reads as the same face', () => {
  for (let id = 0; id < 52; id++) for (let k = 1; k < 8; k++) {
    assert.equal(rankOf(mk(id + 52 * k)), rankOf(mk(id)));
    assert.equal(suitOf(mk(id + 52 * k)), suitOf(mk(id)));
  }
});

test('the deal: 104 cards each once, 54 on the table, five rows in the stock', () => {
  for (const suits of [1, 2, 4]) {
    const S = Sp.dealSpider(77, suits), P = S.piles;
    const cards = all(P);
    assert.equal(new Set(cards.map(v => v >> 1)).size, 104);
    assert.deepEqual(Sp.T.map(t => P[t].length), [6, 6, 6, 6, 5, 5, 5, 5, 5, 5]);
    assert.ok(Sp.T.every(t => P[t].filter(isUp).length === 1 && isUp(P[t].at(-1))));
    assert.equal(Sp.stockLeft(P), 50);
    assert.deepEqual([...new Set(cards.map(suitOf))].sort(), [...Sp.SUITS[suits]].sort());
    for (let r = 1; r <= 13; r++) assert.equal(cards.filter(v => rankOf(v) === r).length, 8);
    assert.deepEqual(Sp.dealSpider(77, suits).piles, P, 'the same number deals the same cards');
  }
  assert.notDeepEqual(Sp.dealSpider(77, 1).piles, Sp.dealSpider(78, 1).piles);
});

const c = (r, s, k = 0) => mk((r - 1) * 4 + s + 52 * k, true);
const table = cols => {
  const P = {};
  Sp.T.forEach((t, i) => { P[t] = cols[i] || [c(13, 0, 7)]; });
  for (const f of Sp.F) P[f] = [];
  for (const s of Sp.S) P[s] = [];
  return P;
};

test('runs move only in one suit; any card one higher takes them', () => {
  const P = table([[c(9, 3), c(8, 3), c(7, 2)], [c(10, 1)], [c(8, 0)], []]);
  P.t3 = [];
  assert.ok(Sp.canMove(P, 't0', 2, 't2'));          // 7 of hearts on 8 of clubs
  assert.ok(!Sp.canMove(P, 't0', 1, 't1'));         // 8 of spades with a heart on it: not one suit
  P.t0.pop();
  assert.ok(Sp.canMove(P, 't0', 0, 't1'));          // 9-8 of spades onto 10 of diamonds
  assert.ok(Sp.canMove(P, 't0', 1, 't3'));          // anything into an empty column
  assert.ok(!Sp.canMove(P, 't0', 0, 't2'));
});

test('a full run leaves the table and the card under it turns over', () => {
  const run = []; for (let r = 13; r >= 1; r--) run.push(c(r, 2));
  const P = table([[mk(5, false), ...run]]);
  assert.equal(Sp.clearRuns(P), 1);
  assert.equal(P.f0.length, 13);
  assert.equal(rankOf(P.f0.at(-1)), 13, 'the king shows on top');
  assert.ok(isUp(P.t0[0]));
});

test('a row is dealt only with a card in every column', () => {
  const S = Sp.dealSpider(5, 2), P = S.piles;
  assert.ok(Sp.canDeal(P));
  const tops = Sp.T.map(t => P[t].length);
  Sp.dealRow(P);
  assert.deepEqual(Sp.T.map(t => P[t].length), tops.map(n => n + 1));
  assert.ok(Sp.T.every(t => isUp(P[t].at(-1))));
  assert.equal(Sp.stockLeft(P), 40);
  P.t3 = [];
  assert.ok(!Sp.canDeal(P));
});

test('following Hint wins most one-suit deals', () => {
  let won = 0;
  for (let g = 1; g <= 6; g++) {
    let P = Sp.dealSpider(g, 1).piles;
    for (let k = 0; k < 200 && !Sp.isWon(P); k++) {
      const line = Sp.plan(P, { nodes: 800 });
      if (!line.length) break;
      for (const m of line) {
        if (m.deal) assert.ok(Sp.canDeal(P), 'Hint deals only when every column has a card');
        else assert.ok(Sp.canMove(P, m.from, m.i, m.to), 'Hint suggests only moves the rules allow');
        P = Sp.after(P, [m]);
      }
    }
    if (Sp.isWon(P)) won++;
  }
  assert.ok(won >= 5, `won ${won} of 6`);
});

test('classic points: 500, minus 1 a move, plus 100 a run', () => {
  const S = Sp.dealSpider(1, 1);
  assert.equal(Sp.points(S), 500);
  S.moves = 120;
  const run = []; for (let r = 13; r >= 1; r--) run.push(c(r, 3, 1));
  S.piles.f0 = run;
  assert.equal(Sp.points(S), 480);
});
