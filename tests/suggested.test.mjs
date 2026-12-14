// A suggested Score per game, and the player's choice remembered per game.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SUGGESTED, PLAY_SUGGESTED, scoreFor, keyFor } from '../js/scores/suggested.js';
import { SCORES } from '../js/scores/index.js';
import { GAMES, ELSEWHERE } from '../js/games/registry.js';

const known = id => !!SCORES[id];
const from = saved => (k, f) => (k in saved ? saved[k] : f);

test('every game suggests a Score that exists, and nothing else is suggested', () => {
  // a music toy makes its own music, so it suggests none
  // (and the games made in their own apps, whose Score lives there)
  assert.deepEqual(Object.keys(SUGGESTED).sort(), [...GAMES.filter(g => !g.toy).map(g => g.id), ...ELSEWHERE].sort());
  for (const [g, id] of Object.entries(SUGGESTED)) assert.ok(SCORES[id] || ELSEWHERE.includes(g), id);
  assert.ok(['mark', 'new', 'all'].includes(PLAY_SUGGESTED));
});

test('a choice is kept for the open game, or for all games on the launcher', () => {
  assert.equal(keyFor('golf'), 'opt:score:golf');
  assert.equal(keyFor(''), 'opt:score');
});

test("a game's own choice wins, including one instrument", () => {
  for (const mode of ['mark', 'new', 'all']) {
    const get = from({ 'opt:score': 'neon', 'opt:score:golf': 'veranda', 'opt:score:mines': '' });
    assert.equal(scoreFor('golf', get, known, mode), 'veranda');
    assert.equal(scoreFor('mines', get, known, mode), '');
    assert.equal(scoreFor('', get, known, mode), 'neon');
  }
});

test('the launcher choice carries into games not set (players from 0.10.0 keep their Score)', () => {
  const get = from({ 'opt:score': 'sunday', 'opt:scored': true });
  for (const mode of ['mark', 'new']) for (const g of Object.keys(SUGGESTED)) assert.equal(scoreFor(g, get, known, mode), 'sunday');
  assert.equal(scoreFor('klondike', get, known, 'all'), SUGGESTED.klondike);
});

test('a new player: piano under "mark", the suggestion under "new" and "all"', () => {
  const get = from({});
  assert.equal(scoreFor('freecell', get, known, 'mark'), '');
  assert.equal(scoreFor('freecell', get, known, 'new'), SUGGESTED.freecell);
  assert.equal(scoreFor('freecell', get, known, 'all'), SUGGESTED.freecell);
  assert.equal(scoreFor('', get, known, 'new'), '');
});

test('"new" stops suggesting once a player has picked a Score anywhere, even if they went back to one instrument', () => {
  const get = from({ 'opt:score': '', 'opt:scored': true });
  assert.equal(scoreFor('pyramid', get, known, 'new'), '');
});

test('a stored Score that no longer exists is ignored (Bronze, removed in 0.10.0)', () => {
  const get = from({ 'opt:score': 'bronze', 'opt:score:golf': 'bronze' });
  assert.equal(scoreFor('golf', get, known, 'mark'), '');
  assert.equal(scoreFor('golf', get, known, 'all'), SUGGESTED.golf);
});

test("a game's own Score plays only in that game (Jack, 2026-12-08: Pond is Klondike's alone)", async () => {
  const { playsIn } = await import('../js/core/sound.js');
  for (const S of Object.values(SCORES)) if (S.game) assert.ok(GAMES.some(g => g.id === S.game), `${S.id} names a game "${S.game}" that does not exist`);
  assert.equal(SCORES.pond.game, 'klondike');
  assert.ok(playsIn('pond', 'klondike'));
  assert.ok(!playsIn('pond', '2048') && !playsIn('pond', ''), 'Pond offered outside Klondike');
  assert.ok(playsIn('parlour', '2048') && playsIn('parlour', ''));
  // chosen on the launcher before it was locked: Klondike still plays it, other games fall back
  const got = { 'opt:score': 'pond' }, get = (k, f) => (k in got ? got[k] : f);
  assert.equal(scoreFor('2048', get, id => playsIn(id, '2048')), SUGGESTED[2048]);
  assert.equal(scoreFor('klondike', get, id => playsIn(id, 'klondike')), SUGGESTED.klondike);
  // Anthem (0.32.0) is Klondike's own too, and its suggestion; Pond stays for a player who picked it there
  assert.equal(SCORES.anthem.game, 'klondike'); assert.equal(SUGGESTED.klondike, 'anthem');
  assert.ok(!playsIn('anthem', '2048') && !playsIn('anthem', ''), 'Anthem offered outside Klondike');
  got['opt:score:klondike'] = 'pond';
  assert.equal(scoreFor('klondike', get, id => playsIn(id, 'klondike')), 'pond');
});
