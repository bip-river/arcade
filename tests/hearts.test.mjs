// Hearts: the rules and the computer players, with no screen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  newMatch, deal, legal, play, choosePass, pickPass, chooseCard, applyMoon, bestMoon, moonAdds, hint, valid,
  passWay, passTo, winning, card, TWO_CLUBS, QUEEN, JACK_D, HEARTS, SPADES, CLUBS, DIAMONDS, suitOf, guessHands, LEVELS,
} from '../js/games/heartsrules.js';

function whole(G) {
  const all = [...G.hands.flat(), ...G.taken.flat(), ...G.trick.map(t => t.c)];
  assert.equal(all.length, 52);
  assert.equal(new Set(all).size, 52);
}
function passAll(G, levels = ['medium', 'medium', 'medium', 'medium']) {
  if (G.passing) for (let p = 0; p < 4; p++) choosePass(G, p, pickPass(G, p, levels[p]));
}
function playHand(G, levels) {
  passAll(G, levels);
  for (let i = 0; i < 60 && !G.over; i++) {
    const { c } = chooseCard(G, levels[G.turn]);
    assert.ok(legal(G).includes(c), 'a computer plays a legal card');
    play(G, c);
    whole(G);
  }
  assert.ok(G.over, 'the hand ends after 13 tricks');
  if (G.over.shooter != null && !G.over.way) applyMoon(G, bestMoon(G));
}

test('a deal gives thirteen cards each, and passing goes left, right, across, keep', () => {
  const G = newMatch({ seed: 5 });
  assert.deepEqual(G.hands.map(h => h.length), [13, 13, 13, 13]);
  whole(G);
  const ways = [];
  for (let h = 0; h < 8; h++) { ways.push(passWay(G)); G.hand++; }
  assert.deepEqual(ways, ['left', 'right', 'across', 'keep', 'left', 'right', 'across', 'keep']);
  G.hand = 1;
  assert.deepEqual([0, 1, 2, 3].map(p => passTo(G, p)), [1, 2, 3, 0]);
});

test('passed cards arrive, and the 2 of clubs leads', () => {
  const G = newMatch({ seed: 11 });
  const give = G.hands.map(h => h.slice(0, 3));
  for (let p = 0; p < 4; p++) choosePass(G, p, give[p]);
  for (let p = 0; p < 4; p++) for (const c of give[p]) assert.ok(G.hands[passTo({ ...G, hand: 1 }, p)].includes(c));
  whole(G);
  assert.ok(G.hands[G.turn].includes(TWO_CLUBS));
  assert.deepEqual(legal(G), [TWO_CLUBS]);
});

// Deal chosen hands: each list is filled up from the cards nobody was given.
function setHands(G, wanted) {
  const used = new Set(wanted.flat()), left = Array.from({ length: 52 }, (_, i) => i).filter(c => !used.has(c));
  G.hands = wanted.map(h => { const x = h.slice(); while (x.length < 13) x.push(left.shift()); return x; });
  whole(G);
}
const suit = s => Array.from({ length: 13 }, (_, r) => card(r + 1, s));

test('follow suit; no points on the first trick; no heart led until one is played', () => {
  const G = newMatch({ seed: 3, pass: 'none' });
  setHands(G, [
    [TWO_CLUBS, card(5, HEARTS), card(9, DIAMONDS), card(3, SPADES)],
    [card(9, CLUBS), card(4, DIAMONDS), QUEEN, card(3, HEARTS)],
    suit(HEARTS).filter(c => c !== card(5, HEARTS) && c !== card(3, HEARTS)).concat([card(1, CLUBS), card(2, DIAMONDS)]),
    [],
  ]);
  G.turn = 0;
  play(G, TWO_CLUBS);
  assert.ok(legal(G).every(c => suitOf(c) === CLUBS), 'must follow suit');
  play(G, card(9, CLUBS));
  assert.deepEqual(legal(G), [card(1, CLUBS)]);
  play(G, card(1, CLUBS));
  play(G, legal(G)[0]);
  assert.equal(G.last.winner, 2, 'the ace of clubs takes it');
  assert.equal(G.turn, 2);
  // seat 2 holds hearts and one diamond: it may not lead a heart yet
  assert.deepEqual(legal(G), [card(2, DIAMONDS)]);
  play(G, card(2, DIAMONDS));
  // seat 3 now follows if it can; a player who can't is seen to be out of diamonds
  const c3 = legal(G)[0];
  play(G, c3);
  assert.equal(G.voids[3][DIAMONDS], suitOf(c3) !== DIAMONDS);
});

test('a player out of the suit may not throw points on the first trick, unless that is all they hold', () => {
  const G = newMatch({ seed: 9, pass: 'none' });
  setHands(G, [suit(CLUBS), [...suit(HEARTS).slice(0, 12), QUEEN], [], []]);
  G.turn = 0;
  play(G, TWO_CLUBS);
  assert.equal(legal(G).length, 13, 'only points: anything goes');
  const H = newMatch({ seed: 9, pass: 'none' });
  setHands(H, [suit(CLUBS), [...suit(HEARTS).slice(0, 11), QUEEN, card(4, DIAMONDS)], [], []]);
  H.turn = 0;
  play(H, TWO_CLUBS);
  assert.deepEqual(legal(H), [card(4, DIAMONDS)]);
});

test('scores: hearts 1, the queen 13, the jack of diamonds -10 when chosen', () => {
  for (const jd of [false, true]) {
    for (let seed = 1; seed < 30; seed++) {
      const G = newMatch({ seed, jd, moon: 'off' });
      playHand(G, ['medium', 'easy', 'hard', 'medium']);
      const total = G.over.add.reduce((a, b) => a + b);
      assert.equal(total, jd ? 16 : 26);
      const j = G.taken.findIndex(t => t.includes(JACK_D));
      if (!jd) assert.ok(j >= 0);
    }
  }
});

test('shooting the moon: the shooter chooses, or everyone else gets 26', () => {
  const G = newMatch({ seed: 2, moon: 'choose', target: 100 });
  passAll(G);
  while (!G.over) play(G, chooseCard(G, 'medium').c);
  // make it a moon by hand: everything to seat 2
  G.over.raw = [0, 0, 26, 0]; G.over.shooter = 2;
  G.taken = [[], [], Array.from({ length: 52 }, (_, i) => i), []];
  assert.deepEqual(moonAdds(G, 'others'), [26, 26, 0, 26]);
  assert.deepEqual(moonAdds(G, 'self'), [0, 0, -26, 0]);
  G.scores = [90, 70, 60, 95];
  assert.equal(bestMoon(G), 'others', 'ends the game with the shooter lowest');
  G.scores = [10, 10, 60, 10];
  assert.equal(bestMoon(G), 'self', 'behind: no reason to bring the end nearer');
  G.scores = [90, 10, 60, 95];
  assert.equal(bestMoon(G), 'self', 'giving 26 would end the game with someone else lowest');
  applyMoon(G, 'self');
  assert.deepEqual(G.scores, [90, 10, 34, 95]);
});

test('whole games play out at every level and end with the lowest score winning', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const lv = [LEVELS[seed % 3], 'easy', 'medium', 'hard'];
    const G = newMatch({ seed, target: 50 });
    let hands = 0;
    while (G.won == null) {
      if (hands) deal(G);
      playHand(G, lv);
      hands++;
      assert.ok(hands < 40);
    }
    assert.ok(G.scores.some(v => v >= 50));
    assert.equal(G.scores[G.won], Math.min(...G.scores));
    assert.ok(valid(G));
  }
});

test('one hand only ends after one hand, even with a tie', () => {
  const G = newMatch({ seed: 4, target: 0 });
  playHand(G, ['medium', 'medium', 'medium', 'medium']);
  assert.notEqual(G.won, null);
  assert.ok(G.winners.length >= 1);
});

test('Hard guesses the hidden hands only from what it can see', () => {
  const G = newMatch({ seed: 21 });
  passAll(G);
  for (let i = 0; i < 9; i++) play(G, chooseCard(G, 'medium').c);
  const p = G.turn, rand = (() => { let x = 1; return () => ((x = (x * 16807) % 2147483647) / 2147483647); })();
  for (let k = 0; k < 20; k++) {
    const h = guessHands(G, p, rand);
    assert.ok(h);
    assert.deepEqual(h[p], G.hands[p]);
    h.forEach((x, q) => { assert.equal(x.length, G.hands[q].length); for (const c of x) assert.ok(!(q !== p && G.voids[q][suitOf(c)]), 'never a suit they are out of'); });
    const seen = new Set([...h.flat(), ...G.played]);
    assert.equal(seen.size, 52);
    for (const c of G.passed[p]) if (!G.played.includes(c)) assert.ok(h[passTo(G, p)].includes(c), 'passed cards are where they went');
  }
});

test('a hint names a legal card and says why, in words', () => {
  const G = newMatch({ seed: 8 });
  const h0 = hint(G);
  assert.equal(h0.pass.length, 3);
  passAll(G);
  for (let i = 0; i < 30 && !G.over; i++) {
    const h = hint(G);
    assert.ok(legal(G).includes(h.c));
    assert.ok(h.why && !/[♠♣♥♦]/.test(h.why));
    play(G, h.c);
  }
});

test('Hard takes fewer points than Medium, and Medium fewer than Easy', () => {
  const avg = (table, n) => {
    const pts = [0, 0, 0, 0];
    for (let i = 0; i < n; i++) {
      const rot = i % 4, lv = [0, 1, 2, 3].map(j => table[(j + rot) % 4]);
      const G = newMatch({ seed: 5000 + i });
      playHand(G, lv);
      G.over.add.forEach((v, p) => { pts[(p + rot) % 4] += v; });
    }
    return [pts[0] / n, (pts[1] + pts[2] + pts[3]) / 3 / n];
  };
  const [m, e] = avg(['medium', 'easy', 'easy', 'easy'], 400);
  assert.ok(m < e - 1, `medium ${m} vs easy ${e}`);
  const [h, m2] = avg(['hard', 'medium', 'medium', 'medium'], 120);
  assert.ok(h < m2, `hard ${h} vs medium ${m2}`);
});
