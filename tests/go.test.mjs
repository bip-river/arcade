// Go: the rules, counting, the computer player and the drawing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Board, replay, step, refusal, over, score, KOMI, BLACK, WHITE, PASS } from '../js/games/gorules.js';
import { Search, thinkNow, deadStones, estimate, playout, rng, reason, LEVELS } from '../js/solve/go.js';
import { boardSvg, stoneSvg, stars, side } from '../js/games/goart.js';
import { guide } from '../js/guides/go.js';

// A game from a picture: X black, O white. Stones are placed as alternating moves with
// passes between, so captures are not replayed; use only pictures with no dead-on-arrival stones.
function from(rows, turn = BLACK) {
  const n = rows.length, G = replay(n);
  rows.forEach((row, r) => [...row].forEach((ch, c) => {
    if (ch !== 'X' && ch !== 'O') return;
    const want = ch === 'X' ? BLACK : WHITE;
    if (G.turn !== want) step(G, PASS);
    assert.ok(step(G, r * n + c).ok, `stone at ${r},${c}`);
  }));
  if (G.turn !== turn) step(G, PASS);
  G.passes = 0; G.caps = { [BLACK]: 0, [WHITE]: 0 };
  return G;
}
const at = (n, r, c) => r * n + c;

test('a stone with no empty point next to it is captured', () => {
  const G = from(['.....', '..O..', '.OXO.', '.....', '.....'], WHITE);
  const res = step(G, at(5, 3, 2));
  assert.deepEqual(res.captured, [at(5, 2, 2)]);
  assert.equal(G.caps[WHITE], 1);
  assert.equal(G.board.color[G.board.at(at(5, 2, 2))], 0);
});

test('a chain shares its empty points and is captured whole', () => {
  const G = from(['.OO..', 'OXXO.', '.OX..', '..O..', '.....'], WHITE);
  const res = step(G, at(5, 2, 3));
  assert.equal(res.captured.length, 3);
});

test('a corner stone has two empty points, an edge stone three', () => {
  const G = from(['X....', '.....', 'X....', '.....', '.....']);
  assert.equal(G.board.liberties(G.board.at(0)).length, 2);
  assert.equal(G.board.liberties(G.board.at(10)).length, 3);
});

test('a stone that could not stand is refused, unless it captures', () => {
  const G = from(['.X...', 'X....', '.....', '.....', '.....'], WHITE);
  assert.equal(refusal(G, 0), 'suicide');
  assert.equal(step(G, 0).ok, false);
  const H = from(['.XO..', 'XO...', 'O....', '.....', '.....'], WHITE);
  assert.equal(refusal(H, 0), null);
  assert.equal(step(H, 0).captured.length, 2);
});

test('a taken point is refused', () => {
  const G = replay(9, [40]);
  assert.equal(refusal(G, 40), 'taken');
});

test('ko: a single stone just taken cannot be retaken at once, but can after a move elsewhere', () => {
  const G = from(['.XO..', 'XO.O.', '.XO..', '.....', '.....'], BLACK);
  const res = step(G, at(5, 1, 2));
  assert.deepEqual(res.captured, [at(5, 1, 1)]);
  assert.equal(refusal(G, at(5, 1, 1)), 'ko');
  step(G, at(5, 4, 4)); step(G, at(5, 4, 0));
  assert.equal(refusal(G, at(5, 1, 1)), null);
});

test('no position may come back, even by a longer way round', () => {
  const G = from(['.XO..', 'XO.O.', '.XO..', '.....', '.....'], BLACK);
  step(G, at(5, 1, 2));
  step(G, PASS);
  step(G, PASS);
  // White retakes after two passes: the board would be as it was before Black's capture.
  assert.equal(refusal(G, at(5, 1, 1)), 'ko');
});

test('two passes end the game', () => {
  const G = replay(9, [40, PASS]);
  assert.equal(over(G), false);
  step(G, PASS);
  assert.equal(over(G), true);
});

test('the board keeps its books straight through random games', () => {
  const rand = rng(7);
  for (const n of [5, 9, 13]) {
    const G = replay(n);
    for (let k = 0; k < n * n * 2 && !over(G); k++) {
      const i = Math.floor(rand() * n * n);
      if (!step(G, i).ok && rand() < 0.1) step(G, PASS);
    }
    const b = G.board;
    for (let i = 0; i < n * n; i++) {
      const p = b.at(i);
      if (!b.color[p]) continue;
      const libs = b.liberties(p).length, g = b.head[p];
      assert.ok(libs > 0, 'a stone left standing with no liberties');
      assert.equal(b.atari(g), libs === 1, 'one move from capture');
      assert.equal(b.size[g], b.chain(p).length);
    }
    let empty = 0;
    for (let i = 0; i < n * n; i++) if (!b.color[b.at(i)]) empty++;
    assert.equal(b.ne, empty);
  }
});

test('counting by area: stones plus the empty points one side surrounds', () => {
  const G = from(['.X.O.', '.X.O.', '.X.O.', '.X.O.', '.X.O.']);
  const sc = score(G, new Set(), 'area');
  assert.equal(sc.black, 10);
  assert.equal(sc.white, 10 + KOMI.area);
  assert.equal(sc.winner, WHITE);
  assert.equal(sc.owner[2], 0);
});

test('counting by territory: empty points plus captures; dead stones count as captured', () => {
  const G = from(['.X.O.', '.X.O.', 'OX.O.', '.X.O.', '.X.O.']);
  const dead = new Set([10]);
  const a = score(G, dead, 'area'), t = score(G, dead, 'territory');
  assert.equal(a.black, 10);
  assert.equal(t.black, 5 + 1);
  assert.equal(t.white, 5 + KOMI.territory);
});

test('a playout ends and names a winner; the same seed plays the same game', () => {
  const run = seed => { const b = new Board(9); return playout(b, BLACK, 0, 7.5, rng(seed)) + ':' + b.key(); };
  assert.equal(run(3), run(3));
  assert.notEqual(run(3), run(4));
});

test('the computer takes stones whose capture decides the game', () => {
  const rows = ['......O..', '......O..', '..XXX.O..', '.XOOOXO..', '..XX..O..', '......O..', '......O..', '......O..', '......O..'];
  for (const seed of [5, 6, 7]) {
    const G = from(rows, BLACK);
    const r = thinkNow(G, 'medium', { seed, playouts: 1200 });
    assert.equal(r.move, at(9, 4, 4));
    assert.deepEqual(reason(G, r.move), { takes: 3 });
  }
});

test('the computer never plays a move the rules refuse, and games end', () => {
  for (const seed of [1, 2]) {
    const G = replay(9);
    let k = 0;
    while (!over(G) && G.count < 300) {
      const r = thinkNow(G, 'easy', { seed: seed * 100 + k++, playouts: 60 });
      assert.ok(step(G, r.move).ok, 'a legal move');
    }
    assert.ok(over(G), 'the game ended by two passes');
  }
});

test('more playouts play better: Medium beats Easy', () => {
  let wins = 0;
  for (let g = 0; g < 4; g++) {
    const G = replay(9), strongBlack = g % 2 === 0;
    let k = 0;
    while (!over(G) && G.count < 300) {
      const strong = (G.turn === BLACK) === strongBlack;
      step(G, thinkNow(G, strong ? 'medium' : 'easy', { seed: g * 1000 + k++, playouts: strong ? 500 : 40 }).move);
    }
    const sc = score(G, deadStones(G.board, G.turn, { seed: g + 1 }));
    if ((sc.winner === BLACK) === strongBlack) wins++;
  }
  assert.ok(wins >= 3, `won ${wins} of 4`);
});

test('dead stones: a lone stone inside a wall is marked, the wall is not', () => {
  const G = from(['.........', '.O.......', '.........', 'XXXXXXXXX', '.........', '.........', 'OOOOOOOOO', '.........', '......X..']);
  const dead = deadStones(G.board, G.turn, { playouts: 300, seed: 2 });
  assert.ok(dead.has(at(9, 1, 1)), 'the white stone in Black’s area');
  assert.ok(dead.has(at(9, 8, 6)), 'the black stone in White’s area');
  assert.ok(!dead.has(at(9, 3, 0)) && !dead.has(at(9, 6, 0)));
  const own = estimate(G.board, G.turn, { playouts: 200, seed: 2 });
  assert.ok(own[0] > 0.6 && own[80] < 0.4);
});

test('levels: three, each with more playouts than the last', () => {
  assert.ok(LEVELS.easy.playouts < LEVELS.medium.playouts && LEVELS.medium.playouts < LEVELS.hard.playouts);
});

test('drawing: a board for each size and look, with the marked points', () => {
  for (const n of [9, 13, 19]) for (const st of ['wood', 'paper', 'slate']) assert.match(boardSvg(n, st), /<path d="M/);
  assert.equal(stars(9).length, 5);
  assert.equal(stars(19).length, 9);
  assert.equal(side(9), 924);
  assert.match(stoneSvg(0, 0, 1, 'wood'), /circle/);
});

test('guide: its pictures are square boards, and marks fall on the board', () => {
  for (const t of guide.tips.filter(x => x.fig)) {
    const n = t.fig.board.length;
    for (const s of [{ board: t.fig.board }, ...t.fig.steps]) {
      if (s.board) assert.ok(s.board.length === n && s.board.every(r => r.length === n && /^[XO.]+$/.test(r)), t.head);
      for (const [c, r] of [...(s.dot || []), ...(s.ring || [])]) assert.ok(c >= 0 && r >= 0 && c < n && r < n, t.head);
    }
  }
});

test('How to play pictures: the capture, the refused point and the count are the rules’ own', async () => {
  const { howto } = await import('../js/guides/go.js');
  const fig = head => howto.panels.find(p => p.head === head).fig;
  // the capture: White's stone at the marked point takes the black one
  const cap = fig('Capture'), G = from(cap.board, WHITE), [c, r] = cap.steps[1].tap;
  assert.deepEqual(step(G, at(5, r, c)).captured, [at(5, 2, 2)]);
  // the point with no empty neighbor is refused to Black
  const no = fig('Not allowed'), H = from(no.board, BLACK), [c2, r2] = no.steps[0].cross[0];
  assert.ok(refusal(H, at(5, r2, c2)));
  // every point marked as one side's is what the count gives that side, and no other point is
  const { guide } = await import('../js/guides/go.js');
  for (const win of [fig('Win'), ...guide.tips.filter(t => t.fig && t.fig.steps[0].own).map(t => t.fig)]) {
    const W = from(win.board), n = win.board.length, { owner } = score(W, new Set(), 'area');
    const marked = new Map(win.steps[0].own.map(([x, y, who]) => [at(n, y, x), who]));
    for (let i = 0; i < n * n; i++) if (!win.board[Math.floor(i / n)][i % n].match(/[XO]/)) assert.equal(owner[i] || 0, marked.get(i) || 0, 'point ' + i);
  }
});
