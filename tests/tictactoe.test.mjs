// Tic-tac-toe: the rules, the three computer players and the hint.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { empty, winner, full, moves, winsFor, value, best, choose, hint, other, LINES } from '../js/solve/tictactoe.js';
import { mulberry32 } from '../js/core/util.js';

const B = s => [...s.replace(/\s/g, '')].map(c => (c === '.' ? null : c));

test('lines, wins and a full board', () => {
  assert.equal(LINES.length, 8);
  assert.equal(winner(empty()), null);
  assert.deepEqual(winner(B('XXX OO. ...')), { player: 'X', line: [0, 1, 2] });
  assert.deepEqual(winner(B('XO. XO. .OX')), { player: 'O', line: [1, 4, 7] });
  assert.ok(full(B('XOX XOO OXX')) && !winner(B('XOX XOO OXX')));
  assert.deepEqual(moves(B('XOX .O. .XO')), [3, 5, 6]);
  assert.deepEqual(winsFor(B('XX. .O. ..O'), 'X'), [2]);
});

test('with best play the game is a tie, and a known blunder loses', () => {
  assert.equal(value(empty(), 'X'), 0);
  // X in a corner, O on an edge next to it: X can force a win.
  assert.equal(value(B('XO. ... ...'), 'X'), 1);
  assert.deepEqual(best(B('X.. ... ...'), 'O'), [4]);          // the only reply to a corner is the center
});

// Plays a whole game; returns 'X', 'O' or null for a tie.
function playOut(xPlays, oPlays) {
  const b = empty();
  let p = 'X';
  while (!winner(b) && !full(b)) { b[(p === 'X' ? xPlays : oPlays)(b, p)] = p; p = other(p); }
  return winner(b) ? winner(b).player : null;
}

test('Hard never loses, going first or second, against anything', () => {
  // every game a perfect player could meet: the other side tries every legal move
  const walk = (b, p, hard) => {
    if (winner(b)) { assert.equal(winner(b).player, hard); return; }
    if (full(b)) return;
    if (p === hard) { for (const i of best(b, p)) { b[i] = p; walk(b, other(p), hard); b[i] = null; } }
    else for (const i of moves(b)) { b[i] = p; walk(b, other(p), hard); b[i] = null; }
  };
  walk(empty(), 'X', 'X');
  walk(empty(), 'X', 'O');
});

test('the three levels are in order of strength', () => {
  const rnd = mulberry32(7);
  const random = b => { const m = moves(b); return m[Math.floor(rnd() * m.length)]; };
  const score = level => {
    let won = 0, lost = 0;
    for (let n = 0; n < 400; n++) {
      const first = n % 2 === 0;
      const lv = (b, p) => choose(b, p, level, rnd);
      const w = first ? playOut(lv, random) : playOut(random, lv);
      if (w === (first ? 'X' : 'O')) won++; else if (w) lost++;
    }
    return { won, lost };
  };
  const e = score('easy'), m = score('medium'), h = score('hard');
  assert.equal(h.lost, 0);
  assert.ok(e.lost > m.lost && m.lost > 0, JSON.stringify({ e, m, h }));
  assert.ok(e.won < m.won && m.won < h.won, JSON.stringify({ e, m, h }));
  assert.ok(e.lost >= 60, 'Easy should lose often to random play: ' + e.lost);
});

test('Medium always takes a win and always blocks', () => {
  const rnd = mulberry32(3);
  for (let n = 0; n < 50; n++) {
    assert.equal(choose(B('XX. OO. ...'), 'X', 'medium', rnd), 2);
    assert.equal(choose(B('XX. O.. ...'), 'O', 'medium', rnd), 2);
  }
});

test('a hint gives a best move and says why', () => {
  assert.deepEqual(hint(B('XX. OO. ...'), 'X'), { move: 2, why: 'This finishes your line.' });
  assert.equal(hint(B('XX. O.. ...'), 'O').move, 2);
  assert.match(hint(B('XX. O.. ...'), 'O').why, /^Block here, or/);
  const fork = hint(B('X.. .O. ..X'), 'O');                     // two corners: only an edge holds
  assert.ok([1, 3, 5, 7].includes(fork.move));
  const two = hint(B('XO. ... ...'), 'X');
  assert.ok(best(B('XO. ... ...'), 'X').includes(two.move));
  assert.equal(hint(B('XXX OO. ...'), 'O'), null);
  // every hint in every position reachable is one of the best moves
  const walk = (b, p) => {
    if (winner(b) || full(b)) return;
    const h = hint(b, p);
    const good = best(b, p), top = Math.max(...moves(b).map(i => { b[i] = p; const v = -value(b, other(p)) || 0; b[i] = null; return v; }));
    b[h.move] = p; const got = -value(b, other(p)) || 0; b[h.move] = null;
    assert.equal(got, top, b.join(',') + ' ' + p);
    assert.ok(h.why.length > 10 && good.length);
    for (const i of moves(b)) { b[i] = p; walk(b, other(p)); b[i] = null; }
  };
  walk(empty(), 'X');
});

test('the guide’s named moves are what the search finds', async () => {
  const { guide } = await import('../js/guides/tictactoe.js');
  assert.ok(guide.tips.length >= 4);
  // a corner or the center to open: every opening ties, so none is worse; an edge is on two lines
  const on = i => LINES.filter(l => l.includes(i)).length;
  assert.deepEqual([on(0), on(4), on(1)], [3, 4, 2]);
  // a corner answered anywhere but the center loses
  for (const i of [1, 2, 3, 5, 6, 7, 8]) { const b = B('X.. ... ...'); b[i] = 'O'; assert.equal(value(b, 'X'), 1, 'reply ' + i); }
  // center against two opposite corners: an edge holds, a corner loses
  for (const i of [1, 3, 5, 7]) { const b = B('X.. .O. ..X'); b[i] = 'O'; assert.equal(value(b, 'X'), 0); }
  for (const i of [2, 6]) { const b = B('X.. .O. ..X'); b[i] = 'O'; assert.equal(value(b, 'X'), 1); }
  // the second player cannot force a win
  assert.ok(value(empty(), 'X') >= 0);
});

test('who goes first against the computer', async () => {
  const { firstIsHuman } = await import('../js/games/tictactoe.js');
  assert.equal(firstIsHuman({ first: 'you' }, 3), true);
  assert.equal(firstIsHuman({ first: 'computer' }, 2), false);
  assert.deepEqual([0, 1, 2, 3].map(n => firstIsHuman({ first: 'turns' }, n)), [true, false, true, false]);
});

test('the guide’s pictures show what the search finds', async () => {
  const { guide, howto } = await import('../js/guides/tictactoe.js');
  const fig = head => [...guide.tips, ...howto.panels].find(t => t.head === head).fig;
  assert.equal(winner(fig('Make two lines at once.').end).player, 'X');
  assert.equal(winner(fig('Win first.').end).player, 'X');
  assert.equal(winner(fig('Tie').end), null);
  assert.ok(full(fig('Tie').end));
  // the block shown is the one move that doesn't lose
  const before = B('X.. .OX ...'); before[1] = 'O';
  for (let i = 0; i < 9; i++) if (!before[i]) { const b = before.slice(); b[i] = 'X'; assert.equal(value(b, 'O') === 1, i !== 7, 'square ' + i); }
});

test('the guide’s puzzles: the right squares are exactly the best ones, all the way through', async () => {
  const { guide } = await import('../js/guides/tictactoe.js');
  const { rate } = await import('../js/solve/tictactoe.js');
  const CELLS = ['tl', 't', 'tr', 'l', 'c', 'r', 'bl', 'b', 'br'];
  assert.deepEqual(guide.levels.map(L => L.puzzles.length), [0, 2]);
  for (const P of guide.lessons) {
    const b = empty();
    for (const n of P.x.split(' ')) b[CELLS.indexOf(n)] = 'X';
    for (const n of P.o.split(' ')) b[CELLS.indexOf(n)] = 'O';
    let p = P.x.split(' ').length > P.o.split(' ').length ? 'O' : 'X';
    const me = p;
    P.line.forEach((step, k) => {
      const want = step.split('|').map(n => CELLS.indexOf(n));
      assert.ok(want.every(i => i >= 0 && !b[i]), `${P.title}: ${step} isn't free`);
      if (p === me) {
        const r = rate(b, p), top = Math.max(...r.map(x => x.value));
        assert.deepEqual(r.filter(x => x.value === top).map(x => x.move).sort(), want.slice().sort(), `${P.title}: step ${k + 1}`);
        assert.ok(top >= 0);
      }
      b[want[0]] = p;
      p = other(p);
    });
    // Making two lines ends in a win; stopping the trap holds the tie.
    if (P.title === 'Make two lines') assert.equal(winner(b).player, 'X'); else assert.equal(value(b, p), 0);
  }
});

test('going first, a corner leaves the most losing answers (the Intermediate tip)', () => {
  const losing = first => { let n = 0; for (let i = 0; i < 9; i++) { if (i === first) continue; const b = empty(); b[first] = 'X'; b[i] = 'O'; if (value(b, 'X') === 1) n++; } return n; };
  assert.deepEqual([losing(0), losing(4), losing(1)], [7, 4, losing(1)]);
  assert.ok(losing(0) > losing(4) && losing(0) > losing(1));
});
