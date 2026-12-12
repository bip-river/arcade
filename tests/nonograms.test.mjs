// Nonograms: the line logic, the pictures, the game's rules and its hints.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runs, cluesOf, solveLine, solveByLines, nextStep, blank, FILLED, CROSSED, UNKNOWN, lineDone, mistakes } from '../js/solve/nonogram.js';
import { CHAPTERS, THREADS } from '../js/games/nonopics.js';
import { PICTURES, COUNT, puzzleOf, begin, stroke, undo, solved, doneLines, hintFor, hintWords, nextUnsolved } from '../js/games/nonogram.js';

// Every way a clue can sit in a line of n squares, as 0/1 arrays.
function every(clue, n) {
  const out = [];
  for (let m = 0; m < 1 << n; m++) {
    const cells = Array.from({ length: n }, (_, i) => (m >> i) & 1);
    const r = runs(cells);
    if (r.length === clue.length && r.every((x, i) => x === clue[i])) out.push(cells);
  }
  return out;
}

test('a line is worked out exactly: what every fitting way agrees on, and nothing more', () => {
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let t = 0; t < 3000; t++) {
    const n = 1 + Math.floor(rnd() * 9);
    const clue = runs(Array.from({ length: n }, () => (rnd() < 0.5 ? 1 : 0)));
    const line = Array.from({ length: n }, () => { const x = rnd(); return x < 0.65 ? UNKNOWN : x < 0.82 ? FILLED : CROSSED; });
    const fits = every(clue, n).filter(f => f.every((v, i) => !(line[i] === FILLED && !v) && !(line[i] === CROSSED && v)));
    const got = solveLine(clue, line);
    if (!fits.length) { assert.equal(got, null, `${clue} in ${line}`); continue; }
    const want = line.map((v, i) => (fits.every(f => f[i]) ? FILLED : fits.every(f => !f[i]) ? CROSSED : v));
    assert.deepEqual(got, want, `${clue} in ${line}`);
  }
});

test('the 7 in ten: four middle squares are filled (the Beginner tip)', () => {
  assert.deepEqual(solveLine([7], new Array(10).fill(UNKNOWN)), [0, 0, 0, 1, 1, 1, 1, 0, 0, 0]);
});

test('every picture is square, 5, 10 or 15 across, in known threads, and needs no guess', () => {
  assert.equal(COUNT, 60);
  assert.equal(new Set(PICTURES.map(p => p.id)).size, COUNT, 'ids are unique');
  for (const ch of CHAPTERS) {
    assert.equal(ch.pics.length, 15, ch.name);
    for (const p of ch.pics) {
      const n = p.rows.length;
      assert.ok([5, 10, 15].includes(n) && p.rows.every(r => r.length === n), p.name);
      for (const r of p.rows) for (const c of r) assert.ok(c === '.' || THREADS[c], `${p.name}: ${c}`);
      const pic = p.rows.map(r => [...r].map(c => (c === '.' ? 0 : 1)));
      assert.ok(pic.flat().some(Boolean), p.name);
      assert.ok(solveByLines(cluesOf(pic)).done, `${p.name} needs a guess`);
    }
  }
});

test('a stroke paints only unmarked squares, clears any, and undoes as one', () => {
  const S = begin('garden-tulip');
  assert.ok(stroke(S, [[0, 0], [0, 1]], FILLED));
  assert.ok(stroke(S, [[0, 1], [0, 2]], CROSSED), 'one new square crossed');
  assert.deepEqual(S.board[0].slice(0, 3), [FILLED, FILLED, CROSSED]);
  assert.equal(stroke(S, [[0, 0]], FILLED), null, 'nothing changes, no stroke');
  stroke(S, [[0, 0], [0, 1], [0, 2]], UNKNOWN);
  assert.deepEqual(S.board[0].slice(0, 3), [0, 0, 0]);
  undo(S);
  assert.deepEqual(S.board[0].slice(0, 3), [FILLED, FILLED, CROSSED]);
  assert.equal(S.log.length, 2);
});

test('a picture is solved when its filled squares match, crosses or not', () => {
  const S = begin('garden-tulip'), P = puzzleOf('garden-tulip');
  P.pic.forEach((row, r) => stroke(S, row.map((v, c) => [r, c]).filter(([, c]) => row[c]), FILLED));
  assert.ok(solved(S));
  const d = doneLines(S);
  assert.equal(d.rows.size + d.cols.size, 10);
});

test('following Hint alone solves every picture, and its words name the line', () => {
  for (const p of PICTURES) {
    const S = begin(p.id);
    for (let k = 0; k < 500 && !solved(S); k++) {
      const h = hintFor(S);
      assert.ok(h && h.kind === 'step', p.name);
      assert.match(hintWords(S, h), h.line === 'row' ? new RegExp(`^Row ${h.i + 1}:`) : new RegExp(`^Column ${h.i + 1}:`));
      for (const [r, c, v] of h.cells) stroke(S, [[r, c]], v);
    }
    assert.ok(solved(S), p.name);
  }
});

test('Hint finds a mistake before anything else', () => {
  const S = begin('garden-tulip');
  stroke(S, [[0, 1]], FILLED);                 // the tulip's top row is r.r.r: the second square is empty
  const h = hintFor(S);
  assert.equal(h.kind, 'mistake');
  assert.deepEqual(h.cell, [0, 1]);
  assert.match(hintWords(S, h), /row 1/);
  assert.deepEqual(mistakes(puzzleOf('garden-tulip').pic, S.board), [[0, 1]]);
});

test('the next picture goes round to the first unsolved', () => {
  const first = PICTURES[0].id, second = PICTURES[1].id;
  assert.equal(nextUnsolved({}), first);
  assert.equal(nextUnsolved({ [first]: { t: 1 } }), second);
  assert.equal(nextUnsolved({ [second]: { t: 1 } }, PICTURES[COUNT - 1].id), first);
  const all = Object.fromEntries(PICTURES.map(p => [p.id, { t: 1 }]));
  assert.equal(nextUnsolved(all, second), second);
});

test('How to play pictures follow the rules (building them checks every square)', async () => {
  const m = await import('../js/guides/nonogram.js');
  const last = m.howto.panels[2].fig.end.board;
  assert.deepEqual(last, ['#.#.#', '#####', '.###.', '..#..', '.###.']);
  const { ngFig } = await import('../js/guides/nonofig.js');
  assert.throws(() => ngFig({ rows: ['r.r'], script: [{ say: 'x', fill: [[0, 1]] }] }), /empty in the picture/);
});
