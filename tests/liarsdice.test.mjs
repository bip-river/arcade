// Liar's Dice: the rules and the computer players, with no screen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame, startRound, bid, call, nextRound, legalBid, lowestBid, canCall, canSpot, countAll, countIn, counts, totalDice, alive, after, odds, chance, choose, play, weigh, hint, bidWords, oddsWords, LEVELS } from '../js/games/liarsdicerules.js';
import { mulberry32 } from '../js/core/util.js';
import { guide } from '../js/guides/liarsdice.js';
import { dieSvg, cupSvg, faceSvg, badgeSvg, PEOPLE, MOODS, DEFS, EMBLEM } from '../js/games/liarsdiceart.js';

const seats = (n, level = 'medium') => Array.from({ length: n }, (_, i) => ({ name: i ? `Computer ${i}` : 'You', kind: i ? 'cpu' : 'you', level }));
// A table with the dice set by hand; seat 0 to bid first.
function table(hands, opts = {}) {
  const G = newGame(seats(hands.length), opts, mulberry32(5));
  hands.forEach((d, i) => { G.players[i].dice = d.slice(); G.players[i].n = d.length; });
  G.turn = 0;
  return G;
}

test('a new game: five dice each, sorted, someone to start', () => {
  const G = newGame(seats(4), {}, mulberry32(1));
  assert.equal(totalDice(G), 20);
  assert.equal(alive(G), 4);
  for (const p of G.players) { assert.equal(p.dice.length, 5); assert.deepEqual(p.dice, [...p.dice].sort()); assert.ok(p.dice.every(v => v >= 1 && v <= 6)); }
  assert.ok(G.turn >= 0 && G.turn < 4);
  assert.equal(G.round, 1);
  assert.equal(G.wild, true);
  assert.equal(G.spot, 'none');
});

test('1s are wild, except toward a bid on 1s; or not wild at all', () => {
  const G = table([[1, 1, 5, 5, 6], [1, 2, 3, 5, 5]]);
  assert.equal(countAll(G, 5), 7);
  assert.equal(countAll(G, 1), 3);
  assert.equal(countAll(G, 4), 3);
  assert.equal(chance(G, 5), 1 / 3);
  assert.equal(chance(G, 1), 1 / 6);
  const P = table([[1, 1, 5, 5, 6], [1, 2, 3, 5, 5]], { wild: false });
  assert.equal(countAll(P, 5), 4);
  assert.equal(countAll(P, 4), 0);
  assert.ok(!counts(P, 1, 5) && counts(G, 1, 5) && !counts(G, 1, 1) === false);
});

test('a raise names more dice, or the same number of a higher face', () => {
  const G = table([[2, 2, 3, 4, 5], [1, 2, 3, 4, 6]]);
  assert.ok(!canCall(G), 'nothing to call before the first bid');
  assert.ok(legalBid(G, 1, 1));
  assert.ok(bid(G, 3, 4));
  assert.equal(G.turn, 1);
  assert.ok(!legalBid(G, 3, 4) && !legalBid(G, 3, 2) && !legalBid(G, 2, 6));
  assert.ok(legalBid(G, 3, 5) && legalBid(G, 4, 1));
  assert.ok(!legalBid(G, 11, 2), 'never more than the dice on the table');
  assert.ok(!legalBid(G, 3, 7) && !legalBid(G, 3.5, 5));
  assert.equal(lowestBid(G, 6), 3);
  assert.equal(lowestBid(G, 4), 4);
  assert.ok(!bid(G, 2, 6));
  assert.ok(bid(G, 10, 6));
  assert.equal(lowestBid(G, 2), null);
});

test('“Liar!”: whoever was wrong loses a die and starts the next round', () => {
  let G = table([[5, 5, 2, 3, 4], [1, 5, 6, 6, 2]]);
  bid(G, 4, 5);                                   // four 5s: there are exactly four (a wild 1)
  let R = call(G, 'liar');
  assert.deepEqual([R.actual, R.right, R.lost, R.caller, R.bidder], [4, false, [1], 1, 0]);
  assert.equal(G.players[1].n, 4);
  assert.equal(G.players[1].dice.length, 5, 'the dice stay as rolled until the next round');
  assert.ok(!legalBid(G, 5, 5) && !canCall(G), 'nothing more until the next round');
  assert.ok(nextRound(G, mulberry32(2)));
  assert.deepEqual([G.round, G.turn, G.bid, G.players[1].dice.length], [2, 1, null, 4]);
  G = table([[5, 5, 2, 3, 4], [1, 5, 6, 6, 2]]);
  bid(G, 5, 5);
  R = call(G, 'liar');
  assert.deepEqual([R.actual, R.right, R.lost, R.next], [4, true, [0], 0]);
});

test('“Spot on” in both forms, and off by default', () => {
  let G = table([[5, 5, 2, 3, 4], [1, 5, 6, 6, 2], [2, 2, 3]]);
  bid(G, 4, 5);
  assert.ok(!canSpot(G));
  assert.equal(call(G, 'spot'), null);
  G = table([[5, 5, 2, 3, 4], [1, 5, 6, 6, 2], [2, 2, 3]], { spot: 'others' });
  bid(G, 4, 5);
  let R = call(G, 'spot');
  assert.deepEqual([R.right, R.lost, R.next], [true, [0, 2], 1]);
  assert.deepEqual(G.players.map(p => p.n), [4, 5, 2]);
  G = table([[5, 5, 2, 3, 4], [1, 5, 6, 6], [2, 2, 3]], { spot: 'back' });
  bid(G, 4, 5);
  R = call(G, 'spot');
  assert.deepEqual([R.right, R.gained], [true, [1]]);
  assert.equal(G.players[1].n, 5);
  G = table([[5, 5, 2, 3, 4], [1, 5, 6, 6, 2], [2, 2, 3]], { spot: 'back' });
  bid(G, 3, 5);
  R = call(G, 'spot');
  assert.deepEqual([R.right, R.lost, R.gained], [false, [1], []]);
});

test('a player out of dice is skipped, and the last one with dice wins', () => {
  const G = table([[6], [2, 3], [4]]);
  bid(G, 3, 6);
  const R = call(G, 'liar');                      // seat 1 calls, rightly: seat 0 is out
  assert.deepEqual([R.right, R.out, R.next], [true, [0], 1]);
  assert.equal(after(G, 2), 1);
  assert.ok(!G.over);
  nextRound(G, mulberry32(3));
  G.players[1].dice = [2, 3]; G.players[2].dice = [4];
  bid(G, 1, 2);
  bid(G, 2, 4);                                   // seat 2 overbids
  const R2 = call(G, 'liar');
  assert.ok(R2.right && G.over);
  assert.equal(G.winner, 1);
  assert.ok(!nextRound(G));
});

test('the odds are the true odds', () => {
  const G = table([[5, 5, 1, 3, 2], [2, 2, 2, 2, 2]]);
  const o = odds(G, 0, 3, 5);
  assert.deepEqual([o.own, o.unseen], [3, 5]);
  assert.ok(Math.abs(o.atLeast - 1) < 1e-12);
  const p4 = odds(G, 0, 4, 5).atLeast;            // at least one of five unseen dice is a 5 or a 1
  assert.ok(Math.abs(p4 - (1 - (2 / 3) ** 5)) < 1e-12);
  const e = odds(G, 0, 3, 5).exact;
  assert.ok(Math.abs(e - (2 / 3) ** 5) < 1e-12);
  // A bid already made on a face makes it likelier, to a player who reads bids.
  bid(G, 1, 5); bid(G, 2, 5);
  assert.ok(odds(G, 0, 5, 5, 1.4).atLeast > odds(G, 0, 5, 5).atLeast);
});

test('every computer player always makes a legal move, and every game ends', () => {
  for (const opts of [{}, { wild: false }, { spot: 'others' }, { spot: 'back' }]) for (let seed = 1; seed <= 60; seed++) {
    const rnd = mulberry32(seed), n = 2 + (seed % 3);
    const G = newGame(seats(n), opts, rnd);
    let steps = 0;
    while (!G.over) {
      if (G.reveal) { assert.ok(nextRound(G, rnd)); continue; }
      const level = LEVELS[(G.turn + seed) % 3];
      const c = choose(G, G.turn, level, rnd);
      if (c.kind === 'bid') assert.ok(legalBid(G, c.q, c.f), `${level} bid ${c.q} x ${c.f} over ${JSON.stringify(G.bid)}`);
      else assert.ok(c.kind === 'spot' ? canSpot(G) : canCall(G), `${level} called with nothing to call`);
      assert.ok(play(G, c));
      assert.ok(++steps < 3000);
    }
    assert.equal(alive(G), 1);
    assert.ok(G.players[G.winner].n > 0);
  }
});

test('the levels are in order: Hard beats Medium beats Easy, head to head', () => {
  const rate = (a, b, games = 300) => {
    let w = 0;
    for (let i = 0; i < games; i++) {
      const rnd = mulberry32(1000 + i), t = i % 2 ? [a, b] : [b, a];
      const G = newGame(seats(2), {}, rnd);
      while (!G.over) { if (G.reveal) nextRound(G, rnd); else play(G, choose(G, G.turn, t[G.turn], rnd)); }
      if (t[G.winner] === a) w++;
    }
    return w / games;
  };
  assert.ok(rate('medium', 'easy') > 0.53, 'medium over easy');
  assert.ok(rate('hard', 'medium') > 0.53, 'hard over medium');
  assert.ok(rate('hard', 'easy') > 0.65, 'hard over easy');
});

test('a sure thing is bid and an impossible bid is called', () => {
  for (const level of LEVELS) {
    const G = table([[2, 3, 4, 6, 6], [5, 5, 5, 5, 5]]);
    bid(G, 9, 6);                                 // nine 6s of ten dice, and seat 1 holds none
    assert.deepEqual(choose(G, 1, level, mulberry32(4)), { kind: 'liar' }, level);
  }
  const G = table([[2, 3, 4, 6, 6], [5, 5, 5, 5, 1]]);
  bid(G, 2, 5);
  const c = choose(G, 1, 'hard', mulberry32(4));
  assert.equal(c.kind, 'bid');
  assert.ok(weigh(G, 1)[0].worth >= weigh(G, 1)[1].worth);
});

test('the hint says what to do and why, from the player’s own dice only', () => {
  const G = table([[5, 5, 1, 3, 2], [2, 2, 4, 4, 6]]);
  const h = hint(G, 0);
  assert.equal(h.kind, 'bid');
  assert.match(h.text, /^Bid \w+ \ds?\./);
  const before = JSON.stringify(h);
  G.players[1].dice = [6, 6, 6, 6, 6];            // the other cup changes; the hint must not
  assert.equal(JSON.stringify(hint(G, 0)), before);
  bid(G, 9, 4);
  assert.match(hint(G, 1).text, /^Call “Liar!”/);
  call(G, 'liar');
  assert.equal(hint(G), null);
});

test('words', () => {
  assert.equal(bidWords(4, 5), 'four 5s');
  assert.equal(bidWords(1, 6), 'one 6');
  assert.equal(oddsWords(0.66), 'about 2 times in 3');
  assert.equal(oddsWords(0.999), 'almost always');
  assert.equal(countIn({ wild: true }, [1, 5, 2], 5), 2);
});

test('the guide, the dice and the cup', () => {
  assert.equal(guide.game, 'liarsdice');
  assert.ok(guide.tips.length >= 6 && guide.tips.every(t => t.head && t.text));
  for (let v = 0; v <= 6; v++) assert.equal((dieSvg(v).match(/<circle/g) || []).length, v);
  assert.match(cupSvg(), /ld-cup-body/);
  assert.match(cupSvg(true), /tipped/);
  // every gradient and shadow a drawing asks for is defined once, in DEFS
  const asked = new Set([dieSvg(1), dieSvg(6), cupSvg(), cupSvg(true)].join('').match(/url\(#[a-z0-9-]+\)/g));
  for (const u of asked) assert.ok(DEFS.includes(`id="${u.slice(5, -1)}"`), u);
  assert.equal(PEOPLE.length, 3);
  for (let i = 0; i < 3; i++) for (const m of MOODS) assert.match(faceSvg(i, m), /<svg/);
  assert.notEqual(faceSvg(0, 'sore'), faceSvg(0, 'pleased'));
  assert.match(badgeSvg(2), />2</);
  assert.match(EMBLEM('#000', '#a00', '#fff'), /<rect/);
  startRound(newGame(seats(2)), 0);
});

test('the rattle is short, soft and never clips', async () => {
  const { rattle } = await import('../js/games/liarsdicesound.js');
  const d = rattle(5, 44100, mulberry32(9));
  assert.equal(d.length, 22050);
  let peak = 0, sum = 0;
  for (const v of d) { peak = Math.max(peak, Math.abs(v)); sum += v * v; }
  assert.ok(peak > 0.05 && peak <= 0.9, 'peak ' + peak);
  assert.ok(Math.abs(d[d.length - 1]) < 0.01, 'it has died away by the end');
  assert.ok(Math.sqrt(sum / d.length) < 0.2);
});
