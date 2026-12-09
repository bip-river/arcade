// Chess: the rules (checked against the standard position counts), how games end, the
// notation, the computer player's three levels, and what Hint says.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Position, perft, outcome, san, findMove, sqOf, START, QUEEN, KNIGHT, ROOK, from, to } from '../js/games/chessrules.js';
import { best, choose, hint, evaluate, LEVELS } from '../js/solve/chess.js';
import { moveWords, hintWords, endWords, losses, progress } from '../js/games/chess.js';

const play = (pos, ...names) => { for (const n of names) { const m = pos.legal().find(x => san(pos, x) === n); assert.ok(m, `${n} is legal in ${pos.fen()}`); pos.make(m); } return pos; };
const seeded = seed => { let s = seed; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };

test('the rules give the known number of positions from six test positions', () => {
  const known = [
    [START, 4, 197281],
    ['r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', 3, 97862],
    ['8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', 5, 674624],
    ['r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1', 4, 422333],
    ['rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8', 3, 62379],
    ['r4rk1/1pp1qppp/p1np1n2/2b1p1B1/2B1P1b1/P1NP1N2/1PP1QPPP/R4RK1 w - - 0 10', 3, 89890],
  ];
  for (const [fen, depth, want] of known) {
    const pos = new Position(fen), lo = pos.lo, hi = pos.hi;
    assert.equal(perft(pos, depth), want, fen);
    assert.equal(pos.fen(), fen, 'taking moves back restores the position');
    assert.ok(pos.lo === lo && pos.hi === hi, 'and its key');
  }
});

test('castling, taking in passing and promotion', () => {
  const pos = play(new Position(), 'e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'O-O');
  assert.equal(pos.fen().split(' ')[0], 'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQ1RK1');
  assert.equal(pos.fen().split(' ')[2], 'kq', 'White can no longer castle');
  const ep = play(new Position(), 'e4', 'a6', 'e5', 'd5');
  assert.equal(ep.fen().split(' ')[3], 'd6');
  play(ep, 'exd6');
  assert.equal(ep.b[sqOf('d5')], 0, 'the pawn passed is taken');
  const quiet = play(new Position(), 'e4', 'a6', 'e5', 'h6', 'a3', 'd5');
  assert.equal(quiet.fen().split(' ')[3], 'd6');
  const none = play(new Position(), 'a4', 'd5');
  assert.equal(none.fen().split(' ')[3], '-', 'no pawn stands ready, so no square is noted');
  const pr = new Position('8/4P1k1/8/8/8/8/6K1/8 w - - 0 1');
  assert.equal(pr.legal().filter(m => from(m) === sqOf('e7')).length, 4);
  assert.equal(san(pr, findMove(pr, sqOf('e7'), sqOf('e8'), KNIGHT)), 'e8=N+');
  assert.equal(san(pr, findMove(pr, sqOf('e7'), sqOf('e8'))), 'e8=Q');
  const blocked = new Position('r3k2r/8/8/8/8/8/8/R3K1bR w KQkq - 0 1');
  assert.ok(!blocked.legal().some(m => san(blocked, m) === 'O-O'), 'no castling through a piece');
  const through = new Position('4k3/8/8/8/8/8/8/R3K2r w Q - 0 1');
  assert.ok(!through.legal().some(m => san(through, m).startsWith('O-O')), 'no castling out of check');
});

test('how games end', () => {
  const mate = play(new Position(), 'f3', 'e5', 'g4', 'Qh4#');
  assert.deepEqual([outcome(mate).over, outcome(mate).winner], ['mate', 1]);
  assert.equal(outcome(new Position('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1')).over, 'stalemate');
  assert.equal(outcome(new Position('8/8/4k3/8/8/2N5/4K3/8 w - - 0 1')).over, 'bare');
  assert.equal(outcome(new Position('8/8/4k3/8/8/2Bb4/4K3/8 w - - 0 1')).over, null, 'bishops on both colors can still mate');
  assert.equal(outcome(new Position('8/8/4k3/8/8/2B5/4K2P/8 w - - 0 1')).over, null);
  assert.equal(outcome(new Position('8/8/4k3/8/8/2R5/4K3/8 w - - 99 80')).over, null);
  assert.equal(outcome(new Position('8/8/4k3/8/8/2R5/4K3/8 w - - 100 80')).over, 'fifty');
  const rep = new Position();
  play(rep, 'Nf3', 'Nf6', 'Ng1', 'Ng8');
  assert.equal(outcome(rep).over, null, 'twice is not yet a draw');
  play(rep, 'Nf3', 'Nf6', 'Ng1', 'Ng8');
  assert.equal(outcome(rep).over, 'repeat');
});

test('moves are written as chess books write them', () => {
  const pos = new Position('r3k2r/8/8/3N1N2/8/8/R6R/4K3 w kq - 0 1');
  const names = pos.legal().map(m => san(pos, m));
  for (const n of ['Nde7', 'Nfe7', 'Rab2', 'Rhb2', 'Nf6+', 'Kd1']) assert.ok(names.includes(n), n + ' in ' + names.join(' '));
  assert.equal(moveWords(pos, pos.legal().find(m => san(pos, m) === 'Nf6+')), 'Knight to f6');
  const cap = new Position('4k3/8/2b5/8/4N3/8/8/4K3 b - - 0 1');
  assert.equal(moveWords(cap, findMove(cap, sqOf('c6'), sqOf('e4'))), 'Bishop takes the knight on e4');
});

test('the computer finds a mate, wins material, and never plays an illegal move', () => {
  const m1 = new Position('6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1');
  for (const level of ['easy', 'medium', 'hard']) assert.equal(san(m1, choose(m1, level, seeded(3))), 'Rd8#', level);
  const m3 = new Position('2rr3k/pp3pp1/1nnqbN1p/3pN3/2pP4/2P3Q1/PPB4P/R4RK1 w - - 0 1');
  assert.equal(san(m3, best(m3, { ms: 3000 }).move), 'Qg6');
  const fork = new Position('r3k3/8/8/3N4/8/8/8/4K3 w - - 0 1');
  assert.equal(san(fork, best(fork, { ms: 1000 }).move), 'Nc7+');
  assert.equal(evaluate(new Position()), evaluate(new Position(START.replace(' w ', ' b '))), 'the start is even for both sides');
  assert.deepEqual(Object.keys(LEVELS), ['easy', 'medium', 'hard']);
});

test('the levels are in order: Medium beats Easy, and Easy beats random moves', { timeout: 120000 }, () => {
  const game = (white, black, seed) => {
    const pos = new Position(), R = seeded(seed);
    let o;
    while (!(o = outcome(pos)).over && pos.moveCount() < 240) {
      const who = pos.turn ? black : white;
      const m = who === 'random' ? o.moves[Math.floor(R() * o.moves.length)] : choose(pos, who, R);
      assert.ok(o.moves.includes(m), 'a legal move');
      pos.make(m);
    }
    return o.over === 'mate' ? o.winner : null;
  };
  assert.equal(game('easy', 'random', 1), 0);
  assert.equal(game('random', 'easy', 2), 1);
  assert.equal(game('medium', 'easy', 3), 0);
  assert.equal(game('easy', 'medium', 4), 1);
});

test('Hint says what its move does', () => {
  const say = fen => { const pos = new Position(fen); return hintWords(pos, hint(pos, 400)); };
  assert.equal(say('6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1'), 'Rook to d8. That’s checkmate.');
  assert.match(say('4k3/8/8/8/8/8/3q4/4K3 w - - 0 1'), /^You’re in check\. King takes the queen on d2 gets out of it\.$/);
  assert.equal(say('4k3/8/8/3q4/8/2N5/8/4K3 w - - 0 1'), 'Knight takes the queen on d5. It wins the queen.');
  assert.match(say(START), /^(Pawn|Knight) to [a-h][1-8]\./);
  assert.equal(endWords('stalemate', 'You'), 'Stalemate. You have no legal move and aren’t in check, so the game is a draw.');
  assert.equal(endWords('stalemate', 'Black'), 'Stalemate. Black has no legal move and isn’t in check, so the game is a draw.');
});

test('pieces lost, who is ahead, and how far along the game is', () => {
  const pos = new Position('rnb1kbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKB1R w KQkq - 0 1');
  const L = losses(pos);
  assert.deepEqual(L.lost, [[KNIGHT], [QUEEN]]);
  assert.equal(L.lead, 6);
  assert.equal(progress(new Position()), 0);
  assert.ok(progress(new Position('8/8/4k3/8/8/2R5/4K3/8 w - - 0 1')) === 1);
});

test('the guide’s puzzles: the right moves are the best by a wide margin, and they end as they say', async () => {
  const { guide } = await import('../js/guides/chess.js');
  const { Position, sqName, from, to, outcome } = await import('../js/games/chessrules.js');
  const { rate } = await import('../js/solve/chess.js');
  const name = m => sqName(from(m)) + ' ' + sqName(to(m));
  assert.deepEqual(guide.levels.map(L => L.puzzles.length), [0, 2, 3]);
  for (const P of guide.lessons) {
    const pos = new Position(P.fen), me = pos.turn;
    const worth0 = rate(pos, 4, 3000)[0].score;
    P.line.forEach((step, k) => {
      const want = step.split('|').map(s => s.trim());
      const legal = pos.legal();
      for (const w of want) assert.ok(legal.some(m => name(m) === w), `${P.title}: ${w} isn’t legal`);
      if (pos.turn === me) {
        const r = rate(pos, 5, 8000), top = r[0].score;
        const right = r.filter(x => want.includes(name(x.move)));
        assert.ok(right.every(x => x.score >= top - 1), `${P.title}: step ${k + 1} isn’t the best`);
        // a mate: every other move mates later or not at all; material: every other is far worse
        const gap = top > 29000 ? 1 : 300;
        assert.ok(r.filter(x => !want.includes(name(x.move))).every(x => x.score <= top - gap), `${P.title}: another move is nearly as good at step ${k + 1}`);
      }
      pos.make(legal.find(m => name(m) === want[0]));
    });
    if (/mate/i.test(P.ask)) assert.equal(outcome(pos).over, 'mate', P.title);
    else assert.ok(rate(pos, 3, 3000)[0].score <= -300 && worth0 >= 300, `${P.title}: doesn’t win material`);   // black to move, and lost
  }
});
