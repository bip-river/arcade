// The shared parts of the Opponents games: setup, seats, turns, results and statistics.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = {
  getItem: k => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => { mem.set(k, String(v)); },
  removeItem: k => { mem.delete(k); },
};

const O = await import('../js/core/opponents.js');
const { GAMES, SECTIONS } = await import('../js/games/registry.js');

test('a setup starts against the computer on Medium and keeps a game’s own options', () => {
  assert.ok(O.isNew('t1'));
  assert.deepEqual(O.loadSetup('t1', { first: 'you' }), { mode: 'computer', level: 'medium', first: 'you' });
  O.saveSetup('t1', { mode: 'friend', level: 'hard', first: 'computer' });
  assert.ok(!O.isNew('t1'));
  assert.deepEqual(O.loadSetup('t1', { first: 'you' }), { mode: 'friend', level: 'hard', first: 'computer' });
});

test('a saved setup that no longer makes sense is put right', () => {
  O.saveSetup('t2', { mode: 'online', level: 'expert' });
  assert.deepEqual(O.loadSetup('t2'), { mode: 'computer', level: 'medium' });
  assert.equal(O.setupLabel({ mode: 'computer', level: 'hard' }), 'Computer, Hard');
  assert.equal(O.setupLabel({ mode: 'friend', level: 'hard' }), 'A friend');
});

test('seats: you and the computer, or two named people', () => {
  const a = O.makeSeats({ mode: 'computer', level: 'easy' }, { human: 1 });
  assert.deepEqual(a.map(s => [s.kind, s.name, s.level]), [['computer', 'Computer', 'easy'], ['human', 'You', null]]);
  const b = O.makeSeats({ mode: 'friend', level: 'easy' }, { names: ['X', 'O'] });
  assert.deepEqual(b.map(s => [s.kind, s.name]), [['human', 'X'], ['human', 'O']]);
  const c = O.makeSeats({ mode: 'computer', level: 'hard' }, { count: 4 });
  assert.deepEqual(c.map(s => s.name), ['You', 'Computer 1', 'Computer 2', 'Computer 3']);
  assert.deepEqual(O.makeSeats({ mode: 'friend' }, { count: 3 }).map(s => s.name), ['Player 1', 'Player 2', 'Player 3']);
  assert.equal(O.turnText(a[1]), 'Your turn');
  assert.equal(O.turnText(a[0]), 'Computer’s turn');
  assert.equal(O.turnText(b[0]), 'X’s turn');
});

test('turns go round, and the computer’s move waits its pause', async () => {
  const seats = O.makeSeats({ mode: 'computer', level: 'medium' });
  const seen = [];
  const t = new O.Turns(seats, { first: 0, onTurn: s => seen.push(s.name) });
  assert.ok(t.isHuman);
  t.next();
  assert.ok(t.isComputer);
  const began = Date.now();
  let played = null;
  const p = t.think(seat => 'e4:' + seat.level, m => { played = m; }, { pause: 60 });
  assert.ok(t.thinking);
  assert.equal(await p, true);
  assert.equal(played, 'e4:medium');
  assert.ok(Date.now() - began >= 55);
  assert.ok(!t.thinking);
  t.next();
  assert.deepEqual(seen, ['Computer', 'You']);
});

test('a move still being worked out is dropped when the turn moves on or play stops', async () => {
  const t = new O.Turns(O.makeSeats({ mode: 'computer', level: 'hard' }), { first: 1 });
  let played = 0;
  const a = t.think(async () => 1, () => { played++; }, { pause: 40 });
  t.stop();
  assert.equal(await a, false);
  const b = t.think(() => 2, () => { played++; }, { pause: 40 });
  t.set(0);
  assert.equal(await b, false);
  assert.equal(played, 0);
  assert.ok(!t.thinking);
});

test('results are told from the person’s side, or by name between friends', () => {
  const vs = O.makeSeats({ mode: 'computer', level: 'easy' }, { human: 1 });
  assert.deepEqual(O.outcome(vs, 1), { result: 'won', title: 'You won!' });
  assert.deepEqual(O.outcome(vs, 0), { result: 'lost', title: 'Computer won' });
  assert.deepEqual(O.outcome(vs, null), { result: 'tied', title: 'Tie game' });
  const pals = O.makeSeats({ mode: 'friend' }, { names: ['X', 'O'] });
  assert.deepEqual(O.outcome(pals, 1), { result: 'lost', title: 'O won!' });
  assert.deepEqual(O.outcome(pals, 0), { result: 'won', title: 'X won!' });
});

test('wins, losses and ties are counted per level, and apart for friends', () => {
  const hard = { mode: 'computer', level: 'hard' }, easy = { mode: 'computer', level: 'easy' }, pal = { mode: 'friend', level: 'hard' };
  O.record('t3', hard, 'won');
  assert.equal(O.record('t3', hard, 'won').newBestStreak, true);
  O.record('t3', hard, 'tied');
  O.record('t3', hard, 'lost');
  O.record('t3', easy, 'won');
  O.record('t3', pal, 'lost');
  const h = O.vsStats('t3-hard');
  assert.deepEqual([h.played, h.won, h.lost, h.tied, h.streak, h.bestStreak], [4, 2, 1, 1, 0, 2]);
  assert.equal(O.winsVsComputer('t3'), 3);
  const groups = O.statsGroups('t3', { names: ['X', 'O'] });
  assert.deepEqual(groups.map(g => g.name), ['Computer, Easy', 'Computer, Medium', 'Computer, Hard', 'With a friend']);
  assert.deepEqual(groups[2].rows, [['Won', '2'], ['Lost', '1'], ['Tied', '1'], ['Best streak', '2']]);
  assert.deepEqual(groups[3].rows, [['X won', '0'], ['O won', '1'], ['Tied', '0']]);
  assert.deepEqual(O.statsGroups('t3', { ties: false, modes: ['computer'] })[0].rows.map(r => r[0]), ['Won', 'Lost', 'Best streak']);
});

test('every game against the computer or a friend is in the Board and table family', () => {
  const board = SECTIONS.find(s => s.id === 'board').games;
  for (const id of ['tictactoe', 'checkers', 'reversi', 'dominoes', 'hearts', 'liarsdice', 'backgammon', 'chess', 'go', 'blueribbon'])
    assert.ok(board.includes(id), id);
});
