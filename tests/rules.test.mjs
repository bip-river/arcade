// Rule checks for every game. Run with: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { mk, idOf, isUp, rankOf, suitOf, cardName, faceUp } from '../js/core/cards.js';
import { mulberry32 } from '../js/core/util.js';
import * as K from '../js/games/klondike.js';
import * as FC from '../js/games/freecell.js';
import * as PY from '../js/games/pyramid.js';
import * as G from '../js/games/golf.js';
import * as M from '../js/games/mines.js';
import * as T48 from '../js/games/g2048.js';

const allCards = piles => Object.values(piles).flat().map(idOf).sort((a, b) => a - b);
const fullDeck = Array.from({ length: 52 }, (_, i) => i);
// "JD" style names, to compare against published FreeCell layouts.
const short = v => cardName(v).replace('10', 'T').replace('♣', 'C').replace('♦', 'D').replace('♥', 'H').replace('♠', 'S');
const card = name => {
  const r = 'A23456789TJQK'.indexOf(name[0]), s = 'CDHS'.indexOf(name[1]);
  return mk(r * 4 + s, true);
};

test('card encoding round-trips', () => {
  for (let id = 0; id < 52; id++) {
    const v = mk(id, true);
    assert.equal(idOf(v), id);
    assert.equal(rankOf(v), Math.floor(id / 4) + 1);
    assert.equal(suitOf(v), id % 4);
    assert.ok(isUp(v));
    assert.ok(!isUp(mk(id, false)));
  }
});

test('FreeCell game 1 matches the published layout', () => {
  const P = FC.dealFreecell(1).piles;
  const rows = [];
  for (let r = 0; r < 7; r++) rows.push(FC.T.map(t => P[t][r]).filter(v => v != null).map(short).join(' '));
  assert.deepEqual(rows, [
    'JD 2D 9H JC 5D 7H 7C 5H',
    'KD KC 9S 5S AD QC KH 3H',
    '2S KS 9D QD JS AS AH 3C',
    '4C 5C TS QH 4H AC 4D 7S',
    '3S TD 4S TH 8H 2C JH 7D',
    '6D 8S 8D QS 6C 3D 8C TC',
    '6S 9C 2H 6H',
  ]);
});

test('FreeCell game 617 matches the published layout', () => {
  const P = FC.dealFreecell(617).piles;
  assert.equal(FC.T.map(t => short(P[t][0])).join(' '), '7D AD 5C 3S 5S 8C 2D AH');
  assert.equal(FC.T.slice(0, 4).map(t => short(P[t][6])).join(' '), 'JD KS KC 4H');
  assert.deepEqual(allCards(P), fullDeck);
});

test('FreeCell: run length depends on free cells and empty columns', () => {
  const P = FC.dealFreecell(1).piles;
  assert.equal(FC.maxMove(P, 't0'), 5);
  P.c0.push(P.t0.pop());
  assert.equal(FC.maxMove(P, 't1'), 4);
  P.t7 = [];
  assert.equal(FC.maxMove(P, 't1'), 8);
  assert.equal(FC.maxMove(P, 't7'), 4, 'the destination column does not count as empty');
});

test('FreeCell: stacking, foundations and safe auto-play', () => {
  assert.ok(FC.stacks(card('7S'), card('6H')));
  assert.ok(!FC.stacks(card('7S'), card('6C')));
  assert.ok(!FC.stacks(card('7S'), card('5H')));
  const P = FC.dealFreecell(1).piles;
  for (const k in P) P[k] = [];
  P.t0 = [card('KS'), card('AC')];
  assert.deepEqual(FC.safeAuto(P), ['t0', 'f0']);
  P.f0 = [card('AC'), card('2C')];
  P.t0 = [card('KS'), card('3C')];
  assert.equal(FC.safeAuto(P), null, 'a black 3 waits until both red 2s are home');
  P.f1 = [card('AD'), card('2D')];
  P.f2 = [card('AH'), card('2H')];
  assert.deepEqual(FC.safeAuto(P), ['t0', 'f0']);
  assert.ok(FC.canMove(P, 't0', 1, 'c0'));
  assert.ok(!FC.canMove(P, 't0', 0, 'c0'), 'a cell holds one card');
});

test('FreeCell: a blocked position is reported', () => {
  const P = FC.dealFreecell(1).piles;
  assert.ok(FC.hasMoves(P));
  for (const k in P) P[k] = [];
  ['KS', 'KH', 'KD', 'KC'].forEach((n, i) => { P['c' + i] = [card(n)]; });
  ['2S', '2C', '4H', '4D', '6S', '6C', '8H', '8D'].forEach((n, i) => { P['t' + i] = [card(n)]; });
  assert.ok(!FC.hasMoves(P));
});

test('FreeCell: progress counts cards no longer in the way, from where the deal began', () => {
  const S = FC.dealFreecell(1), P = S.piles;
  const progress = () => FC.default.prototype.progress.call(holder);
  const holder = { state: S };
  assert.equal(FC.settled(P), 20, 'game 1 begins with 20 cards in order');
  assert.equal(progress(), 0);
  for (const k in P) P[k] = [];
  P.t0 = [card('KS'), card('QH'), card('JC')];
  P.t1 = [card('5D'), card('9S')];
  assert.equal(FC.settled(P), 4, 'a card on a lower one is in the way');
  P.c0 = P.t1.splice(1);
  assert.equal(FC.settled(P), 4, 'a card in a cell is not counted');
  P.f0 = [card('AC'), card('2C')];
  assert.equal(FC.settled(P), 6, 'cards home count');
  // Everything in order with nothing home: the game is as good as won.
  for (const k in P) P[k] = [];
  ['S', 'H', 'D', 'C'].forEach((s, i) => { P['t' + i] = ['K', 'Q', 'J', 'T', '9', '8', '7', '6', '5', '4', '3', '2', 'A'].map(r => card(r + s)); });
  assert.equal(FC.settled(P), 52);
  assert.equal(progress(), 1);
});

test('Klondike deal: 52 cards, 28 on the table, only the last of each column face up', () => {
  for (const seed of [1, 2, 99, 123456]) {
    const S = K.dealKlondike(seed, 3);
    assert.deepEqual(allCards(S.piles), fullDeck);
    K.T.forEach((t, i) => {
      assert.equal(S.piles[t].length, i + 1);
      S.piles[t].forEach((v, j) => assert.equal(isUp(v), j === i));
    });
    assert.equal(S.piles.stock.length, 24);
    assert.ok(S.piles.stock.every(v => !isUp(v)));
  }
  assert.deepEqual(K.dealKlondike(5, 1).piles, K.dealKlondike(5, 1).piles, 'a seed always gives the same deal');
});

test('Klondike rules: tableau, foundation, flip and scoring', () => {
  const S = K.dealKlondike(1, 1);
  const P = S.piles;
  for (const k in P) P[k] = [];
  P.t0 = [card('8S')];
  assert.ok(K.toTableau(P, card('7H'), 't0'));
  assert.ok(!K.toTableau(P, card('7C'), 't0'));
  assert.ok(!K.toTableau(P, card('6H'), 't0'));
  assert.ok(K.toTableau(P, card('KD'), 't1'));
  assert.ok(!K.toTableau(P, card('QD'), 't1'));
  assert.ok(K.toFoundation(P, card('AH'), 'f0'));
  assert.ok(!K.toFoundation(P, card('2H'), 'f0'));
  P.f0 = [card('AH')];
  assert.ok(K.toFoundation(P, card('2H'), 'f0'));
  assert.ok(!K.toFoundation(P, card('2D'), 'f0'));

  P.t2 = [mk(idOf(card('9C')), false), card('7H')];
  K.moveCards(S, 't2', 1, 't0');
  assert.equal(P.t0.length, 2);
  assert.ok(isUp(P.t2[0]), 'the card underneath turns over');
  assert.equal(S.score, 5);
  P.waste = [card('2H')];
  K.moveCards(S, 'waste', 0, 'f0');
  assert.equal(S.score, 15);
  K.moveCards(S, 'f0', 1, 't1');
  assert.equal(S.score, 0);
});

test('Klondike stock: draw three keeps order, recycling restores it', () => {
  const S = K.dealKlondike(7, 3);
  const before = S.piles.stock.slice();
  K.drawFromStock(S);
  assert.equal(S.piles.waste.length, 3);
  assert.equal(idOf(S.piles.waste[0]), idOf(before[before.length - 1]));
  assert.ok(S.piles.waste.every(isUp));
  for (let i = 0; i < 7; i++) K.drawFromStock(S);
  assert.equal(S.piles.stock.length, 0);
  K.drawFromStock(S);
  assert.deepEqual(S.piles.stock, before);
  assert.equal(S.passes, 1);
});

test('Klondike: draw-one positions with every card face up always play out', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const S = K.dealKlondike(seed, 1);
    // Rebuild the deal as a finished tableau: four full suits split over the columns, rest in stock.
    const ids = allCards(S.piles);
    const rnd = mulberry32(seed);
    for (const k in S.piles) S.piles[k] = [];
    const stockIds = ids.filter(() => rnd() < 0.45);
    const rest = ids.filter(id => !stockIds.includes(id));
    // Any face-up arrangement where each column descends in rank is safe for this check.
    rest.sort((a, b) => b - a).forEach((id, i) => S.piles['t' + (i % 7)].push(mk(id, true)));
    S.piles.stock = stockIds.sort(() => rnd() - 0.5).map(id => mk(id, false));
    assert.ok(K.allFaceUp(S));
    let guard = 3000;
    while (!K.isWon(S) && guard-- > 0) if (!K.finishStep(S)) break;
    assert.ok(K.isWon(S), `seed ${seed} did not finish`);
    assert.deepEqual(allCards(S.piles), fullDeck);
  }
});

test('Pyramid: layout, exposure and pairs', () => {
  const S = PY.dealPyramid(3);
  const P = S.piles;
  assert.deepEqual(allCards(P), fullDeck);
  assert.equal(P.stock.length, 23);
  assert.equal(P.draw.length, 1);
  assert.equal(PY.left(P), 28);
  assert.deepEqual([0, 1, 2, 3, 6, 10, 21, 27].map(PY.rowOf), [0, 1, 1, 2, 3, 4, 6, 6]);
  for (let k = 0; k < 21; k++) assert.ok(!PY.exposed(P, k));
  for (let k = 21; k < 28; k++) assert.ok(PY.exposed(P, k));
  P.p21 = []; P.p22 = [];
  assert.ok(PY.exposed(P, 15), 'removing both cards below frees the one above');
  assert.ok(!PY.exposed(P, 16));
  assert.ok(PY.available(P, 'draw'));
  assert.ok(!PY.available(P, 'waste'));
});

test('Pyramid: turning, redeals and running out', () => {
  const S = PY.dealPyramid(11);
  const P = S.piles;
  const order = [P.draw[0], ...P.stock.slice().reverse()].map(idOf);
  for (let i = 0; i < 23; i++) assert.ok(PY.turn(S));
  assert.equal(P.stock.length, 0);
  assert.equal(P.waste.length, 23);
  assert.ok(PY.turn(S), 'first redeal');
  assert.equal(S.passes, 1);
  assert.equal(idOf(P.draw[0]), order[0], 'the redeal brings cards back in the same order');
  assert.equal(P.stock.length, 23);
  for (let i = 0; i < 23; i++) PY.turn(S);
  assert.ok(PY.turn(S), 'second redeal');
  for (let i = 0; i < 23; i++) PY.turn(S);
  assert.equal(S.passes, 2);
  assert.ok(!PY.turn(S), 'no third redeal');
  assert.deepEqual(allCards(P), fullDeck);
});

test('Pyramid: pair detection', () => {
  const S = PY.dealPyramid(5);
  const P = S.piles;
  for (const k in P) P[k] = [];
  P.p27 = [card('6S')]; P.p26 = [card('7D')];
  assert.ok(PY.hasPair(P));
  P.p26 = [card('8D')];
  assert.ok(!PY.hasPair(P));
  P.draw = [card('KC')];
  assert.ok(PY.hasPair(P), 'a king is a move by itself');
  P.draw = [card('5C')];
  assert.ok(PY.hasPair(P), 'the turned card pairs with the pyramid');
});

test('Golf: deal and the classic and wrap rules', () => {
  const S = G.dealGolf(9);
  assert.deepEqual(allCards(S.piles), fullDeck);
  assert.ok(G.T.every(t => S.piles[t].length === 5));
  assert.equal(S.piles.stock.length, 16);
  assert.equal(S.piles.waste.length, 1);
  assert.ok(G.plays(card('5H'), card('6S'), false));
  assert.ok(G.plays(card('7H'), card('6S'), false));
  assert.ok(!G.plays(card('6H'), card('6S'), false));
  assert.ok(G.plays(card('KH'), card('QS'), false), 'a king plays on a queen');
  assert.ok(!G.plays(card('QH'), card('KS'), false), 'nothing plays on a king');
  assert.ok(!G.plays(card('KH'), card('AS'), false));
  assert.ok(G.plays(card('2H'), card('AS'), false));
  assert.ok(G.plays(card('QH'), card('KS'), true));
  assert.ok(G.plays(card('KH'), card('AS'), true));
  assert.ok(G.plays(card('AH'), card('KS'), true));
});

test('Mines: first dig is safe and opens a clearing', () => {
  for (const [name, L] of Object.entries(M.LEVELS)) {
    for (let seed = 1; seed <= 25; seed++) {
      const B = M.newBoard(L.cols, L.rows, L.mines, name);
      const rnd = mulberry32(seed);
      const first = Math.floor(rnd() * L.cols * L.rows);
      const opened = M.reveal(B, first, rnd);
      assert.ok(!B.over);
      assert.equal(B.mine.reduce((a, b) => a + b, 0), L.mines);
      assert.equal(B.adj[first], 0);
      assert.ok(opened.length >= 4);
      assert.ok(opened.every(i => !B.mine[i]));
    }
  }
});

test('Mines: numbers, flags, chords, winning and losing', () => {
  const B = M.newBoard(4, 4, 2);
  B.mine[0] = 1; B.mine[15] = 1; B.placed = true;
  for (let i = 0; i < 16; i++) B.adj[i] = M.neighbors(B, i).reduce((s, j) => s + B.mine[j], 0);
  assert.equal(B.adj[5], 1);
  assert.equal(B.adj[3], 0);
  assert.equal(M.neighbors(B, 0).length, 3);
  assert.equal(M.neighbors(B, 5).length, 8);

  assert.deepEqual(M.reveal(B, 5), [5]);
  assert.deepEqual(M.chord(B, 5), [], 'no chord until the flags match the number');
  assert.ok(M.toggleFlag(B, 0));
  assert.equal(B.flags, 1);
  assert.deepEqual(M.reveal(B, 0), [], 'a flagged square will not open');
  const opened = M.chord(B, 5);
  assert.ok(opened.length > 0);
  assert.ok(B.won && B.over, 'opening every safe square wins');

  const L = M.newBoard(4, 4, 2);
  L.mine[0] = 1; L.mine[15] = 1; L.placed = true;
  assert.deepEqual(M.reveal(L, 15), [15]);
  assert.ok(L.over && !L.won);
  assert.equal(L.hit, 15);
  assert.ok(!M.toggleFlag(L, 3), 'nothing changes after the game ends');
});

const board48 = rows => {
  const S = { tiles: [], nextId: 1, score: 0, moves: 0, won: false, over: false };
  rows.forEach((row, r) => row.forEach((v, c) => { if (v) S.tiles.push({ id: S.nextId++, v, r, c }); }));
  return S;
};
const rows48 = S => {
  const g = Array.from({ length: 4 }, () => [0, 0, 0, 0]);
  for (const t of S.tiles) g[t.r][t.c] = t.v;
  return g;
};

test('2048: sliding and merging', () => {
  let S = board48([[2, 2, 2, 2], [2, 2, 4, 0], [4, 2, 2, 0], [2, 0, 0, 2]]);
  let res = T48.slide(S, 'left');
  assert.deepEqual(rows48(S), [[4, 4, 0, 0], [4, 4, 0, 0], [4, 4, 0, 0], [4, 0, 0, 0]]);
  assert.equal(res.gained, 20);
  assert.equal(S.score, 20);
  assert.equal(res.ghosts.length, 10);

  S = board48([[2, 2, 4, 4], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]);
  T48.slide(S, 'right');
  assert.deepEqual(rows48(S)[0], [0, 0, 4, 8], 'a tile merges once per move');

  S = board48([[2, 0, 0, 0], [2, 0, 0, 0], [4, 0, 0, 0], [4, 0, 0, 0]]);
  T48.slide(S, 'down');
  assert.deepEqual(rows48(S).map(r => r[0]), [0, 0, 4, 8]);
  T48.slide(S, 'up');
  assert.deepEqual(rows48(S).map(r => r[0]), [4, 8, 0, 0]);

  S = board48([[2, 4, 8, 16], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]);
  res = T48.slide(S, 'left');
  assert.ok(!res.moved, 'a move that changes nothing is not a move');
  assert.equal(S.moves, 0);
});

test('2048: new tiles and the end of the game', () => {
  const S = T48.newState(mulberry32(4));
  assert.equal(S.tiles.length, 2);
  assert.ok(S.tiles.every(t => t.v === 2 || t.v === 4));
  const full = board48([[2, 4, 2, 4], [4, 2, 4, 2], [2, 4, 2, 4], [4, 2, 4, 2]]);
  assert.ok(!T48.canMove(full));
  assert.equal(T48.addRandom(full), null);
  full.tiles[0].v = 4;
  assert.ok(T48.canMove(full));
  assert.equal(T48.maxTile(full), 4);
});
