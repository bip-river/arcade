// Deals are plain shuffles, minus any the app can prove hopeless on the spot. These
// tests keep the solvers honest (a line they find really wins), keep "hopeless" honest
// (it is only said when true), and check that Mines boards never force a guess.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { mk } from '../js/core/cards.js';
import { mulberry32 } from '../js/core/util.js';
import { dealSeed } from '../js/core/deals.js';
import { SPARE } from './fixtures/winnable-deals.mjs';
import { solveKlondike } from '../js/solve/klondike.js';
import { solvePyramid } from '../js/solve/pyramid.js';
import { solveGolf } from '../js/solve/golf.js';
import { reason, layMines, workOut } from '../js/solve/mines.js';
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

test('every deal in the list of known winnable deals is winnable', () => {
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

// ---------- dealing ----------

const DEALT = {
  'klondike-1': [s => K.dealKlondike(s, 1), K.hopeless, S => solveKlondike(S, { nodes: 300000, all: true })],
  'klondike-3': [s => K.dealKlondike(s, 3), K.hopeless, S => solveKlondike(S, { nodes: 300000, all: true })],
  pyramid: [PY.dealPyramid, PY.hopeless, S => solvePyramid(S, { nodes: 120000 })],
  golf: [s => G.dealGolf(s, false), G.hopeless, S => solveGolf(S, { nodes: 3000000 })],
  'golf-wrap': [s => G.dealGolf(s, true), G.hopeless, S => solveGolf(S, { nodes: 3000000 })],
};

test('dealing: passes over a hopeless deal, does not repeat the last deal, and never waits long', () => {
  const deal = seed => ({ seed });
  let n = 0;
  const count = () => ++n;
  assert.equal(dealSeed({ deal, hopeless: S => S.seed < 4, rnd: count }), 4);
  n = 0;
  assert.equal(dealSeed({ deal, hopeless: () => false, avoid: 1, rnd: count }), 2);
  // out of time: the next shuffle is dealt without the check
  n = 0;
  assert.equal(dealSeed({ deal, hopeless: () => true, limitMs: -1, rnd: count }), 1);
});

test('no deal known to be winnable is ever called hopeless', () => {
  for (const [kind, [deal, hopeless]] of Object.entries(DEALT)) {
    for (const seed of SPARE[kind]) assert.equal(hopeless(deal(seed)), false, `${kind} deal ${seed} can be won, but was called hopeless`);
  }
});

test('a deal called hopeless stays unwon under a far longer search', () => {
  for (const [kind, [deal, hopeless, deep]] of Object.entries(DEALT)) {
    let checked = 0;
    for (let seed = 1; seed <= 400 && checked < 4; seed++) {
      if (!hopeless(deal(seed))) continue;
      checked++;
      assert.equal(deep(deal(seed)).moves, null, `${kind} deal ${seed} was called hopeless, but a longer search wins it`);
    }
    assert.ok(checked >= 1, `${kind}: no hopeless deal among 400 to check`);
  }
});

test('a dealt game is never one the app could have proved hopeless', () => {
  for (const [kind, [deal, hopeless]] of Object.entries(DEALT)) {
    const rnd = mulberry32(42);
    for (let k = 0; k < 6; k++) {
      const seed = dealSeed({ deal, hopeless, rnd: () => Math.floor(rnd() * 2147483646) + 1, limitMs: 5000 });
      assert.equal(hopeless(deal(seed)), false, `${kind}: dealt ${seed}, which is provably hopeless`);
    }
  }
});

test('Pyramid: no position on a winning line is ever called stuck', () => {
  for (const seed of SPARE.pyramid.slice(0, 40)) {
    const S = PY.dealPyramid(seed);
    const line = solvePyramid(PY.dealPyramid(seed), { nodes: 400000 }).moves;
    assert.ok(line, `deal ${seed} is listed as winnable`);
    for (let k = 0; k <= line.length; k++) {
      assert.equal(PY.stuckCard(S.piles), false, `deal ${seed}: called stuck ${k} moves into a line that wins`);
      if (k < line.length) PY.replay(S, [line[k]]);        // plays the one move
    }
    for (let k = 0; k < PY.SLOTS; k++) assert.equal(S.piles['p' + k].length, 0, `deal ${seed}: the line did not clear the pyramid`);
  }
});

test('Pyramid: a card whose four partners all lie above or below it marks a deal as hopeless', () => {
  let stuck = 0;
  for (let seed = 1; seed <= 300; seed++) {
    const S = PY.dealPyramid(seed);
    if (!PY.stuckCard(S.piles)) continue;
    stuck++;
    if (stuck <= 12) assert.equal(solvePyramid(S, { nodes: 60000 }).moves, null, `deal ${seed} has a stuck card, yet a win was found`);
  }
  assert.ok(stuck > 15 && stuck < 80, `${stuck} of 300 deals have a stuck card`);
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

test('Mines: the thorough reasoning finds exactly what is certain, checked against every possible layout', () => {
  const rnd = mulberry32(77);
  let boardsWithSafe = 0, needThorough = 0;
  for (let round = 0; round < 400; round++) {
    const cols = 4 + (round % 2), rows = 4, n = cols * rows, total = 3 + (round % 4);
    const B = M.newBoard(cols, rows, total, 'x');
    const cells = Array.from({ length: n }, (_, i) => i);
    for (let k = 0; k < total; k++) { const j = k + Math.floor(rnd() * (n - k)); [cells[k], cells[j]] = [cells[j], cells[k]]; B.mine[cells[k]] = 1; }
    for (let i = 0; i < n; i++) B.adj[i] = M.neighbors(B, i).reduce((a, j) => a + B.mine[j], 0);
    B.placed = true;
    const safeOnes = cells.slice(total);
    M.reveal(B, safeOnes[0]);
    if (round % 3 === 0 && !B.over) M.reveal(B, safeOnes[1]);
    if (B.over) continue;
    // every way of placing the mines that agrees with the numbers showing
    const unknown = []; for (let i = 0; i < n; i++) if (!B.open[i]) unknown.push(i);
    const everMined = new Set(), alwaysMined = new Set(unknown);
    const pick = [];
    const fits = () => { for (let i = 0; i < n; i++) if (B.open[i] && M.neighbors(B, i).reduce((a, j) => a + (pick.includes(j) ? 1 : 0), 0) !== B.adj[i]) return false; return true; };
    const choose = from => {
      if (pick.length === total) {
        if (fits()) { for (const j of pick) everMined.add(j); for (const j of [...alwaysMined]) if (!pick.includes(j)) alwaysMined.delete(j); }
        return;
      }
      for (let u = from; u <= unknown.length - (total - pick.length); u++) { pick.push(unknown[u]); choose(u + 1); pick.pop(); }
    };
    choose(0);
    const certainSafe = unknown.filter(j => !everMined.has(j));
    const w = workOut(cols, rows, total, B.open, B.adj);
    for (const j of w.safe) assert.ok(certainSafe.includes(j), `round ${round}: square ${j} was called safe but is mined in some layout`);
    for (const j of w.mines) assert.ok(alwaysMined.has(j), `round ${round}: square ${j} was called a mine but is clear in some layout`);
    if (certainSafe.length) {
      boardsWithSafe++;
      assert.ok(w.safe.length > 0, `round ${round}: a square is certainly safe, but none was found`);
      if (w.hint.how === 'every') needThorough++;
    } else assert.equal(w.safe.length, 0);
  }
  assert.ok(boardsWithSafe > 60 && needThorough > 3, `${boardsWithSafe} positions had a certain square; ${needThorough} needed the thorough step`);
});

test('Klondike winnable deals: a proven seed really wins by the game\'s rules, for both draws', () => {
  for (const draw of [1, 3]) {
    const r = mulberry32(draw * 101);
    for (let n = 0; n < 6; n++) {
      const { seed, proven } = K.winnableSeed(draw, { rnd: () => Math.floor(r() * 2147483646) + 1, limitMs: 5000 });
      assert.ok(proven, 'a winnable deal is found within the time');
      const S = K.dealKlondike(seed, draw), line = solveKlondike(K.dealKlondike(seed, draw), { nodes: 30000 }).moves;
      assert.ok(K.replay(S, line) && K.isWon(S), 'its winning line wins');
    }
  }
});
