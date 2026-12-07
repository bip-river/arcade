// Pipes: the rules, with no screen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame, newBoard, lay, flow, pipeEnd, ahead, hint, hintWords, valid, boardRules, next, opp, exitOf, COLS, ROWS } from '../js/games/pipes.js';
import { channel, channels, squareSvg, N, E, S, W } from '../js/games/pipesart.js';

// A bare board: the tank at row 4, column 1, pointing east, nothing else on it.
function bare(mode = 'clock', queue = [E | W, E | W, E | W, E | W, E | W]) {
  const G = newGame(mode, 7);
  G.grid = new Array(COLS * ROWS).fill(0);
  G.tank = 4 * COLS + 1;
  G.grid[G.tank] = { tank: E, w: [null] };
  G.head = { i: G.tank, from: 0, ch: 0, f: 0 };
  G.queue = queue.slice();
  return G;
}
const at = (r, c) => r * COLS + c;

test('sides and neighbours', () => {
  assert.deepEqual([N, E, S, W].map(opp), [S, W, N, E]);
  assert.equal(next(at(0, 0), N), -1);
  assert.equal(next(at(0, 0), W), -1);
  assert.equal(next(at(0, 0), E), at(0, 1));
  assert.equal(next(at(ROWS - 1, COLS - 1), S), -1);
  assert.equal(channels(15).length, 2);
  assert.equal(channels(N | E).length, 1);
  assert.match(channel(N, E), /A50 50/);
  assert.match(channel(W, E), /L100 50/);
});

test('every piece and the tank draw without error', () => {
  for (const m of [E | W, N | S, N | E, E | S, S | W, W | N, 15]) assert.ok(squareSvg({ kind: 'pipe', mask: m, water: [[m & W ? W : N, 0.5]] }).length > 50);
  for (const style of ['brass', 'ink', 'walnut', 'glass']) assert.ok(squareSvg({ kind: 'tank', mask: E, wait: 0.5, style }).includes('circle'));
});

test('a new game deals a board that is fair', () => {
  for (let seed = 1; seed < 200; seed++) {
    const G = newGame(seed % 2 ? 'clock' : 'steps', seed);
    assert.ok(valid(G));
    const out = next(G.tank, G.grid[G.tank].tank);
    assert.ok(out >= 0 && !G.grid[out], 'the tank points at an open square');
    assert.equal(G.queue.length, 5);
  }
  const G = newGame('clock', 3);
  assert.equal(G.grid.filter(x => x && x.rock).length, 0, 'board 1 has no rocks');
  newBoard(G); newBoard(G);
  assert.equal(G.board, 3);
  assert.equal(G.grid.filter(x => x && x.rock).length, boardRules(3).rocks);
});

test('boards get harder', () => {
  const a = boardRules(1, 'clock'), b = boardRules(6, 'clock');
  assert.ok(b.target > a.target && b.wait < a.wait && b.speed < a.speed);
  assert.ok(boardRules(40, 'clock').speed >= 1.1);
  assert.ok(boardRules(1, 'steps').rate <= boardRules(5, 'steps').rate);
});

test('water runs along the pipe, scores each pipe, and spills at the open end', () => {
  const G = bare();
  lay(G, at(4, 2)); lay(G, at(4, 3));
  assert.equal(ahead(G), 2);
  const ev = flow(G, 2.5);
  assert.deepEqual(ev.map(e => e.fill), [at(4, 2), at(4, 3)]);
  assert.equal(G.filled, 2);
  assert.equal(G.score, 20);
  assert.ok(!G.spilt);
  const ev2 = flow(G, 1);
  assert.equal(ev2.at(-1).spill, at(4, 3));
  assert.equal(G.spilt.dir, E);
});

test('a pipe with water in it can’t be laid over; a dry one can', () => {
  const G = bare();
  lay(G, at(4, 2)); lay(G, at(0, 0));
  flow(G, 1.2);
  assert.equal(lay(G, at(4, 2)), null);
  assert.equal(lay(G, G.tank), null);
  assert.deepEqual(lay(G, at(0, 0)), { swapped: true, m: E | W });
});

test('a pipe that doesn’t face the water stops it', () => {
  const G = bare('clock', [N | S, E | W, E | W, E | W, E | W]);
  lay(G, at(4, 2));
  const ev = flow(G, 3);
  assert.equal(ev.length, 1);
  assert.equal(ev[0].spill, G.tank);
});

test('a crossing carries water both ways for a bonus', () => {
  // Tank east into a crossing, round a loop, and back down through the crossing.
  const G = bare('clock', [15, W | N, S | W, E | S, N | S]);
  for (const i of [at(4, 2), at(4, 3), at(3, 3), at(3, 2)]) lay(G, i);
  // Water: tank -> (4,2) cross W->E -> (4,3) W->N -> (3,3) S->W -> (3,2) E->S -> (4,2) cross N->S.
  const ev = flow(G, 6);
  const fills = ev.filter(e => e.fill != null);
  assert.deepEqual(fills.map(e => e.fill), [at(4, 2), at(4, 3), at(3, 3), at(3, 2), at(4, 2)]);
  assert.equal(fills.at(-1).cross, true);
  assert.equal(G.score, 5 * 10 + 50);
});

test('steps: a head start of pieces, then each piece moves the water on', () => {
  const G = bare('steps');
  G.wait = 2; G.rate = 1;
  lay(G, at(0, 0)); lay(G, at(0, 1));
  assert.equal(G.wait, 0);
  assert.equal(G.pending, 0);
  lay(G, at(0, 2));
  assert.equal(G.pending, 1);
});

test('pipes past the target score double, and the target pipe is marked', () => {
  const G = bare();
  G.target = 2;
  for (let c = 2; c <= 5; c++) lay(G, at(4, c));
  const ev = flow(G, 4.5);
  assert.equal(ev.find(e => e.long).fill, at(4, 3));
  assert.equal(G.score, 10 + 10 + 20 + 20);
});

test('the end of the pipe is followed through dry pipes', () => {
  const G = bare();
  lay(G, at(4, 2)); lay(G, at(4, 3));
  const end = pipeEnd(G);
  assert.equal(end.i, at(4, 4));
  assert.equal(end.from, W);
  assert.equal(end.length, 2);
  assert.equal(exitOf(G.grid[G.tank], 0), E);
});

test('hint: extend the pipe when the piece fits', () => {
  const G = bare();
  const h = hint(G);
  assert.equal(h.why, 'extend');
  assert.equal(h.i, at(4, 2));
  assert.ok(hintWords(G, h).length > 10);
});

test('hint: park a piece that doesn’t fit, a square beyond, facing the pipe', () => {
  const G = bare('clock', [N | S, E | W, E | W, E | W, E | W]);
  const h = hint(G);
  assert.equal(h.why, 'park');
  const j = h.i;
  // One step from the end square, and the piece opens back toward it.
  assert.ok([at(3, 2), at(5, 2)].includes(j), String(j));
});

test('hint: lay over a dry piece that blocks the end', () => {
  const G = bare();
  G.grid[at(4, 2)] = { m: N | S, w: [null] };
  assert.equal(hint(G).why, 'swap');
});

test('hint: once the pipe is long enough, it says so', () => {
  const G = bare();
  G.target = 2;
  lay(G, at(4, 2)); lay(G, at(4, 3));
  assert.equal(hint(G).why, 'long');
});

test('hint: a piece with nowhere useful goes out of the way, on an empty square', () => {
  const G = bare('clock', [N | S, E | W, E | W, E | W, E | W]);
  // Block both squares beside the end so there is nowhere to park.
  G.grid[at(3, 2)] = { rock: 1 }; G.grid[at(5, 2)] = { rock: 1 }; G.grid[at(4, 3)] = { rock: 1 };
  const h = hint(G);
  assert.equal(h.why, 'aside');
  assert.equal(G.grid[h.i], 0);
});

test('a played game always ends, and its state saves and loads', () => {
  for (let seed = 1; seed < 60; seed++) {
    const G = newGame('clock', seed);
    let guard = 0;
    while (!G.spilt && guard++ < 400) {
      const h = hint(G);
      if (h && h.i >= 0) lay(G, h.i);
      flow(G, 0.5);
    }
    assert.ok(G.spilt, 'the water spilled in the end');
    assert.ok(valid(JSON.parse(JSON.stringify(G))));
  }
});
