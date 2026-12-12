// The launcher's families: every game in exactly one, in the order planned.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = {
  getItem: k => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => { mem.set(k, String(v)); },
  removeItem: k => { mem.delete(k); },
};

const { GAMES, SECTIONS, familyOf } = await import('../js/games/registry.js');

test('every game is in exactly one family, and every family name is a real game', () => {
  const ids = GAMES.map(g => g.id);
  const listed = SECTIONS.flatMap(s => s.games);
  assert.equal(new Set(listed).size, listed.length, 'a game is in two families');
  assert.deepEqual([...listed].sort(), [...ids].sort());
});

test('no card line repeats its family line', () => {
  for (const s of SECTIONS) for (const id of s.games) {
    const g = GAMES.find(x => x.id === id);
    assert.ok(s.sub, s.id + ' has a line');
    assert.notEqual(g.blurb.toLowerCase(), s.sub.toLowerCase(), id);
  }
});

test('the families, in order', () => {
  assert.deepEqual(SECTIONS.map(s => s.name), ['Solitaire', 'Board and table', 'Puzzles', 'Motion', 'Pinball', 'Music toys']);
  assert.deepEqual(SECTIONS.map(s => s.games.length), [6, 10, 7, 9, 1, 2]);
  assert.equal(familyOf('mahjong').id, 'solitaire');
  assert.equal(familyOf('spider').id, 'solitaire');
  assert.equal(familyOf('blueribbon').id, 'board');
  assert.equal(familyOf('catmouse').id, 'puzzles');
  assert.equal(familyOf('sudoku').id, 'puzzles');
  assert.equal(familyOf('powder').id, 'motion');
  assert.equal(familyOf('pinball').id, 'pinball');
  assert.equal(familyOf('belldrops').id, 'toys');
  assert.equal(familyOf('rollingstaff').id, 'toys');
  // every music toy is in the Music toys family, and only toys are
  for (const g of GAMES) assert.equal(familyOf(g.id).id === 'toys', !!g.toy, g.id);
});
