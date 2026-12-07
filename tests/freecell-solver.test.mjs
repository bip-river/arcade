// The FreeCell solver. A win counts only when its line replays through the game's own
// rules; "cannot be won" is checked against the published list of unwinnable deals and
// against a plain search, written separately here, that tries every one-card move.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { mk } from '../js/core/cards.js';
import { mulberry32 } from '../js/core/util.js';
import { solveFreecell } from '../js/solve/freecell.js';
import * as FC from '../js/games/freecell.js';

const copy = S => JSON.parse(JSON.stringify(S));
const W = FC.winnable();

test('FreeCell: every winning line the solver finds really wins, by the game\'s own rules', () => {
  for (let game = 1; game <= 60; game++) {
    const r = W.solve(W.deal(game));
    assert.ok(r.moves, `game ${game}: no line found in ${r.nodes} positions`);
    assert.ok(W.replay(W.deal(game), r.moves), `game ${game}: the line does not win`);
  }
});

test('FreeCell: replaying is strict: a line with a move missing, or out of order, does not count', () => {
  const line = W.solve(W.deal(1)).moves;
  assert.ok(W.replay(W.deal(1), line));
  assert.ok(!W.replay(W.deal(1), line.slice(1)));
  assert.ok(!W.replay(W.deal(1), [...line].reverse()));
  assert.ok(!W.replay(W.deal(1), line.slice(0, -1)));
  assert.ok(!W.replay(W.deal(1), []));
});

test('FreeCell: game 11982, the best known unwinnable deal, is proved unwinnable', () => {
  const r = solveFreecell(FC.dealFreecell(11982), { nodes: 300000 });
  assert.equal(r.moves, null);
  assert.equal(r.gaveUp, false, `gave up after ${r.nodes} positions`);
});

// Every one-card move the rules allow, home included, with no moves made on the player's
// behalf: slow, but simple enough to trust. Returns true, false, or null if it ran out.
function bruteForce(S, cap = 400000) {
  const seen = new Set();
  const stack = [copy(S.piles)];
  const all = [...FC.C, ...FC.T];
  while (stack.length) {
    const P = stack.pop();
    if (FC.isWon(P)) return true;
    const k = FC.C.map(c => P[c].join()).sort().join('/') + '#' + FC.T.map(t => P[t].join()).sort().join('/');
    if (seen.has(k)) continue;
    if (seen.add(k).size > cap) return null;
    for (const from of all) {
      const p = P[from];
      if (!p.length) continue;
      const i = p.length - 1;
      for (const to of [...all, ...FC.F]) {
        if (!FC.canMove(P, from, i, to)) continue;
        const Q = copy(P);
        Q[to].push(Q[from].pop());
        stack.push(Q);
      }
    }
  }
  return false;
}

// Positions met in play: a deal, then some random legal moves.
function midgame(game, steps, rnd) {
  const S = FC.dealFreecell(game), P = S.piles;
  for (let k = 0; k < steps; k++) {
    const legal = [];
    for (const from of [...FC.C, ...FC.T]) {
      const p = P[from];
      for (let i = 0; i < p.length; i++) {
        if (from[0] === 't' && !FC.isRun(p, i)) continue;
        for (const to of [...FC.C, ...FC.T, ...FC.F]) if (FC.canMove(P, from, i, to)) legal.push([from, i, to]);
      }
    }
    if (!legal.length) break;
    const [from, i, to] = legal[Math.floor(rnd() * legal.length)];
    P[to].push(...P[from].splice(i));
  }
  return S;
}

test('FreeCell: in positions met in play, "cannot be won" agrees with a plain search, and wins replay', () => {
  const rnd = mulberry32(11);
  let lost = 0, won = 0;
  for (let game = 1; game <= 80; game++) {
    const S = midgame(game, 8 + (game % 12), rnd);
    const r = solveFreecell(S, { nodes: 30000 });
    if (r.moves) {
      won++;
      assert.ok(W.replay(copy(S), r.moves), `game ${game}: the line does not win`);
    } else if (!r.gaveUp) {
      const check = bruteForce(S);
      if (check === null) continue;
      lost++;
      assert.equal(check, false, `game ${game}: said lost, but a plain search wins it`);
    }
  }
  assert.ok(lost >= 10 && won >= 10, `only ${lost} lost and ${won} won positions were checked`);
});

test('FreeCell: aces that went to foundation piles out of order are tracked', () => {
  // Game 1 with its two aces sent home by hand, to the third and first piles in turn.
  const S = FC.dealFreecell(1), P = S.piles;
  const take = id => { for (const t of FC.T) { const i = P[t].indexOf(mk(id)); if (i >= 0) return P[t].splice(i, 1)[0]; } };
  P.f2.push(take(0));        // ace of clubs
  P.f0.push(take(1));        // ace of diamonds
  const line = solveFreecell(S, { nodes: 100000 }).moves;
  assert.ok(line && W.replay(copy(S), line));
  for (const m of line) if (m.to[0] === 'f') assert.ok(['f0', 'f1', 'f2', 'f3'].includes(m.to));
});

test('FreeCell: hint is the first move of a winning line, kept while it holds, and says when the game is lost', () => {
  const S = FC.dealFreecell(5);
  const h = FC.hintFor(S);
  assert.equal(h.kind, 'win');
  assert.ok(FC.canMove(S.piles, h.move.from, h.move.i, h.move.to));
  // The same line is used again once its first move is made.
  const P = S.piles;
  P[h.move.to].push(...P[h.move.from].splice(h.move.i));
  for (let m = FC.safeAuto(P); m; m = FC.safeAuto(P)) P[m[1]].push(P[m[0]].pop());
  const again = FC.hintFor(S, h.line);
  assert.deepEqual(again.line, h.line.slice(1));
  // A position from careless play that the solver calls lost, checked by the plain search.
  const rnd = mulberry32(3);
  let lost = null;
  for (let game = 1; game <= 200 && !lost; game++) {
    const T = midgame(game, 40, rnd);
    if (FC.hintFor(T).kind === 'lost') lost = T;
  }
  assert.ok(lost, 'no lost position found');
  assert.equal(bruteForce(lost), false);
});
