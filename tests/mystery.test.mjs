// The mystery game: the rules, the notebook's reasoning and the computer players, with no screen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deal, ask, solve, nextTurn, answerers, Sheet, chooseAsk, chooseShow, playOut, YES, NO, UNKNOWN } from '../js/solve/mystery.js';

test('a deal sets one card of each kind aside and deals the rest once', () => {
  for (let seed = 1; seed <= 200; seed++) {
    for (const players of [3, 4]) {
      const G = deal(seed, { players });
      assert.equal(G.answer.length, 3);
      G.answer.forEach((c, i) => assert.equal(G.catOf[c], i));
      const all = [...G.answer, ...G.hands.flat(), ...G.spare].sort((a, b) => a - b);
      assert.deepEqual(all, Array.from({ length: 18 }, (_, i) => i));
      assert.ok(G.hands.every(h => h.length === (players === 3 ? 5 : 3)));
      assert.equal(G.spare.length, players === 3 ? 0 : 3);
    }
  }
  assert.deepEqual(deal(42).hands, deal(42).hands);
  assert.equal(deal(5, { sizes: [6, 9, 6] }).count, 21);
});

// A fixed game: answer 0, 6, 12. Hands set by hand so each rule can be checked.
function fixed() {
  const G = deal(1);
  G.answer = [0, 6, 12];
  G.hands = [[1, 2, 7, 8, 13], [3, 4, 9, 14, 15], [5, 10, 11, 16, 17]];
  return G;
}

test('the first player round the table who holds a card answers', () => {
  const G = fixed();
  assert.deepEqual(answerers(G, 0, [3, 10, 16]), { passed: [], shower: 1, can: [3] });
  assert.deepEqual(answerers(G, 0, [5, 10, 16]), { passed: [1], shower: 2, can: [5, 10, 16] });
  assert.deepEqual(answerers(G, 0, [0, 6, 12]), { passed: [1, 2], shower: -1, can: [] });
  assert.deepEqual(answerers(G, 2, [1, 9, 12]), { passed: [], shower: 0, can: [1] });
  assert.throws(() => ask(G, 0, [5, 10, 16], 3));
});

test('a notebook starts with its own hand and works out what follows', () => {
  const G = fixed();
  const s = new Sheet(G, 0);
  assert.equal(s.get(1, 0), YES);
  assert.equal(s.get(1, s.ANSWER), NO);
  assert.equal(s.get(3, 0), NO);
  assert.equal(s.get(3, 1), UNKNOWN);
  assert.deepEqual(s.open(0), [0, 3, 4, 5]);
  // Shown a card: it is theirs and nobody else's.
  s.see(ask(G, 0, [3, 6, 12], 3));
  assert.equal(s.get(3, 1), YES);
  assert.equal(s.get(3, 2), NO);
  assert.equal(s.reason(3, 1).rule, 'shown');
  // Nobody could answer about cards I do not hold: they are the answer, and the rest of the kind is not.
  s.see(ask(G, 0, [1, 6, 12], null));
  assert.equal(s.known(1), 6);
  assert.equal(s.known(2), 12);
  assert.equal(s.get(9, s.ANSWER), NO);
  assert.equal(s.solved(), false);
});

test('"one of these three" turns into a card once the others are ruled out', () => {
  const G = fixed();
  const s = new Sheet(G, 0);
  // Player 1 asks, player 2 shows something I cannot see.
  s.see(ask(G, 1, [0, 10, 12], 10));
  assert.equal(s.get(10, 2), UNKNOWN);
  assert.ok(s.maybe(10, 2));
  // Later player 2 has none of 0, 6, 12.
  s.see(ask(G, 1, [0, 6, 12], null));
  assert.equal(s.get(10, 2), YES);
  assert.equal(s.reason(10, 2).rule, 'one-of');
  // A Medium notebook does not make that step.
  const m = new Sheet(G, 0, 1);
  m.see(G.log[0]); m.see(G.log[1]);
  assert.equal(m.get(10, 2), UNKNOWN);
  assert.equal(m.get(0, 2), NO);
});

test('counting a full hand rules out the rest', () => {
  const G = fixed();
  const s = new Sheet(G, 0);
  for (const c of [3, 4, 9, 14, 15]) s.set(c, 1, YES, { rule: 'test' });
  s.think();
  assert.equal(s.get(5, 1), NO);
  assert.equal(s.reason(5, 1).rule, 'full');
});

test('spare cards in a four-player game are known to everyone', () => {
  const G = deal(9, { players: 4 });
  const s = new Sheet(G, 2);
  for (const c of G.spare) { assert.equal(s.get(c, s.TABLE), YES); assert.equal(s.get(c, s.ANSWER), NO); }
});

test('a wrong answer puts a player out but the game goes on; a right one wins', () => {
  const G = fixed();
  assert.equal(solve(G, 0, [0, 6, 13]).right, false);
  assert.equal(G.out[0], true);
  assert.equal(G.over, false);
  assert.equal(nextTurn(G), 1);
  assert.equal(nextTurn(G), 2);
  assert.equal(nextTurn(G), 1);
  assert.equal(answerers(G, 1, [1, 6, 12]).shower, 0);
  assert.equal(solve(G, 1, [0, 6, 12]).right, true);
  assert.equal(G.winner, 1);
  assert.equal(G.over, true);
});

test('computer players ask legal questions and show legal cards', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const G = deal(seed);
    for (const level of [0, 1, 2]) {
      const s = new Sheet(G, 0, level);
      const trio = chooseAsk(s);
      assert.equal(trio.length, 3);
      trio.forEach((c, i) => assert.equal(G.catOf[c], i));
    }
  }
  const G = fixed();
  const s = new Sheet(G, 2);
  s.shownTo.push([0, 16]);
  assert.equal(chooseShow(s, 0, [5, 10, 16]), 16);
});

test('computer-only games always end with the right answer, and no notebook ever contradicts itself', () => {
  for (let seed = 1; seed <= 300; seed++) {
    const levels = [[2, 1, 0], [2, 2, 2], [0, 0, 0], [2, 1, 0, 0]][seed % 4];
    const r = playOut(seed * 31, levels);
    assert.ok(r.winner >= 0, `seed ${seed}`);
    assert.ok(r.turns < 120);
    for (const s of r.sheets) for (let c = 0; c < r.G.count; c++) {
      const v = s.get(c, s.ANSWER);
      if (v !== UNKNOWN) assert.equal(v === YES, r.G.answer.includes(c));
      for (let p = 0; p < r.G.players; p++) { const k = s.get(c, p); if (k !== UNKNOWN) assert.equal(k === YES, r.G.hands[p].includes(c)); }
    }
  }
});

test('Hard beats Medium beats Easy over many games', () => {
  const wins = levels => { const w = levels.map(() => 0); for (let s = 1; s <= 400; s++) w[playOut(s * 7919, levels).winner]++; return w; };
  const hm = wins([2, 1, 1]), me = wins([1, 0, 0]), he = wins([2, 0, 0]);
  assert.ok(hm[0] > 160, `Hard against two Medium won ${hm[0]} of 400`);
  assert.ok(me[0] > 210, `Medium against two Easy won ${me[0]} of 400`);
  assert.ok(he[0] > me[0], `Hard ${he[0]}, Medium ${me[0]} against two Easy`);
});

// ---------- the map ----------
import { MAP, MAP_SIZES, DIST, reach, neighbors, onMap, walk, placeCard, chooseWalk, STEPS, WHERE } from '../js/solve/mystery.js';

test('the map joins nine places and every place can be reached', () => {
  assert.equal(MAP.places, 9);
  for (let a = 0; a < 9; a++) for (let b = 0; b < 9; b++) { assert.ok(DIST[a][b] >= 0); assert.equal(DIST[a][b], DIST[b][a]); }
  assert.equal(Math.max(...DIST.flat()), 4);
  assert.deepEqual(neighbors(4).slice().sort(), [1, 3, 5, 7]);
  assert.deepEqual(reach(7).sort((a, b) => a - b), [1, 3, 4, 5, 6, 7, 8]);
});

test('a player walks at most two paths and asks about where they stand', () => {
  const G = onMap(deal(3, { sizes: MAP_SIZES }));
  assert.deepEqual(G.at, [7, 7, 7]);
  assert.ok(G.hands.every(h => h.length === 6));
  assert.throws(() => walk(G, 0, 0));
  walk(G, 0, 4);
  assert.equal(G.at[0], 4);
  assert.equal(G.catOf[placeCard(G, 4)], WHERE);
  for (const level of [0, 1, 2]) {
    const s = new Sheet(G, 1, level);
    const to = chooseWalk(s, G);
    assert.ok(DIST[G.at[1]][to] <= STEPS);
    assert.equal(chooseAsk(s, Math.random, placeCard(G, to))[WHERE], placeCard(G, to));
  }
});

test('map games between computers end with the right answer and Hard still leads', () => {
  const w = [0, 0, 0];
  for (let seed = 1; seed <= 300; seed++) {
    const r = playOut(seed * 7919, [2, 1, 0], { map: true });
    assert.ok(r.winner >= 0 && r.turns < 150, `seed ${seed}`);
    w[r.winner]++;
  }
  assert.ok(w[0] > w[1] && w[1] > w[2], `wins ${w}`);
  const G4 = deal(8, { players: 4, sizes: MAP_SIZES });
  assert.equal(G4.spare.length, 2);
});

test('a person\'s own notes record what was seen and work nothing out', () => {
  const G = fixed();
  const s = new Sheet(G, 0, -1);
  s.see(ask(G, 1, [0, 10, 12], 10));
  s.see(ask(G, 1, [0, 6, 12], null));
  assert.equal(s.get(0, 2), NO);            // player 2 had none of 0, 6, 12: seen
  assert.equal(s.get(10, 2), UNKNOWN);      // so the card shown was 10: not worked out
  assert.ok(s.maybe(10, 2));
  assert.equal(s.known(0), -1);
  assert.equal(s.get(0, s.ANSWER), UNKNOWN);
  s.see(ask(G, 0, [3, 6, 12], 3));
  assert.equal(s.get(3, 1), YES);
  assert.equal(s.get(3, s.ANSWER), NO);     // a card someone holds is nowhere else: bookkeeping
  const full = new Sheet(G, 0, 2);
  for (const ev of G.log) full.see(ev);
  assert.equal(full.get(10, 2), YES);
  assert.ok(full.facts.length > s.facts.length);
});

// ---------- Blue Ribbon: the fair's cards and the words ----------

test('Blue Ribbon has a drawing and a name for every card, and its own cast', async () => {
  const { CARDS, KINDS, cardSvg, the, EMBLEM, seatSvg, rawArt, RIVALS } = await import('../js/games/blueribbonart.js');
  assert.equal(CARDS.length, MAP_SIZES.reduce((a, b) => a + b));
  assert.equal(new Set(CARDS.map(c => c.name)).size, CARDS.length);
  for (let c = 0; c < CARDS.length; c++) { assert.match(cardSvg(c), c < 6 ? /<svg[^>]*viewBox="0 0 60 60"/ : /<svg[^>]*viewBox="0 0 40 40"/); assert.ok(rawArt(c)[0].length > 80 && !/undefined|NaN/.test(rawArt(c)[0])); }
  // The six fairgoers have a name and a trade; the players at the table have faces and names too.
  for (let c = 0; c < 6; c++) assert.ok(/ /.test(CARDS[c].name) && /^the /.test(CARDS[c].role));
  for (let i = 0; i < 4; i++) assert.match(seatSvg(i), /<svg/);
  assert.deepEqual(RIVALS, ['Ada', 'Bram', 'Cleo']);
  assert.equal(KINDS.length, 3);
  assert.equal(the(0), 'Mabel Crust');
  assert.equal(the(6), 'the Pie tent');
  assert.ok(EMBLEM.includes('<path'));
  // An original game: none of the board game's names for its people, rooms or weapons.
  const theirs = /scarlet|mustard|plum|peacock|orchid|green|white|candlestick|dagger|knife|lead pipe|revolver|rope|wrench|spanner|study|library|billiard|conservatory|ballroom|kitchen|dining|lounge|hall\b|cellar|mansion/i;
  for (const c of CARDS) assert.ok(!theirs.test(c.name) && !theirs.test(c.role || ''), c.name);
});

test('Blue Ribbon says a past turn in words without giving away a card to those who did not see it', async () => {
  const { turnWords, list, seatsFor, nextStep } = await import('../js/games/blueribbon.js');
  const names = ['You', 'Ada', 'Bram'];
  const ev = { type: 'ask', asker: 1, trio: [0, 6, 15], passed: [2], shower: 0, card: 6 };
  assert.equal(list([0, 6, 15]), 'Mabel Crust, the Pie tent and the Wheelbarrow');
  assert.equal(turnWords(ev, names, -1), 'Ada asked about Mabel Crust, the Pie tent and the Wheelbarrow. Bram had none. You showed Ada a card.');
  assert.match(turnWords(ev, names, 0), /You showed Ada the Pie tent\.$/);
  assert.match(turnWords({ ...ev, asker: 0, passed: [1, 2], shower: -1, card: null }, names, 0), /Ada and Bram had none\. Nobody showed a card\.$/);
  assert.match(turnWords({ ...ev, asker: 0, shower: 2, passed: [1] }, names, 0), /Bram showed you the Pie tent\.$/);
  assert.match(turnWords({ type: 'solve', player: 1, trio: [0, 6, 15], right: true }, names), /Right!$/);
  assert.deepEqual(seatsFor({ mode: 'computer', level: 'hard', players: '4' }).map(s => s.name), ['You', 'Ada', 'Bram', 'Cleo']);
  assert.deepEqual(seatsFor({ mode: 'friend', level: 'easy', friends: '2' }).map(s => `${s.name}:${s.kind}`), ['Player 1:human', 'Player 2:human', 'Ada:computer']);
  assert.equal(seatsFor({ mode: 'friend', friends: '4' }).length, 4);

  // Hint: the first step the notes do not hold, in the order it can be worked out.
  const G = onMap(deal(11, { sizes: MAP_SIZES }));
  const notes = new Sheet(G, 0, -1), full = new Sheet(G, 0, 2);
  const has = (c, o, v) => notes.get(c, o) === v || (v === NO && o === notes.ANSWER && [0, 1, 2].some(p => notes.get(c, p) === YES));
  assert.equal(nextStep(full, has, names), null);
  // Player 2 shows player 1 something; then player 2 turns out to hold neither of the other two.
  const mine = G.hands[2][0], kind = G.catOf[mine];
  const trio = [0, 1, 2].map(k => (k === kind ? mine : G.cats[k].find(c => !G.hands[2].includes(c) && !G.hands[0].includes(c))));
  const e1 = ask(G, 1, trio, mine);
  const other = trio.filter(c => c !== mine);
  const e2 = { type: 'ask', asker: 0, trio: [0, 1, 2].map(k => (k === kind ? G.hands[0].find(c => G.catOf[c] === kind) ?? G.answer[kind] : other.find(c => G.catOf[c] === k))), passed: [1, 2], shower: -1, card: null };
  if (!G.hands[1].some(c => e2.trio.includes(c))) {
    for (const s of [notes, full]) { s.see(e1); s.see(e2); }
    const step = nextStep(full, has, names);
    assert.ok(step && step.text.length > 20, 'a step is explained');
    assert.ok(!/undefined|NaN/.test(step.text), step.text);
  }
});
