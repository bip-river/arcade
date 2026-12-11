// Hints: a hint is always a move the rules allow; where a solver stands behind it,
// following the hints wins; and "no winning moves left" is only ever said when true.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { mk, isUp } from '../js/core/cards.js';
import { mulberry32 } from '../js/core/util.js';
import { SPARE } from './fixtures/winnable-deals.mjs';
import * as K from '../js/games/klondike.js';
import * as PY from '../js/games/pyramid.js';
import * as G from '../js/games/golf.js';
import * as FC from '../js/games/freecell.js';
import * as M from '../js/games/mines.js';
import * as T48 from '../js/games/g2048.js';

const CARD_GAMES = {
  'klondike-1': [K, K.winnable(1), S => K.isWon(S)],
  'klondike-3': [K, K.winnable(3), S => K.isWon(S)],
  pyramid: [PY, PY.winnable(), S => PY.left(S.piles) === 0],
  golf: [G, G.winnable(false), S => G.left(S.piles) === 0],
  'golf-wrap': [G, G.winnable(true), S => G.left(S.piles) === 0],
};

test('following the hints, and nothing else, wins every deal tried', () => {
  for (const [kind, [game, w, won]] of Object.entries(CARD_GAMES)) {
    for (const seed of SPARE[kind].slice(0, 8)) {
      const S = w.deal(seed);
      let plan = null, steps = 0;
      while (!won(S)) {
        assert.ok(++steps < 400, `${kind} deal ${seed}: still not won after 400 hints`);
        const h = game.hintFor(S, plan);
        if (h.kind === 'finish') { let n = 400; while (!K.isWon(S) && n-- > 0) assert.ok(K.finishStep(S)); break; }
        assert.equal(h.kind, 'win', `${kind} deal ${seed}, hint ${steps}: no winning line offered`);
        plan = h.line;
        // one move, through the game's own rules; a move they do not allow fails here
        const before = JSON.stringify(S.piles);
        game.replay(S, [h.move]);
        assert.notEqual(JSON.stringify(S.piles), before, `${kind} deal ${seed}: the hinted move could not be made`);
      }
      assert.ok(won(S));
    }
  }
});

test('a hint does not depend on having asked before', () => {
  // The same position with and without a remembered line gives a winning move either way.
  for (const [kind, [game, w]] of Object.entries(CARD_GAMES)) {
    const S = w.deal(SPARE[kind][20]);
    const a = game.hintFor(S), b = game.hintFor(S, a.line), c = game.hintFor(S, [{ turn: true }, { play: 't0' }]);
    assert.equal(a.kind, 'win'); assert.equal(b.kind, 'win'); assert.equal(c.kind, 'win');
    assert.deepEqual(b.move, a.move);
  }
});

// ---------- Klondike: "no winning moves left" ----------

// Every position that can be reached by legal moves, using the game's own rules and
// nothing from the solver. Returns 'win', 'none' (all tried, no win) or 'too many'.
function everyLine(S0, limit) {
  const key = S => JSON.stringify(S.piles);
  const seen = new Set([key(S0)]);
  const queue = [S0];
  const copy = S => JSON.parse(JSON.stringify(S));
  while (queue.length) {
    const S = queue.pop(), P = S.piles;
    if (K.isWon(S)) return 'win';
    const next = [];
    if (P.stock.length || P.waste.length) { const N = copy(S); K.drawFromStock(N, true); next.push(N); }
    const sources = [];
    if (P.waste.length) sources.push(['waste', P.waste.length - 1]);
    for (const f of K.F) if (P[f].length) sources.push([f, P[f].length - 1]);
    for (const t of K.T) for (let i = 0; i < P[t].length; i++) if (isUp(P[t][i])) sources.push([t, i]);
    for (const [from, i] of sources) {
      const v = P[from][i], last = i === P[from].length - 1;
      for (const to of [...K.F, ...K.T]) {
        if (to === from) continue;
        const ok = to[0] === 'f' ? last && from[0] !== 'f' && K.toFoundation(P, v, to) : K.toTableau(P, v, to);
        if (!ok) continue;
        const N = copy(S); K.moveCards(N, from, i, to); next.push(N);
      }
    }
    for (const N of next) {
      const k = key(N);
      if (seen.has(k)) continue;
      if (seen.size >= limit) return 'too many';
      seen.add(k); queue.push(N);
    }
  }
  return 'none';
}

test('Klondike: "no winning moves left" is said only when every legal line has been tried', () => {
  let confirmed = 0, undecided = 0;
  for (const draw of [1, 3]) {
    for (let seed = 1; seed <= 200 && confirmed < (draw === 1 ? 7 : 14); seed++) {
      const S = K.dealKlondike(seed, draw);
      // play sensible moves until nothing but turning the stock is left, then ask
      let turns = 0;
      for (let step = 0; step < 400 && turns < 30 && !K.isWon(S); step++) {
        const m = K.anyMove(S);
        if (!m) break;
        if (m.turn) { K.drawFromStock(S, true); turns++; } else { K.replay(S, [m]); turns = 0; }
      }
      if (K.isWon(S) || !K.deadEnd(S)) continue;
      const truth = everyLine(S, 5000);
      assert.notEqual(truth, 'win', `draw ${draw} deal ${seed}: called a dead end, but a win can be reached`);
      if (truth === 'none') confirmed++; else undecided++;
    }
  }
  if (process.env.SHOW) console.log('dead ends confirmed', confirmed, 'too large to check', undecided);
  assert.ok(confirmed >= 12, `only ${confirmed} dead ends could be checked in full (${undecided} too large to check)`);
});

test('Klondike: a position that can still be won is never called a dead end', () => {
  for (const draw of [1, 3]) {
    for (const seed of SPARE['klondike-' + draw].slice(0, 25)) {
      const w = K.winnable(draw), S = w.deal(seed), line = w.solve(w.deal(seed)).moves;
      for (let k = 0; k < line.length; k++) {
        assert.equal(K.deadEnd(S), false, `draw ${draw} deal ${seed}, move ${k}`);
        K.replay(S, [line[k]]);
        if (K.isWon(S)) break;
      }
    }
  }
});

// A deal that can't be won still gets a move while any move gets further (Jack: "sometimes
// there are no hints available"). Positions come from playing deals badly at random until
// the solver proves them lost; from there the hints are followed to the end.
test('Klondike: a lost position still gets a hint that can be played, while one gets further', () => {
  const rnd = mulberry32(2026);
  const progress = S => K.F.reduce((n, f) => n + S.piles[f].length, 0) - 2 * K.T.reduce((n, t) => n + S.piles[t].filter(v => !isUp(v)).length, 0);
  let lost = 0, withMove = 0;
  for (let g = 0; g < 30 && lost < 8; g++) {
    const draw = g % 2 ? 3 : 1, S = K.dealKlondike(7000 + g, draw);
    let h = null;
    for (let step = 0; step < 300 && !K.isWon(S); step++) {
      if (step % 5 === 0 && (h = K.hintFor(S)).kind === 'lost') break;
      const m = K.anyMove(S);
      if (!m) break;
      if (m.turn || rnd() < 0.35) K.drawFromStock(S, true); else K.replay(S, [m]);
    }
    if (!h || h.kind !== 'lost') continue;
    lost++;
    if (h.move) withMove++;
    const start = progress(S);
    for (let k = 0; k < 200 && h.kind === 'lost' && h.move; k++) {
      const before = JSON.stringify(S.piles);
      K.replay(S, [h.move]);
      assert.notEqual(JSON.stringify(S.piles), before, `deal ${S.seed}: the hinted move could not be made`);
      h = K.hintFor(S);
    }
    assert.ok(progress(S) >= start, `deal ${S.seed}: following the hints lost ground`);
  }
  if (process.env.SHOW) console.log('lost positions', lost, 'with a move', withMove);
  assert.ok(lost >= 4, `only ${lost} lost positions found`);
  assert.ok(withMove >= 4, `only ${withMove} of ${lost} lost positions got a move`);
});

// ---------- FreeCell ----------

test('FreeCell: the hint is always a move the rules allow, and there is one whenever a move exists', () => {
  for (const game of [1, 617, 5000, 31999]) {
    const P = FC.dealFreecell(game).piles;
    for (let step = 0; step < 150; step++) {
      const auto = FC.safeAuto(P);
      if (auto) { P[auto[1]].push(P[auto[0]].pop()); continue; }
      if (FC.isWon(P)) break;
      const m = FC.hintMove(P);
      if (!m) { assert.equal(FC.hasMoves(P), false, `game ${game}: moves exist but no hint`); break; }
      assert.ok(FC.canMove(P, m.from, m.i, m.to), `game ${game}, step ${step}: ${JSON.stringify(m)} is not allowed`);
      assert.ok(m.from[0] !== 't' || FC.isRun(P[m.from], m.i));
      P[m.to].push(...P[m.from].splice(m.i));
    }
  }
});

// ---------- Mines ----------

test('Mines: a hint is always a safe, unopened square, and following hints clears the board', () => {
  const rnd = mulberry32(8);
  for (const L of Object.values(M.LEVELS)) {
    for (let round = 0; round < 6; round++) {
      const B = M.newBoard(L.cols, L.rows, L.mines, 'x');
      assert.equal(M.hintFor(B), null, 'no hint before the first dig');
      M.reveal(B, Math.floor(rnd() * L.cols * L.rows), rnd);
      let hints = 0;
      while (!B.over) {
        const h = M.hintFor(B);
        assert.ok(h, `${L.name}: no hint with ${L.cols * L.rows - L.mines - B.opened} safe squares still closed`);
        assert.ok(!B.mine[h.cell] && !B.open[h.cell], `${L.name}: the hinted square is not a closed, safe one`);
        for (const i of h.from) assert.ok(B.open[i] && B.adj[i] > 0, 'the squares that show it are open numbers');
        for (const i of h.mines) assert.ok(B.mine[i] && !B.open[i], 'a square said to be a mine is one');
        // sometimes the player has a wrong flag down, or has opened another safe square first
        if (hints % 7 === 3) { const j = B.mine.findIndex((m, i) => !m && !B.open[i] && i !== h.cell); if (j >= 0) M.reveal(B, j); }
        if (!B.over && !B.open[h.cell]) M.reveal(B, h.cell);
        hints++;
      }
      assert.ok(B.won, `${L.name}: following hints hit a mine`);
    }
  }
});

test('Mines: a flag on a safe square does not mislead the hint', () => {
  const rnd = mulberry32(21);
  const B = M.newBoard(9, 9, 10, 'x');
  M.reveal(B, 40, rnd);
  const h = M.hintFor(B);
  M.toggleFlag(B, h.cell);                       // the player wrongly flags the safe square
  assert.deepEqual(M.hintFor(B), h);
});

// ---------- 2048 ----------

test('2048: the suggestion is a direction that moves the board, or nothing when none does', () => {
  const rnd = mulberry32(4);
  const S = T48.newState(rnd);
  for (let k = 0; k < 300 && T48.canMove(S); k++) {
    const dir = T48.suggest(S);
    assert.ok(['left', 'right', 'up', 'down'].includes(dir));
    const before = JSON.stringify(S.tiles.map(t => [t.r, t.c, t.v]));
    assert.ok(T48.slide(S, dir).moved, 'the suggested direction moves something');
    assert.notEqual(JSON.stringify(S.tiles.map(t => [t.r, t.c, t.v])), before);
    T48.addRandom(S, rnd);
  }
  const top = Math.max(...S.tiles.map(t => t.v));
  assert.ok(top >= 256, `following suggestions reached only ${top}`);
  assert.equal(T48.canMove(S) ? 'x' : T48.suggest(S), T48.canMove(S) ? 'x' : null);
});
