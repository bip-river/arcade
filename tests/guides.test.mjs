// The strategy guides: every lesson is a real, whole position, and every verdict it
// gives is what an exhaustive search finds.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GUIDES, loadGuide, cardId, cardCode } from '../js/guides/index.js';
import { T, plays, verdict } from '../js/games/golf.js';
import { mk, faceUp } from '../js/core/cards.js';
import { GAMES } from '../js/games/registry.js';

test('cards are written and read back the same way', () => {
  for (let id = 0; id < 52; id++) {
    assert.equal(cardId(cardCode(mk(id, true))), id);
    assert.equal(cardId(cardCode(mk(id, false))), id);
  }
  assert.throws(() => cardId('1h'));
});

test('every guide belongs to a game on the launcher', () => {
  for (const id of Object.keys(GUIDES)) assert.ok(GAMES.some(g => g.id === id), id);
});

test('every guide has principles, and tips point at lessons that exist', async () => {
  for (const id of Object.keys(GUIDES)) {
    const g = await loadGuide(id);
    assert.equal(g.game, id);
    assert.ok(g.tips.length >= 4, id);
    for (const t of g.tips) {
      assert.ok(t.head && t.text, id);
      if (t.lesson != null) assert.ok(g.lessons[t.lesson], `${id}: tip points at lesson ${t.lesson}`);
    }
    // Messages name cards in words: an iPhone may draw suit symbols as emoji.
    assert.doesNotMatch(JSON.stringify(g), /[♠♣♥♦]/);
  }
});

// Golf: what each move a player can make leads to, from each lesson's position.
const state = L => {
  const piles = { stock: L.stock.split(' ').map(c => mk(cardId(c), false)), waste: L.waste.split(' ').map(c => mk(cardId(c), true)) };
  T.forEach((t, i) => { piles[t] = L.cols[i].split(' ').map(c => mk(cardId(c), true)); });
  return { piles, wrap: false };
};
const moves = S => {
  const P = S.piles, w = P.waste[P.waste.length - 1], out = [];
  for (const t of T) if (P[t].length && plays(P[t][P[t].length - 1], w, false)) out.push([cardCode(P[t][P[t].length - 1]), t]);
  if (P.stock.length) out.push(['stock', 'stock']);
  return out;
};
const after = (S, t) => {
  const s = JSON.parse(JSON.stringify(S));
  s.piles.waste.push(t === 'stock' ? faceUp(s.piles.stock.pop()) : s.piles[t].pop());
  return s;
};

test('Golf lessons: real positions, and every move gets the verdict the lesson gives', async () => {
  const g = await loadGuide('golf');
  assert.ok(g.lessons.length >= 3);
  for (const L of g.lessons) {
    const S = state(L);
    const ids = Object.values(S.piles).flat().map(v => v >> 1);
    assert.equal(new Set(ids).size, ids.length, `${L.title}: a card is there twice`);
    assert.equal(S.piles.waste.length, 1, `${L.title}: the waste holds just the card showing`);
    for (const c of L.cols) assert.ok(c.split(' ').length <= 5, `${L.title}: a column longer than a deal makes`);
    const all = moves(S);
    assert.ok(all.some(([c]) => c === L.answer), `${L.title}: the answer does not play`);
    assert.ok(all.filter(([c]) => c !== 'stock').length >= 2, `${L.title}: no choice to make`);
    for (const [c, t] of all) {
      const v = verdict(after(S, t));
      assert.notEqual(v, 'unknown', `${L.title}: ${c} is not settled`);
      if (c === L.answer) assert.equal(v, 'win', `${L.title}: the answer loses`);
      else if (L.wrong && L.wrong[c]) assert.equal(v, 'lost', `${L.title}: ${c} is called lost but can win`);
      else if (v === 'win') assert.ok(L.other, `${L.title}: ${c} also wins and the lesson has nothing to say about it`);
    }
    for (const c of Object.keys(L.wrong || {})) assert.ok(all.some(([m]) => m === c), `${L.title}: ${c} is not a move here`);
  }
});
