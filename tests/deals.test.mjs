// Winnable-only deals: a deal is only ever dealt after a solver has found a way to
// win it AND that line has been played through the game's own rules.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { mk } from '../js/core/cards.js';
import { mulberry32 } from '../js/core/util.js';
import { winnableSeed } from '../js/core/deals.js';
import { SPARE } from '../js/solve/spare.js';
import { solvePyramid } from '../js/solve/pyramid.js';
import { solveGolf } from '../js/solve/golf.js';
import { reason, layMines } from '../js/solve/mines.js';
import * as K from '../js/games/klondike.js';
import * as PY from '../js/games/pyramid.js';
import * as G from '../js/games/golf.js';
import * as FC from '../js/games/freecell.js';
import * as M from '../js/games/mines.js';

const KINDS = {
  'klondike-1': K.winnable(1),
  'klondike-3': K.winnable(3),
  pyramid: PY.winnable(),
  golf: G.winnable(false),
  'golf-wrap': G.winnable(true),
};

test('every winning line a solver finds really wins, by the game\'s own rules', () => {
  for (const [kind, w] of Object.entries(KINDS)) {
    let found = 0;
    for (let seed = 1; seed <= 120; seed++) {
      const line = w.solve(w.deal(seed)).moves;
      if (!line) continue;
      found++;
      assert.ok(w.replay(w.deal(seed), line), `${kind} deal ${seed}: the solver's line does not win`);
    }
    assert.ok(found >= 5, `${kind}: only ${found} of 120 deals solved`);
  }
});

test('replaying is strict: a line with a move missing, or out of order, does not count', () => {
  for (const [kind, w] of Object.entries(KINDS)) {
    let seed = 1, line = null;
    while (!(line = w.solve(w.deal(seed)).moves)) seed++;
    assert.ok(w.replay(w.deal(seed), line));
    assert.ok(!w.replay(w.deal(seed), line.slice(1)), `${kind}: accepted a line with its first move missing`);
    assert.ok(!w.replay(w.deal(seed), [...line].reverse()), `${kind}: accepted a line played backwards`);
    assert.ok(!w.replay(w.deal(seed), []), `${kind}: accepted an empty line`);
  }
});

test('every spare deal is winnable', () => {
  for (const [kind, w] of Object.entries(KINDS)) {
    const list = SPARE[kind];
    assert.ok(list.length >= 100, `${kind}: only ${list.length} spare deals`);
    assert.equal(new Set(list).size, list.length, `${kind}: a spare deal is listed twice`);
    for (const seed of list) {
      const line = w.solve(w.deal(seed)).moves;
      assert.ok(line && w.replay(w.deal(seed), line), `${kind} spare deal ${seed} is not winnable`);
    }
  }
});

test('a new deal is always one that was solved and replayed', () => {
  for (const [kind, w] of Object.entries(KINDS)) {
    const rnd = mulberry32(42);
    for (let k = 0; k < 6; k++) {
      const seed = winnableSeed({ ...w, rnd: () => Math.floor(rnd() * 2147483646) + 1, limitMs: 5000 });
      const line = w.solve(w.deal(seed)).moves;
      assert.ok(line && w.replay(w.deal(seed), line), `${kind}: dealt ${seed}, which was not shown to be winnable`);
    }
  }
});

test('the search for a deal: skips unsolved deals, distrusts the solver, avoids a repeat, falls back to the spares', () => {
  const deal = seed => ({ seed });
  const solve = S => ({ moves: S.seed % 5 === 0 ? ['win'] : null });
  let n = 0;
  const count = () => ++n;
  assert.equal(winnableSeed({ deal, solve, rnd: count }), 5);
  // a solver that claims a win the rules do not bear out is not believed
  n = 0;
  assert.equal(winnableSeed({ deal, solve, replay: S => S.seed === 15, rnd: count }), 15);
  // the deal just played is not dealt again
  n = 0;
  assert.equal(winnableSeed({ deal, solve, avoid: 5, rnd: count }), 10);
  // no time to search: a spare deal, and not the one just played
  for (let k = 0; k < 20; k++) assert.equal(winnableSeed({ deal, solve, spare: [7, 9], avoid: 7, limitMs: 0 }), 9);
  // nothing solves: a spare deal rather than an unchecked one
  assert.equal(winnableSeed({ deal, solve: () => ({ moves: null }), spare: [77], limitMs: 30 }), 77);
});

// ---------- positions that cannot be won ----------

test('Pyramid: a 6 resting on all four 7s can never be cleared, and the solver says so', () => {
  const ids = Array.from({ length: 52 }, (_, i) => i);
  const take = rank => ids.splice(ids.findIndex(id => (id >> 2) + 1 === rank), 1)[0];
  const piles = { stock: [], draw: [], waste: [], out: [] };
  const fixed = { 24: take(6), 11: take(7), 12: take(7), 17: take(7), 18: take(7) };
  for (let k = 0; k < 28; k++) piles['p' + k] = [mk(k in fixed ? fixed[k] : ids.pop(), true)];
  while (ids.length) piles.stock.push(mk(ids.pop(), false));
  piles.draw.push(piles.stock.pop() | 1);
  const S = { piles, seed: 0, passes: 0, moves: 0, time: 0, won: false, counted: false };
  assert.equal(solvePyramid(S, { nodes: 200000 }).moves, null);
});

test('Golf: a king lying on all four queens can never be played, and the solver says so', () => {
  const ids = Array.from({ length: 52 }, (_, i) => i);
  const take = rank => ids.splice(ids.findIndex(id => (id >> 2) + 1 === rank), 1)[0];
  const piles = { stock: [], waste: [] };
  piles.t0 = [take(12), take(12), take(12), take(12), take(13)].map(id => mk(id, true));
  for (let c = 1; c < 7; c++) piles['t' + c] = [0, 1, 2, 3, 4].map(() => mk(ids.pop(), true));
  while (ids.length) piles.stock.push(mk(ids.pop(), false));
  piles.waste.push(piles.stock.pop() | 1);
  const S = { piles, seed: 0, wrap: false, moves: 0, time: 0, won: false, counted: false };
  const r = solveGolf(S, { nodes: 3000000 });
  assert.equal(r.moves, null);
  assert.equal(r.gaveUp, false, 'the whole game was searched');
});

// ---------- FreeCell ----------

test('FreeCell: the eight games that cannot be won are never dealt at random', () => {
  assert.equal(FC.UNWINNABLE.size, 8);
  assert.ok(FC.UNWINNABLE.has(11982));
  // a random source that keeps landing on 11982 first
  const picks = [11981 / 32000 + 1e-9, 0.5];
  let i = 0;
  assert.equal(Math.floor(picks[0] * 32000) + 1, 11982);
  assert.equal(FC.randomGame(() => picks[i++]), 16001);
  const rnd = mulberry32(3);
  for (let k = 0; k < 5000; k++) { const g = FC.randomGame(rnd); assert.ok(g >= 1 && g <= 32000 && !FC.UNWINNABLE.has(g)); }
});

// ---------- Mines ----------

const boardFrom = (cols, rows, count, safe, rnd) => {
  // an ordinary random board, with the first dig and its neighbours kept clear
  const n = cols * rows, keep = new Set([safe]);
  const x = safe % cols, y = (safe / cols) | 0;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const nx = x + dx, ny = y + dy;
    if (nx >= 0 && nx < cols && ny >= 0 && ny < rows) keep.add(ny * cols + nx);
  }
  const pool = [];
  for (let i = 0; i < n; i++) if (!keep.has(i)) pool.push(i);
  const mine = new Uint8Array(n);
  for (let k = 0; k < count; k++) {
    const j = k + Math.floor(rnd() * (pool.length - k));
    [pool[k], pool[j]] = [pool[j], pool[k]];
    mine[pool[k]] = 1;
  }
  return mine;
};

test('Mines: the reasoning never concludes anything a board contradicts', () => {
  const rnd = mulberry32(11);
  let solved = 0;
  for (const [cols, rows, count] of [[9, 9, 10], [16, 16, 40], [30, 16, 99], [16, 30, 99]]) {
    for (let k = 0; k < 500; k++) {
      const safe = Math.floor(rnd() * cols * rows);
      const r = reason(cols, rows, boardFrom(cols, rows, count, safe, rnd), safe);
      assert.equal(r.unsound, false);
      if (r.solved) solved++;
    }
  }
  assert.ok(solved > 300 && solved < 1900, `${solved} of 2000 random boards needed no guess`);
});

test('Mines: every board laid can be finished without a guess, wherever the first dig lands', () => {
  const rnd = mulberry32(5);
  for (const L of Object.values(M.LEVELS)) {
    for (const [cols, rows] of [[L.cols, L.rows], [L.rows, L.cols]]) {
      const n = cols * rows;
      const spots = [0, cols - 1, n - 1, cols * ((rows / 2) | 0), ((rows / 2) | 0) * cols + ((cols / 2) | 0)];
      for (let k = 0; k < 12; k++) spots.push(Math.floor(rnd() * n));
      for (const first of spots) {
        const B = M.newBoard(cols, rows, L.mines, 'x');
        const opened = M.reveal(B, first, rnd);
        assert.equal(B.mine.reduce((a, b) => a + b, 0), L.mines);
        assert.ok(opened.length >= 4, 'the first dig opens a clearing');
        const r = reason(cols, rows, B.mine, first);
        assert.ok(r.solved && !r.unsound, `${L.name} ${cols}x${rows}, first dig at ${first}: a guess is needed`);
      }
    }
  }
});

test('Mines: a board that leaves a coin toss is not accepted', () => {
  // One row of seven. Mines wall off both end squares, and one of the two ends
  // hides the last mine. No number touches either end, so nothing tells them apart.
  const mine = new Uint8Array(7);
  mine[0] = 1; mine[1] = 1; mine[5] = 1;
  const r = reason(7, 1, mine, 3);
  assert.equal(r.unsound, false);
  assert.equal(r.solved, false);
  // With the last mine counted out, the same row needs no guess.
  mine[0] = 0;
  assert.equal(reason(7, 1, mine, 3).solved, true);
  assert.equal(layMines(9, 9, 10, 40, mulberry32(1)).reduce((a, b) => a + b, 0), 10);
});
