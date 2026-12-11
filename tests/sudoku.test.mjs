// Sudoku: the person-like solver, the puzzle bank, the game's rules and Hint.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../js/solve/sudoku.js';
import { BANK } from '../js/games/sudokubank.js';
import { begin, givenOf, place, erase, note, fillNotes, undo, solved, completes, hintFor, hintWords, hintMarks, nextUnsolved, LEVEL_IDS } from '../js/games/sudoku.js';
import { POS, howto, guide } from '../js/guides/sudoku.js';

test('the bank: 150 puzzles a level, each with one answer, graded to its level, none repeated', () => {
  const seen = new Set();
  LEVEL_IDS.forEach((level, k) => {
    assert.equal(BANK[level].length, 150, level);
    for (const p of BANK[level].filter((_, i) => i % 5 === 0)) {
      const g = S.parse(p);
      assert.ok(S.unique(g), `${level}: ${p}`);
      const r = S.grade(g);
      assert.ok(r.solved, `${level} needs a guess: ${p}`);
      assert.equal(r.tier, k + 1, `${level}: ${p}`);
    }
    for (const p of BANK[level]) { assert.ok(!seen.has(p)); seen.add(p); }
  });
  assert.ok(BANK.easy.every(p => p.replace(/\./g, '').length >= 35));
});

test('every step the solver takes is true: it never places a wrong digit or rules out a right one', () => {
  for (const level of LEVEL_IDS) {
    for (const p of BANK[level].slice(0, 30)) {
      const g = S.parse(p), answer = S.solve(g), c = S.candidates(g);
      for (;;) {
        const s = S.nextStep(g, c);
        if (!s) break;
        if (s.place) assert.equal(answer[s.place[0]], s.place[1], `${s.kind} in ${p}`);
        for (const [i, d] of s.elim || []) assert.notEqual(answer[i], d, `${s.kind} in ${p}`);
        S.apply(g, c, s);
      }
      assert.deepEqual(g, answer, p);
    }
  }
});

test('placing tidies notes, a second tap takes the digit out, and Undo puts everything back', () => {
  const G = begin('easy', 1), given = givenOf(G), answer = S.solve(given);
  const i = given.findIndex(v => !v), d = answer[i];
  const peer = S.PEERS[i].find(j => !given[j]);
  assert.equal(place(G, given, S.PEERS[i].find(j => given[j]), 5), false, 'a given digit stays');
  note(G, given, peer, d);
  note(G, given, peer, (d % 9) + 1);
  place(G, given, i, d);
  assert.equal(G.g[i], d);
  assert.equal(G.notes[peer] & S.bit(d), 0, 'the note of the same digit nearby is gone');
  assert.ok(G.notes[peer] & S.bit((d % 9) + 1), 'other notes stay');
  undo(G);
  assert.equal(G.g[i], 0);
  assert.ok(G.notes[peer] & S.bit(d), 'undo brings the note back');
  place(G, given, i, d); place(G, given, i, d);
  assert.equal(G.g[i], 0, 'the same digit again takes it out');
  assert.ok(fillNotes(G));
  assert.deepEqual(G.notes.filter((_, k) => !G.g[k]), S.candidates(G.g).filter((_, k) => !G.g[k]));
  assert.equal(fillNotes(G), false, 'nothing more to fill');
  undo(G);
  assert.ok(erase(G, given, peer));
  assert.equal(G.notes[peer], 0);
});

test('completes: a row, column or box only counts when full with no digit twice', () => {
  const g = S.parse(POS.last), answer = S.solve(g);
  g[78] = 1;
  assert.deepEqual(completes(g, 78).map(u => u), [8, 15].filter(u => S.UNITS[u].every(j => g[j])));
  const bad = answer.slice(); bad[0] = bad[1];
  assert.equal(completes(bad, 0).length, 0);
});

test('Hint points out a wrong digit first, then solves the whole puzzle one sure digit at a time', () => {
  for (const [level, n] of [['easy', 3], ['medium', 7], ['hard', 2], ['expert', 5]]) {
    const G = begin(level, n), given = givenOf(G), answer = S.solve(given);
    const i = given.findIndex(v => !v);
    place(G, given, i, (answer[i] % 9) + 1);
    let h = hintFor(G, answer);
    assert.equal(h.wrong, i);
    assert.match(hintWords(G, h), /doesn’t belong/);
    erase(G, given, i);
    let kinds = new Set();
    for (let k = 0; k < 81 && !solved(G, answer); k++) {
      h = hintFor(G, answer);
      assert.ok(h && h.place, `${level} ${n}: Hint has a digit`);
      const [at, d] = h.place;
      assert.equal(answer[at], d);
      assert.ok(hintWords(G, h).length > 20 && hintWords(G, h).length < 190, hintWords(G, h));
      assert.equal(hintMarks(h).target, at);
      for (const b of h.before) kinds.add(b.kind);
      G.ruled.push(...h.ruled);
      place(G, given, at, d);
    }
    assert.ok(solved(G, answer), `${level} ${n} solved by hints`);
    if (level !== 'easy') assert.ok(kinds.size > 0, `${level}: Hint explained a harder step`);
  }
});

test('the next puzzle to open is the first unsolved one at or after where you are', () => {
  assert.equal(nextUnsolved('easy', {}), 1);
  assert.equal(nextUnsolved('easy', { easy: { 1: 30, 2: 40 } }), 3);
  assert.equal(nextUnsolved('easy', { easy: { 5: 30 } }, 5), 6);
  assert.equal(nextUnsolved('medium', { easy: { 1: 30 } }), 1);
});

test('guide pictures show the steps the solver really takes there', () => {
  const step = (text, kind) => {
    const g = S.parse(text), c = S.candidates(g);
    for (let k = 0; k < 90; k++) { const s = S.nextStep(g, c); if (!s) return null; if (s.kind === kind) return s; S.apply(g, c, s); }
    return null;
  };
  const at = (text, kind) => { const g = S.parse(text), s = S.nextStep(g, S.candidates(g)); assert.equal(s.kind, kind, kind); return s; };
  assert.deepEqual(at(POS.last, 'full').place, [78, 1]);
  assert.deepEqual(at(POS.hatch, 'hiddenBox').place, [19, 7]);
  const naked = step(POS.sees, 'naked');
  assert.deepEqual(naked.place, [58, 8]);
  const point = step(POS.pointing, 'pointing');
  assert.deepEqual([point.cells, point.elim], [[37, 46], [[55, 2], [73, 2]]]);
  const pair = step(POS.pair, 'nakedPair');
  assert.deepEqual([pair.cells, pair.elim], [[29, 74], [[11, 4], [20, 8]]]);
  const x = step(POS.xwing, 'xwing');
  assert.deepEqual([x.cells.sort((a, b) => a - b), x.elim], [[29, 32, 65, 68], [[38, 1]]]);
  // the pictures end with the digits the rules allow
  assert.equal(howto.panels[0].fig.end.g[78], 1);
  assert.ok(guide.tips.length >= 8);
});
