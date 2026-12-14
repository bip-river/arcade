// Which Scores each game offers (js/scores/fits.js): keepers first, the rest under More,
// the hidden ones not offered and not played there.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FITS, tierOf, hiddenIn } from '../js/scores/fits.js';
import { SUGGESTED, scoreFor, gameKey } from '../js/scores/suggested.js';
import { SCORES } from '../js/scores/index.js';
import { GAMES, ELSEWHERE } from '../js/games/registry.js';
import { playsIn } from '../js/core/sound.js';

const ids = Array.isArray(GAMES) ? GAMES.map(g => g.id) : Object.keys(GAMES);

test('every game has lists, and they name real Scores', () => {
  for (const g of Object.keys(SUGGESTED)) {
    assert.ok(FITS[g], g);
    // a game made in its own app may name its own Score, which lives there
    for (const id of [...FITS[g].keep, ...FITS[g].hidden]) assert.ok(SCORES[id] || (ELSEWHERE.includes(g) && id === SUGGESTED[g]), `${g}: ${id}`);
  }
});

test('the suggested Score and a game\'s own Scores are keepers, never hidden', () => {
  for (const [g, id] of Object.entries(SUGGESTED)) {
    assert.ok(FITS[g].keep.includes(id), `${g} keeps ${id}`);
    for (const S of Object.values(SCORES)) if (S.game === g) assert.ok(FITS[g].keep.includes(S.id), `${g} keeps its own ${S.id}`);
  }
});

test('no Score is both a keeper and hidden, and each game offers at least three keepers', () => {
  for (const [g, x] of Object.entries(FITS)) {
    assert.equal(x.keep.filter(id => x.hidden.includes(id)).length, 0, g);
    assert.ok(x.keep.length >= 3, g);
    assert.equal(new Set(x.keep).size, x.keep.length, g);
  }
});

test('the launcher offers every Score; tiers answer per game', () => {
  for (const id of Object.keys(SCORES)) { assert.equal(hiddenIn(id, ''), false); assert.equal(tierOf(id, ''), 'more'); }
  const g = Object.keys(FITS).find(k => FITS[k].hidden.length);
  assert.equal(tierOf(FITS[g].hidden[0], g), 'hidden');
  assert.equal(tierOf(FITS[g].keep[0], g), 'keep');
});

test('a Score chosen earlier that is now hidden gives way to the game\'s suggested Score', () => {
  const g = Object.keys(FITS).find(k => FITS[k].hidden.length), hid = FITS[g].hidden[0];
  const store = { [gameKey(g)]: hid };
  const got = scoreFor(g, (k, f) => (k in store ? store[k] : f), id => playsIn(id, g));
  assert.equal(got, SUGGESTED[g]);
  const kept = FITS[g].keep.find(id => id !== SUGGESTED[g]);
  store[gameKey(g)] = kept;
  assert.equal(scoreFor(g, (k, f) => (k in store ? store[k] : f), id => playsIn(id, g)), kept);
});

test('games in the registry all have lists', () => {
  for (const g of ids) if (SUGGESTED[g]) assert.ok(FITS[g], g);
});
